package discovery

import (
	"archive/tar"
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/yanbo92/topicconsole/internal/profile"
	"github.com/yanbo92/topicconsole/internal/schema"
)

const testSchema = `{
  "type": "record",
  "name": "Message",
  "fields": [
    {"name": "id", "type": "long"}
  ]
}`

type fakeRunner struct {
	tarball []byte
	ran     []string
}

func (r *fakeRunner) Run(command string) (string, string, error) {
	r.ran = append(r.ran, command)
	switch {
	case strings.Contains(command, "docker inspect"):
		return `{"brokerPort":"16650","adminPort":"18082"}`, "", nil
	case strings.Contains(command, "docker exec"):
		return "admin-token", "", nil
	default:
		return "", "", nil
	}
}

func (r *fakeRunner) RunStream(command string) ([]byte, string, error) {
	r.ran = append(r.ran, command)
	if strings.Contains(command, "cat ") {
		return []byte(testSchema), "", nil
	}
	return r.tarball, "", nil
}

func TestRunWithRunnerBuildsDockerPulsarPreviewAndRedactsToken(t *testing.T) {
	connector, err := parseConnector(dockerPulsarConnector, "test")
	if err != nil {
		t.Fatalf("parseConnector() error = %v", err)
	}
	inputs, err := connector.resolveInputs(nil)
	if err != nil {
		t.Fatalf("resolveInputs() error = %v", err)
	}

	var progress []StepProgress
	manager := &Manager{
		codec:         schema.NewCodec(),
		previews:      make(map[string]cachedPreview),
		refresh:       make(map[string]cachedRefresh),
		schemaBaseDir: t.TempDir(),
		emit: func(event string, value any) {
			if event == "discovery:progress" {
				progress = append(progress, value.(StepProgress))
			}
		},
	}
	runner := &fakeRunner{}
	preview, err := manager.runWithRunner(connector, inputs, runner, nil)
	if err != nil {
		t.Fatalf("runWithRunner() error = %v", err)
	}

	if preview.ServiceURL != "pulsar://localhost:16650" {
		t.Fatalf("ServiceURL = %q", preview.ServiceURL)
	}
	if preview.AdminURL != "http://localhost:18082" {
		t.Fatalf("AdminURL = %q", preview.AdminURL)
	}
	if preview.SchemaCount != 0 {
		t.Fatalf("SchemaCount = %d, want 0", preview.SchemaCount)
	}
	for _, fragment := range []string{
		"docker inspect --format",
		"docker exec 'pulsar' cat /pulsar/tokens/admin-token",
	} {
		found := false
		for _, command := range runner.ran {
			if strings.Contains(command, fragment) {
				found = true
				break
			}
		}
		if !found {
			t.Fatalf("expected command containing %q, ran %#v", fragment, runner.ran)
		}
	}
	cached := manager.previews[preview.ID]
	if cached.profile.Token != "admin-token" {
		t.Fatalf("cached token = %q", cached.profile.Token)
	}
	if got := cached.profile.Discovery.SSH; got != nil {
		t.Fatalf("cached discovery ssh auth = %#v, want nil", got)
	}
	for _, entry := range progress {
		if entry.Step == "admin_token" && entry.Status == "done" {
			if entry.Output != "" {
				t.Fatalf("sensitive token output leaked: %q", entry.Output)
			}
			return
		}
	}
	t.Fatal("completed admin_token progress entry not emitted")
}

func TestExecuteConnectorTokenRefreshSkipsSchemaSteps(t *testing.T) {
	connector, err := parseConnector(dockerPulsarConnector, "test")
	if err != nil {
		t.Fatalf("parseConnector() error = %v", err)
	}
	inputs, err := connector.resolveInputs(nil)
	if err != nil {
		t.Fatalf("resolveInputs() error = %v", err)
	}

	manager := &Manager{codec: schema.NewCodec(), schemaBaseDir: t.TempDir()}
	base := &profile.Profile{
		ID:                 "profile-1",
		Name:               "Existing",
		Pulsar:             profile.PulsarConfig{ServiceURL: "pulsar://old:6650", AdminURL: "http://old:8080"},
		Auth:               profile.AuthConfig{Mode: profile.AuthModeToken},
		Token:              "old-token",
		Credentials:        []profile.NamedCredential{{ID: "cred-1", Name: "admin", Auth: profile.AuthConfig{Mode: profile.AuthModeToken}, Token: "old-token"}},
		ActiveCredentialID: "cred-1",
		AvroSchemas:        []profile.AvroSchemaMapping{{TopicPattern: "persistent://*/default/events", SchemaPath: "/schemas/events.avro"}},
	}
	runner := &fakeRunner{}
	got, err := manager.executeConnector(connector, inputs, runner, []string{RefreshCredentials}, base, nil)
	if err != nil {
		t.Fatalf("executeConnector() error = %v", err)
	}
	for _, command := range runner.ran {
		if strings.Contains(command, "docker inspect") {
			t.Fatalf("token-only refresh ran unexpected command: %s", command)
		}
	}
	if got.profile.Token != "admin-token" {
		t.Fatalf("Token = %q, want refreshed token", got.profile.Token)
	}
	if got.profile.Credentials[0].ID != "cred-1" {
		t.Fatalf("credential ID = %q, want preserved ID", got.profile.Credentials[0].ID)
	}
	if got.profile.Pulsar.ServiceURL != "pulsar://old:6650" {
		t.Fatalf("ServiceURL changed to %q", got.profile.Pulsar.ServiceURL)
	}
	if len(got.profile.AvroSchemas) != 1 || got.profile.AvroSchemas[0].SchemaPath != "/schemas/events.avro" {
		t.Fatalf("AvroSchemas changed: %#v", got.profile.AvroSchemas)
	}
}

func TestExecuteConnectorEndpointRefreshSkipsTokenStep(t *testing.T) {
	connector, err := parseConnector(dockerPulsarConnector, "test")
	if err != nil {
		t.Fatalf("parseConnector() error = %v", err)
	}
	inputs, err := connector.resolveInputs(nil)
	if err != nil {
		t.Fatalf("resolveInputs() error = %v", err)
	}
	base := &profile.Profile{
		ID:     "profile-1",
		Name:   "Existing",
		Pulsar: profile.PulsarConfig{ServiceURL: "pulsar://old:6650", AdminURL: "http://old:8080"},
		Auth:   profile.AuthConfig{Mode: profile.AuthModeToken},
		Token:  "old-token",
	}
	runner := &fakeRunner{}
	manager := &Manager{codec: schema.NewCodec(), schemaBaseDir: t.TempDir()}
	got, err := manager.executeConnector(connector, inputs, runner, []string{RefreshEndpoints}, base, nil)
	if err != nil {
		t.Fatalf("executeConnector() error = %v", err)
	}
	for _, command := range runner.ran {
		if strings.Contains(command, "docker exec") {
			t.Fatalf("endpoint-only refresh ran token command: %s", command)
		}
	}
	if got.profile.Pulsar.ServiceURL != "pulsar://localhost:16650" || got.profile.Pulsar.AdminURL != "http://localhost:18082" {
		t.Fatalf("Pulsar endpoints = %#v", got.profile.Pulsar)
	}
	if got.profile.Token != "old-token" {
		t.Fatalf("Token = %q, want old token", got.profile.Token)
	}
}

func TestExecuteConnectorRejectsRenderedBlankCommand(t *testing.T) {
	source := minimalConnectorHCL("dynamic-command", "Dynamic Command") + `
input "command" {
  ask = true
}

step "read" {
  command = input.command
  parse "text" { field = "value" }
}
`
	connector, err := parseConnector([]byte(source), "dynamic-command.hcl")
	if err != nil {
		t.Fatalf("parseConnector() error = %v", err)
	}
	inputs, err := connector.resolveInputs(map[string]string{"command": "   "})
	if err != nil {
		t.Fatalf("resolveInputs() error = %v", err)
	}
	runner := &fakeRunner{}
	manager := &Manager{codec: schema.NewCodec(), schemaBaseDir: t.TempDir()}
	_, err = manager.executeConnector(connector, inputs, runner, nil, nil, nil)
	if err == nil || !strings.Contains(err.Error(), "command is empty") {
		t.Fatalf("executeConnector() error = %v, want empty command error", err)
	}
	if len(runner.ran) != 0 {
		t.Fatalf("runner executed commands = %#v", runner.ran)
	}
}

func TestFetchSchemaFilesSupportsArchiveExpression(t *testing.T) {
	source := minimalConnectorHCL("archive", "Archive") + `
schema_copy {
  command    = "tar ${connector.id}"
  target_dir = "schemas/archive"
}
`
	connector, err := parseConnector([]byte(source), "archive.hcl")
	if err != nil {
		t.Fatalf("parseConnector() error = %v", err)
	}
	runner := &fakeRunner{tarball: tarball(t, map[string]string{"schema.avsc": testSchema})}
	target := t.TempDir()
	manager := &Manager{}
	if err := manager.fetchSchemaFiles(connector, nil, map[string]any{}, nil, target, runner); err != nil {
		t.Fatalf("fetchSchemaFiles() error = %v", err)
	}
	if len(runner.ran) != 1 || runner.ran[0] != "tar archive" {
		t.Fatalf("commands = %#v", runner.ran)
	}
	got, err := os.ReadFile(filepath.Join(target, "schema.avsc"))
	if err != nil {
		t.Fatalf("read extracted schema: %v", err)
	}
	if string(got) != testSchema {
		t.Fatalf("schema = %q", got)
	}
}

func TestFetchSchemaFilesRejectsRenderedBlankCommand(t *testing.T) {
	tests := []struct {
		name  string
		field string
		files []string
	}{
		{name: "archive", field: "command"},
		{name: "per-file", field: "per_file_command", files: []string{"schema.avsc"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			source := minimalConnectorHCL("blank-schema-"+tt.name, "Blank Schema") + `
input "command" {
  ask = true
}

schema_copy {
  ` + tt.field + ` = input.command
  target_dir = "schemas/test"
}
`
			connector, err := parseConnector([]byte(source), "blank-schema.hcl")
			if err != nil {
				t.Fatalf("parseConnector() error = %v", err)
			}
			runner := &fakeRunner{}
			manager := &Manager{}
			err = manager.fetchSchemaFiles(connector, map[string]string{"command": "   "}, map[string]any{}, tt.files, t.TempDir(), runner)
			if err == nil || !strings.Contains(err.Error(), "command is empty") {
				t.Fatalf("fetchSchemaFiles() error = %v, want empty command error", err)
			}
			if len(runner.ran) != 0 {
				t.Fatalf("runner executed commands = %#v", runner.ran)
			}
		})
	}
}

func TestMergeSSHAuthUsesSavedPassword(t *testing.T) {
	got := mergeSSHAuth(SSHAuth{Mode: "password"}, &profile.DiscoverySSHAuth{
		Mode:     "password",
		Password: "saved-secret",
	})
	if got.Password != "saved-secret" {
		t.Fatalf("Password = %q, want saved password", got.Password)
	}
}

func TestParseJSONOutputExtractsNodePorts(t *testing.T) {
	values, _, err := parseStepOutput(Parse{
		Type: "json",
		Fields: map[string]string{
			"clientNodePort": "$.spec.ports[?(@.port==6650)].nodePort",
			"adminNodePort":  "$.spec.ports[?(@.port==80)].nodePort",
		},
	}, `{"spec":{"ports":[{"port":6650,"nodePort":31001},{"port":80,"nodePort":31000}]}}`)
	if err != nil {
		t.Fatalf("parseStepOutput() error = %v", err)
	}
	if values["clientNodePort"] != float64(31001) {
		t.Fatalf("clientNodePort = %#v", values["clientNodePort"])
	}
	if values["adminNodePort"] != float64(31000) {
		t.Fatalf("adminNodePort = %#v", values["adminNodePort"])
	}
}

func tarball(t *testing.T, files map[string]string) []byte {
	t.Helper()
	var buf bytes.Buffer
	tw := tar.NewWriter(&buf)
	for name, body := range files {
		data := []byte(body)
		if err := tw.WriteHeader(&tar.Header{
			Name: name,
			Mode: 0o600,
			Size: int64(len(data)),
		}); err != nil {
			t.Fatalf("WriteHeader() error = %v", err)
		}
		if _, err := tw.Write(data); err != nil {
			t.Fatalf("Write() error = %v", err)
		}
	}
	if err := tw.Close(); err != nil {
		t.Fatalf("Close() error = %v", err)
	}
	return buf.Bytes()
}
