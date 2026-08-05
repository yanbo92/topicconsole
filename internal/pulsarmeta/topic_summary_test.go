package pulsarmeta

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/yanbo92/topicconsole/internal/pulsaradmin"
)

func TestGetTopicStatsSummaryUsesNonPartitionedStats(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/admin/v2/persistent/codex/default/orders/partitioned-stats":
			http.Error(w, "missing", http.StatusNotFound)
		case "/admin/v2/persistent/codex/default/orders/stats":
			w.Header().Set("Content-Type", "application/json")
			_, _ = w.Write([]byte(`{
				"publishers": [{}, {}],
				"subscriptions": {
					"a-sub": {"consumers": [{}]},
					"b-sub": {"consumers": [{}, {}]}
				}
			}`))
		default:
			http.NotFound(w, r)
		}
	}))
	defer server.Close()

	summary, err := GetTopicStatsSummary(context.Background(), pulsaradmin.NewClient(server.URL), "codex", "default", "orders")
	if err != nil {
		t.Fatalf("topic stats summary: %v", err)
	}

	if summary.Tenant != "codex" ||
		summary.Namespace != "default" ||
		summary.Topic != "orders" ||
		summary.ProducerCount != 2 ||
		summary.SubscriptionCount != 2 ||
		summary.ConsumerCount != 3 {
		t.Fatalf("summary = %#v", summary)
	}
}

func TestGetTopicStatsSummaryUsesPartitionedStatsWhenAvailable(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/admin/v2/persistent/codex/default/orders/partitioned-stats":
			w.Header().Set("Content-Type", "application/json")
			_, _ = w.Write([]byte(`{
				"publishers": [{}],
				"subscriptions": {
					"orders-sub": {"consumers": [{}, {}]}
				}
			}`))
		case "/admin/v2/persistent/codex/default/orders/stats":
			t.Fatal("non-partitioned stats should not be called when partitioned stats exist")
		default:
			http.NotFound(w, r)
		}
	}))
	defer server.Close()

	summary, err := GetTopicStatsSummary(context.Background(), pulsaradmin.NewClient(server.URL), "codex", "default", "orders")
	if err != nil {
		t.Fatalf("topic stats summary: %v", err)
	}

	if summary.ProducerCount != 1 || summary.SubscriptionCount != 1 || summary.ConsumerCount != 2 {
		t.Fatalf("summary = %#v", summary)
	}
}
