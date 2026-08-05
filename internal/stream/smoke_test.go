package stream

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/apache/pulsar-client-go/pulsar"
	"github.com/hamba/avro/v2"
	"github.com/yanbo92/topicconsole/internal/broker"
	"github.com/yanbo92/topicconsole/internal/profile"
	"github.com/yanbo92/topicconsole/internal/pulsaradmin"
	"github.com/yanbo92/topicconsole/internal/pulsarconn"
	"github.com/yanbo92/topicconsole/internal/pulsarproduce"
	pdschema "github.com/yanbo92/topicconsole/internal/schema"
)

const streamSmokeAvroSchema = `{
  "type": "record",
  "name": "Message",
  "fields": [
    {"name": "id", "type": "long"},
    {"name": "body", "type": "string"}
  ]
}`

func TestLocalPulsarObserverSmoke(t *testing.T) {
	if os.Getenv("TOPICCONSOLE_PULSAR_INTEGRATION") != "1" {
		t.Skip("set TOPICCONSOLE_PULSAR_INTEGRATION=1 to run local Pulsar observer integration test")
	}

	serviceURL := os.Getenv("TOPICCONSOLE_PULSAR_URL")
	if serviceURL == "" {
		serviceURL = pulsarconn.DefaultServiceURL
	}
	authToken := os.Getenv("TOPICCONSOLE_PULSAR_TOKEN")

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	runID := time.Now().UnixNano()
	topicName := fmt.Sprintf("observer-smoke-%d", runID)
	topic := "persistent://codex/default/" + topicName
	payload := fmt.Sprintf("codex-pulsar-observer-%d", runID)

	admin := pulsaradmin.NewClientWithToken(os.Getenv("TOPICCONSOLE_PULSAR_ADMIN_URL"), authToken)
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

func TestLocalPulsarObserverAvroDecodeSmoke(t *testing.T) {
	if os.Getenv("TOPICCONSOLE_PULSAR_INTEGRATION") != "1" {
		t.Skip("set TOPICCONSOLE_PULSAR_INTEGRATION=1 to run local Pulsar observer integration test")
	}

	serviceURL := os.Getenv("TOPICCONSOLE_PULSAR_URL")
	if serviceURL == "" {
		serviceURL = pulsarconn.DefaultServiceURL
	}
	authToken := os.Getenv("TOPICCONSOLE_PULSAR_TOKEN")

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	runID := time.Now().UnixNano()
	topicName := fmt.Sprintf("observer-avro-smoke-%d", runID)
	topic := "persistent://codex/default/" + topicName
	schemaPath := writeStreamSmokeAvroSchema(t)
	payload := encodeStreamSmokeAvroPayload(t, map[string]any{"id": int64(101), "body": "decoded"})

	admin := pulsaradmin.NewClientWithToken(os.Getenv("TOPICCONSOLE_PULSAR_ADMIN_URL"), authToken)
	defer func() {
		if err := admin.DeleteTopic(context.Background(), "codex", "default", topicName); err != nil {
			t.Logf("delete topic %s: %v", topicName, err)
		}
	}()

	if err := pulsarproduce.ProduceMessage(ctx, serviceURL, authToken, broker.ProduceRequest{
		Topic: topic,
		Key:   "observer-avro-key",
		Value: string(payload),
	}); err != nil {
		t.Fatalf("produce avro message: %v", err)
	}

	events := make(chan PulsarMessage, 1)
	manager := NewManager(ctx, func(eventName string, data any) {
		msg, ok := data.(PulsarMessage)
		if !ok {
			t.Errorf("event data = %T, want PulsarMessage", data)
			return
		}
		events <- msg
	})
	defer manager.StopAll()

	_, err := manager.StartObserver(profile.Profile{
		ID: "local-pulsar",
		Pulsar: profile.PulsarConfig{
			ServiceURL: serviceURL,
		},
	}, authToken, topic, ObserverOpts{
		StartPosition: "earliest",
		Codec:         pdschema.NewCodec(),
		SchemaPath:    schemaPath,
	})
	if err != nil {
		t.Fatalf("start observer: %v", err)
	}

	select {
	case msg := <-events:
		if msg.Value != `{"body":"decoded","id":101}` {
			t.Fatalf("value = %q, want decoded avro JSON", msg.Value)
		}
	case <-ctx.Done():
		t.Fatalf("wait for observer event: %v", ctx.Err())
	}
}

func TestLocalPulsarConsumerSmoke(t *testing.T) {
	if os.Getenv("TOPICCONSOLE_PULSAR_INTEGRATION") != "1" {
		t.Skip("set TOPICCONSOLE_PULSAR_INTEGRATION=1 to run local Pulsar consumer integration test")
	}

	serviceURL := os.Getenv("TOPICCONSOLE_PULSAR_URL")
	if serviceURL == "" {
		serviceURL = pulsarconn.DefaultServiceURL
	}
	authToken := os.Getenv("TOPICCONSOLE_PULSAR_TOKEN")

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	runID := time.Now().UnixNano()
	topicName := fmt.Sprintf("consumer-smoke-%d", runID)
	topic := "persistent://codex/default/" + topicName
	subscription := fmt.Sprintf("codex-sub-%d", runID)
	payload := fmt.Sprintf("codex-pulsar-consumer-%d", runID)

	admin := pulsaradmin.NewClientWithToken(os.Getenv("TOPICCONSOLE_PULSAR_ADMIN_URL"), authToken)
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

func writeStreamSmokeAvroSchema(t *testing.T) string {
	t.Helper()
	path := filepath.Join(t.TempDir(), "message.avsc")
	if err := os.WriteFile(path, []byte(streamSmokeAvroSchema), 0o600); err != nil {
		t.Fatalf("write schema: %v", err)
	}
	return path
}

func encodeStreamSmokeAvroPayload(t *testing.T, value map[string]any) []byte {
	t.Helper()
	s, err := avro.Parse(streamSmokeAvroSchema)
	if err != nil {
		t.Fatalf("parse schema: %v", err)
	}
	payload, err := avro.Marshal(s, value)
	if err != nil {
		t.Fatalf("marshal avro: %v", err)
	}
	return payload
}

func TestLocalPulsarTimestampStartSmoke(t *testing.T) {
	if os.Getenv("TOPICCONSOLE_PULSAR_INTEGRATION") != "1" {
		t.Skip("set TOPICCONSOLE_PULSAR_INTEGRATION=1 to run local Pulsar timestamp start integration test")
	}

	serviceURL := os.Getenv("TOPICCONSOLE_PULSAR_URL")
	if serviceURL == "" {
		serviceURL = pulsarconn.DefaultServiceURL
	}
	authToken := os.Getenv("TOPICCONSOLE_PULSAR_TOKEN")

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	runID := time.Now().UnixNano()
	topicName := fmt.Sprintf("timestamp-smoke-%d", runID)
	topic := "persistent://codex/default/" + topicName
	beforePayload := fmt.Sprintf("codex-pulsar-before-%d", runID)
	afterPayload := fmt.Sprintf("codex-pulsar-after-%d", runID)

	admin := pulsaradmin.NewClientWithToken(os.Getenv("TOPICCONSOLE_PULSAR_ADMIN_URL"), authToken)
	defer func() {
		if err := admin.DeleteTopic(context.Background(), "codex", "default", topicName); err != nil {
			t.Logf("delete topic %s: %v", topicName, err)
		}
	}()

	if err := pulsarproduce.ProduceMessage(ctx, serviceURL, authToken, broker.ProduceRequest{
		Topic: topic,
		Key:   "before-key",
		Value: beforePayload,
	}); err != nil {
		t.Fatalf("produce before message: %v", err)
	}
	cutoff := time.Now()
	time.Sleep(250 * time.Millisecond)
	if err := pulsarproduce.ProduceMessage(ctx, serviceURL, authToken, broker.ProduceRequest{
		Topic: topic,
		Key:   "after-key",
		Value: afterPayload,
	}); err != nil {
		t.Fatalf("produce after message: %v", err)
	}

	type emitted struct {
		eventName string
		message   PulsarMessage
	}
	observerEvents := make(chan emitted, 2)
	observerManager := NewManager(ctx, func(eventName string, data any) {
		msg, ok := data.(PulsarMessage)
		if !ok {
			t.Errorf("observer event data = %T, want PulsarMessage", data)
			return
		}
		observerEvents <- emitted{eventName: eventName, message: msg}
	})
	defer observerManager.StopAll()

	observerSessionID, err := observerManager.StartObserver(profile.Profile{
		ID: "local-pulsar",
		Pulsar: profile.PulsarConfig{
			ServiceURL: serviceURL,
		},
	}, authToken, topic, ObserverOpts{StartTime: &cutoff})
	if err != nil {
		t.Fatalf("start timestamp observer: %v", err)
	}

	select {
	case event := <-observerEvents:
		if event.eventName != "stream:"+observerSessionID {
			t.Fatalf("observer eventName = %q, want stream:%s", event.eventName, observerSessionID)
		}
		if event.message.Value == beforePayload {
			t.Fatalf("observer received message before cutoff: %q", event.message.Value)
		}
		if event.message.Value != afterPayload {
			t.Fatalf("observer value = %q, want %q", event.message.Value, afterPayload)
		}
	case <-ctx.Done():
		t.Fatalf("wait for timestamp observer event: %v", ctx.Err())
	}
	observerManager.StopAll()

	client, err := pulsarconn.NewClient(pulsarconn.Config{ServiceURL: serviceURL, AuthToken: authToken})
	if err != nil {
		t.Fatalf("create Pulsar client: %v", err)
	}
	subscription := fmt.Sprintf("timestamp-sub-%d", runID)
	existingConsumer, err := client.Subscribe(pulsar.ConsumerOptions{
		Topic:                       topic,
		SubscriptionName:            subscription,
		Type:                        pulsar.Shared,
		SubscriptionInitialPosition: pulsar.SubscriptionPositionEarliest,
	})
	if err != nil {
		client.Close()
		t.Fatalf("create existing subscription: %v", err)
	}
	existingConsumer.Close()
	client.Close()

	consumerEvents := make(chan emitted, 2)
	consumerManager := NewManager(ctx, func(eventName string, data any) {
		msg, ok := data.(PulsarMessage)
		if !ok {
			t.Errorf("consumer event data = %T, want PulsarMessage", data)
			return
		}
		consumerEvents <- emitted{eventName: eventName, message: msg}
	})
	defer consumerManager.StopAll()

	consumerSessionID, err := consumerManager.StartConsumer(profile.Profile{
		ID: "local-pulsar",
		Pulsar: profile.PulsarConfig{
			ServiceURL: serviceURL,
		},
	}, authToken, topic, ConsumerOpts{SubscriptionName: subscription, StartTime: &cutoff})
	if err != nil {
		t.Fatalf("start timestamp consumer: %v", err)
	}

	select {
	case event := <-consumerEvents:
		if event.eventName != "stream:"+consumerSessionID {
			t.Fatalf("consumer eventName = %q, want stream:%s", event.eventName, consumerSessionID)
		}
		if event.message.Value == beforePayload {
			t.Fatalf("consumer received message before cutoff: %q", event.message.Value)
		}
		if event.message.Value != afterPayload {
			t.Fatalf("consumer value = %q, want %q", event.message.Value, afterPayload)
		}
	case <-ctx.Done():
		t.Fatalf("wait for timestamp consumer event: %v", ctx.Err())
	}
}
