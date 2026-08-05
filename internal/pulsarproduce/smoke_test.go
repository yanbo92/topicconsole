package pulsarproduce

import (
	"context"
	"fmt"
	"os"
	"testing"
	"time"

	"github.com/apache/pulsar-client-go/pulsar"
	"github.com/yanbo92/topicconsole/internal/broker"
	"github.com/yanbo92/topicconsole/internal/pulsaradmin"
	"github.com/yanbo92/topicconsole/internal/pulsarconn"
)

func TestLocalPulsarProduceSmoke(t *testing.T) {
	if os.Getenv("TOPICCONSOLE_PULSAR_INTEGRATION") != "1" {
		t.Skip("set TOPICCONSOLE_PULSAR_INTEGRATION=1 to run local Pulsar produce integration test")
	}

	serviceURL := os.Getenv("TOPICCONSOLE_PULSAR_URL")
	if serviceURL == "" {
		serviceURL = pulsarconn.DefaultServiceURL
	}
	authToken := os.Getenv("TOPICCONSOLE_PULSAR_TOKEN")

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	runID := time.Now().UnixNano()
	topicName := fmt.Sprintf("produce-smoke-%d", runID)
	topic := "persistent://codex/default/" + topicName
	payload := fmt.Sprintf("codex-pulsar-produce-%d", runID)

	admin := pulsaradmin.NewClientWithToken(os.Getenv("TOPICCONSOLE_PULSAR_ADMIN_URL"), authToken)
	defer func() {
		if err := admin.DeleteTopic(context.Background(), "codex", "default", topicName); err != nil {
			t.Logf("delete topic %s: %v", topicName, err)
		}
	}()

	if err := ProduceMessage(ctx, serviceURL, authToken, broker.ProduceRequest{
		Topic: topic,
		Key:   "smoke-key",
		Value: payload,
		Headers: []broker.ProduceHeader{
			{Key: "source", Value: "codex"},
		},
	}); err != nil {
		t.Fatalf("produce message: %v", err)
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
		t.Fatalf("read message: %v", err)
	}
	if got := string(msg.Payload()); got != payload {
		t.Fatalf("payload = %q, want %q", got, payload)
	}
	if got := msg.Key(); got != "smoke-key" {
		t.Fatalf("key = %q, want smoke-key", got)
	}
	if got := msg.Properties()["source"]; got != "codex" {
		t.Fatalf("source property = %q, want codex", got)
	}
}
