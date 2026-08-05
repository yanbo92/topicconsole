package pulsarmeta

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/yanbo92/topicconsole/internal/pulsaradmin"
)

func TestSubscriptionExistsOnNonPartitionedTopic(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/orders/partitioned-stats":
			http.Error(w, `{"reason":"Topic persistent://codex/default/orders not found"}`, http.StatusNotFound)
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/orders/stats":
			_, _ = w.Write([]byte(`{
				"subscriptions": {
					"billing": {"msgBacklog": 42, "consumers": []}
				}
			}`))
		default:
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
	}))
	defer server.Close()

	exists, err := SubscriptionExists(context.Background(), pulsaradmin.NewClient(server.URL), "codex", "default", "orders", "billing")
	if err != nil {
		t.Fatalf("subscription exists: %v", err)
	}
	if !exists {
		t.Fatal("exists = false, want true")
	}
}

func TestSubscriptionExistsReturnsFalseWhenMissing(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/orders/partitioned-stats":
			http.Error(w, `{"reason":"Topic persistent://codex/default/orders not found"}`, http.StatusNotFound)
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/orders/stats":
			_, _ = w.Write([]byte(`{
				"subscriptions": {
					"billing": {"msgBacklog": 42, "consumers": []}
				}
			}`))
		default:
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
	}))
	defer server.Close()

	exists, err := SubscriptionExists(context.Background(), pulsaradmin.NewClient(server.URL), "codex", "default", "orders", "shipping")
	if err != nil {
		t.Fatalf("subscription exists: %v", err)
	}
	if exists {
		t.Fatal("exists = true, want false")
	}
}

func TestSubscriptionExistsUsesPartitionedStats(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet || r.URL.Path != "/admin/v2/persistent/codex/default/orders/partitioned-stats" {
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
		_, _ = w.Write([]byte(`{
			"subscriptions": {
				"billing": {"msgBacklog": 42, "consumers": []}
			}
		}`))
	}))
	defer server.Close()

	exists, err := SubscriptionExists(context.Background(), pulsaradmin.NewClient(server.URL), "codex", "default", "orders", "billing")
	if err != nil {
		t.Fatalf("subscription exists: %v", err)
	}
	if !exists {
		t.Fatal("exists = false, want true")
	}
}

func TestSubscriptionExistsSkipsEmptyName(t *testing.T) {
	called := false
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		called = true
		t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
	}))
	defer server.Close()

	exists, err := SubscriptionExists(context.Background(), pulsaradmin.NewClient(server.URL), "codex", "default", "orders", " ")
	if err != nil {
		t.Fatalf("subscription exists: %v", err)
	}
	if exists {
		t.Fatal("exists = true, want false")
	}
	if called {
		t.Fatal("server should not be called for empty subscription name")
	}
}
