package pulsartopic

import (
	"testing"

	"pulsardesk/internal/profile"
)

func TestFullNameQualifiesShortTopic(t *testing.T) {
	cfg := profile.PulsarConfig{Tenant: "codex", Namespace: "default"}

	if got := FullName(cfg, "orders"); got != "persistent://codex/default/orders" {
		t.Fatalf("FullName = %q", got)
	}
}

func TestFullNameKeepsQualifiedTopic(t *testing.T) {
	cfg := profile.PulsarConfig{Tenant: "codex", Namespace: "default"}
	topic := "persistent://other/ns/orders"

	if got := FullName(cfg, topic); got != topic {
		t.Fatalf("FullName = %q", got)
	}
}

func TestShortName(t *testing.T) {
	if got := ShortName("persistent://codex/default/orders"); got != "orders" {
		t.Fatalf("ShortName = %q", got)
	}
}
