package pulsaradmin

import "testing"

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

func TestPathEscape(t *testing.T) {
	if got := pathEscape("tenant/name"); got != "tenant%2Fname" {
		t.Fatalf("pathEscape = %q", got)
	}
}
