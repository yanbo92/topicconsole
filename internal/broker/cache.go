package broker

import (
	"sync"
	"time"
)

// MetaCache is a per-broker TTL cache for metadata RPCs.
// Entries self-expire on read — no background reaper needed.
type MetaCache struct {
	mu      sync.Mutex
	brokers map[string]*brokerCache

	TopicsTTL time.Duration
}

type brokerCache struct {
	topics map[string]*cacheEntry[[]Topic]
}

type cacheEntry[T any] struct {
	value     T
	expiresAt time.Time
}

func (e *cacheEntry[T]) valid() bool {
	return e != nil && time.Now().Before(e.expiresAt)
}

// NewMetaCache creates a MetaCache with default TTLs.
func NewMetaCache() *MetaCache {
	return &MetaCache{
		brokers:   make(map[string]*brokerCache),
		TopicsTTL: 30 * time.Second,
	}
}

func (c *MetaCache) broker(id string) *brokerCache {
	bc, ok := c.brokers[id]
	if !ok {
		bc = &brokerCache{
			topics: make(map[string]*cacheEntry[[]Topic]),
		}
		c.brokers[id] = bc
	}
	return bc
}

func topicCacheKey(tenant, namespace string) string {
	return tenant + "/" + namespace
}

// GetTopics returns cached topics for a broker namespace, if still valid.
func (c *MetaCache) GetTopics(brokerID, tenant, namespace string) ([]Topic, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	bc := c.brokers[brokerID]
	if bc == nil {
		return nil, false
	}
	entry := bc.topics[topicCacheKey(tenant, namespace)]
	if !entry.valid() {
		return nil, false
	}
	return entry.value, true
}

// SetTopics stores topics for a broker namespace in cache with TopicsTTL.
func (c *MetaCache) SetTopics(brokerID, tenant, namespace string, topics []Topic) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.broker(brokerID).topics[topicCacheKey(tenant, namespace)] = &cacheEntry[[]Topic]{
		value:     topics,
		expiresAt: time.Now().Add(c.TopicsTTL),
	}
}

// InvalidateTopics clears topics for a broker namespace.
func (c *MetaCache) InvalidateTopics(brokerID, tenant, namespace string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if bc, ok := c.brokers[brokerID]; ok {
		delete(bc.topics, topicCacheKey(tenant, namespace))
	}
}

// InvalidateBroker clears all cached data for a specific broker.
func (c *MetaCache) InvalidateBroker(brokerID string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	delete(c.brokers, brokerID)
}

// InvalidateAll clears all cached data (e.g. on profile switch).
func (c *MetaCache) InvalidateAll() {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.brokers = make(map[string]*brokerCache)
}
