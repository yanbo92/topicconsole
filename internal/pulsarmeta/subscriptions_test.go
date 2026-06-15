package pulsarmeta

import (
	"context"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"

	"pulsardesk/internal/pulsaradmin"
)

func TestListSubscriptionsMapsAndSortsByTopic(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default":
			_, _ = w.Write([]byte(`[
				"persistent://codex/default/zeta",
				"persistent://codex/default/alpha"
			]`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/zeta/subscriptions":
			_, _ = w.Write([]byte(`["z-sub"]`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/alpha/subscriptions":
			_, _ = w.Write([]byte(`["b-sub","a-sub"]`))
		default:
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
	}))
	defer server.Close()

	subscriptions, err := ListSubscriptions(context.Background(), pulsaradmin.NewClient(server.URL), "codex", "default")
	if err != nil {
		t.Fatalf("list subscriptions: %v", err)
	}

	want := []Subscription{
		{Topic: "alpha", Name: "a-sub"},
		{Topic: "alpha", Name: "b-sub"},
		{Topic: "zeta", Name: "z-sub"},
	}
	if !reflect.DeepEqual(subscriptions, want) {
		t.Fatalf("subscriptions = %#v, want %#v", subscriptions, want)
	}
}
