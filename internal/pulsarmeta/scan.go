package pulsarmeta

import (
	"context"
	"fmt"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/yanbo92/topicconsole/internal/broker"
	"github.com/yanbo92/topicconsole/internal/pulsaradmin"
)

const (
	scanConcurrency = 4
	requestTimeout  = 10 * time.Second
	batchSize       = 20
	batchInterval   = 100 * time.Millisecond
)

type EmitFunc func(name string, data any)

type TopicBatch struct {
	Items []broker.Topic `json:"items"`
}

type TopicMetadata struct {
	FullName   string `json:"fullName"`
	Partitions int    `json:"partitions"`
	Deleted    bool   `json:"deleted"`
}

type TopicMetadataBatch struct {
	Items []TopicMetadata `json:"items"`
}

type SubscriptionBatch struct {
	Items []Subscription `json:"items"`
}

type ScanProgress struct {
	Scanned int `json:"scanned"`
	Total   int `json:"total"`
	Failed  int `json:"failed"`
}

type ScanDone struct {
	Cancelled bool   `json:"cancelled"`
	Scanned   int    `json:"scanned"`
	Total     int    `json:"total"`
	Failed    int    `json:"failed"`
	Error     string `json:"error,omitempty"`
}

type scanSession struct {
	ctx    context.Context
	cancel context.CancelFunc
}

type ScanManager struct {
	mu       sync.Mutex
	ctx      context.Context
	emit     EmitFunc
	sessions map[string]*scanSession
}

func NewScanManager(ctx context.Context, emit EmitFunc) *ScanManager {
	return &ScanManager{ctx: ctx, emit: emit, sessions: make(map[string]*scanSession)}
}

func (m *ScanManager) StartTopicScan(requestID string, admin *pulsaradmin.Client, tenant, namespace string) error {
	session, err := m.start(requestID)
	if err != nil {
		return err
	}
	go m.runTopicScan(requestID, session, admin, tenant, namespace)
	return nil
}

func (m *ScanManager) StartSubscriptionScan(requestID string, admin *pulsaradmin.Client, tenant, namespace string) error {
	session, err := m.start(requestID)
	if err != nil {
		return err
	}
	go m.runSubscriptionScan(requestID, session, admin, tenant, namespace)
	return nil
}

func (m *ScanManager) Stop(requestID string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if session := m.sessions[requestID]; session != nil {
		session.cancel()
		delete(m.sessions, requestID)
	}
}

func (m *ScanManager) StopAll() {
	m.mu.Lock()
	defer m.mu.Unlock()
	for id, session := range m.sessions {
		session.cancel()
		delete(m.sessions, id)
	}
}

func (m *ScanManager) start(requestID string) (*scanSession, error) {
	requestID = strings.TrimSpace(requestID)
	if requestID == "" {
		return nil, fmt.Errorf("request ID is required")
	}
	ctx, cancel := context.WithCancel(m.ctx)
	session := &scanSession{ctx: ctx, cancel: cancel}
	m.mu.Lock()
	if previous := m.sessions[requestID]; previous != nil {
		previous.cancel()
	}
	m.sessions[requestID] = session
	m.mu.Unlock()
	return session, nil
}

func (m *ScanManager) finish(requestID string, session *scanSession) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.sessions[requestID] == session {
		delete(m.sessions, requestID)
	}
}

func (m *ScanManager) runTopicScan(requestID string, session *scanSession, admin *pulsaradmin.Client, tenant, namespace string) {
	defer m.finish(requestID, session)
	topics, err := discoverNamespaceTopics(session.ctx, admin, tenant, namespace)
	if err != nil {
		m.emitDone(requestID, session.ctx, ScanProgress{}, err)
		return
	}

	items := make([]broker.Topic, 0, len(topics))
	partitioned := make([]listedTopic, 0)
	for _, topic := range topics {
		items = append(items, topic.Topic)
		if topic.needsMetadata {
			partitioned = append(partitioned, topic)
		}
	}
	m.emit("topics:batch:"+requestID, TopicBatch{Items: items})

	progress := m.scanTopicMetadata(requestID, session.ctx, admin, partitioned)
	m.emitDone(requestID, session.ctx, progress, nil)
}

func (m *ScanManager) scanTopicMetadata(requestID string, ctx context.Context, admin *pulsaradmin.Client, topics []listedTopic) ScanProgress {
	progress := ScanProgress{Total: len(topics)}
	if len(topics) == 0 {
		m.emit("metadata:progress:"+requestID, progress)
		return progress
	}

	tasks := make(chan listedTopic)
	results := make(chan topicMetadataResult)
	var workers sync.WaitGroup
	for range min(scanConcurrency, len(topics)) {
		workers.Add(1)
		go func() {
			defer workers.Done()
			for topic := range tasks {
				requestCtx, cancel := context.WithTimeout(ctx, requestTimeout)
				metadata, err := admin.GetPartitionedTopicMetadata(requestCtx, topic.Tenant, topic.Namespace, topic.Name)
				cancel()
				result := topicMetadataResult{metadata: TopicMetadata{FullName: topic.FullName}}
				switch {
				case err == nil:
					result.metadata.Partitions = metadata.Partitions
					result.metadata.Deleted = metadata.Deleted || metadata.Partitions <= 0
				case pulsaradmin.IsHTTPStatus(err, 404):
					result.metadata.Deleted = true
				default:
					result.failed = true
				}
				select {
				case results <- result:
				case <-ctx.Done():
					return
				}
			}
		}()
	}
	go func() {
		defer close(tasks)
		for _, topic := range topics {
			select {
			case tasks <- topic:
			case <-ctx.Done():
				return
			}
		}
	}()
	go func() {
		workers.Wait()
		close(results)
	}()

	ticker := time.NewTicker(batchInterval)
	defer ticker.Stop()
	batch := make([]TopicMetadata, 0, batchSize)
	flush := func() {
		if len(batch) > 0 {
			m.emit("topics:metadata:"+requestID, TopicMetadataBatch{Items: batch})
			batch = make([]TopicMetadata, 0, batchSize)
		}
		m.emit("metadata:progress:"+requestID, progress)
	}
	for {
		select {
		case result, ok := <-results:
			if !ok {
				flush()
				return progress
			}
			progress.Scanned++
			if result.failed {
				progress.Failed++
			} else {
				batch = append(batch, result.metadata)
			}
			if len(batch) >= batchSize {
				flush()
			}
		case <-ticker.C:
			flush()
		case <-ctx.Done():
			return progress
		}
	}
}

type topicMetadataResult struct {
	metadata TopicMetadata
	failed   bool
}

func (m *ScanManager) runSubscriptionScan(requestID string, session *scanSession, admin *pulsaradmin.Client, tenant, namespace string) {
	defer m.finish(requestID, session)
	topics, err := discoverNamespaceTopics(session.ctx, admin, tenant, namespace)
	if err != nil {
		m.emitDone(requestID, session.ctx, ScanProgress{}, err)
		return
	}
	progress := m.scanSubscriptions(requestID, session.ctx, admin, topics)
	m.emitDone(requestID, session.ctx, progress, nil)
}

func (m *ScanManager) scanSubscriptions(requestID string, ctx context.Context, admin *pulsaradmin.Client, topics []listedTopic) ScanProgress {
	progress := ScanProgress{Total: len(topics)}
	if len(topics) == 0 {
		m.emit("metadata:progress:"+requestID, progress)
		return progress
	}

	tasks := make(chan listedTopic)
	results := make(chan subscriptionResult)
	var workers sync.WaitGroup
	for range min(scanConcurrency, len(topics)) {
		workers.Add(1)
		go func() {
			defer workers.Done()
			for topic := range tasks {
				requestCtx, cancel := context.WithTimeout(ctx, requestTimeout)
				stats, err := getListedTopicStats(requestCtx, admin, topic)
				cancel()
				result := subscriptionResult{}
				if err != nil {
					result.failed = !pulsaradmin.IsHTTPStatus(err, 404)
				} else {
					for name, sub := range stats.Subscriptions {
						result.items = append(result.items, Subscription{
							FullTopicName: topic.FullName,
							Topic:         topic.Name,
							Tenant:        topic.Tenant,
							Namespace:     topic.Namespace,
							Name:          name,
							Backlog:       sub.MsgBacklog,
							ConsumerCount: len(sub.Consumers),
						})
					}
					sort.Slice(result.items, func(i, j int) bool { return result.items[i].Name < result.items[j].Name })
				}
				select {
				case results <- result:
				case <-ctx.Done():
					return
				}
			}
		}()
	}
	go func() {
		defer close(tasks)
		for _, topic := range topics {
			select {
			case tasks <- topic:
			case <-ctx.Done():
				return
			}
		}
	}()
	go func() {
		workers.Wait()
		close(results)
	}()

	ticker := time.NewTicker(batchInterval)
	defer ticker.Stop()
	batch := make([]Subscription, 0, batchSize)
	flush := func() {
		if len(batch) > 0 {
			m.emit("subscriptions:batch:"+requestID, SubscriptionBatch{Items: batch})
			batch = make([]Subscription, 0, batchSize)
		}
		m.emit("metadata:progress:"+requestID, progress)
	}
	for {
		select {
		case result, ok := <-results:
			if !ok {
				flush()
				return progress
			}
			progress.Scanned++
			if result.failed {
				progress.Failed++
			}
			batch = append(batch, result.items...)
			if len(batch) >= batchSize {
				flush()
			}
		case <-ticker.C:
			flush()
		case <-ctx.Done():
			return progress
		}
	}
}

type subscriptionResult struct {
	items  []Subscription
	failed bool
}

func (m *ScanManager) emitDone(requestID string, ctx context.Context, progress ScanProgress, err error) {
	done := ScanDone{
		Cancelled: ctx.Err() != nil,
		Scanned:   progress.Scanned, Total: progress.Total, Failed: progress.Failed,
	}
	if err != nil && ctx.Err() == nil {
		done.Error = err.Error()
	}
	m.emit("metadata:done:"+requestID, done)
}
