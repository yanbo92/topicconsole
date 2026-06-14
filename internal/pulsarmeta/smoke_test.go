package pulsarmeta

import (
	"context"
	"os"
	"slices"
	"testing"
	"time"

	"kafkalet/internal/pulsaradmin"
)

func TestLocalPulsarMetaSmoke(t *testing.T) {
	if os.Getenv("KAFKALET_PULSAR_INTEGRATION") != "1" {
		t.Skip("set KAFKALET_PULSAR_INTEGRATION=1 to run local Pulsar metadata integration test")
	}

	adminURL := os.Getenv("KAFKALET_PULSAR_ADMIN_URL")
	client := pulsaradmin.NewClient(adminURL)

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	topics, err := ListTopics(ctx, client, "codex", "default")
	if err != nil {
		t.Fatalf("list topics: %v", err)
	}

	names := make([]string, 0, len(topics))
	for _, topic := range topics {
		names = append(names, topic.Name)
	}
	if !slices.Contains(names, "smoke") {
		t.Fatalf("topic names = %v, want smoke", names)
	}
}
