package search

import (
	"context"
	"encoding/base64"
	"fmt"
	"log/slog"
	"regexp"
	"sort"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/apache/pulsar-client-go/pulsar"
	"pulsardesk/internal/pulsarconn"
	"pulsardesk/internal/schema"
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

// matcher checks whether a string matches the search pattern.
type matcher func(s string) bool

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

func buildMatcher(pattern string, useRegex bool) (matcher, error) {
	if pattern == "" {
		return nil, nil
	}
	if useRegex {
		re, err := regexp.Compile(pattern)
		if err != nil {
			return nil, fmt.Errorf("invalid regex %q: %w", pattern, err)
		}
		return re.MatchString, nil
	}
	lower := strings.ToLower(pattern)
	return func(s string) bool {
		return strings.Contains(strings.ToLower(s), lower)
	}, nil
}

// newSearchSession creates and starts a Pulsar reader-backed search session.
func newSearchSession(
	appCtx context.Context,
	sessionID string,
	serviceURL string,
	authToken string,
	req SearchRequest,
	reg *schema.Registry,
	emit EmitFunc,
) (*SearchSession, error) {
	timeWindow, err := newPublishTimeWindow(req)
	if err != nil {
		return nil, err
	}

	keyMatcher, err := buildMatcher(req.KeyPattern, req.UseRegex)
	if err != nil {
		return nil, err
	}
	valueMatcher, err := buildMatcher(req.ValuePattern, req.UseRegex)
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

	decode := buildDecode(reg)
	go s.scanLoop(sessCtx, req, timeWindow, keyMatcher, valueMatcher, decode, emit)
	return s, nil
}

func (s *SearchSession) scanLoop(
	ctx context.Context,
	req SearchRequest,
	timeWindow publishTimeWindow,
	keyMatch, valueMatch matcher,
	decode func([]byte) string,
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

		keyMatched := keyMatch == nil || keyMatch(rawKey)
		valueMatched := valueMatch == nil || valueMatch(rawValue)

		if keyMatched && valueMatched {
			displayValue := decode(msg.Payload())
			if valueMatch != nil && displayValue != rawValue {
				valueMatched = valueMatch(displayValue)
			}
			if keyMatched && valueMatched {
				matched++
				emit(matchPrefix, SearchMatch{
					Topic:     msg.Topic(),
					Partition: pulsarPartition(msg.ID()),
					LedgerID:  msg.ID().LedgerID(),
					EntryID:   msg.ID().EntryID(),
					BatchIdx:  msg.ID().BatchIdx(),
					Key:       rawKey,
					Value:     displayValue,
					Timestamp: publishTime,
					Headers:   convertProperties(msg.Properties()),
				})
			}
		}

		if scanned%progressInterval == 0 {
			emitProgress(false, "")
		}
	}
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

// buildDecode returns a value-decode function backed by Schema Registry (if reg != nil).
func buildDecode(reg *schema.Registry) func([]byte) string {
	if reg == nil {
		return safeString
	}
	return func(raw []byte) string {
		decoded, ok, err := schema.TryDecodeAvro(reg, raw)
		if ok {
			if err != nil {
				return fmt.Sprintf("[avro decode error: %v]", err)
			}
			return decoded
		}
		return safeString(raw)
	}
}
