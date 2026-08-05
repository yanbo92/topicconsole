package main

import (
	"bytes"
	"context"
	"fmt"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/apache/pulsar-client-go/pulsar"
	"github.com/yanbo92/topicconsole/internal/broker"
	"github.com/yanbo92/topicconsole/internal/profile"
	"github.com/yanbo92/topicconsole/internal/pulsaradmin"
	"github.com/yanbo92/topicconsole/internal/pulsarconn"
	"github.com/yanbo92/topicconsole/internal/schema"
)

const appProduceSmokeAvroSchema = `{
  "type": "record",
  "name": "Message",
  "fields": [
    {"name": "id", "type": "long"},
    {"name": "body", "type": "string"}
  ]
}`

func TestLocalPulsarAppAvroProduceSmoke(t *testing.T) {
	if os.Getenv("TOPICCONSOLE_PULSAR_INTEGRATION") != "1" {
		t.Skip("set TOPICCONSOLE_PULSAR_INTEGRATION=1 to run local Pulsar app Avro produce integration test")
	}

	serviceURL := os.Getenv("TOPICCONSOLE_PULSAR_URL")
	if serviceURL == "" {
		serviceURL = pulsarconn.DefaultServiceURL
	}
	authToken := os.Getenv("TOPICCONSOLE_PULSAR_TOKEN")
	adminURL := os.Getenv("TOPICCONSOLE_PULSAR_ADMIN_URL")
	if adminURL == "" {
		adminURL = "http://localhost:18081"
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	runID := time.Now().UnixNano()
	topicName := fmt.Sprintf("app-avro-produce-%d", runID)
	topic := "persistent://codex/default/" + topicName
	schemaPath := filepath.Join(t.TempDir(), "message.avsc")
	if err := os.WriteFile(schemaPath, []byte(appProduceSmokeAvroSchema), 0o600); err != nil {
		t.Fatalf("write schema: %v", err)
	}

	admin := pulsaradmin.NewClientWithToken(adminURL, authToken)
	if err := admin.CreateTopic(ctx, "codex", "default", topicName); err != nil {
		t.Fatalf("create topic: %v", err)
	}
	defer func() {
		if err := admin.DeleteTopic(context.Background(), "codex", "default", topicName); err != nil {
			t.Logf("delete topic %s: %v", topicName, err)
		}
	}()

	root := t.TempDir()
	home := filepath.Join(root, "home")
	work := filepath.Join(root, "work")
	if err := os.MkdirAll(home, 0o755); err != nil {
		t.Fatalf("create home: %v", err)
	}
	if err := os.MkdirAll(work, 0o755); err != nil {
		t.Fatalf("create work: %v", err)
	}
	t.Setenv("HOME", home)
	t.Chdir(work)

	store, err := profile.NewStore()
	if err != nil {
		t.Fatalf("create profile store: %v", err)
	}
	if _, err := store.Create(profile.Profile{
		ID:   "app-avro-produce",
		Name: "Local Pulsar",
		Pulsar: profile.PulsarConfig{
			ServiceURL: serviceURL,
			AdminURL:   adminURL,
		},
		AvroSchemas: []profile.AvroSchemaMapping{
			{TopicPattern: "persistent://codex/default/" + topicName, SchemaPath: schemaPath},
		},
	}); err != nil {
		t.Fatalf("create profile: %v", err)
	}

	codec := schema.NewCodec()
	var resolvedEvent avroSchemaResolvedEvent
	var resolvedEventName string
	app := &App{
		ctx:          ctx,
		profileStore: store,
		avroCodec:    codec,
		emitEvent: func(name string, data any) {
			resolvedEventName = name
			resolvedEvent = data.(avroSchemaResolvedEvent)
		},
	}
	req := broker.ProduceRequest{
		Topic: topic,
		Key:   "app-avro-key",
		Value: `{"id":202,"body":"from-app"}`,
		Headers: []broker.ProduceHeader{
			{Key: "source", Value: "app-smoke"},
		},
	}
	if err := app.ProduceMessage("app-avro-produce", req); err != nil {
		t.Fatalf("App.ProduceMessage() error = %v", err)
	}
	if resolvedEventName != "app:avro-schema-resolved" {
		t.Fatalf("event name = %q, want schema resolution event", resolvedEventName)
	}
	if resolvedEvent.Action != "produce" || resolvedEvent.Topic != topic || resolvedEvent.SchemaPath != schemaPath {
		t.Fatalf("resolved event = %+v, want produce mapping for %s", resolvedEvent, topic)
	}

	expectedPayload, err := codec.EncodeJSON(schemaPath, req.Value)
	if err != nil {
		t.Fatalf("encode expected payload: %v", err)
	}
	client, err := pulsarconn.NewClient(pulsarconn.Config{ServiceURL: serviceURL, AuthToken: authToken})
	if err != nil {
		t.Fatalf("create Pulsar client: %v", err)
	}
	defer client.Close()

	reader, err := client.CreateReader(pulsar.ReaderOptions{
		Topic:                   topic,
		StartMessageID:          pulsar.EarliestMessageID(),
		StartMessageIDInclusive: true,
	})
	if err != nil {
		t.Fatalf("create reader: %v", err)
	}
	defer reader.Close()

	msg, err := reader.Next(ctx)
	if err != nil {
		t.Fatalf("read produced message: %v", err)
	}
	if !bytes.Equal(msg.Payload(), expectedPayload) {
		t.Fatalf("payload = %v, want Avro bytes %v", msg.Payload(), expectedPayload)
	}
	decoded, ok, err := codec.DecodeJSON(schemaPath, msg.Payload())
	if err != nil {
		t.Fatalf("decode produced payload: %v", err)
	}
	if !ok || decoded != `{"body":"from-app","id":202}` {
		t.Fatalf("decoded = %q (ok=%v), want mapped Avro JSON", decoded, ok)
	}
	if msg.Key() != req.Key {
		t.Fatalf("key = %q, want %q", msg.Key(), req.Key)
	}
	if got := msg.Properties()["source"]; got != "app-smoke" {
		t.Fatalf("source property = %q, want app-smoke", got)
	}
}
