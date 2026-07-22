package profile

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestStorePersistsCredentialTokensInConnectionsJSON(t *testing.T) {
	path := filepath.Join(t.TempDir(), ".pulsardesk.json")
	store := &Store{path: path}

	p, err := store.Create(Profile{
		ID:     "conn-1",
		Name:   "Local",
		Auth:   AuthConfig{Mode: AuthModeToken},
		Token:  "profile-token",
		Pulsar: PulsarConfig{ServiceURL: "pulsar://localhost:6650"},
		AvroSchemas: []AvroSchemaMapping{
			{TopicPattern: "persistent://tenant/ns/*", SchemaPath: "/schemas/message.avsc"},
		},
		Discovery: &DiscoveryMetadata{
			ConnectorID: "ssh-demo",
			Inputs:      map[string]string{"sshHost": "example.local"},
			SSH:         &DiscoverySSHAuth{Mode: "password", Password: "ssh-secret"},
			LastRunAt:   "2026-06-29T00:00:00Z",
		},
	})
	if err != nil {
		t.Fatalf("Create() error = %v", err)
	}

	cred, err := store.AddCredential(p.ID, NamedCredential{
		ID:            "cred-1",
		Name:          "Admin",
		Auth:          AuthConfig{Mode: AuthModeToken},
		Token:         "client-token",
		AdminAuthMode: AdminAuthToken,
		AdminAuth:     AuthConfig{Mode: AuthModeToken},
		AdminToken:    "admin-token",
	})
	if err != nil {
		t.Fatalf("AddCredential() error = %v", err)
	}
	if err := store.SetCredentialToken(p.ID, cred.ID, "updated-client-token"); err != nil {
		t.Fatalf("SetCredentialToken() error = %v", err)
	}
	if err := store.SetCredentialAdminToken(p.ID, cred.ID, "updated-admin-token"); err != nil {
		t.Fatalf("SetCredentialAdminToken() error = %v", err)
	}

	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("ReadFile() error = %v", err)
	}
	if strings.Contains(string(raw), `"connectorVersion"`) {
		t.Fatalf("connections JSON still contains connectorVersion: %s", raw)
	}
	var data storeData
	if err := json.Unmarshal(raw, &data); err != nil {
		t.Fatalf("Unmarshal() error = %v", err)
	}
	if got := data.Profiles[0].Token; got != "profile-token" {
		t.Fatalf("profile token = %q", got)
	}
	if got := data.Profiles[0].Credentials[0].Token; got != "updated-client-token" {
		t.Fatalf("credential token = %q", got)
	}
	if got := data.Profiles[0].Credentials[0].AdminToken; got != "updated-admin-token" {
		t.Fatalf("credential admin token = %q", got)
	}
	if got := data.Profiles[0].AvroSchemas; len(got) != 1 || got[0].SchemaPath != "/schemas/message.avsc" {
		t.Fatalf("avro schemas = %#v", got)
	}
	if got := data.Profiles[0].Discovery; got == nil || got.ConnectorID != "ssh-demo" || got.Inputs["sshHost"] != "example.local" {
		t.Fatalf("discovery metadata = %#v", got)
	}
	if got := data.Profiles[0].Discovery.SSH; got == nil || got.Password != "ssh-secret" {
		t.Fatalf("discovery ssh auth = %#v", got)
	}
}

func TestStoreReorderPersistsProfileOrder(t *testing.T) {
	path := filepath.Join(t.TempDir(), ".pulsardesk.json")
	store := &Store{path: path}

	for _, p := range []Profile{
		{ID: "conn-1", Name: "One"},
		{ID: "conn-2", Name: "Two"},
		{ID: "conn-3", Name: "Three"},
	} {
		if _, err := store.Create(p); err != nil {
			t.Fatalf("Create(%s) error = %v", p.ID, err)
		}
	}

	if err := store.Reorder([]string{"conn-3", "conn-1", "conn-2"}); err != nil {
		t.Fatalf("Reorder() error = %v", err)
	}

	got := store.List()
	want := []string{"conn-3", "conn-1", "conn-2"}
	for i, id := range want {
		if got[i].ID != id {
			t.Fatalf("profile[%d].ID = %q, want %q", i, got[i].ID, id)
		}
	}

	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("ReadFile() error = %v", err)
	}
	var data storeData
	if err := json.Unmarshal(raw, &data); err != nil {
		t.Fatalf("Unmarshal() error = %v", err)
	}
	for i, id := range want {
		if data.Profiles[i].ID != id {
			t.Fatalf("persisted profile[%d].ID = %q, want %q", i, data.Profiles[i].ID, id)
		}
	}
}

func TestStoreReorderRejectsIncompleteOrder(t *testing.T) {
	path := filepath.Join(t.TempDir(), ".pulsardesk.json")
	store := &Store{path: path}

	for _, p := range []Profile{
		{ID: "conn-1", Name: "One"},
		{ID: "conn-2", Name: "Two"},
	} {
		if _, err := store.Create(p); err != nil {
			t.Fatalf("Create(%s) error = %v", p.ID, err)
		}
	}

	if err := store.Reorder([]string{"conn-2"}); err == nil {
		t.Fatal("Reorder() error = nil, want validation error")
	}

	got := store.List()
	if got[0].ID != "conn-1" || got[1].ID != "conn-2" {
		t.Fatalf("profile order changed after invalid reorder: %v, %v", got[0].ID, got[1].ID)
	}
}
