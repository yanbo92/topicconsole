package profile

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

func TestStoreCustomTenantAddDedupesAndPersists(t *testing.T) {
	path := filepath.Join(t.TempDir(), ".pulsardesk.json")
	store := &Store{path: path}

	p, err := store.Create(Profile{ID: "c1", Name: "Local"})
	if err != nil {
		t.Fatalf("Create() error = %v", err)
	}

	if err := store.AddCustomTenant(p.ID, "alpha-app"); err != nil {
		t.Fatalf("AddCustomTenant() error = %v", err)
	}
	// duplicates (after trim) are ignored
	if err := store.AddCustomTenant(p.ID, "  alpha-app  "); err != nil {
		t.Fatalf("AddCustomTenant() duplicate error = %v", err)
	}
	// blank is rejected
	if err := store.AddCustomTenant(p.ID, "   "); err == nil {
		t.Fatalf("AddCustomTenant() expected error for blank tenant")
	}

	got, err := store.Get(p.ID)
	if err != nil {
		t.Fatalf("Get() error = %v", err)
	}
	if len(got.CustomTenants) != 1 || got.CustomTenants[0] != "alpha-app" {
		t.Fatalf("CustomTenants = %v, want [alpha-app]", got.CustomTenants)
	}

	// persisted to the JSON file
	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("ReadFile() error = %v", err)
	}
	var data storeData
	if err := json.Unmarshal(raw, &data); err != nil {
		t.Fatalf("Unmarshal() error = %v", err)
	}
	if len(data.Profiles[0].CustomTenants) != 1 || data.Profiles[0].CustomTenants[0] != "alpha-app" {
		t.Fatalf("persisted CustomTenants = %v, want [alpha-app]", data.Profiles[0].CustomTenants)
	}
}

func TestStoreCustomTenantRemove(t *testing.T) {
	path := filepath.Join(t.TempDir(), ".pulsardesk.json")
	store := &Store{path: path}

	p, err := store.Create(Profile{ID: "c1", Name: "Local"})
	if err != nil {
		t.Fatalf("Create() error = %v", err)
	}
	if err := store.AddCustomTenant(p.ID, "alpha"); err != nil {
		t.Fatalf("AddCustomTenant() error = %v", err)
	}
	if err := store.AddCustomTenant(p.ID, "beta"); err != nil {
		t.Fatalf("AddCustomTenant() error = %v", err)
	}

	if err := store.RemoveCustomTenant(p.ID, "alpha"); err != nil {
		t.Fatalf("RemoveCustomTenant() error = %v", err)
	}
	got, _ := store.Get(p.ID)
	if len(got.CustomTenants) != 1 || got.CustomTenants[0] != "beta" {
		t.Fatalf("CustomTenants = %v, want [beta]", got.CustomTenants)
	}

	// removing a non-custom tenant is a no-op
	if err := store.RemoveCustomTenant(p.ID, "missing"); err != nil {
		t.Fatalf("RemoveCustomTenant() missing error = %v", err)
	}

	// unknown profile
	if err := store.AddCustomTenant("nope", "x"); err == nil {
		t.Fatalf("AddCustomTenant() expected not-found for unknown profile")
	}
}
