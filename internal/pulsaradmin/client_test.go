package pulsaradmin

import (
	"net/http"
	"net/http/httptest"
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

func TestPathEscape(t *testing.T) {
	if got := pathEscape("tenant/name"); got != "tenant%2Fname" {
		t.Fatalf("pathEscape = %q", got)
	}
}
