package stream

import (
	"context"
	"testing"
	"time"

	"github.com/apache/pulsar-client-go/pulsar"

	"github.com/yanbo92/topicconsole/internal/messagefilter"
	"github.com/yanbo92/topicconsole/internal/profile"
)

func TestObserverFilterIntersectsOriginalStartTime(t *testing.T) {
	for _, tc := range []struct {
		name, position                       string
		original, filter, wantSeek, wantFrom int64
	}{
		{"earliest filter seeks", "earliest", 0, 2000, 2000, 2000},
		{"timestamp preserves later original", "timestamp", 3000, 2000, 3000, 3000},
		{"timestamp takes later filter", "timestamp", 1000, 2000, 2000, 2000},
		{"timestamp without filter", "", 3000, 0, 3000, 3000},
		{"latest does not rewind", "latest", 0, 2000, 0, 2000},
		{"default latest does not rewind", "", 0, 2000, 0, 2000},
	} {
		t.Run(tc.name, func(t *testing.T) {
			opts := ObserverOpts{StartPosition: tc.position}
			if tc.original != 0 {
				value := time.UnixMilli(tc.original)
				opts.StartTime = &value
			}
			if tc.filter != 0 {
				opts.Filter.TimestampFrom = &tc.filter
			}
			matcher, seek, err := observerFilterAndStartTime(opts)
			if err != nil {
				t.Fatal(err)
			}
			if tc.wantSeek == 0 && seek != nil {
				t.Fatalf("unexpected seek %v", seek)
			}
			if tc.wantSeek != 0 && (seek == nil || seek.UnixMilli() != tc.wantSeek) {
				t.Fatalf("seek = %v, want %d", seek, tc.wantSeek)
			}
			if matcher.Match(messagefilter.Message{Timestamp: time.UnixMilli(tc.wantFrom - 1)}) {
				t.Fatal("message before intersected lower bound emitted")
			}
			if !matcher.Match(messagefilter.Message{Timestamp: time.UnixMilli(tc.wantFrom)}) {
				t.Fatal("inclusive lower bound rejected")
			}
		})
	}
}

func TestObserverRejectsInvalidFilterBeforeConnecting(t *testing.T) {
	m := NewManager(context.Background(), func(string, any) {})
	if _, err := m.StartObserver(profile.Profile{}, "", "topic", ObserverOpts{Filter: messagefilter.Filter{EntryIDMin: "invalid"}}); err == nil {
		t.Fatal("expected validation error")
	}
	if len(m.sessions) != 0 || len(m.profileSessions) != 0 {
		t.Fatal("invalid filter registered a session")
	}
}

func TestObserverWaitsForActivationAndStopsWhilePaused(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	s := &ObserverSession{ready: make(chan struct{}), cancel: cancel}
	done := make(chan bool, 1)
	go func() { done <- s.waitForActivation(ctx) }()
	select {
	case <-done:
		t.Fatal("observer proceeded before activation")
	default:
	}
	s.Activate()
	s.Activate() // Event bridge remounts may activate an already active reader.
	select {
	case ready := <-done:
		if !ready {
			t.Fatal("activation rejected")
		}
	case <-time.After(time.Second):
		t.Fatal("activation did not release reader")
	}
	pausedCtx, pausedCancel := context.WithCancel(context.Background())
	paused := &ObserverSession{ready: make(chan struct{}), cancel: pausedCancel}
	go func() { done <- paused.waitForActivation(pausedCtx) }()
	paused.Stop()
	select {
	case ready := <-done:
		if ready {
			t.Fatal("stopped observer activated")
		}
	case <-time.After(time.Second):
		t.Fatal("stopped paused observer did not exit")
	}
	paused.Activate()
	if paused.waitForActivation(pausedCtx) {
		t.Fatal("activation resurrected canceled reader")
	}
}

type filterTestReader struct {
	pulsar.Reader
	messages chan pulsar.Message
	reads    chan struct{}
	closed   chan struct{}
}

func (r *filterTestReader) Next(ctx context.Context) (pulsar.Message, error) {
	select {
	case r.reads <- struct{}{}:
	default:
	}
	select {
	case <-ctx.Done():
		return nil, ctx.Err()
	case msg := <-r.messages:
		return msg, nil
	}
}
func (r *filterTestReader) Close() { close(r.closed) }

type filterTestClient struct {
	pulsar.Client
	closed chan struct{}
}

func (c *filterTestClient) Close() { close(c.closed) }

type filterTestMessage struct {
	pulsar.Message
	id           pulsar.MessageID
	key, payload string
	timestamp    time.Time
}

func (m filterTestMessage) ID() pulsar.MessageID          { return m.id }
func (m filterTestMessage) Payload() []byte               { return []byte(m.payload) }
func (m filterTestMessage) Key() string                   { return m.key }
func (m filterTestMessage) PublishTime() time.Time        { return m.timestamp }
func (m filterTestMessage) Topic() string                 { return "persistent://public/default/test" }
func (m filterTestMessage) Properties() map[string]string { return nil }

func TestObserverPollLoopFiltersBeforeEmitAndWaitsForListener(t *testing.T) {
	for _, mode := range []string{"contains", "jsonpath", "jmespath"} {
		t.Run(mode, func(t *testing.T) {
			ctx, cancel := context.WithCancel(context.Background())
			defer cancel()
			reader := &filterTestReader{messages: make(chan pulsar.Message, 16), reads: make(chan struct{}, 16), closed: make(chan struct{})}
			client := &filterTestClient{closed: make(chan struct{})}
			s := &ObserverSession{reader: reader, client: client, ready: make(chan struct{}), cancel: cancel}
			from, to := int64(1000), int64(2000)
			pattern := "ready"
			if mode == "jsonpath" {
				pattern = "$.ready"
			}
			if mode == "jmespath" {
				pattern = "ready"
			}
			matcher, err := messagefilter.New(messagefilter.Filter{Partition: "1", EntryIDMin: "10", EntryIDMax: "20", TimestampFrom: &from, TimestampTo: &to, KeyPattern: "order", ValuePattern: pattern, ValueMode: mode})
			if err != nil {
				t.Fatal(err)
			}
			base := filterTestMessage{id: pulsar.NewMessageID(1, 15, -1, 1), key: "order", payload: `{"ready":true}`, timestamp: time.UnixMilli(1500)}
			for _, mutate := range []func(*filterTestMessage){
				func(m *filterTestMessage) { m.id = pulsar.NewMessageID(1, 15, -1, 2) },
				func(m *filterTestMessage) { m.id = pulsar.NewMessageID(1, 9, -1, 1) },
				func(m *filterTestMessage) { m.id = pulsar.NewMessageID(1, 21, -1, 1) },
				func(m *filterTestMessage) { m.timestamp = time.UnixMilli(999) },
				func(m *filterTestMessage) { m.timestamp = time.UnixMilli(2001) },
				func(m *filterTestMessage) { m.key = "other" },
				func(m *filterTestMessage) { m.payload = `{"other":true}` },
			} {
				msg := base
				mutate(&msg)
				reader.messages <- msg
			}
			reader.messages <- base
			events := make(chan PulsarMessage, 16)
			go s.pollLoop(ctx, matcher, buildDecode(nil, "", nil, nil), func(msg PulsarMessage) { events <- msg })
			// Reader.Next would immediately expose every buffered historical record.
			select {
			case <-reader.reads:
				t.Fatal("reader consumed before listener activation")
			default:
			}
			select {
			case <-events:
				t.Fatal("event emitted before listener activation")
			default:
			}
			s.Activate()
			select {
			case event := <-events:
				if event.Key != "order" || event.Partition != 1 || event.EntryID != 15 || event.Value != base.payload {
					t.Fatalf("unexpected emitted message: %+v", event)
				}
			case <-time.After(time.Second):
				t.Fatal("matching message not emitted")
			}
			// Next is entered once after all buffered records, proving all misses
			// were consumed before checking for a second (incorrect) emission.
			for i := 0; i < 9; i++ {
				select {
				case <-reader.reads:
				case <-time.After(time.Second):
					t.Fatal("reader did not drain fixture")
				}
			}
			select {
			case event := <-events:
				t.Fatalf("unexpected extra event: %+v", event)
			default:
			}
			s.Stop()
			select {
			case <-reader.closed:
			case <-time.After(time.Second):
				t.Fatal("reader not closed")
			}
			select {
			case <-client.closed:
			case <-time.After(time.Second):
				t.Fatal("client not closed")
			}
		})
	}
}

func TestObserverPollLoopClosesPausedResourcesOnStop(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	reader := &filterTestReader{messages: make(chan pulsar.Message), reads: make(chan struct{}, 1), closed: make(chan struct{})}
	client := &filterTestClient{closed: make(chan struct{})}
	s := &ObserverSession{reader: reader, client: client, ready: make(chan struct{}), cancel: cancel}
	go s.pollLoop(ctx, nil, buildDecode(nil, "", nil, nil), func(PulsarMessage) { t.Error("paused observer emitted") })
	s.Stop()
	select {
	case <-client.closed:
	case <-time.After(time.Second):
		t.Fatal("paused client not closed")
	}
	select {
	case <-reader.closed:
	default:
		t.Fatal("paused reader not closed")
	}
	select {
	case <-reader.reads:
		t.Fatal("paused reader consumed messages")
	default:
	}
}
