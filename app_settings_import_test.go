package main

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/wailsapp/wails/v2/pkg/runtime"
	"github.com/yanbo92/topicconsole/internal/apperr"
	"github.com/yanbo92/topicconsole/internal/config"
	"github.com/yanbo92/topicconsole/internal/profile"
)

func TestImportSettingsCancellationReturnsCancelledWithoutEvent(t *testing.T) {
	eventCalled := false
	app := &App{ctx: context.Background()}

	result, err := app.importSettings(
		func(_ context.Context, options runtime.OpenDialogOptions) (string, error) {
			if len(options.Filters) != 1 || options.Filters[0].Pattern != "*.json" {
				t.Fatalf("dialog filters = %#v, want one JSON filter", options.Filters)
			}
			return "", nil
		},
		func(string, any) {
			eventCalled = true
		},
	)
	if err != nil {
		t.Fatalf("importSettings() error = %v", err)
	}
	if !result.Cancelled {
		t.Fatal("importSettings() cancelled = false, want true")
	}
	if result.Imported != 0 || result.Skipped != 0 {
		t.Fatalf("importSettings() counts = imported %d, skipped %d; want zero", result.Imported, result.Skipped)
	}
	if eventCalled {
		t.Fatal("import event emitted after dialog cancellation")
	}
}

func TestImportSettingsRejectsInvalidDocumentBeforeMutation(t *testing.T) {
	app, root := newImportTestApp(t)
	if _, err := app.profileStore.Create(profile.Profile{ID: "local", Name: "Local"}); err != nil {
		t.Fatalf("Create() error = %v", err)
	}
	before, err := os.ReadFile(app.profileStore.Path())
	if err != nil {
		t.Fatalf("ReadFile() before import error = %v", err)
	}
	path := writeImportFixture(t, root, `{
  "connections": [
    {"id":"duplicate","name":"First","caCertPEM":"must not be written"},
    {"id":"duplicate","name":"Second"}
  ]
}`)
	eventCalled := false

	result, err := runImportSettings(app, path, func(string, any) { eventCalled = true })

	if !errors.Is(err, apperr.ErrValidation) {
		t.Fatalf("importSettings() error = %v, want validation error", err)
	}
	if result != (ImportSettingsResult{}) {
		t.Fatalf("importSettings() result = %#v, want zero result", result)
	}
	after, readErr := os.ReadFile(app.profileStore.Path())
	if readErr != nil {
		t.Fatalf("ReadFile() after import error = %v", readErr)
	}
	if string(after) != string(before) {
		t.Fatalf("profile store changed after invalid import\nbefore: %s\nafter: %s", before, after)
	}
	var certificatePaths []string
	walkErr := filepath.Walk(root, func(path string, info os.FileInfo, err error) error {
		if err != nil {
			return err
		}
		if !info.IsDir() && info.Name() == "ca.pem" {
			certificatePaths = append(certificatePaths, path)
		}
		return nil
	})
	if walkErr != nil || len(certificatePaths) != 0 {
		t.Fatalf("certificate files after invalid import = %v, walk error = %v", certificatePaths, walkErr)
	}
	if eventCalled {
		t.Fatal("import event emitted after invalid import")
	}
}

func TestImportSettingsImportsNewProfilesAndSkipsExistingIDs(t *testing.T) {
	app, root := newImportTestApp(t)
	if _, err := app.profileStore.Create(profile.Profile{ID: "conn-1", Name: "Local"}); err != nil {
		t.Fatalf("Create() error = %v", err)
	}
	path := writeImportFixture(t, root, `{
  "connections": [
    {"id":"conn-1","name":"Must not overwrite"},
    {
      "id":"conn-2",
      "name":"Imported",
      "pulsar":{"serviceURL":"pulsar://localhost:6650"},
      "auth":{"mode":"TOKEN"},
      "token":"profile-token",
	      "tls":{
	        "enabled":true,
	        "caCertPath":"/untrusted/ca.pem",
	        "clientCertPath":"/untrusted/client-cert.pem",
	        "clientKeyPath":"/untrusted/client-key.pem"
	      },
	      "credentials":[{"id":"cred-1","name":"Admin","auth":{"mode":"TOKEN"},"token":"credential-token"}],
	      "activeCredentialID":"cred-1",
	      "caCertPEM":"test-ca",
	      "clientCertPEM":"test-client-cert",
	      "clientKeyPEM":"test-client-key"
    }
  ]
}`)
	var events []string

	result, err := runImportSettings(app, path, func(name string, _ any) { events = append(events, name) })

	if err != nil {
		t.Fatalf("importSettings() error = %v", err)
	}
	if result.Cancelled || result.Imported != 1 || result.Skipped != 1 {
		t.Fatalf("importSettings() result = %#v, want imported 1 and skipped 1", result)
	}
	if len(events) != 1 || events[0] != "profiles:imported" {
		t.Fatalf("events = %#v, want one profiles:imported event", events)
	}
	profiles := app.profileStore.List()
	if len(profiles) != 2 || profiles[0].Name != "Local" || profiles[1].ID != "conn-2" {
		t.Fatalf("profiles = %#v", profiles)
	}
	imported := profiles[1]
	if imported.Token != "profile-token" || imported.ActiveCredentialID != "cred-1" || len(imported.Credentials) != 1 {
		t.Fatalf("imported profile data = %#v", imported)
	}
	certificateRoot := importCertificateRoot(t)
	assertImportedCertificate(t, certificateRoot, imported.TLS.CACertPath, "ca.pem", "test-ca")
	assertImportedCertificate(t, certificateRoot, imported.TLS.ClientCertPath, "client-cert.pem", "test-client-cert")
	assertImportedCertificate(t, certificateRoot, imported.TLS.ClientKeyPath, "client-key.pem", "test-client-key")
	if filepath.Base(filepath.Dir(imported.TLS.CACertPath)) == imported.ID {
		t.Fatalf("certificate directory uses imported profile ID: %q", imported.TLS.CACertPath)
	}
}

func TestImportSettingsEmptyDocumentIsNoOp(t *testing.T) {
	app, root := newImportTestApp(t)
	path := writeImportFixture(t, root, `{"connections":[]}`)
	before, err := os.ReadFile(app.profileStore.Path())
	if err != nil {
		t.Fatalf("ReadFile() before import error = %v", err)
	}
	eventCalled := false

	result, err := runImportSettings(app, path, func(string, any) { eventCalled = true })

	if err != nil {
		t.Fatalf("importSettings() error = %v", err)
	}
	if result != (ImportSettingsResult{}) {
		t.Fatalf("importSettings() result = %#v, want completed no-op", result)
	}
	if eventCalled {
		t.Fatal("import event emitted for empty import")
	}
	after, readErr := os.ReadFile(app.profileStore.Path())
	if readErr != nil {
		t.Fatalf("ReadFile() after import error = %v", readErr)
	}
	if string(after) != string(before) {
		t.Fatalf("empty import changed profile store\nbefore: %s\nafter: %s", before, after)
	}
}

func TestImportSettingsAllExistingProfilesAreSkippedWithoutEvent(t *testing.T) {
	app, root := newImportTestApp(t)
	if _, err := app.profileStore.Create(profile.Profile{ID: "conn-1", Name: "Local"}); err != nil {
		t.Fatalf("Create() error = %v", err)
	}
	path := writeImportFixture(t, root, `{"connections":[{"id":"conn-1","name":"Backup"}]}`)
	eventCalled := false

	result, err := runImportSettings(app, path, func(string, any) { eventCalled = true })

	if err != nil {
		t.Fatalf("importSettings() error = %v", err)
	}
	if result.Imported != 0 || result.Skipped != 1 || result.Cancelled {
		t.Fatalf("importSettings() result = %#v, want skipped 1", result)
	}
	if eventCalled {
		t.Fatal("import event emitted when all profiles were skipped")
	}
	profiles := app.profileStore.List()
	if len(profiles) != 1 || profiles[0].Name != "Local" {
		t.Fatalf("profiles after skipped import = %#v", profiles)
	}
}

func TestImportSettingsPropagatesBatchPersistenceFailure(t *testing.T) {
	app, root := newImportTestApp(t)
	path := writeImportFixture(t, root, `{"connections":[{"id":"conn-1","name":"One","caCertPEM":"test-ca"}]}`)
	certificateRoot := importCertificateRoot(t)
	preExistingDirectory := filepath.Join(certificateRoot, "pre-existing")
	if err := os.MkdirAll(preExistingDirectory, 0o700); err != nil {
		t.Fatalf("MkdirAll(pre-existing certificate directory) error = %v", err)
	}
	if err := os.Mkdir(app.profileStore.Path()+".tmp", 0o700); err != nil {
		t.Fatalf("Mkdir() error = %v", err)
	}
	eventCalled := false

	result, err := runImportSettings(app, path, func(string, any) { eventCalled = true })

	if err == nil {
		t.Fatal("importSettings() error = nil, want persistence failure")
	}
	if result != (ImportSettingsResult{}) {
		t.Fatalf("importSettings() result = %#v, want zero result", result)
	}
	if profiles := app.profileStore.List(); len(profiles) != 0 {
		t.Fatalf("profiles after failed import = %#v", profiles)
	}
	if eventCalled {
		t.Fatal("import event emitted after persistence failure")
	}
	entries, readErr := os.ReadDir(certificateRoot)
	if readErr != nil {
		t.Fatalf("ReadDir(certificate root) error = %v", readErr)
	}
	if len(entries) != 1 || entries[0].Name() != "pre-existing" || !entries[0].IsDir() {
		t.Fatalf("certificate artifacts remain after persistence failure: %#v", entries)
	}
}

func TestImportSettingsPropagatesCertificateRestoreFailure(t *testing.T) {
	app, root := newImportTestApp(t)
	path := writeImportFixture(t, root, `{"connections":[{"id":"conn-1","name":"One","caCertPEM":"test-ca"}]}`)
	certificateRoot := importCertificateRoot(t)
	if err := os.WriteFile(certificateRoot, []byte("not a directory"), 0o600); err != nil {
		t.Fatalf("WriteFile(certificate root) error = %v", err)
	}
	eventCalled := false

	result, err := runImportSettings(app, path, func(string, any) { eventCalled = true })

	if err == nil {
		t.Fatal("importSettings() error = nil, want certificate restore failure")
	}
	if result != (ImportSettingsResult{}) {
		t.Fatalf("importSettings() result = %#v, want zero result", result)
	}
	if profiles := app.profileStore.List(); len(profiles) != 0 {
		t.Fatalf("profiles after certificate failure = %#v", profiles)
	}
	if eventCalled {
		t.Fatal("import event emitted after certificate restore failure")
	}
	if info, statErr := os.Stat(certificateRoot); statErr != nil || !info.Mode().IsRegular() {
		t.Fatalf("unowned certificate root marker changed: info %#v, error %v", info, statErr)
	}
}

func TestImportSettingsClearsUntrustedCertificatePathsWithoutEmbeddedMaterial(t *testing.T) {
	app, root := newImportTestApp(t)
	path := writeImportFixture(t, root, `{
  "connections": [{
    "id":"conn-1",
    "name":"One",
    "tls":{
      "enabled":true,
      "caCertPath":"/untrusted/ca.pem",
      "clientCertPath":"/untrusted/client-cert.pem",
      "clientKeyPath":"/untrusted/client-key.pem"
    }
  }]
}`)

	result, err := runImportSettings(app, path, func(string, any) {})

	if err != nil {
		t.Fatalf("importSettings() error = %v", err)
	}
	if result.Imported != 1 {
		t.Fatalf("importSettings() result = %#v, want one import", result)
	}
	profiles := app.profileStore.List()
	if len(profiles) != 1 {
		t.Fatalf("profiles = %#v", profiles)
	}
	tls := profiles[0].TLS
	if tls.CACertPath != "" || tls.ClientCertPath != "" || tls.ClientKeyPath != "" {
		t.Fatalf("untrusted certificate paths were persisted: %#v", tls)
	}
	if _, statErr := os.Stat(filepath.Join(mustConfigDir(t), "certs")); !os.IsNotExist(statErr) {
		t.Fatalf("certificate root created without embedded material: %v", statErr)
	}
}

func TestImportSettingsKeepsExecutableDirectoryConfigSelected(t *testing.T) {
	app, root, executableConfigPath := newExecutableConfigImportTestApp(t)
	path := writeImportFixture(t, root, `{"connections":[{"id":"conn-1","name":"One","caCertPEM":"test-ca"}]}`)

	result, err := runImportSettings(app, path, func(string, any) {})

	if err != nil {
		t.Fatalf("importSettings() error = %v", err)
	}
	if result.Imported != 1 || app.profileStore.Path() != executableConfigPath {
		t.Fatalf("result = %#v, profile path = %q", result, app.profileStore.Path())
	}
	reloaded, err := profile.NewStore()
	if err != nil {
		t.Fatalf("profile.NewStore() after import error = %v", err)
	}
	profiles := reloaded.List()
	if reloaded.Path() != executableConfigPath || len(profiles) != 1 || profiles[0].ID != "conn-1" {
		t.Fatalf("reloaded store path = %q, profiles = %#v", reloaded.Path(), profiles)
	}
	assertImportedCertificate(t, importCertificateRoot(t), profiles[0].TLS.CACertPath, "ca.pem", "test-ca")
}

func newImportTestApp(t *testing.T) (*App, string) {
	t.Helper()
	root := t.TempDir()
	work := configureImportTestEnvironment(t, root)
	if err := os.WriteFile(filepath.Join(work, ".topicconsole.json"), []byte("{}"), 0o600); err != nil {
		t.Fatalf("WriteFile(empty profile store) error = %v", err)
	}

	store, err := profile.NewStore()
	if err != nil {
		t.Fatalf("profile.NewStore() error = %v", err)
	}
	return &App{ctx: context.Background(), profileStore: store}, root
}

func newExecutableConfigImportTestApp(t *testing.T) (*App, string, string) {
	t.Helper()
	root := t.TempDir()
	configureImportTestEnvironment(t, root)
	executablePath, err := os.Executable()
	if err != nil {
		t.Fatalf("os.Executable() error = %v", err)
	}
	configPath := filepath.Join(filepath.Dir(executablePath), ".topicconsole.json")
	if _, err := os.Stat(configPath); err == nil {
		t.Skipf("executable config already exists at %q", configPath)
	} else if !os.IsNotExist(err) {
		t.Fatalf("Stat(executable config) error = %v", err)
	}
	if err := os.WriteFile(configPath, []byte("{}"), 0o600); err != nil {
		t.Fatalf("WriteFile(executable config) error = %v", err)
	}
	t.Cleanup(func() {
		_ = os.Remove(configPath)
		_ = os.Remove(configPath + ".tmp")
	})

	store, err := profile.NewStore()
	if err != nil {
		t.Fatalf("profile.NewStore() error = %v", err)
	}
	if store.Path() != configPath {
		t.Fatalf("profile store path = %q, want executable config %q", store.Path(), configPath)
	}
	return &App{ctx: context.Background(), profileStore: store}, root, configPath
}

func configureImportTestEnvironment(t *testing.T, root string) string {
	t.Helper()
	home := filepath.Join(root, "home")
	work := filepath.Join(root, "work")
	for _, directory := range []string{home, work} {
		if err := os.Mkdir(directory, 0o700); err != nil {
			t.Fatalf("Mkdir(%q) error = %v", directory, err)
		}
	}
	t.Setenv("HOME", home)
	t.Setenv("XDG_CONFIG_HOME", filepath.Join(home, ".config"))
	t.Setenv("APPDATA", filepath.Join(home, "AppData", "Roaming"))
	t.Setenv("USERPROFILE", home)
	t.Chdir(work)
	return work
}

func mustConfigDir(t *testing.T) string {
	t.Helper()
	directory, err := config.Dir()
	if err != nil {
		t.Fatalf("config.Dir() error = %v", err)
	}
	return directory
}

func importCertificateRoot(t *testing.T) string {
	t.Helper()
	return filepath.Join(mustConfigDir(t), "certs")
}

func assertImportedCertificate(t *testing.T, root, path, wantName, wantContent string) {
	t.Helper()
	relative, err := filepath.Rel(root, path)
	if err != nil || relative == ".." || strings.HasPrefix(relative, ".."+string(os.PathSeparator)) || filepath.IsAbs(relative) {
		t.Fatalf("certificate path %q escapes root %q: relative %q, error %v", path, root, relative, err)
	}
	if filepath.Base(path) != wantName {
		t.Fatalf("certificate path = %q, want filename %q", path, wantName)
	}
	content, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("ReadFile(%q) error = %v", path, err)
	}
	if string(content) != wantContent {
		t.Fatalf("certificate %q = %q, want %q", path, content, wantContent)
	}
}

func writeImportFixture(t *testing.T, root, content string) string {
	t.Helper()
	path := filepath.Join(root, "settings-import.json")
	if err := os.WriteFile(path, []byte(content), 0o600); err != nil {
		t.Fatalf("WriteFile() error = %v", err)
	}
	return path
}

func runImportSettings(app *App, path string, emitEvent func(string, any)) (ImportSettingsResult, error) {
	return app.importSettings(
		func(context.Context, runtime.OpenDialogOptions) (string, error) { return path, nil },
		emitEvent,
	)
}
