package pulsarmeta

import (
	"context"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"

	"github.com/yanbo92/topicconsole/internal/pulsaradmin"
)

func TestListSubscriptionsMapsAndSortsByTopic(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default":
			_, _ = w.Write([]byte(`[
				"persistent://codex/default/zeta",
				"persistent://codex/default/alpha"
			]`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/partitioned":
			_, _ = w.Write([]byte(`[]`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/zeta/stats":
			_, _ = w.Write([]byte(`{
				"subscriptions": {
					"z-sub": {"msgBacklog": 12, "consumers": [{}]}
				}
			}`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/alpha/stats":
			_, _ = w.Write([]byte(`{
				"subscriptions": {
					"b-sub": {"msgBacklog": 3, "consumers": [{}, {}]},
					"a-sub": {"msgBacklog": 7, "consumers": []}
				}
			}`))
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
		{FullTopicName: "persistent://codex/default/alpha", Topic: "alpha", Tenant: "codex", Namespace: "default", Name: "a-sub", Backlog: 7, ConsumerCount: 0},
		{FullTopicName: "persistent://codex/default/alpha", Topic: "alpha", Tenant: "codex", Namespace: "default", Name: "b-sub", Backlog: 3, ConsumerCount: 2},
		{FullTopicName: "persistent://codex/default/zeta", Topic: "zeta", Tenant: "codex", Namespace: "default", Name: "z-sub", Backlog: 12, ConsumerCount: 1},
	}
	if !reflect.DeepEqual(subscriptions, want) {
		t.Fatalf("subscriptions = %#v, want %#v", subscriptions, want)
	}
}

func TestListSubscriptionsSkipsDeletedTopics(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default":
			_, _ = w.Write([]byte(`[
				"persistent://codex/default/alpha",
				"persistent://codex/default/zeta"
			]`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/partitioned":
			_, _ = w.Write([]byte(`[]`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/alpha/stats":
			_, _ = w.Write([]byte(`{
				"subscriptions": {
					"a-sub": {"msgBacklog": 7, "consumers": []}
				}
			}`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/zeta/stats":
			http.Error(w, `{"reason":"Topic persistent://codex/default/zeta not found"}`, http.StatusNotFound)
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
		{FullTopicName: "persistent://codex/default/alpha", Topic: "alpha", Tenant: "codex", Namespace: "default", Name: "a-sub", Backlog: 7, ConsumerCount: 0},
	}
	if !reflect.DeepEqual(subscriptions, want) {
		t.Fatalf("subscriptions = %#v, want %#v", subscriptions, want)
	}
}

func TestListSubscriptionsIncludesPartitionedTopics(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default":
			_, _ = w.Write([]byte(`[
				"persistent://codex/default/alpha"
			]`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/partitioned":
			_, _ = w.Write([]byte(`[
				"persistent://codex/default/orders"
			]`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/orders/partitions":
			_, _ = w.Write([]byte(`{"partitions":3,"deleted":false}`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/alpha/stats":
			_, _ = w.Write([]byte(`{
				"subscriptions": {
					"a-sub": {"msgBacklog": 7, "consumers": []}
				}
			}`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/orders/partitioned-stats":
			_, _ = w.Write([]byte(`{
				"subscriptions": {
					"orders-sub": {"msgBacklog": 11, "consumers": [{}, {}]}
				}
			}`))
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
		{FullTopicName: "persistent://codex/default/alpha", Topic: "alpha", Tenant: "codex", Namespace: "default", Name: "a-sub", Backlog: 7, ConsumerCount: 0},
		{FullTopicName: "persistent://codex/default/orders", Topic: "orders", Tenant: "codex", Namespace: "default", Name: "orders-sub", Backlog: 11, ConsumerCount: 2},
	}
	if !reflect.DeepEqual(subscriptions, want) {
		t.Fatalf("subscriptions = %#v, want %#v", subscriptions, want)
	}
}

func TestListTopicSubscriptionsUsesExactTopicStats(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/orders/partitioned-stats":
			http.Error(w, `{"reason":"Topic persistent://codex/default/orders not found"}`, http.StatusNotFound)
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/orders/stats":
			_, _ = w.Write([]byte(`{
				"subscriptions": {
					"b-sub": {"msgBacklog": 3, "consumers": [{}, {}]},
					"a-sub": {"msgBacklog": 7, "consumers": []}
				}
			}`))
		default:
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
	}))
	defer server.Close()

	subscriptions, err := ListTopicSubscriptions(context.Background(), pulsaradmin.NewClient(server.URL), "codex", "default", "orders")
	if err != nil {
		t.Fatalf("list topic subscriptions: %v", err)
	}

	want := []Subscription{
		{FullTopicName: "persistent://codex/default/orders", Topic: "orders", Tenant: "codex", Namespace: "default", Name: "a-sub", Backlog: 7, ConsumerCount: 0},
		{FullTopicName: "persistent://codex/default/orders", Topic: "orders", Tenant: "codex", Namespace: "default", Name: "b-sub", Backlog: 3, ConsumerCount: 2},
	}
	if !reflect.DeepEqual(subscriptions, want) {
		t.Fatalf("subscriptions = %#v, want %#v", subscriptions, want)
	}
}

func TestListTopicSubscriptionsUsesPartitionedStatsWhenAvailable(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet || r.URL.Path != "/admin/v2/persistent/codex/default/orders/partitioned-stats" {
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
		_, _ = w.Write([]byte(`{
			"subscriptions": {
				"orders-sub": {"msgBacklog": 11, "consumers": [{}, {}]}
			}
		}`))
	}))
	defer server.Close()

	subscriptions, err := ListTopicSubscriptions(context.Background(), pulsaradmin.NewClient(server.URL), "codex", "default", "orders")
	if err != nil {
		t.Fatalf("list topic subscriptions: %v", err)
	}

	want := []Subscription{
		{FullTopicName: "persistent://codex/default/orders", Topic: "orders", Tenant: "codex", Namespace: "default", Name: "orders-sub", Backlog: 11, ConsumerCount: 2},
	}
	if !reflect.DeepEqual(subscriptions, want) {
		t.Fatalf("subscriptions = %#v, want %#v", subscriptions, want)
	}
}
