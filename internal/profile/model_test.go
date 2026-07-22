package profile

import "testing"

func TestEffectivePulsarConfigDefaults(t *testing.T) {
	cfg := (Profile{}).EffectivePulsarConfig()

	if cfg.ServiceURL != DefaultPulsarServiceURL {
		t.Fatalf("ServiceURL = %q, want %q", cfg.ServiceURL, DefaultPulsarServiceURL)
	}
	if cfg.AdminURL != DefaultPulsarAdminURL {
		t.Fatalf("AdminURL = %q, want %q", cfg.AdminURL, DefaultPulsarAdminURL)
	}
}

func TestEffectivePulsarConfigPreservesExplicitValues(t *testing.T) {
	cfg := Profile{
		Pulsar: PulsarConfig{
			ServiceURL: " pulsar+ssl://pulsar.example.com:6651 ",
			AdminURL:   " https://pulsar.example.com:8443/ ",
		},
	}.EffectivePulsarConfig()

	if cfg.ServiceURL != "pulsar+ssl://pulsar.example.com:6651" {
		t.Fatalf("ServiceURL = %q", cfg.ServiceURL)
	}
	if cfg.AdminURL != "https://pulsar.example.com:8443" {
		t.Fatalf("AdminURL = %q", cfg.AdminURL)
	}
}

func TestResolveAvroSchemaPathPrefersExactMatch(t *testing.T) {
	p := Profile{
		AvroSchemas: []AvroSchemaMapping{
			{TopicPattern: "persistent://tenant/ns/*", SchemaPath: "/schemas/wildcard.avsc"},
			{TopicPattern: "persistent://tenant/ns/topic", SchemaPath: "/schemas/exact.avsc"},
		},
	}

	got := p.ResolveAvroSchemaPath("persistent://tenant/ns/topic")
	if got != "/schemas/exact.avsc" {
		t.Fatalf("ResolveAvroSchemaPath() = %q", got)
	}
}

func TestResolveAvroSchemaPathUsesLongestWildcard(t *testing.T) {
	p := Profile{
		AvroSchemas: []AvroSchemaMapping{
			{TopicPattern: "persistent://tenant/*", SchemaPath: "/schemas/tenant.avsc"},
			{TopicPattern: "persistent://tenant/ns/*", SchemaPath: "/schemas/ns.avsc"},
		},
	}

	got := p.ResolveAvroSchemaPath("persistent://tenant/ns/topic")
	if got != "/schemas/ns.avsc" {
		t.Fatalf("ResolveAvroSchemaPath() = %q", got)
	}
}

func TestResolveAvroSchemaPathSupportsTenantWildcardExactTopic(t *testing.T) {
	p := Profile{
		AvroSchemas: []AvroSchemaMapping{
			{TopicPattern: "persistent://*/default/events", SchemaPath: "/schemas/events.avsc"},
		},
	}

	got := p.ResolveAvroSchemaPath("persistent://tenant-a/default/events")
	if got != "/schemas/events.avsc" {
		t.Fatalf("ResolveAvroSchemaPath() = %q", got)
	}
}

func TestResolveAvroSchemaPathPrefersExactMatchOverTenantWildcard(t *testing.T) {
	p := Profile{
		AvroSchemas: []AvroSchemaMapping{
			{TopicPattern: "persistent://*/default/events", SchemaPath: "/schemas/wildcard.avsc"},
			{TopicPattern: "persistent://tenant-a/default/events", SchemaPath: "/schemas/exact.avsc"},
		},
	}

	got := p.ResolveAvroSchemaPath("persistent://tenant-a/default/events")
	if got != "/schemas/exact.avsc" {
		t.Fatalf("ResolveAvroSchemaPath() = %q", got)
	}
}

func TestResolveAvroSchemaPathPrefersTenantWildcardOverNamespaceWildcard(t *testing.T) {
	p := Profile{
		AvroSchemas: []AvroSchemaMapping{
			{TopicPattern: "persistent://tenant-a/default/*", SchemaPath: "/schemas/ns.avsc"},
			{TopicPattern: "persistent://*/default/events", SchemaPath: "/schemas/topic.avsc"},
		},
	}

	got := p.ResolveAvroSchemaPath("persistent://tenant-a/default/events")
	if got != "/schemas/topic.avsc" {
		t.Fatalf("ResolveAvroSchemaPath() = %q", got)
	}
}

func TestResolveAvroSchemaPathMatchesLogicalTopicForPhysicalPartition(t *testing.T) {
	p := Profile{
		AvroSchemas: []AvroSchemaMapping{
			{TopicPattern: "persistent://*/default/events", SchemaPath: "/schemas/events.avsc"},
		},
	}

	got := p.ResolveAvroSchemaPath("persistent://tenant-a/default/events-partition-0")
	if got != "/schemas/events.avsc" {
		t.Fatalf("ResolveAvroSchemaPath() = %q", got)
	}
}

func TestResolveAvroSchemaPathPrefersPhysicalExactMatchOverLogicalTopicFallback(t *testing.T) {
	p := Profile{
		AvroSchemas: []AvroSchemaMapping{
			{TopicPattern: "persistent://*/default/events", SchemaPath: "/schemas/logical.avsc"},
			{TopicPattern: "persistent://tenant-a/default/events-partition-0", SchemaPath: "/schemas/physical.avsc"},
		},
	}

	got := p.ResolveAvroSchemaPath("persistent://tenant-a/default/events-partition-0")
	if got != "/schemas/physical.avsc" {
		t.Fatalf("ResolveAvroSchemaPath() = %q", got)
	}
}
