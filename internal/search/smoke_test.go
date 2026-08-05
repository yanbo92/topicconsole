package search

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/hamba/avro/v2"
	"github.com/yanbo92/topicconsole/internal/broker"
	"github.com/yanbo92/topicconsole/internal/profile"
	"github.com/yanbo92/topicconsole/internal/pulsaradmin"
	"github.com/yanbo92/topicconsole/internal/pulsarconn"
	"github.com/yanbo92/topicconsole/internal/pulsarproduce"
	pdschema "github.com/yanbo92/topicconsole/internal/schema"
)

const searchSmokeAvroSchema = `{
  "type": "record",
  "name": "Message",
  "fields": [
    {"name": "id", "type": "long"},
    {"name": "body", "type": "string"}
  ]
}`

func TestLocalPulsarSearchSmoke(t *testing.T) {
	if os.Getenv("TOPICCONSOLE_PULSAR_INTEGRATION") != "1" {
		t.Skip("set TOPICCONSOLE_PULSAR_INTEGRATION=1 to run local Pulsar search integration test")
	}

	serviceURL := os.Getenv("TOPICCONSOLE_PULSAR_URL")
	if serviceURL == "" {
		serviceURL = pulsarconn.DefaultServiceURL
	}
	authToken := os.Getenv("TOPICCONSOLE_PULSAR_TOKEN")

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	runID := time.Now().UnixNano()
	topicName := fmt.Sprintf("search-smoke-%d", runID)
	topic := "persistent://codex/default/" + topicName
	target := fmt.Sprintf("codex-pulsar-search-target-%d", runID)

	admin := pulsaradmin.NewClientWithToken(os.Getenv("TOPICCONSOLE_PULSAR_ADMIN_URL"), authToken)
	defer func() {
		if err := admin.DeleteTopic(context.Background(), "codex", "default", topicName); err != nil {
			t.Logf("delete topic %s: %v", topicName, err)
		}
	}()

	if err := pulsarproduce.ProduceMessage(ctx, serviceURL, authToken, broker.ProduceRequest{
		Topic: topic,
		Key:   "search-key",
		Value: "ignore-before",
	}); err != nil {
		t.Fatalf("produce ignore-before: %v", err)
	}

	time.Sleep(50 * time.Millisecond)
	from := time.Now().Add(-10 * time.Millisecond).UnixMilli()
	if err := pulsarproduce.ProduceMessage(ctx, serviceURL, authToken, broker.ProduceRequest{
		Topic: topic,
		Key:   "search-key",
		Value: target,
	}); err != nil {
		t.Fatalf("produce target: %v", err)
	}
	to := time.Now().UnixMilli()

	time.Sleep(50 * time.Millisecond)
	if err := pulsarproduce.ProduceMessage(ctx, serviceURL, authToken, broker.ProduceRequest{
		Topic: topic,
		Key:   "search-key",
		Value: "ignore-after",
	}); err != nil {
		t.Fatalf("produce ignore-after: %v", err)
	}

	matches := make(chan SearchMatch, 1)
	done := make(chan SearchProgress, 1)
	manager := NewManager(ctx, func(eventName string, data any) {
		switch v := data.(type) {
		case SearchMatch:
			matches <- v
		case SearchProgress:
			if v.Done {
				done <- v
			}
		}
	})
	defer manager.StopAll()

	b := profile.Profile{
		ID: "search-smoke",
		Pulsar: profile.PulsarConfig{
			ServiceURL: serviceURL,
			AdminURL:   os.Getenv("TOPICCONSOLE_PULSAR_ADMIN_URL"),
		},
	}
	sessionID, err := manager.StartSearch(b, authToken, SearchRequest{
		Topic:         topic,
		TimestampFrom: &from,
		TimestampTo:   &to,
		MaxResults:    10,
		MaxScan:       10,
	}, nil, "", nil)
	if err != nil {
		t.Fatalf("start search: %v", err)
	}
	defer manager.Stop(sessionID)

	select {
	case match := <-matches:
		if match.Value != target {
			t.Fatalf("match value = %q, want %q", match.Value, target)
		}
	case <-ctx.Done():
		t.Fatal("timed out waiting for search match")
	}

	select {
	case progress := <-done:
		if progress.Matched != 1 {
			t.Fatalf("progress matched = %d, want 1", progress.Matched)
		}
	case <-ctx.Done():
		t.Fatal("timed out waiting for search completion")
	}
}

func TestLocalPulsarSearchAvroDecodeSmoke(t *testing.T) {
	if os.Getenv("TOPICCONSOLE_PULSAR_INTEGRATION") != "1" {
		t.Skip("set TOPICCONSOLE_PULSAR_INTEGRATION=1 to run local Pulsar search integration test")
	}

	serviceURL := os.Getenv("TOPICCONSOLE_PULSAR_URL")
	if serviceURL == "" {
		serviceURL = pulsarconn.DefaultServiceURL
	}
	authToken := os.Getenv("TOPICCONSOLE_PULSAR_TOKEN")

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	runID := time.Now().UnixNano()
	topicName := fmt.Sprintf("search-avro-smoke-%d", runID)
	topic := "persistent://codex/default/" + topicName
	schemaPath := writeSearchSmokeAvroSchema(t)
	payload := encodeSearchSmokeAvroPayload(t, map[string]any{"id": int64(202), "body": "decoded-search"})

	admin := pulsaradmin.NewClientWithToken(os.Getenv("TOPICCONSOLE_PULSAR_ADMIN_URL"), authToken)
	defer func() {
		if err := admin.DeleteTopic(context.Background(), "codex", "default", topicName); err != nil {
			t.Logf("delete topic %s: %v", topicName, err)
		}
	}()

	if err := pulsarproduce.ProduceMessage(ctx, serviceURL, authToken, broker.ProduceRequest{
		Topic: topic,
		Key:   "search-avro-key",
		Value: string(payload),
	}); err != nil {
		t.Fatalf("produce avro message: %v", err)
	}

	matches := make(chan SearchMatch, 1)
	manager := NewManager(ctx, func(eventName string, data any) {
		if match, ok := data.(SearchMatch); ok {
			matches <- match
		}
	})
	defer manager.StopAll()

	b := profile.Profile{
		ID: "search-avro-smoke",
		Pulsar: profile.PulsarConfig{
			ServiceURL: serviceURL,
			AdminURL:   os.Getenv("TOPICCONSOLE_PULSAR_ADMIN_URL"),
		},
	}
	sessionID, err := manager.StartSearch(b, authToken, SearchRequest{
		Topic:        topic,
		ValuePattern: "decoded-search",
		MaxResults:   10,
		MaxScan:      10,
	}, pdschema.NewCodec(), schemaPath, nil)
	if err != nil {
		t.Fatalf("start search: %v", err)
	}
	defer manager.Stop(sessionID)

	select {
	case match := <-matches:
		if match.Value != `{"body":"decoded-search","id":202}` {
			t.Fatalf("match value = %q, want decoded avro JSON", match.Value)
		}
	case <-ctx.Done():
		t.Fatal("timed out waiting for search match")
	}
}

func TestLocalPulsarSearchJSONValueModesSmoke(t *testing.T) {
	if os.Getenv("TOPICCONSOLE_PULSAR_INTEGRATION") != "1" {
		t.Skip("set TOPICCONSOLE_PULSAR_INTEGRATION=1 to run local Pulsar search integration test")
	}

	serviceURL := os.Getenv("TOPICCONSOLE_PULSAR_URL")
	if serviceURL == "" {
		serviceURL = pulsarconn.DefaultServiceURL
	}
	authToken := os.Getenv("TOPICCONSOLE_PULSAR_TOKEN")

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	runID := time.Now().UnixNano()
	topicName := fmt.Sprintf("search-json-smoke-%d", runID)
	topic := "persistent://codex/default/" + topicName
	target := fmt.Sprintf("json-filter-target-%d", runID)

	admin := pulsaradmin.NewClientWithToken(os.Getenv("TOPICCONSOLE_PULSAR_ADMIN_URL"), authToken)
	defer func() {
		if err := admin.DeleteTopic(context.Background(), "codex", "default", topicName); err != nil {
			t.Logf("delete topic %s: %v", topicName, err)
		}
	}()

	values := []string{
		`{"other":{"trace":"miss"}}`,
		fmt.Sprintf(`{"needle":{"trace":%q},"kind":"target"}`, target),
		`plain text payload`,
	}
	for i, value := range values {
		if err := pulsarproduce.ProduceMessage(ctx, serviceURL, authToken, broker.ProduceRequest{
			Topic: topic,
			Key:   fmt.Sprintf("json-key-%d", i),
			Value: value,
		}); err != nil {
			t.Fatalf("produce json message %d: %v", i, err)
		}
	}

	b := profile.Profile{
		ID: "search-json-smoke",
		Pulsar: profile.PulsarConfig{
			ServiceURL: serviceURL,
			AdminURL:   os.Getenv("TOPICCONSOLE_PULSAR_ADMIN_URL"),
		},
	}

	for _, tc := range []struct {
		name    string
		mode    string
		pattern string
	}{
		{name: "jsonpath", mode: "jsonpath", pattern: "$.needle.trace"},
		{name: "jmespath", mode: "jmespath", pattern: "needle.trace"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			matches := make(chan SearchMatch, 1)
			done := make(chan SearchProgress, 1)
			manager := NewManager(ctx, func(eventName string, data any) {
				switch v := data.(type) {
				case SearchMatch:
					matches <- v
				case SearchProgress:
					if v.Done {
						done <- v
					}
				}
			})
			defer manager.StopAll()

			sessionID, err := manager.StartSearch(b, authToken, SearchRequest{
				Topic:        topic,
				ValuePattern: tc.pattern,
				ValueMode:    tc.mode,
				MaxResults:   10,
				MaxScan:      10,
			}, nil, "", nil)
			if err != nil {
				t.Fatalf("start search: %v", err)
			}
			defer manager.Stop(sessionID)

			select {
			case match := <-matches:
				if match.Value != target {
					t.Fatalf("match value = %q, want %q", match.Value, target)
				}
			case <-ctx.Done():
				t.Fatal("timed out waiting for search match")
			}

			select {
			case progress := <-done:
				if progress.Matched != 1 {
					t.Fatalf("progress matched = %d, want 1", progress.Matched)
				}
			case <-ctx.Done():
				t.Fatal("timed out waiting for search completion")
			}
		})
	}
}

func writeSearchSmokeAvroSchema(t *testing.T) string {
	t.Helper()
	path := filepath.Join(t.TempDir(), "message.avsc")
	if err := os.WriteFile(path, []byte(searchSmokeAvroSchema), 0o600); err != nil {
		t.Fatalf("write schema: %v", err)
	}
	return path
}

func encodeSearchSmokeAvroPayload(t *testing.T, value map[string]any) []byte {
	t.Helper()
	s, err := avro.Parse(searchSmokeAvroSchema)
	if err != nil {
		t.Fatalf("parse schema: %v", err)
	}
	payload, err := avro.Marshal(s, value)
	if err != nil {
		t.Fatalf("marshal avro: %v", err)
	}
	return payload
}
