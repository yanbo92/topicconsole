package pulsarmeta

import (
	"context"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"

	"kafkalet/internal/broker"
	"kafkalet/internal/pulsaradmin"
)

func TestShortTopicName(t *testing.T) {
	tests := map[string]string{
		"persistent://codex/default/orders": "orders",
		"orders":                            "orders",
		" ":                                 "",
	}

	for input, want := range tests {
		if got := shortTopicName(input); got != want {
			t.Fatalf("shortTopicName(%q) = %q, want %q", input, got, want)
		}
	}
}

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
		{Name: "alpha", Partitions: 1},
		{Name: "zeta", Partitions: 1},
	}
	if !reflect.DeepEqual(topics, want) {
		t.Fatalf("topics = %#v, want %#v", topics, want)
	}
}
