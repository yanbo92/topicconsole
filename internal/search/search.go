package search

import (
	"context"
	"encoding/base64"
	"fmt"
	"log/slog"
	"sort"
	"time"
	"unicode/utf8"

	"github.com/apache/pulsar-client-go/pulsar"
	"github.com/yanbo92/topicconsole/internal/messagefilter"
	"github.com/yanbo92/topicconsole/internal/pulsarconn"
	"github.com/yanbo92/topicconsole/internal/schema"
)

const progressInterval = 1000

// EmitFunc sends an event to the frontend (goroutine-safe).
type EmitFunc func(eventName string, data any)

// SearchSession scans a topic for messages matching a pattern.
type SearchSession struct {
	id     string
	client pulsar.Client
	reader pulsar.Reader
	cancel context.CancelFunc
}

func (s *SearchSession) ID() string { return s.id }
func (s *SearchSession) Stop()      { s.cancel() }

// textMatcher checks whether a plain string matches the search pattern.
type textMatcher func(s string) bool

// valueMatcher checks message value content and returns the value to display.
type valueMatcher = messagefilter.ValueMatcher

type decodedPayload struct {
	display      string
	detail       string
	decodeError  string
	decodeNotice string
}

type publishTimeWindow struct {
	from    time.Time
	to      time.Time
	hasFrom bool
	hasTo   bool
}

func newPublishTimeWindow(req SearchRequest) (publishTimeWindow, error) {
	var w publishTimeWindow
	if req.TimestampFrom != nil {
		w.from = time.UnixMilli(*req.TimestampFrom)
		w.hasFrom = true
	}
	if req.TimestampTo != nil {
		w.to = time.UnixMilli(*req.TimestampTo)
		w.hasTo = true
	}
	if w.hasFrom && w.hasTo && w.to.Before(w.from) {
		return publishTimeWindow{}, fmt.Errorf("timestampTo must be greater than or equal to timestampFrom")
	}
	return w, nil
}

func (w publishTimeWindow) beforeFrom(t time.Time) bool {
	return w.hasFrom && t.Before(w.from)
}

func (w publishTimeWindow) afterTo(t time.Time) bool {
	return w.hasTo && t.After(w.to)
}

func buildTextMatcher(pattern string) textMatcher {
	return messagefilter.BuildTextMatcher(pattern)
}

func buildValueMatcher(pattern string, mode string) (valueMatcher, error) {
	return messagefilter.BuildValueMatcher(pattern, mode)
}

// newSearchSession creates and starts a Pulsar reader-backed search session.
func newSearchSession(
	appCtx context.Context,
	sessionID string,
	serviceURL string,
	authToken string,
	req SearchRequest,
	codec *schema.Codec,
	schemaPath string,
	onDecodeMiss func(reason string),
	emit EmitFunc,
) (*SearchSession, error) {
	timeWindow, err := newPublishTimeWindow(req)
	if err != nil {
		return nil, err
	}

	keyMatcher := buildTextMatcher(req.KeyPattern)
	valueMatcher, err := buildValueMatcher(req.ValuePattern, req.ValueMode)
	if err != nil {
		return nil, err
	}

	client, err := pulsarconn.NewClient(pulsarconn.Config{ServiceURL: serviceURL, AuthToken: authToken})
	if err != nil {
		return nil, fmt.Errorf("search %s: %w", sessionID, err)
	}
	reader, err := client.CreateReader(pulsar.ReaderOptions{
		Topic:                   req.Topic,
		StartMessageID:          pulsar.EarliestMessageID(),
		StartMessageIDInclusive: true,
	})
	if err != nil {
		client.Close()
		return nil, fmt.Errorf("search %s: create Pulsar reader: %w", sessionID, err)
	}
	if timeWindow.hasFrom {
		if err := reader.SeekByTime(timeWindow.from); err != nil {
			reader.Close()
			client.Close()
			return nil, fmt.Errorf("search %s: seek by publish time: %w", sessionID, err)
		}
	}

	sessCtx, cancel := context.WithCancel(appCtx)
	s := &SearchSession{
		id:     sessionID,
		client: client,
		reader: reader,
		cancel: cancel,
	}

	decode := buildDecode(codec, schemaPath, req.DecodeOptions, onDecodeMiss)
	go s.scanLoop(sessCtx, req, timeWindow, keyMatcher, valueMatcher, decode, emit)
	return s, nil
}

func buildDecode(codec *schema.Codec, schemaPath string, decodeOptions *schema.DecodeOptions, onMiss func(reason string)) func([]byte) decodedPayload {
	if codec == nil || schemaPath == "" {
		return func(raw []byte) decodedPayload {
			return decodedPayload{display: safeString(raw)}
		}
	}
	options := schema.DefaultDecodeOptions()
	if decodeOptions != nil {
		options = *decodeOptions
	}
	warned := false
	return func(raw []byte) decodedPayload {
		if display, detail, notice, ok, err := codec.DecodeValueWithOptions(schemaPath, raw, options); err != nil {
			if !warned {
				if schema.IsDecodeMiss(err) {
					if onMiss != nil {
						onMiss(err.Error())
					}
				} else {
					slog.Warn("avro decode disabled for schema", "path", schemaPath, "err", err)
				}
				warned = true
			}
			return decodedPayload{
				display:     safeString(raw),
				decodeError: err.Error(),
			}
		} else if ok {
			return decodedPayload{
				display:      display,
				detail:       detail,
				decodeNotice: notice,
				decodeError:  "",
			}
		}
		return decodedPayload{display: safeString(raw)}
	}
}

func (s *SearchSession) scanLoop(
	ctx context.Context,
	req SearchRequest,
	timeWindow publishTimeWindow,
	keyMatch textMatcher,
	valueMatch valueMatcher,
	decode func([]byte) decodedPayload,
	emit EmitFunc,
) {
	defer s.client.Close()
	defer s.reader.Close()

	var scanned int64
	var matched int

	matchPrefix := "search:match:" + s.id
	progressPrefix := "search:progress:" + s.id
	totalEst := req.MaxScan

	emitProgress := func(done bool, errStr string) {
		emit(progressPrefix, SearchProgress{
			Scanned:  scanned,
			TotalEst: totalEst,
			Matched:  matched,
			Done:     done,
			Error:    errStr,
		})
	}

	for {
		if ctx.Err() != nil {
			emitProgress(true, "")
			return
		}
		if req.MaxScan > 0 && scanned >= req.MaxScan {
			emitProgress(true, "")
			return
		}
		if req.MaxResults > 0 && matched >= req.MaxResults {
			emitProgress(true, "")
			return
		}
		if !s.reader.HasNext() {
			emitProgress(true, "")
			return
		}

		msg, err := s.reader.Next(ctx)
		if ctx.Err() != nil {
			emitProgress(true, "")
			return
		}
		if err != nil {
			slog.Warn("search read error", "session", s.id, "topic", req.Topic, "err", err)
			emitProgress(true, err.Error())
			return
		}

		scanned++
		publishTime := msg.PublishTime()
		if timeWindow.beforeFrom(publishTime) {
			continue
		}
		if timeWindow.afterTo(publishTime) {
			emitProgress(true, "")
			return
		}

		rawKey := msg.Key()
		rawValue := safeString(msg.Payload())
		decodedValue := decode(msg.Payload())
		displayValue := decodedValue.display
		matchValue := displayValue

		keyMatched := keyMatch == nil || keyMatch(rawKey)
		valueMatched := true
		if valueMatch != nil {
			valueMatched, matchValue = valueMatch(rawValue, displayValue)
		}

		if keyMatched && valueMatched {
			matched++
			emit(matchPrefix, SearchMatch{
				Topic:            msg.Topic(),
				Partition:        pulsarPartition(msg.ID()),
				LedgerID:         msg.ID().LedgerID(),
				EntryID:          msg.ID().EntryID(),
				BatchIdx:         msg.ID().BatchIdx(),
				Key:              rawKey,
				Value:            matchValue,
				DetailValue:      matchDetailValue(matchValue, displayValue, decodedValue.detail),
				AvroDecodeError:  decodedValue.decodeError,
				AvroDecodeNotice: decodedValue.decodeNotice,
				Timestamp:        publishTime,
				Headers:          convertProperties(msg.Properties()),
			})
		}

		if scanned%progressInterval == 0 {
			emitProgress(false, "")
		}
	}
}

func matchDetailValue(matchValue string, displayValue string, detailValue string) string {
	base := detailValue
	if base == "" {
		base = displayValue
	}
	if base == matchValue {
		return ""
	}
	return base
}

// safeString converts a byte slice to string. Uses base64 if the bytes
// are not valid UTF-8.
func safeString(b []byte) string {
	if len(b) == 0 {
		return ""
	}
	if utf8.Valid(b) {
		return string(b)
	}
	return base64.StdEncoding.EncodeToString(b)
}

func pulsarPartition(id pulsar.MessageID) int32 {
	partition := id.PartitionIdx()
	if partition < 0 {
		return 0
	}
	return partition
}

func convertProperties(properties map[string]string) []Header {
	headers := make([]Header, 0, len(properties))
	for key, value := range properties {
		headers = append(headers, Header{Key: key, Value: value})
	}
	sort.Slice(headers, func(i, j int) bool {
		return headers[i].Key < headers[j].Key
	})
	return headers
}
