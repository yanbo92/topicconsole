package main

import (
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"

	"pulsardesk/internal/broker"
	"pulsardesk/internal/profile"
)

func TestDeleteTopicUsesPartitionedEndpointForPartitionedTopic(t *testing.T) {
	deletedPartitioned := false
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/admin/v2/persistent/codex/default/playground-partitioned/partitions":
			_, _ = w.Write([]byte(`{"partitions":3,"deleted":false}`))
		case r.Method == http.MethodDelete && r.URL.Path == "/admin/v2/persistent/codex/default/playground-partitioned/partitions":
			deletedPartitioned = true
			w.WriteHeader(http.StatusNoContent)
		case r.Method == http.MethodDelete && r.URL.Path == "/admin/v2/persistent/codex/default/playground-partitioned":
			t.Fatal("DeleteTopic called non-partitioned endpoint for partitioned topic")
		default:
			http.NotFound(w, r)
		}
	}))
	defer server.Close()

	app := newDeleteTopicTestApp(t, server.URL)
	err := app.DeleteTopic("p1", "persistent://codex/default/playground-partitioned")
	if err != nil {
		t.Fatalf("DeleteTopic() error = %v", err)
	}
	if !deletedPartitioned {
		t.Fatal("partitioned topic endpoint was not called")
	}
}

func newDeleteTopicTestApp(t *testing.T, adminURL string) *App {
	t.Helper()
	root := t.TempDir()
	home := filepath.Join(root, "home")
	work := filepath.Join(root, "work")
	if err := os.MkdirAll(home, 0o755); err != nil {
		t.Fatalf("create home: %v", err)
	}
	if err := os.MkdirAll(work, 0o755); err != nil {
		t.Fatalf("create work: %v", err)
	}
	t.Setenv("HOME", home)
	t.Chdir(work)

	store, err := profile.NewStore()
	if err != nil {
		t.Fatalf("NewStore() error = %v", err)
	}
	if _, err := store.Create(profile.Profile{
		ID:     "p1",
		Name:   "Local",
		Pulsar: profile.PulsarConfig{AdminURL: adminURL},
	}); err != nil {
		t.Fatalf("Create() error = %v", err)
	}

	return &App{
		ctx:          context.Background(),
		profileStore: store,
		metaCache:    broker.NewMetaCache(),
	}
}
