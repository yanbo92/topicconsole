package pulsarmeta

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"

	"pulsardesk/internal/pulsaradmin"
)

func TestGetNamespaceStatsCountsTopicsAndSubscriptions(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default":
			_, _ = w.Write([]byte(`[
				"persistent://codex/default/a",
				"persistent://codex/default/b"
			]`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/partitioned":
			_, _ = w.Write([]byte(`[]`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/a/stats":
			_, _ = w.Write([]byte(`{
				"publishers": [{}],
				"subscriptions": {
					"a-sub": {"msgBacklog": 11, "consumers": [{}, {}]},
					"b-sub": {"msgBacklog": 13, "consumers": []}
				}
			}`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/b/stats":
			_, _ = w.Write([]byte(`{
				"publishers": [{}, {}],
				"subscriptions": {}
			}`))
		default:
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
	}))
	defer server.Close()

	stats, err := GetNamespaceStats(context.Background(), pulsaradmin.NewClient(server.URL), "codex", "default")
	if err != nil {
		t.Fatalf("namespace stats: %v", err)
	}
	if stats.Tenant != "codex" ||
		stats.Namespace != "default" ||
		stats.TopicCount != 2 ||
		stats.SubscriptionCount != 2 ||
		stats.ProducerCount != 3 ||
		stats.ConsumerCount != 2 ||
		stats.BacklogCount != 24 {
		t.Fatalf("stats = %#v", stats)
	}
}

func TestGetNamespaceStatsSkipsDeletedTopics(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default":
			_, _ = w.Write([]byte(`[
				"persistent://codex/default/a",
				"persistent://codex/default/b"
			]`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/partitioned":
			_, _ = w.Write([]byte(`[]`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/a/stats":
			_, _ = w.Write([]byte(`{
				"publishers": [{}],
				"subscriptions": {
					"a-sub": {"msgBacklog": 11, "consumers": [{}]}
				}
			}`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/b/stats":
			http.Error(w, `{"reason":"Topic persistent://codex/default/b not found"}`, http.StatusNotFound)
		default:
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
	}))
	defer server.Close()

	stats, err := GetNamespaceStats(context.Background(), pulsaradmin.NewClient(server.URL), "codex", "default")
	if err != nil {
		t.Fatalf("namespace stats: %v", err)
	}
	if stats.TopicCount != 1 ||
		stats.SubscriptionCount != 1 ||
		stats.ProducerCount != 1 ||
		stats.ConsumerCount != 1 ||
		stats.BacklogCount != 11 {
		t.Fatalf("stats = %#v", stats)
	}
}

func TestGetNamespaceStatsIncludesPartitionedTopics(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default":
			_, _ = w.Write([]byte(`[
				"persistent://codex/default/a"
			]`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/partitioned":
			_, _ = w.Write([]byte(`[
				"persistent://codex/default/orders"
			]`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/orders/partitions":
			_, _ = w.Write([]byte(`{"partitions":3,"deleted":false}`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/a/stats":
			_, _ = w.Write([]byte(`{
				"publishers": [{}],
				"subscriptions": {
					"a-sub": {"msgBacklog": 5, "consumers": [{}]}
				}
			}`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/orders/partitioned-stats":
			_, _ = w.Write([]byte(`{
				"publishers": [{}, {}],
				"subscriptions": {
					"orders-sub": {"msgBacklog": 8, "consumers": [{}, {}]}
				}
			}`))
		default:
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
	}))
	defer server.Close()

	stats, err := GetNamespaceStats(context.Background(), pulsaradmin.NewClient(server.URL), "codex", "default")
	if err != nil {
		t.Fatalf("namespace stats: %v", err)
	}
	if stats.TopicCount != 2 ||
		stats.SubscriptionCount != 2 ||
		stats.ProducerCount != 3 ||
		stats.ConsumerCount != 3 ||
		stats.BacklogCount != 13 {
		t.Fatalf("stats = %#v", stats)
	}
}
