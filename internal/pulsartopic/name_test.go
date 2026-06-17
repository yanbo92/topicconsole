package pulsartopic

import (
	"testing"
)

func TestFullNameQualifiesShortTopic(t *testing.T) {
	if got := FullName("codex", "default", "orders"); got != "persistent://codex/default/orders" {
		t.Fatalf("FullName = %q", got)
	}
}

func TestFullNameKeepsQualifiedTopic(t *testing.T) {
	topic := "persistent://other/ns/orders"

	if got := FullName("codex", "default", topic); got != topic {
		t.Fatalf("FullName = %q", got)
	}
}

func TestShortName(t *testing.T) {
	if got := ShortName("persistent://codex/default/orders"); got != "orders" {
		t.Fatalf("ShortName = %q", got)
	}
}

func TestParseFullName(t *testing.T) {
	tenant, namespace, name, err := ParseFullName("persistent://codex/default/orders")
	if err != nil {
		t.Fatalf("ParseFullName returned error: %v", err)
	}
	if tenant != "codex" || namespace != "default" || name != "orders" {
		t.Fatalf("ParseFullName = %q/%q/%q", tenant, namespace, name)
	}
}

func TestParseNamespace(t *testing.T) {
	tenant, namespace, err := ParseNamespace("codex/default")
	if err != nil {
		t.Fatalf("ParseNamespace returned error: %v", err)
	}
	if tenant != "codex" || namespace != "default" {
		t.Fatalf("ParseNamespace = %q/%q", tenant, namespace)
	}
}
