package discovery

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestEnsureSeededWritesMissingThenPreservesExisting(t *testing.T) {
	dir := t.TempDir()
	connectorsDir := ConnectorsDir(dir)

	if err := EnsureSeeded(connectorsDir); err != nil {
		t.Fatalf("EnsureSeeded() error = %v", err)
	}
	path := filepath.Join(connectorsDir, "docker-pulsar.hcl")
	if _, err := os.Stat(path); err != nil {
		t.Fatalf("seeded connector not written: %v", err)
	}

	// A user edit must survive a later re-seed.
	custom := []byte("id = \"docker-pulsar\"\nname = \"Edited\"\n")
	if err := os.WriteFile(path, custom, 0o644); err != nil {
		t.Fatalf("rewrite connector: %v", err)
	}
	if err := EnsureSeeded(connectorsDir); err != nil {
		t.Fatalf("re-seed error = %v", err)
	}
	got, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("read connector: %v", err)
	}
	if string(got) != string(custom) {
		t.Fatalf("user edit overwritten by seed")
	}
}

func TestEnsureSeededSkipsWhenUserConnectorPresent(t *testing.T) {
	connectorsDir := ConnectorsDir(t.TempDir())
	if err := os.MkdirAll(connectorsDir, 0o755); err != nil {
		t.Fatalf("mkdir: %v", err)
	}
	// A user's own connector already occupies the directory; seeding must not add ours.
	userPath := filepath.Join(connectorsDir, "my-cluster.hcl")
	if err := os.WriteFile(userPath, []byte(minimalConnectorHCL("my-cluster", "Mine")), 0o644); err != nil {
		t.Fatalf("write user connector: %v", err)
	}
	if err := EnsureSeeded(connectorsDir); err != nil {
		t.Fatalf("EnsureSeeded() error = %v", err)
	}
	if _, err := os.Stat(filepath.Join(connectorsDir, "docker-pulsar.hcl")); !os.IsNotExist(err) {
		t.Fatalf("bundled connector was seeded despite existing user connector (stat err = %v)", err)
	}
}

func TestConnectorsDirUsesConnectorsDirectory(t *testing.T) {
	got := ConnectorsDir("/tmp/topicconsole")
	want := filepath.Join("/tmp/topicconsole", "connectors")
	if got != want {
		t.Fatalf("ConnectorsDir() = %q, want %q", got, want)
	}
}

func TestLoadConnectorsDiskWinsOverBundled(t *testing.T) {
	connectorsDir := ConnectorsDir(t.TempDir())
	if err := os.MkdirAll(connectorsDir, 0o755); err != nil {
		t.Fatalf("mkdir: %v", err)
	}
	// Disk connector shadows the bundled docker-pulsar id; LoadConnectors must prefer it
	// and must not also append the bundled copy.
	disk := []byte(minimalConnectorHCL("docker-pulsar", "Disk Override"))
	if err := os.WriteFile(filepath.Join(connectorsDir, "docker-pulsar.hcl"), disk, 0o644); err != nil {
		t.Fatalf("write disk connector: %v", err)
	}
	connectors, err := LoadConnectors(connectorsDir)
	if err != nil {
		t.Fatalf("LoadConnectors() error = %v", err)
	}
	if len(connectors) != 1 {
		t.Fatalf("expected 1 connector (disk wins, no duplicate), got %d", len(connectors))
	}
	if connectors[0].Name != "Disk Override" {
		t.Fatalf("disk connector did not win: %#v", connectors[0])
	}
}

func TestLoadConnectorsFallsBackToBundled(t *testing.T) {
	// Empty connectors dir: bundled docker-pulsar is still available as fallback.
	connectorsDir := ConnectorsDir(t.TempDir())
	connectors, err := LoadConnectors(connectorsDir)
	if err != nil {
		t.Fatalf("LoadConnectors() error = %v", err)
	}
	if len(connectors) != 1 || connectors[0].ID != "docker-pulsar" {
		t.Fatalf("expected bundled docker-pulsar fallback, got %#v", connectors)
	}
}

func TestDockerPulsarConnectorDiscoversPortsAndToken(t *testing.T) {
	connector, err := parseConnector(dockerPulsarConnector, "test")
	if err != nil {
		t.Fatalf("parseConnector() error = %v", err)
	}
	ask := make(map[string]bool)
	for _, in := range connector.Info().Inputs {
		ask[in.Name] = in.Ask
	}
	if !ask["containerName"] {
		t.Fatal("containerName should be user-facing")
	}

	resolved, err := connector.resolveInputs(nil)
	if err != nil {
		t.Fatalf("resolveInputs() error = %v", err)
	}
	if resolved["containerName"] != "pulsar" {
		t.Fatalf("containerName default = %q", resolved["containerName"])
	}

	if connector.Runtime != "local" {
		t.Fatalf("runtime = %q, want local", connector.Runtime)
	}
	if len(connector.Steps) != 2 {
		t.Fatalf("steps = %d, want 2", len(connector.Steps))
	}
	wantParseTypes := []string{"json", "text"}
	for i, want := range wantParseTypes {
		if got := connector.Steps[i].Parse.Type; got != want {
			t.Fatalf("step %d parse type = %q, want %q", i, got, want)
		}
	}
	if connector.SchemaCopy != nil {
		t.Fatalf("SchemaCopy = %#v, want nil", connector.SchemaCopy)
	}
	if !connector.Steps[1].Parse.Sensitive {
		t.Fatal("admin token step must be sensitive")
	}
	if len(connector.Outputs.Profile.Credentials) != 1 || connector.Outputs.Profile.Credentials[0].Name != "admin" {
		t.Fatalf("credentials = %#v, want admin credential", connector.Outputs.Profile.Credentials)
	}
}

func TestParseConnectorSupportsAllParseBlocks(t *testing.T) {
	tests := []struct {
		name      string
		parseBody string
	}{
		{name: "text", parseBody: `parse "text" { field = "value" }`},
		{name: "lines", parseBody: `parse "lines" { field = "values" }`},
		{name: "regex", parseBody: `parse "regex" {
  field   = "value"
  pattern = "^value=(.+)$"
}`},
		{name: "json", parseBody: `parse "json" { fields = { value = "$.value" } }`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			source := minimalConnectorHCL("parse-"+tt.name, "Parse "+tt.name) + `
step "read" {
  command = "echo test"
  ` + tt.parseBody + `
}
`
			connector, err := parseConnector([]byte(source), tt.name+".hcl")
			if err != nil {
				t.Fatalf("parseConnector() error = %v", err)
			}
			if len(connector.Steps) != 1 || connector.Steps[0].Parse.Type != tt.name {
				t.Fatalf("steps = %#v", connector.Steps)
			}
		})
	}
}

func TestParseConnectorSupportsLocalRuntime(t *testing.T) {
	source := strings.Replace(minimalConnectorHCL("local", "Local"), `runtime = "ssh"`, `runtime = "local"`, 1)
	connector, err := parseConnector([]byte(source), "local.hcl")
	if err != nil {
		t.Fatalf("parseConnector() error = %v", err)
	}
	if connector.Runtime != "local" {
		t.Fatalf("Runtime = %q, want local", connector.Runtime)
	}
}

func TestParseConnectorSupportsBothSchemaCopyModes(t *testing.T) {
	tests := []struct {
		name string
		body string
	}{
		{name: "archive", body: `schema_copy {
  command    = "tar"
  target_dir = "schemas/archive"
}`},
		{name: "per-file", body: `schema_copy {
  per_file_command = "cat file"
  target_dir       = "schemas/files"
}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			connector, err := parseConnector([]byte(minimalConnectorHCL("schema-"+tt.name, "Schema "+tt.name)+tt.body), tt.name+".hcl")
			if err != nil {
				t.Fatalf("parseConnector() error = %v", err)
			}
			if connector.SchemaCopy == nil {
				t.Fatalf("SchemaCopy is nil")
			}
		})
	}
}

func TestParseConnectorRejectsAmbiguousSchemaCopyMode(t *testing.T) {
	source := minimalConnectorHCL("schema-both", "Schema Both") + `
schema_copy {
  command          = "tar"
  per_file_command = "cat file"
  target_dir       = "schemas"
}
`
	if _, err := parseConnector([]byte(source), "schema-both.hcl"); err == nil {
		t.Fatal("expected error when both schema copy modes are set")
	}
}

func TestParseConnectorRejectsRequiredHiddenInputWithoutDefault(t *testing.T) {
	bad := []byte(minimalConnectorHCL("bad", "Bad") + `
input "host" {
  required = true
}
`)
	if _, err := parseConnector(bad, "test"); err == nil {
		t.Fatalf("expected error for required hidden input without default")
	}
}

func TestParseConnectorRejectsStaticBlankStepCommand(t *testing.T) {
	for _, command := range []string{`""`, `"   "`} {
		source := minimalConnectorHCL("blank-command", "Blank Command") + `
step "read" {
  command = ` + command + `
  parse "text" { field = "value" }
}
`
		if _, err := parseConnector([]byte(source), "blank-command.hcl"); err == nil {
			t.Fatalf("parseConnector() accepted command %s", command)
		}
	}
}

func TestLoadConnectorsSkipsBrokenDiskFile(t *testing.T) {
	// A user-edited connector file with a syntax/validation error must not poison
	// the whole load. Because the directory now holds a .hcl source, bundled
	// connectors are gated off alongside it; the broken file is simply skipped,
	// yielding an empty runnable set until the user fixes it.
	connectorsDir := ConnectorsDir(t.TempDir())
	if err := os.MkdirAll(connectorsDir, 0o755); err != nil {
		t.Fatalf("mkdir: %v", err)
	}
	broken := []byte("name = \"NoId\"\nruntime = \"ssh\"\n") // missing id -> parseConnector error
	if err := os.WriteFile(filepath.Join(connectorsDir, "broken.hcl"), broken, 0o644); err != nil {
		t.Fatalf("write broken connector: %v", err)
	}
	connectors, err := LoadConnectors(connectorsDir)
	if err != nil {
		t.Fatalf("LoadConnectors() should skip broken files, got error = %v", err)
	}
	if len(connectors) != 0 {
		t.Fatalf("expected no connectors (broken file skipped, bundled gated off), got %#v", connectors)
	}
}

func TestLoadConnectorsSkipsBundledWhenUserConnectorPresent(t *testing.T) {
	// The user keeps their own connector source; built-in connectors must not
	// appear as runnable options alongside it. Mirrors EnsureSeeded's gate.
	connectorsDir := ConnectorsDir(t.TempDir())
	if err := os.MkdirAll(connectorsDir, 0o755); err != nil {
		t.Fatalf("mkdir: %v", err)
	}
	user := []byte(minimalConnectorHCL("my-cluster", "Mine"))
	if err := os.WriteFile(filepath.Join(connectorsDir, "my-cluster.hcl"), user, 0o644); err != nil {
		t.Fatalf("write user connector: %v", err)
	}
	connectors, err := LoadConnectors(connectorsDir)
	if err != nil {
		t.Fatalf("LoadConnectors() error = %v", err)
	}
	if len(connectors) != 1 || connectors[0].ID != "my-cluster" {
		t.Fatalf("expected only the user connector, got %#v", connectors)
	}
}

func TestParseConnectorDiagnosticIncludesFilename(t *testing.T) {
	_, err := parseConnector([]byte("id =\n"), "broken-connector.hcl")
	if err == nil || !strings.Contains(err.Error(), "broken-connector.hcl") {
		t.Fatalf("error = %v, want source filename", err)
	}
}

func TestLoadConnectorsIgnoresYAMLFiles(t *testing.T) {
	connectorsDir := ConnectorsDir(t.TempDir())
	if err := os.MkdirAll(connectorsDir, 0o755); err != nil {
		t.Fatalf("mkdir: %v", err)
	}
	if err := os.WriteFile(filepath.Join(connectorsDir, "docker-pulsar.yaml"), []byte("id: docker-pulsar\nname: YAML Override\n"), 0o644); err != nil {
		t.Fatalf("write YAML connector: %v", err)
	}
	connectors, err := LoadConnectors(connectorsDir)
	if err != nil {
		t.Fatalf("LoadConnectors() error = %v", err)
	}
	if len(connectors) != 1 || connectors[0].Name != "Local Docker Pulsar" {
		t.Fatalf("YAML file should be ignored, got %#v", connectors)
	}
}

func TestParseConnectorRejectsVersionAttribute(t *testing.T) {
	source := minimalConnectorHCL("legacy", "Legacy") + "\nversion = 1\n"
	if _, err := parseConnector([]byte(source), "legacy.hcl"); err == nil {
		t.Fatal("expected version attribute to be rejected")
	}
}

func minimalConnectorHCL(id, name string) string {
	return fmt.Sprintf(`
id      = %q
name    = %q
runtime = "ssh"

outputs {
  profile {
    name  = %q
    token = ""

    pulsar {
      service_url = "pulsar://example:6650"
      admin_url   = "http://example:8080"
    }

    auth {
      mode = "NONE"
    }
  }

  schema_mappings {
    from           = ""
    filename_regex = ""
    topic_pattern  = ""
  }
}
`, id, name, name)
}
