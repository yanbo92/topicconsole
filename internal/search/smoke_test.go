package search

import (
	"context"
	"fmt"
	"os"
	"testing"
	"time"

	"pulsardesk/internal/broker"
	"pulsardesk/internal/profile"
	"pulsardesk/internal/pulsaradmin"
	"pulsardesk/internal/pulsarconn"
	"pulsardesk/internal/pulsarproduce"
)

func TestLocalPulsarSearchSmoke(t *testing.T) {
	if os.Getenv("PULSARDESK_PULSAR_INTEGRATION") != "1" {
		t.Skip("set PULSARDESK_PULSAR_INTEGRATION=1 to run local Pulsar search integration test")
	}

	serviceURL := os.Getenv("PULSARDESK_PULSAR_URL")
	if serviceURL == "" {
		serviceURL = pulsarconn.DefaultServiceURL
	}
	authToken := os.Getenv("PULSARDESK_PULSAR_TOKEN")

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	runID := time.Now().UnixNano()
	topicName := fmt.Sprintf("search-smoke-%d", runID)
	topic := "persistent://codex/default/" + topicName
	target := fmt.Sprintf("codex-pulsar-search-target-%d", runID)

	admin := pulsaradmin.NewClientWithToken(os.Getenv("PULSARDESK_PULSAR_ADMIN_URL"), authToken)
	defer func() {
		if err := admin.DeleteTopic(context.Background(), "codex", "default", topicName); err != nil {
			t.Logf("delete topic %s: %v", topicName, err)
		}
	}()

	for _, value := range []string{"ignore-before", target, "ignore-after"} {
		if err := pulsarproduce.ProduceMessage(ctx, serviceURL, authToken, broker.ProduceRequest{
			Topic: topic,
			Key:   "search-key",
			Value: value,
		}); err != nil {
			t.Fatalf("produce %q: %v", value, err)
		}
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

	b := profile.Broker{
		ID: "search-smoke",
		Pulsar: profile.PulsarConfig{
			ServiceURL: serviceURL,
			AdminURL:   os.Getenv("PULSARDESK_PULSAR_ADMIN_URL"),
			Tenant:     "codex",
			Namespace:  "default",
		},
	}
	sessionID, err := manager.StartSearch(b, authToken, SearchRequest{
		Topic:        topic,
		ValuePattern: "search-target",
		MaxResults:   1,
		MaxScan:      10,
	}, nil)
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
