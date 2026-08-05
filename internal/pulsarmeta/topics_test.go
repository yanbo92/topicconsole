package pulsarmeta

import (
	"context"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"

	"github.com/yanbo92/topicconsole/internal/broker"
	"github.com/yanbo92/topicconsole/internal/pulsaradmin"
)

func TestListTopicsMapsAndSortsTopicNames(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default":
			_, _ = w.Write([]byte(`[
				"persistent://codex/default/zeta",
				"persistent://codex/default/alpha"
			]`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/partitioned":
			_, _ = w.Write([]byte(`[]`))
		default:
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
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

func TestListTopicsIncludesPartitionedTopicsWithMetadata(t *testing.T) {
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
		default:
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
	}))
	defer server.Close()

	topics, err := ListTopics(context.Background(), pulsaradmin.NewClient(server.URL), "codex", "default")
	if err != nil {
		t.Fatalf("list topics: %v", err)
	}

	want := []broker.Topic{
		{FullName: "persistent://codex/default/alpha", Name: "alpha", Tenant: "codex", Namespace: "default", Partitions: 1},
		{FullName: "persistent://codex/default/orders", Name: "orders", Tenant: "codex", Namespace: "default", Partitions: 3},
	}
	if !reflect.DeepEqual(topics, want) {
		t.Fatalf("topics = %#v, want %#v", topics, want)
	}
}

func TestListTopicsSkipsPhysicalPartitionsOfPartitionedTopics(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default":
			_, _ = w.Write([]byte(`[
				"persistent://codex/default/playground-partitioned-partition-0",
				"persistent://codex/default/playground-partitioned-partition-1",
				"persistent://codex/default/playground-partitioned-partition-2"
			]`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/partitioned":
			_, _ = w.Write([]byte(`[
				"persistent://codex/default/playground-partitioned"
			]`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/playground-partitioned/partitions":
			_, _ = w.Write([]byte(`{"partitions":3,"deleted":false}`))
		default:
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
	}))
	defer server.Close()

	topics, err := ListTopics(context.Background(), pulsaradmin.NewClient(server.URL), "codex", "default")
	if err != nil {
		t.Fatalf("list topics: %v", err)
	}

	want := []broker.Topic{
		{FullName: "persistent://codex/default/playground-partitioned", Name: "playground-partitioned", Tenant: "codex", Namespace: "default", Partitions: 3},
	}
	if !reflect.DeepEqual(topics, want) {
		t.Fatalf("topics = %#v, want %#v", topics, want)
	}
}

func TestListTopicsCollapsesPhysicalPartitionsWhenPartitionedEndpointOmitsTopic(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default":
			_, _ = w.Write([]byte(`[
				"persistent://codex/default/smb_log-partition-0",
				"persistent://codex/default/smb_log-partition-1",
				"persistent://codex/default/smb_log-partition-2",
				"persistent://codex/default/sas_log"
			]`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/partitioned":
			_, _ = w.Write([]byte(`[]`))
		default:
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
	}))
	defer server.Close()

	topics, err := ListTopics(context.Background(), pulsaradmin.NewClient(server.URL), "codex", "default")
	if err != nil {
		t.Fatalf("list topics: %v", err)
	}

	want := []broker.Topic{
		{FullName: "persistent://codex/default/sas_log", Name: "sas_log", Tenant: "codex", Namespace: "default", Partitions: 1},
		{FullName: "persistent://codex/default/smb_log", Name: "smb_log", Tenant: "codex", Namespace: "default", Partitions: 3},
	}
	if !reflect.DeepEqual(topics, want) {
		t.Fatalf("topics = %#v, want %#v", topics, want)
	}
}

func TestListTopicsKeepsSinglePartitionSuffixedTopic(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default":
			_, _ = w.Write([]byte(`[
				"persistent://codex/default/audit-partition-0"
			]`))
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/partitioned":
			_, _ = w.Write([]byte(`[]`))
		default:
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
	}))
	defer server.Close()

	topics, err := ListTopics(context.Background(), pulsaradmin.NewClient(server.URL), "codex", "default")
	if err != nil {
		t.Fatalf("list topics: %v", err)
	}

	want := []broker.Topic{
		{FullName: "persistent://codex/default/audit-partition-0", Name: "audit-partition-0", Tenant: "codex", Namespace: "default", Partitions: 1},
	}
	if !reflect.DeepEqual(topics, want) {
		t.Fatalf("topics = %#v, want %#v", topics, want)
	}
}
