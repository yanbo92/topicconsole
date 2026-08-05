package pulsarconn

import (
	"context"
	"fmt"
	"os"
	"testing"
	"time"

	"github.com/apache/pulsar-client-go/pulsar"
)

func TestLocalPulsarSmoke(t *testing.T) {
	if os.Getenv("TOPICCONSOLE_PULSAR_INTEGRATION") != "1" {
		t.Skip("set TOPICCONSOLE_PULSAR_INTEGRATION=1 to run local Pulsar integration test")
	}

	serviceURL := os.Getenv("TOPICCONSOLE_PULSAR_URL")
	if serviceURL == "" {
		serviceURL = DefaultServiceURL
	}
	authToken := os.Getenv("TOPICCONSOLE_PULSAR_TOKEN")

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	client, err := NewClient(Config{ServiceURL: serviceURL, AuthToken: authToken})
	if err != nil {
		t.Fatalf("create Pulsar client: %v", err)
	}
	defer client.Close()

	runID := time.Now().UnixNano()
	topic := fmt.Sprintf("persistent://codex/default/go-smoke-%d", runID)
	payload := fmt.Sprintf("codex-go-pulsar-smoke-%d", runID)

	producer, err := client.CreateProducer(pulsar.ProducerOptions{
		Topic:           topic,
		DisableBatching: true,
	})
	if err != nil {
		t.Fatalf("create producer: %v", err)
	}
	defer producer.Close()

	if _, err := producer.Send(ctx, &pulsar.ProducerMessage{Payload: []byte(payload)}); err != nil {
		t.Fatalf("send message: %v", err)
	}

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
		t.Fatalf("payload mismatch: got %q want %q", got, payload)
	}
}

func TestLocalPulsarConnectionSmoke(t *testing.T) {
	if os.Getenv("TOPICCONSOLE_PULSAR_INTEGRATION") != "1" {
		t.Skip("set TOPICCONSOLE_PULSAR_INTEGRATION=1 to run local Pulsar integration test")
	}

	serviceURL := os.Getenv("TOPICCONSOLE_PULSAR_URL")
	if serviceURL == "" {
		serviceURL = DefaultServiceURL
	}
	authToken := os.Getenv("TOPICCONSOLE_PULSAR_TOKEN")

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	if err := TestConnection(ctx, Config{ServiceURL: serviceURL, AuthToken: authToken}); err != nil {
		t.Fatalf("test connection: %v", err)
	}
}
