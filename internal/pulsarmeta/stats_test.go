package pulsarmeta

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/yanbo92/topicconsole/internal/pulsaradmin"
)

// failOnStats is a shared default branch for the count-only tests: it fails the
// test if any per-topic stats endpoint is hit, proving GetNamespaceTopicCount
// does not fan out to /stats requests.
func failOnStats(t *testing.T, w http.ResponseWriter, r *http.Request) {
	t.Helper()
	if strings.Contains(r.URL.Path, "/stats") {
		t.Fatalf("count-only fetch must not request per-topic stats: %s %s", r.Method, r.URL.Path)
	}
	t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
}

func TestGetNamespaceTopicCountCountsTopics(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default":
			_, _ = w.Write([]byte(`[
				"persistent://codex/default/a",
				"persistent://codex/default/b"
			]`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/partitioned":
			_, _ = w.Write([]byte(`[]`))
		default:
			failOnStats(t, w, r)
		}
	}))
	defer server.Close()

	count, err := GetNamespaceTopicCount(context.Background(), pulsaradmin.NewClient(server.URL), "codex", "default")
	if err != nil {
		t.Fatalf("namespace topic count: %v", err)
	}
	if count.Tenant != "codex" ||
		count.Namespace != "default" ||
		count.TopicCount != 2 {
		t.Fatalf("count = %#v", count)
	}
}

func TestGetNamespaceTopicCountIncludesPartitionedTopics(t *testing.T) {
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
		default:
			failOnStats(t, w, r)
		}
	}))
	defer server.Close()

	count, err := GetNamespaceTopicCount(context.Background(), pulsaradmin.NewClient(server.URL), "codex", "default")
	if err != nil {
		t.Fatalf("namespace topic count: %v", err)
	}
	// One non-partitioned (a) + one partitioned (orders) topic.
	if count.TopicCount != 2 {
		t.Fatalf("count = %#v, want topicCount 2", count)
	}
}
