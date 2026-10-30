package stream

import (
	"context"
	"fmt"
	"net"
	"net/url"
	"os"
	"testing"
	"time"

	"github.com/apache/pulsar-client-go/pulsar"
	"github.com/yanbo92/topicconsole/internal/messagefilter"
	"github.com/yanbo92/topicconsole/internal/profile"
	"github.com/yanbo92/topicconsole/internal/pulsaradmin"
	"github.com/yanbo92/topicconsole/internal/pulsarconn"
)

// Opt-in only; require loopback endpoints so the fixture cannot write to a
// configured production cluster. The standard local harness seeds codex/default.
func TestLocalPulsarObserverBackendFiltering(t *testing.T) {
	if os.Getenv("TOPICCONSOLE_PULSAR_INTEGRATION") != "1" {
		t.Skip("set TOPICCONSOLE_PULSAR_INTEGRATION=1 with local Pulsar to run")
	}
	serviceURL := os.Getenv("TOPICCONSOLE_PULSAR_URL")
	if serviceURL == "" {
		serviceURL = "pulsar://127.0.0.1:6650"
	}
	adminURL := os.Getenv("TOPICCONSOLE_PULSAR_ADMIN_URL")
	if adminURL == "" {
		adminURL = "http://127.0.0.1:18081"
	}
	for _, endpoint := range []string{serviceURL, adminURL} {
		parsed, err := url.Parse(endpoint)
		if err != nil || (parsed.Hostname() != "localhost" && !net.ParseIP(parsed.Hostname()).IsLoopback()) {
			t.Fatal("filter integration requires loopback Pulsar endpoints")
		}
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	client, err := pulsarconn.NewClient(pulsarconn.Config{ServiceURL: serviceURL})
	if err != nil {
		t.Fatal(err)
	}
	defer client.Close()
	topicName := fmt.Sprintf("observer-filter-%d", time.Now().UnixNano())
	topic := "persistent://codex/default/" + topicName
	admin := pulsaradmin.NewClient(adminURL)
	defer func() {
		cleanupCtx, cleanupCancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cleanupCancel()
		if err := admin.DeleteTopic(cleanupCtx, "codex", "default", topicName); err != nil {
			t.Logf("delete isolated test topic: %v", err)
		}
	}()
	producer, err := client.CreateProducer(pulsar.ProducerOptions{Topic: topic, DisableBatching: true})
	if err != nil {
		t.Fatal(err)
	}
	defer producer.Close()
	send := func(key, payload string) {
		t.Helper()
		if _, err := producer.Send(ctx, &pulsar.ProducerMessage{Key: key, Payload: []byte(payload)}); err != nil {
			t.Fatal(err)
		}
	}
	// Derive time boundaries from the broker's own publish times, avoiding host
	// clock assumptions in the original-start/filter intersection assertion.
	send("order", `{"ready":"before"}`)
	reader, err := client.CreateReader(pulsar.ReaderOptions{Topic: topic, StartMessageID: pulsar.EarliestMessageID(), StartMessageIDInclusive: true})
	if err != nil {
		t.Fatal(err)
	}
	first, err := reader.Next(ctx)
	if err != nil {
		reader.Close()
		t.Fatal(err)
	}
	filterFrom := first.PublishTime().UnixMilli()
	var target pulsar.Message
	for {
		send("order", `{"ready":"after"}`)
		target, err = reader.Next(ctx)
		if err != nil {
			reader.Close()
			t.Fatal(err)
		}
		if target.PublishTime().UnixMilli() > filterFrom {
			break
		}
	}
	reader.Close()
	start := target.PublishTime()
	send("other", `{"ready":"wrong-key"}`)
	send("order", `{"missing":true}`)

	for _, tc := range []struct{ name, mode, pattern string }{
		{"contains", "contains", "after"},
		{"jsonpath", "jsonpath", "$.ready"},
		{"jmespath", "jmespath", "ready"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			events := make(chan PulsarMessage, 16)
			manager := NewManager(ctx, func(_ string, data any) { events <- data.(PulsarMessage) })
			defer manager.StopAll()
			id, err := manager.StartObserver(profile.Profile{ID: "isolated-local", Pulsar: profile.PulsarConfig{ServiceURL: serviceURL}}, "", topic, ObserverOpts{
				StartPosition: "timestamp", StartTime: &start, StartPaused: true,
				Filter: messagefilter.Filter{TimestampFrom: &filterFrom, KeyPattern: "order", ValuePattern: tc.pattern, ValueMode: tc.mode},
			})
			if err != nil {
				t.Fatal(err)
			}
			select {
			case <-events:
				t.Fatal("event before listener activation")
			default:
			}
			if err := manager.ActivateObserver(id); err != nil {
				t.Fatal(err)
			}
			select {
			case event := <-events:
				if event.Value != `{"ready":"after"}` || event.Timestamp.Before(start) {
					t.Fatalf("unexpected event: %+v", event)
				}
			case <-ctx.Done():
				t.Fatal(ctx.Err())
			}
			select {
			case event := <-events:
				t.Fatalf("nonmatch emitted: %+v", event)
			case <-time.After(250 * time.Millisecond):
			}
		})
	}
}
