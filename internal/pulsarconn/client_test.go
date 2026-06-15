package pulsarconn

import (
	"testing"
	"time"
)

func TestConfigWithDefaults(t *testing.T) {
	cfg := (Config{}).withDefaults()
	if cfg.ServiceURL != DefaultServiceURL {
		t.Fatalf("service URL = %q, want %q", cfg.ServiceURL, DefaultServiceURL)
	}
	if cfg.OperationTimeout != 10*time.Second {
		t.Fatalf("operation timeout = %s, want 10s", cfg.OperationTimeout)
	}
	if cfg.ConnectionTimeout != 10*time.Second {
		t.Fatalf("connection timeout = %s, want 10s", cfg.ConnectionTimeout)
	}
}

func TestConfigAcceptsCustomTimeouts(t *testing.T) {
	cfg := (Config{
		ServiceURL:        "pulsar://example:6650",
		OperationTimeout:  2 * time.Second,
		ConnectionTimeout: 3 * time.Second,
	}).withDefaults()
	if cfg.ServiceURL != "pulsar://example:6650" {
		t.Fatalf("service URL = %q", cfg.ServiceURL)
	}
	if cfg.OperationTimeout != 2*time.Second {
		t.Fatalf("operation timeout changed")
	}
	if cfg.ConnectionTimeout != 3*time.Second {
		t.Fatalf("connection timeout changed")
	}
}

func TestConfigPreservesAuthToken(t *testing.T) {
	cfg := (Config{AuthToken: "secret"}).withDefaults()
	if cfg.AuthToken != "secret" {
		t.Fatalf("auth token = %q", cfg.AuthToken)
	}
}
