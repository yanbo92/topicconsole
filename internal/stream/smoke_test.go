package stream

import (
	"context"
	"fmt"
	"os"
	"testing"
	"time"

	"kafkalet/internal/broker"
	"kafkalet/internal/profile"
	"kafkalet/internal/pulsaradmin"
	"kafkalet/internal/pulsarconn"
	"kafkalet/internal/pulsarproduce"
)

func TestLocalPulsarObserverSmoke(t *testing.T) {
	if os.Getenv("KAFKALET_PULSAR_INTEGRATION") != "1" {
		t.Skip("set KAFKALET_PULSAR_INTEGRATION=1 to run local Pulsar observer integration test")
	}

	serviceURL := os.Getenv("KAFKALET_PULSAR_URL")
	if serviceURL == "" {
		serviceURL = pulsarconn.DefaultServiceURL
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	runID := time.Now().UnixNano()
	topicName := fmt.Sprintf("observer-smoke-%d", runID)
	topic := "persistent://codex/default/" + topicName
	payload := fmt.Sprintf("codex-pulsar-observer-%d", runID)

	admin := pulsaradmin.NewClient(os.Getenv("KAFKALET_PULSAR_ADMIN_URL"))
	defer func() {
		if err := admin.DeleteTopic(context.Background(), "codex", "default", topicName); err != nil {
			t.Logf("delete topic %s: %v", topicName, err)
		}
	}()

	if err := pulsarproduce.ProduceMessage(ctx, serviceURL, broker.ProduceRequest{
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
		message   KafkaMessage
	}
	events := make(chan emitted, 1)
	manager := NewManager(ctx, func(eventName string, data any) {
		msg, ok := data.(KafkaMessage)
		if !ok {
			t.Errorf("event data = %T, want KafkaMessage", data)
			return
		}
		events <- emitted{eventName: eventName, message: msg}
	})
	defer manager.StopAll()

	sessionID, err := manager.StartObserver(profile.Broker{
		ID: "local-pulsar",
		Pulsar: profile.PulsarConfig{
			ServiceURL: serviceURL,
		},
	}, "", topic, ObserverOpts{StartOffset: "earliest"})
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
