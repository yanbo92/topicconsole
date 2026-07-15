package pulsaradmin

import (
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestNewClientDefaults(t *testing.T) {
	client := NewClient("")
	if client.baseURL != DefaultAdminURL {
		t.Fatalf("baseURL = %q, want %q", client.baseURL, DefaultAdminURL)
	}
}

func TestNewClientTrimsTrailingSlash(t *testing.T) {
	client := NewClient(" http://localhost:18081/ ")
	if client.baseURL != "http://localhost:18081" {
		t.Fatalf("baseURL = %q", client.baseURL)
	}
}

func TestNewClientWithTokenTrimsToken(t *testing.T) {
	client := NewClientWithToken("http://localhost:18081", " secret ")
	if client.authToken != "secret" {
		t.Fatalf("authToken = %q, want secret", client.authToken)
	}
}

func TestDoJSONAddsBearerToken(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if got := r.Header.Get("Authorization"); got != "Bearer secret" {
			t.Fatalf("Authorization = %q, want Bearer secret", got)
		}
		_, _ = w.Write([]byte("[]"))
	}))
	defer server.Close()

	client := NewClientWithToken(server.URL, "secret")
	if _, err := client.ListTenants(t.Context()); err != nil {
		t.Fatalf("ListTenants returned error: %v", err)
	}
}

func TestListNamespacesIncludesAdminErrorResponse(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		http.Error(w, `{"reason":"Unauthorized to validateTenantOperation"}`, http.StatusForbidden)
	}))
	defer server.Close()

	_, err := NewClientWithToken(server.URL, "limited-token").ListNamespaces(t.Context(), "codex")
	if err == nil {
		t.Fatal("ListNamespaces() expected error")
	}
	for _, want := range []string{"HTTP 403", "Unauthorized to validateTenantOperation"} {
		if !strings.Contains(err.Error(), want) {
			t.Fatalf("ListNamespaces() error = %q, want it to contain %q", err, want)
		}
	}
}

func TestGetTopicStats(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet || r.URL.Path != "/admin/v2/persistent/codex/default/orders/stats" {
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
		_, _ = w.Write([]byte(`{
			"publishers": [{}, {}],
			"subscriptions": {
				"billing": {
					"msgBacklog": 42,
					"consumers": [{}, {}]
				}
			}
		}`))
	}))
	defer server.Close()

	stats, err := NewClient(server.URL).GetTopicStats(t.Context(), "codex", "default", "orders")
	if err != nil {
		t.Fatalf("GetTopicStats returned error: %v", err)
	}
	if len(stats.Publishers) != 2 {
		t.Fatalf("publishers = %d, want 2", len(stats.Publishers))
	}
	sub := stats.Subscriptions["billing"]
	if sub.MsgBacklog != 42 || len(sub.Consumers) != 2 {
		t.Fatalf("subscription stats = %#v", sub)
	}
}

func TestCreatePartitionedTopic(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPut || r.URL.Path != "/admin/v2/persistent/codex/default/orders/partitions" {
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
		if got := r.Header.Get("Content-Type"); got != "application/json" {
			t.Fatalf("Content-Type = %q, want application/json", got)
		}
		body, err := io.ReadAll(r.Body)
		if err != nil {
			t.Fatalf("read body: %v", err)
		}
		if string(body) != "4" {
			t.Fatalf("body = %q, want 4", body)
		}
		w.WriteHeader(http.StatusNoContent)
	}))
	defer server.Close()

	if err := NewClient(server.URL).CreatePartitionedTopic(t.Context(), "codex", "default", "orders", 4); err != nil {
		t.Fatalf("CreatePartitionedTopic returned error: %v", err)
	}
}

func TestDeleteNamespace(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodDelete || r.URL.Path != "/admin/v2/namespaces/codex/default" {
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
		w.WriteHeader(http.StatusNoContent)
	}))
	defer server.Close()

	if err := NewClient(server.URL).DeleteNamespace(t.Context(), "codex", "default"); err != nil {
		t.Fatalf("DeleteNamespace returned error: %v", err)
	}
}

func TestDeleteTenant(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodDelete || r.URL.Path != "/admin/v2/tenants/codex" {
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
		w.WriteHeader(http.StatusNoContent)
	}))
	defer server.Close()

	if err := NewClient(server.URL).DeleteTenant(t.Context(), "codex"); err != nil {
		t.Fatalf("DeleteTenant returned error: %v", err)
	}
}

func TestClearSubscriptionBacklog(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost || r.URL.Path != "/admin/v2/persistent/codex/default/orders/subscription/billing/skip_all" {
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
		w.WriteHeader(http.StatusNoContent)
	}))
	defer server.Close()

	if err := NewClient(server.URL).ClearSubscriptionBacklog(t.Context(), "codex", "default", "orders", "billing"); err != nil {
		t.Fatalf("ClearSubscriptionBacklog returned error: %v", err)
	}
}

func TestDeleteSubscription(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodDelete || r.URL.Path != "/admin/v2/persistent/codex/default/orders/subscription/billing" {
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
		w.WriteHeader(http.StatusNoContent)
	}))
	defer server.Close()

	if err := NewClient(server.URL).DeleteSubscription(t.Context(), "codex", "default", "orders", "billing"); err != nil {
		t.Fatalf("DeleteSubscription returned error: %v", err)
	}
}

func TestDeletePartitionedTopic(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodDelete || r.URL.Path != "/admin/v2/persistent/codex/default/orders/partitions" {
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
		w.WriteHeader(http.StatusNoContent)
	}))
	defer server.Close()

	if err := NewClient(server.URL).DeletePartitionedTopic(t.Context(), "codex", "default", "orders"); err != nil {
		t.Fatalf("DeletePartitionedTopic returned error: %v", err)
	}
}

func TestPathEscape(t *testing.T) {
	if got := pathEscape("tenant/name"); got != "tenant%2Fname" {
		t.Fatalf("pathEscape = %q", got)
	}
}
