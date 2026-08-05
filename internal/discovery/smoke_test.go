package discovery

import (
	"context"
	"os"
	"path/filepath"
	"slices"
	"testing"

	"github.com/yanbo92/topicconsole/internal/profile"
	"github.com/yanbo92/topicconsole/internal/pulsaradmin"
	"github.com/yanbo92/topicconsole/internal/schema"
)

func TestLocalPulsarDockerConnectorSmoke(t *testing.T) {
	if os.Getenv("TOPICCONSOLE_PULSAR_INTEGRATION") != "1" {
		t.Skip("set TOPICCONSOLE_PULSAR_INTEGRATION=1 to run local Pulsar integration tests")
	}

	root := t.TempDir()
	home := filepath.Join(root, "home")
	work := filepath.Join(root, "work")
	if err := os.MkdirAll(home, 0o755); err != nil {
		t.Fatalf("create home: %v", err)
	}
	if err := os.MkdirAll(work, 0o755); err != nil {
		t.Fatalf("create workdir: %v", err)
	}
	t.Setenv("HOME", home)
	t.Chdir(work)

	store, err := profile.NewStore()
	if err != nil {
		t.Fatalf("profile.NewStore() error = %v", err)
	}
	var progress []StepProgress
	manager, err := NewManager(store, schema.NewCodec(), func(event string, value any) {
		if event == "discovery:progress" {
			progress = append(progress, value.(StepProgress))
		}
	})
	if err != nil {
		t.Fatalf("NewManager() error = %v", err)
	}

	preview, err := manager.Run(RunConnectorRequest{
		ConnectorID: "docker-pulsar",
		SSH:         SSHAuth{Mode: "unsupported"},
	})
	if err != nil {
		t.Fatalf("Run() error = %v", err)
	}
	if preview.ServiceURL != "pulsar://localhost:16650" {
		t.Fatalf("ServiceURL = %q", preview.ServiceURL)
	}
	if preview.AdminURL != "http://localhost:18082" {
		t.Fatalf("AdminURL = %q", preview.AdminURL)
	}
	if len(preview.Credentials) != 1 || preview.Credentials[0].TokenStatus != "discovered" {
		t.Fatalf("credential status = %#v", preview.Credentials)
	}
	seenPorts := false
	seenToken := false
	for _, entry := range progress {
		switch entry.Step {
		case "docker_ports":
			seenPorts = seenPorts || entry.Status == "done" && entry.Command != ""
		case "admin_token":
			seenToken = seenToken || entry.Status == "done" && entry.Command != ""
			if entry.Output != "" {
				t.Fatal("admin token appeared in discovery progress output")
			}
		}
	}
	if !seenPorts || !seenToken {
		t.Fatalf("completed discovery commands missing: ports=%t token=%t", seenPorts, seenToken)
	}

	saved, err := manager.Save(preview.ID)
	if err != nil {
		t.Fatalf("Save() error = %v", err)
	}
	if saved.Token == "" || saved.Auth.Mode != profile.AuthModeToken {
		t.Fatal("saved profile is missing token authentication")
	}
	if saved.Discovery == nil || saved.Discovery.SSH != nil {
		t.Fatal("local connector saved unexpected SSH discovery metadata")
	}

	client := pulsaradmin.NewClientWithToken(saved.Pulsar.AdminURL, saved.Token)
	topics, err := client.ListTopics(context.Background(), "public", "default")
	if err != nil {
		t.Fatalf("authenticated ListTopics() error = %v", err)
	}
	if !slices.Contains(topics, "persistent://public/default/topicconsole-demo") {
		t.Fatalf("seeded demo topic missing from %v", topics)
	}
}
