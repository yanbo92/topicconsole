package pulsarconn

import (
	"strings"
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

func TestCaptureLoggerDetectsBrokerResponse(t *testing.T) {
	l := newCaptureLogger()
	if l.sawBrokerResponse() {
		t.Fatal("empty logger should not report a broker response")
	}

	// pulsar-client-go logs this line only after the broker has replied, so its
	// presence is TestConnection's "reachable" signal.
	l.Debugf("Got topic{%s} partitioned metadata response: %+v", DefaultProbeTopic, "ok")
	if !l.sawBrokerResponse() {
		t.Fatal("expected broker response to be detected after metadata response line")
	}
	if !strings.Contains(l.diagnostics(), "partitioned metadata response") {
		t.Fatalf("diagnostics should contain response line, got: %q", l.diagnostics())
	}
}
