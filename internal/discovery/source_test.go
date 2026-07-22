package discovery

import (
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"testing"
)

func TestListConnectorSourcesIncludesInvalidDiskFiles(t *testing.T) {
	manager, connectorsDir := newSourceTestManager(t)
	if err := os.WriteFile(filepath.Join(connectorsDir, "broken.hcl"), []byte("id =\n"), 0o644); err != nil {
		t.Fatalf("write broken source: %v", err)
	}
	if err := os.WriteFile(filepath.Join(connectorsDir, "ignored.yaml"), []byte("id: ignored\n"), 0o644); err != nil {
		t.Fatalf("write ignored YAML: %v", err)
	}

	sources, err := manager.ListConnectorSources()
	if err != nil {
		t.Fatalf("ListConnectorSources() error = %v", err)
	}
	if len(sources) != 2 {
		t.Fatalf("sources = %#v, want seeded and broken HCL files", sources)
	}
	if sources[0].Filename != "broken.hcl" || sources[0].Valid || len(sources[0].Diagnostics) == 0 {
		t.Fatalf("broken source = %#v, want visible invalid source with diagnostics", sources[0])
	}
	if sources[1].Filename != "docker-pulsar.hcl" || !sources[1].Valid || !sources[1].Bundled {
		t.Fatalf("bundled source = %#v, want valid bundled docker-pulsar", sources[1])
	}
}

func TestReadConnectorSourceReturnsExactBundledSource(t *testing.T) {
	manager, _ := newSourceTestManager(t)
	source, err := manager.ReadConnectorSource("docker-pulsar.hcl")
	if err != nil {
		t.Fatalf("ReadConnectorSource() error = %v", err)
	}
	if source.Filename != "docker-pulsar.hcl" || !source.Bundled || source.Source != string(dockerPulsarConnector) {
		t.Fatalf("ReadConnectorSource() = %#v, want exact bundled source", source)
	}
}

func TestValidateConnectorSourceReturnsRangesWithoutMutation(t *testing.T) {
	manager, connectorsDir := newSourceTestManager(t)
	beforeDisk, err := os.ReadFile(filepath.Join(connectorsDir, "docker-pulsar.hcl"))
	if err != nil {
		t.Fatalf("read source before validation: %v", err)
	}
	beforeActive := manager.ListConnectors()

	validation := manager.ValidateConnectorSource(ValidateConnectorSourceRequest{
		Filename: "docker-pulsar.hcl",
		Source:   "id =\n",
	})
	if validation.Valid || len(validation.Diagnostics) == 0 {
		t.Fatalf("validation = %#v, want invalid diagnostics", validation)
	}
	diagnostic := validation.Diagnostics[0]
	if diagnostic.Severity != "error" || diagnostic.StartLine == 0 || diagnostic.StartColumn == 0 || diagnostic.EndLine == 0 || diagnostic.EndColumn == 0 {
		t.Fatalf("diagnostic = %#v, want error with HCL source range", diagnostic)
	}

	afterDisk, err := os.ReadFile(filepath.Join(connectorsDir, "docker-pulsar.hcl"))
	if err != nil {
		t.Fatalf("read source after validation: %v", err)
	}
	if string(afterDisk) != string(beforeDisk) {
		t.Fatal("validation changed connector source on disk")
	}
	if afterActive := manager.ListConnectors(); !slices.EqualFunc(afterActive, beforeActive, func(a, b ConnectorInfo) bool {
		return a.ID == b.ID && a.Name == b.Name && a.Runtime == b.Runtime
	}) {
		t.Fatalf("validation changed active connectors: before=%#v after=%#v", beforeActive, afterActive)
	}

	semantic := manager.ValidateConnectorSource(ValidateConnectorSourceRequest{
		Filename: "docker-pulsar.hcl",
		Source:   strings.Replace(minimalConnectorHCL("docker-pulsar", "Invalid Runtime"), `runtime = "ssh"`, `runtime = "unsupported"`, 1),
	})
	if semantic.Valid || len(semantic.Diagnostics) == 0 || !strings.Contains(semantic.Diagnostics[len(semantic.Diagnostics)-1].Detail, "not supported") {
		t.Fatalf("semantic validation = %#v, want actionable connector-schema error", semantic)
	}
}

func TestSaveConnectorSourceAtomicallyReloadsActiveConnectors(t *testing.T) {
	manager, connectorsDir := newSourceTestManager(t)
	source := minimalConnectorHCL("docker-pulsar", "Edited In App")

	info, err := manager.SaveConnectorSource(SaveConnectorSourceRequest{
		Filename: "docker-pulsar.hcl",
		Source:   source,
	})
	if err != nil {
		t.Fatalf("SaveConnectorSource() error = %v", err)
	}
	if !info.Valid || !info.Bundled || info.Name != "Edited In App" {
		t.Fatalf("saved source info = %#v", info)
	}
	active := manager.ListConnectors()
	if len(active) != 1 || active[0].Name != "Edited In App" {
		t.Fatalf("active connectors after save = %#v", active)
	}
	data, err := os.ReadFile(filepath.Join(connectorsDir, "docker-pulsar.hcl"))
	if err != nil {
		t.Fatalf("read saved source: %v", err)
	}
	if string(data) != source {
		t.Fatalf("saved source = %q, want exact editor source", data)
	}
	stat, err := os.Stat(filepath.Join(connectorsDir, "docker-pulsar.hcl"))
	if err != nil {
		t.Fatalf("stat saved source: %v", err)
	}
	if stat.Mode().Perm() != 0o644 {
		t.Fatalf("saved source permissions = %o, want 644", stat.Mode().Perm())
	}
	entries, err := os.ReadDir(connectorsDir)
	if err != nil {
		t.Fatalf("read connectors dir: %v", err)
	}
	for _, entry := range entries {
		if strings.HasPrefix(entry.Name(), ".connector-") {
			t.Fatalf("atomic save left temporary file %q", entry.Name())
		}
	}
}

func TestInvalidSavePreservesDiskAndActiveConnectors(t *testing.T) {
	manager, connectorsDir := newSourceTestManager(t)
	good := minimalConnectorHCL("docker-pulsar", "Known Good")
	if _, err := manager.SaveConnectorSource(SaveConnectorSourceRequest{Filename: "docker-pulsar.hcl", Source: good}); err != nil {
		t.Fatalf("save known-good source: %v", err)
	}

	if _, err := manager.SaveConnectorSource(SaveConnectorSourceRequest{Filename: "docker-pulsar.hcl", Source: "id =\n"}); err == nil {
		t.Fatal("SaveConnectorSource() accepted invalid source")
	}
	data, err := os.ReadFile(filepath.Join(connectorsDir, "docker-pulsar.hcl"))
	if err != nil {
		t.Fatalf("read source after rejected save: %v", err)
	}
	if string(data) != good {
		t.Fatalf("invalid save changed disk source: %q", data)
	}
	active := manager.ListConnectors()
	if len(active) != 1 || active[0].Name != "Known Good" {
		t.Fatalf("invalid save changed active connectors: %#v", active)
	}
}

func TestAtomicReplaceFailurePreservesDiskAndActiveConnectors(t *testing.T) {
	manager, connectorsDir := newSourceTestManager(t)
	beforeDisk, err := os.ReadFile(filepath.Join(connectorsDir, "docker-pulsar.hcl"))
	if err != nil {
		t.Fatalf("read source before failed replace: %v", err)
	}
	beforeActive := manager.ListConnectors()
	originalReplace := replaceConnectorSource
	replaceConnectorSource = func(_, _ string) error { return os.ErrPermission }
	t.Cleanup(func() { replaceConnectorSource = originalReplace })

	_, err = manager.SaveConnectorSource(SaveConnectorSourceRequest{
		Filename: "docker-pulsar.hcl",
		Source:   minimalConnectorHCL("docker-pulsar", "Should Not Apply"),
	})
	if err == nil {
		t.Fatal("SaveConnectorSource() succeeded when atomic replace failed")
	}
	afterDisk, readErr := os.ReadFile(filepath.Join(connectorsDir, "docker-pulsar.hcl"))
	if readErr != nil {
		t.Fatalf("read source after failed replace: %v", readErr)
	}
	if string(afterDisk) != string(beforeDisk) {
		t.Fatal("failed atomic replace changed connector source on disk")
	}
	afterActive := manager.ListConnectors()
	if len(afterActive) != len(beforeActive) || afterActive[0].Name != beforeActive[0].Name {
		t.Fatalf("failed atomic replace changed active connectors: before=%#v after=%#v", beforeActive, afterActive)
	}
}

func TestRestoreConnectorSourceRestoresBundledBytesAndReloads(t *testing.T) {
	manager, connectorsDir := newSourceTestManager(t)
	custom := minimalConnectorHCL("docker-pulsar", "Customized")
	if _, err := manager.SaveConnectorSource(SaveConnectorSourceRequest{Filename: "docker-pulsar.hcl", Source: custom}); err != nil {
		t.Fatalf("save customized source: %v", err)
	}

	info, err := manager.RestoreConnectorSource("docker-pulsar.hcl")
	if err != nil {
		t.Fatalf("RestoreConnectorSource() error = %v", err)
	}
	if !info.Valid || !info.Bundled || info.Name != "Local Docker Pulsar" {
		t.Fatalf("restored source info = %#v", info)
	}
	data, err := os.ReadFile(filepath.Join(connectorsDir, "docker-pulsar.hcl"))
	if err != nil {
		t.Fatalf("read restored source: %v", err)
	}
	if string(data) != string(dockerPulsarConnector) {
		t.Fatal("restore did not write exact embedded connector source")
	}
	active := manager.ListConnectors()
	if len(active) != 1 || active[0].Name != "Local Docker Pulsar" {
		t.Fatalf("active connectors after restore = %#v", active)
	}
}

func TestConcurrentSourceSavesKeepDiskAndActiveConnectorsInSync(t *testing.T) {
	manager, connectorsDir := newSourceTestManager(t)
	names := []string{"Concurrent A", "Concurrent B"}
	start := make(chan struct{})
	errors := make(chan error, len(names))
	var wait sync.WaitGroup
	for _, name := range names {
		wait.Add(1)
		go func() {
			defer wait.Done()
			<-start
			_, err := manager.SaveConnectorSource(SaveConnectorSourceRequest{
				Filename: "docker-pulsar.hcl",
				Source:   minimalConnectorHCL("docker-pulsar", name),
			})
			errors <- err
		}()
	}
	close(start)
	wait.Wait()
	close(errors)
	for err := range errors {
		if err != nil {
			t.Fatalf("concurrent SaveConnectorSource() error = %v", err)
		}
	}

	data, err := os.ReadFile(filepath.Join(connectorsDir, "docker-pulsar.hcl"))
	if err != nil {
		t.Fatalf("read source after concurrent saves: %v", err)
	}
	validation := validateConnectorSource("docker-pulsar.hcl", data)
	if !validation.Valid {
		t.Fatalf("disk source after concurrent saves is invalid: %#v", validation.Diagnostics)
	}
	active := manager.ListConnectors()
	if len(active) != 1 || active[0].Name != validation.Name {
		t.Fatalf("disk connector name %q does not match active connectors %#v", validation.Name, active)
	}
}

func TestConnectorSourceOperationsRejectUnsafePaths(t *testing.T) {
	manager, _ := newSourceTestManager(t)
	unsafe := []string{"", "../escape.hcl", "/tmp/escape.hcl", "nested/source.hcl", `nested\source.hcl`, "source.yaml"}
	for _, filename := range unsafe {
		t.Run(filename, func(t *testing.T) {
			if _, err := manager.ReadConnectorSource(filename); err == nil {
				t.Fatal("ReadConnectorSource() accepted unsafe filename")
			}
			if validation := manager.ValidateConnectorSource(ValidateConnectorSourceRequest{Filename: filename, Source: minimalConnectorHCL("safe", "Safe")}); validation.Valid {
				t.Fatalf("ValidateConnectorSource() accepted unsafe filename: %#v", validation)
			}
			if _, err := manager.SaveConnectorSource(SaveConnectorSourceRequest{Filename: filename, Source: minimalConnectorHCL("safe", "Safe")}); err == nil {
				t.Fatal("SaveConnectorSource() accepted unsafe filename")
			}
			if _, err := manager.RestoreConnectorSource(filename); err == nil {
				t.Fatal("RestoreConnectorSource() accepted unsafe filename")
			}
		})
	}
	if _, err := manager.RestoreConnectorSource("custom.hcl"); err == nil || !strings.Contains(err.Error(), "not bundled") {
		t.Fatalf("RestoreConnectorSource(non-bundled) error = %v", err)
	}
}

func TestReadConnectorSourceRejectsSymlink(t *testing.T) {
	manager, connectorsDir := newSourceTestManager(t)
	target := filepath.Join(t.TempDir(), "outside.hcl")
	if err := os.WriteFile(target, []byte("secret outside content"), 0o600); err != nil {
		t.Fatalf("write symlink target: %v", err)
	}
	if err := os.Symlink(target, filepath.Join(connectorsDir, "linked.hcl")); err != nil {
		t.Skipf("symlinks unavailable: %v", err)
	}
	if _, err := manager.ReadConnectorSource("linked.hcl"); err == nil {
		t.Fatal("ReadConnectorSource() followed a connector symlink")
	}
	sources, err := manager.ListConnectorSources()
	if err != nil {
		t.Fatalf("ListConnectorSources() error = %v", err)
	}
	for _, source := range sources {
		if source.Filename == "linked.hcl" {
			if source.Valid || len(source.Diagnostics) == 0 {
				t.Fatalf("symlink source = %#v, want visible but invalid", source)
			}
			return
		}
	}
	t.Fatal("symlink HCL source was not listed")
}

func newSourceTestManager(t *testing.T) (*Manager, string) {
	t.Helper()
	connectorsDir := ConnectorsDir(t.TempDir())
	if err := EnsureSeeded(connectorsDir); err != nil {
		t.Fatalf("EnsureSeeded() error = %v", err)
	}
	connectors, err := LoadConnectors(connectorsDir)
	if err != nil {
		t.Fatalf("LoadConnectors() error = %v", err)
	}
	byID := make(map[string]Connector, len(connectors))
	for _, connector := range connectors {
		byID[connector.ID] = connector
	}
	return &Manager{connectors: byID, connectorsDir: connectorsDir}, connectorsDir
}
