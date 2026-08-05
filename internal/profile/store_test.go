package profile

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/yanbo92/topicconsole/internal/apperr"
)

func TestStorePersistsCredentialTokensInConnectionsJSON(t *testing.T) {
	path := filepath.Join(t.TempDir(), ".topicconsole.json")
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
	path := filepath.Join(t.TempDir(), ".topicconsole.json")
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
	path := filepath.Join(t.TempDir(), ".topicconsole.json")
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

func TestStoreCreateRejectsDuplicateSuppliedID(t *testing.T) {
	path := filepath.Join(t.TempDir(), ".topicconsole.json")
	store := &Store{path: path}
	if _, err := store.Create(Profile{ID: "conn-1", Name: "One"}); err != nil {
		t.Fatalf("Create() error = %v", err)
	}

	if _, err := store.Create(Profile{ID: " conn-1 ", Name: "Duplicate"}); !errors.Is(err, apperr.ErrValidation) {
		t.Fatalf("Create() error = %v, want validation error", err)
	}
	if got := store.List(); len(got) != 1 || got[0].Name != "One" {
		t.Fatalf("profiles after duplicate create = %#v", got)
	}
}

func TestStoreImportBatchPersistsAllProfiles(t *testing.T) {
	path := filepath.Join(t.TempDir(), ".topicconsole.json")
	store := &Store{path: path}

	err := store.ImportBatch([]Profile{
		{ID: " conn-1 ", Name: " One "},
		{ID: "conn-2", Name: "Two"},
	})
	if err != nil {
		t.Fatalf("ImportBatch() error = %v", err)
	}
	got := store.List()
	if len(got) != 2 || got[0].ID != "conn-1" || got[0].Name != "One" || got[1].ID != "conn-2" {
		t.Fatalf("profiles = %#v", got)
	}
	if got[0].Credentials == nil || got[0].TopicGroups == nil || got[0].PinnedTopics == nil {
		t.Fatalf("profile slices were not normalized: %#v", got[0])
	}
	if store.ActiveProfileID() != "conn-1" {
		t.Fatalf("active profile ID = %q, want conn-1", store.ActiveProfileID())
	}

	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("ReadFile() error = %v", err)
	}
	var persisted storeData
	if err := json.Unmarshal(raw, &persisted); err != nil {
		t.Fatalf("Unmarshal() error = %v", err)
	}
	if len(persisted.Profiles) != 2 || persisted.Profiles[1].ID != "conn-2" {
		t.Fatalf("persisted profiles = %#v", persisted.Profiles)
	}
}

func TestStoreImportBatchEmptyIsNoOp(t *testing.T) {
	path := filepath.Join(t.TempDir(), ".topicconsole.json")
	store := &Store{path: path}
	if err := store.ImportBatch(nil); err != nil {
		t.Fatalf("ImportBatch(nil) error = %v", err)
	}
	if _, err := os.Stat(path); !os.IsNotExist(err) {
		t.Fatalf("empty batch created backing file: %v", err)
	}
}

func TestStoreImportBatchRejectsInvalidIDsWithoutMutation(t *testing.T) {
	tests := []struct {
		name     string
		profiles []Profile
	}{
		{name: "empty", profiles: []Profile{{ID: " ", Name: "Empty"}}},
		{name: "duplicate", profiles: []Profile{{ID: "conn-2", Name: "Two"}, {ID: " conn-2 ", Name: "Duplicate"}}},
		{name: "existing conflict", profiles: []Profile{{ID: " conn-1 ", Name: "Conflict"}}},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			path := filepath.Join(t.TempDir(), ".topicconsole.json")
			store := &Store{path: path}
			if _, err := store.Create(Profile{ID: "conn-1", Name: "One"}); err != nil {
				t.Fatalf("Create() error = %v", err)
			}

			if err := store.ImportBatch(tt.profiles); !errors.Is(err, apperr.ErrValidation) {
				t.Fatalf("ImportBatch() error = %v, want validation error", err)
			}
			got := store.List()
			if len(got) != 1 || got[0].ID != "conn-1" {
				t.Fatalf("profiles changed after rejected batch: %#v", got)
			}
		})
	}
}

func TestStoreImportBatchRollsBackMemoryOnSaveFailure(t *testing.T) {
	tempDir := t.TempDir()
	store := &Store{path: filepath.Join(tempDir, ".topicconsole.json")}
	if _, err := store.Create(Profile{ID: "conn-1", Name: "One"}); err != nil {
		t.Fatalf("Create() error = %v", err)
	}
	store.path = filepath.Join(tempDir, "missing", ".topicconsole.json")

	if err := store.ImportBatch([]Profile{{ID: "conn-2", Name: "Two"}}); err == nil {
		t.Fatal("ImportBatch() error = nil, want save failure")
	}
	got := store.List()
	if len(got) != 1 || got[0].ID != "conn-1" || store.ActiveProfileID() != "conn-1" {
		t.Fatalf("store state after failed batch = profiles %#v, active %q", got, store.ActiveProfileID())
	}
}
