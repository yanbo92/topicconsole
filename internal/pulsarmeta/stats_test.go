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
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/a/subscriptions":
			_, _ = w.Write([]byte(`["a-sub","b-sub"]`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/b/subscriptions":
			_, _ = w.Write([]byte(`[]`))
		default:
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
	}))
	defer server.Close()

	stats, err := GetNamespaceStats(context.Background(), pulsaradmin.NewClient(server.URL), "codex", "default")
	if err != nil {
		t.Fatalf("namespace stats: %v", err)
	}
	if stats.Tenant != "codex" || stats.Namespace != "default" || stats.TopicCount != 2 || stats.SubscriptionCount != 2 {
		t.Fatalf("stats = %#v", stats)
	}
}
