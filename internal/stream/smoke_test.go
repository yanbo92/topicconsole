package stream

import (
	"context"
	"fmt"
	"os"
	"testing"
	"time"

	"github.com/apache/pulsar-client-go/pulsar"
	"pulsardesk/internal/broker"
	"pulsardesk/internal/profile"
	"pulsardesk/internal/pulsaradmin"
	"pulsardesk/internal/pulsarconn"
	"pulsardesk/internal/pulsarproduce"
)

func TestLocalPulsarObserverSmoke(t *testing.T) {
	if os.Getenv("PULSARDESK_PULSAR_INTEGRATION") != "1" {
		t.Skip("set PULSARDESK_PULSAR_INTEGRATION=1 to run local Pulsar observer integration test")
	}

	serviceURL := os.Getenv("PULSARDESK_PULSAR_URL")
	if serviceURL == "" {
		serviceURL = pulsarconn.DefaultServiceURL
	}
	authToken := os.Getenv("PULSARDESK_PULSAR_TOKEN")

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	runID := time.Now().UnixNano()
	topicName := fmt.Sprintf("observer-smoke-%d", runID)
	topic := "persistent://codex/default/" + topicName
	payload := fmt.Sprintf("codex-pulsar-observer-%d", runID)

	admin := pulsaradmin.NewClientWithToken(os.Getenv("PULSARDESK_PULSAR_ADMIN_URL"), authToken)
	defer func() {
		if err := admin.DeleteTopic(context.Background(), "codex", "default", topicName); err != nil {
			t.Logf("delete topic %s: %v", topicName, err)
		}
	}()

	if err := pulsarproduce.ProduceMessage(ctx, serviceURL, authToken, broker.ProduceRequest{
		Topic: topic,
		Key:   "observer-key",
		Value: payload,
		Headers: []broker.ProduceHeader{
			{Key: "source", Value: "codex"},
		},
	}); err != nil {
		t.Fatalf("produce message: %v", err)
	}

	type emitted struct {
		eventName string
		message   PulsarMessage
	}
	events := make(chan emitted, 1)
	manager := NewManager(ctx, func(eventName string, data any) {
		msg, ok := data.(PulsarMessage)
		if !ok {
			t.Errorf("event data = %T, want PulsarMessage", data)
			return
		}
		events <- emitted{eventName: eventName, message: msg}
	})
	defer manager.StopAll()

	sessionID, err := manager.StartObserver(profile.Profile{
		ID: "local-pulsar",
		Pulsar: profile.PulsarConfig{
			ServiceURL: serviceURL,
		},
	}, authToken, topic, ObserverOpts{StartPosition: "earliest"})
	if err != nil {
		t.Fatalf("start observer: %v", err)
	}

	select {
	case event := <-events:
		if event.eventName != "stream:"+sessionID {
			t.Fatalf("eventName = %q, want stream:%s", event.eventName, sessionID)
		}
		if event.message.Topic != topic {
			t.Fatalf("topic = %q, want %q", event.message.Topic, topic)
		}
		if event.message.Key != "observer-key" {
			t.Fatalf("key = %q, want observer-key", event.message.Key)
		}
		if event.message.Value != payload {
			t.Fatalf("value = %q, want %q", event.message.Value, payload)
		}
		if len(event.message.Headers) != 1 || event.message.Headers[0].Key != "source" || event.message.Headers[0].Value != "codex" {
			t.Fatalf("headers = %#v", event.message.Headers)
		}
	case <-ctx.Done():
		t.Fatalf("wait for observer event: %v", ctx.Err())
	}
}

func TestLocalPulsarConsumerSmoke(t *testing.T) {
	if os.Getenv("PULSARDESK_PULSAR_INTEGRATION") != "1" {
		t.Skip("set PULSARDESK_PULSAR_INTEGRATION=1 to run local Pulsar consumer integration test")
	}

	serviceURL := os.Getenv("PULSARDESK_PULSAR_URL")
	if serviceURL == "" {
		serviceURL = pulsarconn.DefaultServiceURL
	}
	authToken := os.Getenv("PULSARDESK_PULSAR_TOKEN")

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	runID := time.Now().UnixNano()
	topicName := fmt.Sprintf("consumer-smoke-%d", runID)
	topic := "persistent://codex/default/" + topicName
	subscription := fmt.Sprintf("codex-sub-%d", runID)
	payload := fmt.Sprintf("codex-pulsar-consumer-%d", runID)

	admin := pulsaradmin.NewClientWithToken(os.Getenv("PULSARDESK_PULSAR_ADMIN_URL"), authToken)
	defer func() {
		if err := admin.DeleteTopic(context.Background(), "codex", "default", topicName); err != nil {
			t.Logf("delete topic %s: %v", topicName, err)
		}
	}()

	if err := pulsarproduce.ProduceMessage(ctx, serviceURL, authToken, broker.ProduceRequest{
		Topic: topic,
		Key:   "consumer-key",
		Value: payload,
	}); err != nil {
		t.Fatalf("produce message: %v", err)
	}

	type emitted struct {
		eventName string
		message   PulsarMessage
	}
	events := make(chan emitted, 1)
	manager := NewManager(ctx, func(eventName string, data any) {
		msg, ok := data.(PulsarMessage)
		if !ok {
			t.Errorf("event data = %T, want PulsarMessage", data)
			return
		}
		events <- emitted{eventName: eventName, message: msg}
	})
	defer manager.StopAll()

	sessionID, err := manager.StartConsumer(profile.Profile{
		ID: "local-pulsar",
		Pulsar: profile.PulsarConfig{
			ServiceURL: serviceURL,
		},
	}, authToken, topic, ConsumerOpts{SubscriptionName: subscription, StartPosition: "earliest"})
	if err != nil {
		t.Fatalf("start consumer: %v", err)
	}

	select {
	case event := <-events:
		if event.eventName != "stream:"+sessionID {
			t.Fatalf("eventName = %q, want stream:%s", event.eventName, sessionID)
		}
		if event.message.Value != payload {
			t.Fatalf("value = %q, want %q", event.message.Value, payload)
		}
	case <-ctx.Done():
		t.Fatalf("wait for consumer event: %v", ctx.Err())
	}

	if err := manager.CommitSession(ctx, sessionID); err != nil {
		t.Fatalf("commit session: %v", err)
	}
	manager.StopAll()

	client, err := pulsarconn.NewClient(pulsarconn.Config{ServiceURL: serviceURL, AuthToken: authToken})
	if err != nil {
		t.Fatalf("create Pulsar client: %v", err)
	}
	defer client.Close()

	consumer, err := client.Subscribe(pulsar.ConsumerOptions{
		Topic:                       topic,
		SubscriptionName:            subscription,
		Type:                        pulsar.Shared,
		SubscriptionInitialPosition: pulsar.SubscriptionPositionEarliest,
	})
	if err != nil {
		t.Fatalf("subscribe after commit: %v", err)
	}
	defer consumer.Close()

	receiveCtx, receiveCancel := context.WithTimeout(context.Background(), 1500*time.Millisecond)
	defer receiveCancel()
	if msg, err := consumer.Receive(receiveCtx); err == nil {
		t.Fatalf("received acked message again: id=%s payload=%q", msg.ID(), string(msg.Payload()))
	}
}
