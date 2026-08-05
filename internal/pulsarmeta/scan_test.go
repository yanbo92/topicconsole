package pulsarmeta

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"

	"github.com/yanbo92/topicconsole/internal/pulsaradmin"
)

type emittedEvent struct {
	name string
	data any
}

func TestTopicScanEmitsNamesBeforePartitionMetadata(t *testing.T) {
	releaseMetadata := make(chan struct{})
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/admin/v2/persistent/codex/default":
			_, _ = w.Write([]byte(`[
				"persistent://codex/default/alpha",
				"persistent://codex/default/orders-partition-0"
			]`))
		case "/admin/v2/persistent/codex/default/partitioned":
			_, _ = w.Write([]byte(`["persistent://codex/default/orders"]`))
		case "/admin/v2/persistent/codex/default/orders/partitions":
			<-releaseMetadata
			_, _ = w.Write([]byte(`{"partitions":3,"deleted":false}`))
		default:
			http.NotFound(w, r)
		}
	}))
	defer server.Close()

	events := make(chan emittedEvent, 10)
	manager := NewScanManager(context.Background(), func(name string, data any) {
		events <- emittedEvent{name: name, data: data}
	})
	if err := manager.StartTopicScan("request", pulsaradmin.NewClient(server.URL), "codex", "default"); err != nil {
		t.Fatalf("start topic scan: %v", err)
	}

	select {
	case event := <-events:
		if event.name != "topics:batch:request" {
			t.Fatalf("first event = %q, want topic batch", event.name)
		}
		batch := event.data.(TopicBatch)
		if len(batch.Items) != 2 {
			t.Fatalf("topic batch length = %d, want 2", len(batch.Items))
		}
	case <-time.After(time.Second):
		t.Fatal("topic names were not emitted while metadata was blocked")
	}

	close(releaseMetadata)
	done := waitForDone(t, events, "metadata:done:request")
	if done.Cancelled || done.Failed != 0 || done.Scanned != 1 || done.Total != 1 {
		t.Fatalf("done = %#v", done)
	}
}

func TestSubscriptionScanUsesBoundedConcurrencyAndKeepsPartialResults(t *testing.T) {
	var active atomic.Int32
	var maximum atomic.Int32
	topics := make([]string, 12)
	for i := range topics {
		topics[i] = fmt.Sprintf("persistent://codex/default/topic-%02d", i)
	}

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/admin/v2/persistent/codex/default":
			_ = json.NewEncoder(w).Encode(topics)
		case "/admin/v2/persistent/codex/default/partitioned":
			_, _ = w.Write([]byte(`[]`))
		default:
			current := active.Add(1)
			defer active.Add(-1)
			for {
				previous := maximum.Load()
				if current <= previous || maximum.CompareAndSwap(previous, current) {
					break
				}
			}
			time.Sleep(20 * time.Millisecond)
			if r.URL.Path == "/admin/v2/persistent/codex/default/topic-10/stats" {
				http.Error(w, `{"reason":"failed"}`, http.StatusInternalServerError)
				return
			}
			if r.URL.Path == "/admin/v2/persistent/codex/default/topic-11/stats" {
				http.NotFound(w, r)
				return
			}
			_, _ = w.Write([]byte(`{"subscriptions":{"sub":{"msgBacklog":1,"consumers":[]}}}`))
		}
	}))
	defer server.Close()

	events := make(chan emittedEvent, 100)
	manager := NewScanManager(context.Background(), func(name string, data any) {
		events <- emittedEvent{name: name, data: data}
	})
	if err := manager.StartSubscriptionScan("request", pulsaradmin.NewClient(server.URL), "codex", "default"); err != nil {
		t.Fatalf("start subscription scan: %v", err)
	}

	items := 0
	var done ScanDone
	deadline := time.After(2 * time.Second)
	for done.Total == 0 || done.Scanned != done.Total {
		select {
		case event := <-events:
			switch event.name {
			case "subscriptions:batch:request":
				items += len(event.data.(SubscriptionBatch).Items)
			case "metadata:done:request":
				done = event.data.(ScanDone)
			}
		case <-deadline:
			t.Fatal("timed out waiting for subscription scan")
		}
	}

	if items != 10 {
		t.Fatalf("subscription count = %d, want 10", items)
	}
	if done.Failed != 1 || done.Total != 12 || done.Scanned != 12 {
		t.Fatalf("done = %#v", done)
	}
	if maximum.Load() <= 1 || maximum.Load() > scanConcurrency {
		t.Fatalf("maximum concurrency = %d, want 2..%d", maximum.Load(), scanConcurrency)
	}
}

func TestStopMetadataScanCancelsInFlightRequests(t *testing.T) {
	requestStarted := make(chan struct{})
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/admin/v2/persistent/codex/default":
			_, _ = w.Write([]byte(`["persistent://codex/default/alpha"]`))
		case "/admin/v2/persistent/codex/default/partitioned":
			_, _ = w.Write([]byte(`[]`))
		case "/admin/v2/persistent/codex/default/alpha/stats":
			close(requestStarted)
			<-r.Context().Done()
		default:
			http.NotFound(w, r)
		}
	}))
	defer server.Close()

	events := make(chan emittedEvent, 10)
	manager := NewScanManager(context.Background(), func(name string, data any) {
		events <- emittedEvent{name: name, data: data}
	})
	if err := manager.StartSubscriptionScan("request", pulsaradmin.NewClient(server.URL), "codex", "default"); err != nil {
		t.Fatalf("start subscription scan: %v", err)
	}
	select {
	case <-requestStarted:
	case <-time.After(time.Second):
		t.Fatal("stats request did not start")
	}

	manager.Stop("request")
	done := waitForDone(t, events, "metadata:done:request")
	if !done.Cancelled {
		t.Fatalf("done = %#v, want cancelled", done)
	}
}

func waitForDone(t *testing.T, events <-chan emittedEvent, name string) ScanDone {
	t.Helper()
	deadline := time.After(2 * time.Second)
	for {
		select {
		case event := <-events:
			if event.name == name {
				return event.data.(ScanDone)
			}
		case <-deadline:
			t.Fatalf("timed out waiting for %s", name)
		}
	}
}
