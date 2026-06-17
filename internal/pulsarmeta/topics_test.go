package pulsarmeta

import (
	"context"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"

	"pulsardesk/internal/broker"
	"pulsardesk/internal/pulsaradmin"
)

func TestListTopicsMapsAndSortsTopicNames(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet || r.URL.Path != "/admin/v2/persistent/codex/default" {
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
		_, _ = w.Write([]byte(`[
			"persistent://codex/default/zeta",
			"persistent://codex/default/alpha"
		]`))
	}))
	defer server.Close()

	topics, err := ListTopics(context.Background(), pulsaradmin.NewClient(server.URL), "codex", "default")
	if err != nil {
		t.Fatalf("list topics: %v", err)
	}

	want := []broker.Topic{
		{FullName: "persistent://codex/default/alpha", Name: "alpha", Tenant: "codex", Namespace: "default", Partitions: 1},
		{FullName: "persistent://codex/default/zeta", Name: "zeta", Tenant: "codex", Namespace: "default", Partitions: 1},
	}
	if !reflect.DeepEqual(topics, want) {
		t.Fatalf("topics = %#v, want %#v", topics, want)
	}
}
