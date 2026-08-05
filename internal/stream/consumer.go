package stream

import (
	"context"
	"fmt"
	"log/slog"
	"sync"
	"time"

	"github.com/apache/pulsar-client-go/pulsar"
	"github.com/yanbo92/topicconsole/internal/pulsarconn"
)

// ConsumerSession joins a Pulsar subscription and tracks messages pending ack.
// Messages are acknowledged only when the user explicitly commits the session.
type ConsumerSession struct {
	id           string
	subscription string
	client       pulsar.Client
	consumer     pulsar.Consumer
	cancel       context.CancelFunc
	mu           sync.Mutex
	pending      []pulsar.MessageID
	pendingSlots chan struct{}
}

func (s *ConsumerSession) ID() string { return s.id }

func (s *ConsumerSession) Stop() { s.cancel() }

// Commit acknowledges all received-but-not-yet-acknowledged messages.
// Called on explicit user action ("Commit" button in the UI).
func (s *ConsumerSession) Commit(ctx context.Context) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	pendingCount := len(s.pending)
	if pendingCount == 0 {
		return nil
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	if err := s.consumer.AckIDList(s.pending); err != nil {
		return err
	}
	s.pending = nil
	for i := 0; i < pendingCount; i++ {
		<-s.pendingSlots
	}
	return nil
}

// newConsumer creates a ConsumerSession and starts the receive goroutine.
// decode converts raw record value bytes to a display string (e.g. Avro → JSON).
func newConsumer(
	appCtx context.Context,
	sessionID string,
	serviceURL string,
	authToken string,
	topic string,
	subscription string,
	startPosition string,
	startTime *time.Time,
	receiverQueueSize int,
	decode func([]byte) decodedPayload,
	emit func(PulsarMessage),
) (*ConsumerSession, error) {
	client, err := pulsarconn.NewClient(pulsarconn.Config{ServiceURL: serviceURL, AuthToken: authToken})
	if err != nil {
		return nil, fmt.Errorf("consumer %s: %w", sessionID, err)
	}

	initialPosition := pulsar.SubscriptionPositionLatest
	if startPosition == "earliest" {
		initialPosition = pulsar.SubscriptionPositionEarliest
	}

	consumer, err := client.Subscribe(pulsar.ConsumerOptions{
		Topic:                       topic,
		SubscriptionName:            subscription,
		Type:                        pulsar.Shared,
		SubscriptionInitialPosition: initialPosition,
		ReceiverQueueSize:           receiverQueueSize,
	})
	if err != nil {
		client.Close()
		return nil, fmt.Errorf("consumer %s: subscribe: %w", sessionID, err)
	}
	if startTime != nil {
		if err := consumer.SeekByTime(*startTime); err != nil {
			consumer.Close()
			client.Close()
			return nil, fmt.Errorf("consumer %s: seek by publish time: %w", sessionID, err)
		}
	}

	sessCtx, cancel := context.WithCancel(appCtx)
	s := &ConsumerSession{
		id:           sessionID,
		subscription: subscription,
		client:       client,
		consumer:     consumer,
		cancel:       cancel,
		pendingSlots: make(chan struct{}, receiverQueueSize),
	}

	go s.pollLoop(sessCtx, decode, emit)
	return s, nil
}

func (s *ConsumerSession) pollLoop(ctx context.Context, decode func([]byte) decodedPayload, emit func(PulsarMessage)) {
	defer s.client.Close()
	defer s.consumer.Close()

	for {
		select {
		case s.pendingSlots <- struct{}{}:
		case <-ctx.Done():
			return
		}

		msg, err := s.consumer.Receive(ctx)
		if ctx.Err() != nil {
			<-s.pendingSlots
			return
		}
		if err != nil {
			<-s.pendingSlots
			slog.Warn("consumer receive error", "subscription", s.subscription, "err", err)
			continue
		}

		s.mu.Lock()
		s.pending = append(s.pending, msg.ID())
		s.mu.Unlock()
		value := decode(msg.Payload())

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
