package pulsaradmin

import (
	"context"
	"fmt"
	"os"
	"slices"
	"testing"
	"time"
)

func TestLocalPulsarAdminSmoke(t *testing.T) {
	if os.Getenv("TOPICCONSOLE_PULSAR_INTEGRATION") != "1" {
		t.Skip("set TOPICCONSOLE_PULSAR_INTEGRATION=1 to run local Pulsar admin integration test")
	}

	adminURL := os.Getenv("TOPICCONSOLE_PULSAR_ADMIN_URL")
	client := NewClientWithToken(adminURL, os.Getenv("TOPICCONSOLE_PULSAR_TOKEN"))

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	tenants, err := client.ListTenants(ctx)
	if err != nil {
		t.Fatalf("list tenants: %v", err)
	}
	if !slices.Contains(tenants, "codex") {
		t.Fatalf("tenants = %v, want codex", tenants)
	}

	namespaces, err := client.ListNamespaces(ctx, "codex")
	if err != nil {
		t.Fatalf("list namespaces: %v", err)
	}
	if !slices.Contains(namespaces, "codex/default") {
		t.Fatalf("namespaces = %v, want codex/default", namespaces)
	}

	topic := fmt.Sprintf("admin-smoke-%d", time.Now().UnixNano())
	if err := client.CreateTopic(ctx, "codex", "default", topic); err != nil {
		t.Fatalf("create topic: %v", err)
	}
	defer func() {
		if err := client.DeleteTopic(context.Background(), "codex", "default", topic); err != nil {
			t.Logf("delete topic %s: %v", topic, err)
		}
	}()

	topics, err := client.ListTopics(ctx, "codex", "default")
	if err != nil {
		t.Fatalf("list topics: %v", err)
	}

	fullTopic := "persistent://codex/default/" + topic
	if !slices.Contains(topics, fullTopic) {
		t.Fatalf("topics = %v, want %s", topics, fullTopic)
	}
}
