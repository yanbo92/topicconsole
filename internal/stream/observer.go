package stream

import (
	"context"
	"fmt"
	"log/slog"
	"sort"
	"sync"
	"time"

	"github.com/apache/pulsar-client-go/pulsar"
	"github.com/yanbo92/topicconsole/internal/messagefilter"
	"github.com/yanbo92/topicconsole/internal/pulsarconn"
)

// ObserverSession reads a Pulsar topic without creating a durable subscription.
// No offsets are committed; the broker has no record of this client reading.
type ObserverSession struct {
	id       string
	client   pulsar.Client
	reader   pulsar.Reader
	cancel   context.CancelFunc
	ready    chan struct{}
	activate sync.Once
}

func (s *ObserverSession) ID() string { return s.id }

func (s *ObserverSession) Stop() { s.cancel() }

func (s *ObserverSession) Activate() {
	s.activate.Do(func() { close(s.ready) })
}

func (s *ObserverSession) waitForActivation(ctx context.Context) bool {
	select {
	case <-ctx.Done():
		return false
	case <-s.ready:
		return ctx.Err() == nil
	}
}

// newObserver creates an ObserverSession and starts the reader goroutine.
// decode converts raw record value bytes to a display string (e.g. Avro → JSON).
// emit is called for each received message and must be goroutine-safe.
func newObserver(
	appCtx context.Context,
	sessionID string,
	serviceURL string,
	authToken string,
	topic string,
	startPosition string,
	startTime *time.Time,
	receiverQueueSize int,
	startPaused bool,
	matcher *messagefilter.Matcher,
	decode func([]byte) decodedPayload,
	emit func(PulsarMessage),
) (*ObserverSession, error) {
	client, err := pulsarconn.NewClient(pulsarconn.Config{ServiceURL: serviceURL, AuthToken: authToken})
	if err != nil {
		return nil, fmt.Errorf("observer %s: %w", sessionID, err)
	}

	startMessageID := pulsar.LatestMessageID()
	startInclusive := false
	if startTime != nil || startPosition == "earliest" {
		startMessageID = pulsar.EarliestMessageID()
		startInclusive = true
	}

	reader, err := client.CreateReader(pulsar.ReaderOptions{
		Topic:                   topic,
		StartMessageID:          startMessageID,
		StartMessageIDInclusive: startInclusive,
		ReceiverQueueSize:       receiverQueueSize,
	})
	if err != nil {
		client.Close()
		return nil, fmt.Errorf("observer %s: create Pulsar reader: %w", sessionID, err)
	}
	if startTime != nil {
		if err := reader.SeekByTime(*startTime); err != nil {
			reader.Close()
			client.Close()
			return nil, fmt.Errorf("observer %s: seek by publish time: %w", sessionID, err)
		}
	}

	sessCtx, cancel := context.WithCancel(appCtx)
	s := &ObserverSession{
		id:     sessionID,
		client: client,
		reader: reader,
		cancel: cancel,
		ready:  make(chan struct{}),
	}

	if !startPaused {
		s.Activate()
	}
	go s.pollLoop(sessCtx, matcher, decode, emit)
	return s, nil
}

func (s *ObserverSession) pollLoop(ctx context.Context, matcher *messagefilter.Matcher, decode func([]byte) decodedPayload, emit func(PulsarMessage)) {
	defer s.client.Close()
	defer s.reader.Close()

	if !s.waitForActivation(ctx) {
		return
	}

	for {
		msg, err := s.reader.Next(ctx)
		if ctx.Err() != nil {
			return
		}
		if err != nil {
			slog.Warn("observer read error", "err", err)
			continue
		}
		rawValue := safeString(msg.Payload())
		value := decode(msg.Payload())
		if !matcher.Match(messagefilter.Message{
			Partition:    pulsarPartition(msg.ID()),
			EntryID:      msg.ID().EntryID(),
			Timestamp:    msg.PublishTime(),
			Key:          msg.Key(),
			RawValue:     rawValue,
			DisplayValue: value.display,
		}) {
			continue
		}

		emit(PulsarMessage{
			Topic:            msg.Topic(),
			Partition:        pulsarPartition(msg.ID()),
			LedgerID:         msg.ID().LedgerID(),
			EntryID:          msg.ID().EntryID(),
			BatchIdx:         msg.ID().BatchIdx(),
			Key:              msg.Key(),
			Value:            value.display,
			DetailValue:      compactDetailValue(value.display, value.detail),
			AvroDecodeError:  value.decodeError,
			AvroDecodeNotice: value.decodeNotice,
			Timestamp:        msg.PublishTime(),
			Headers:          convertProperties(msg.Properties()),
		})
	}
}

func compactDetailValue(display string, detail string) string {
	if detail == "" || detail == display {
		return ""
	}
	return detail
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
