package pulsaradmin

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

const DefaultAdminURL = "http://localhost:8080"

type Client struct {
	baseURL    string
	authToken  string
	httpClient *http.Client
}

type TopicMetadata struct {
	Partitions int  `json:"partitions"`
	Deleted    bool `json:"deleted"`
}

type TopicStats struct {
	MsgRateIn        float64                      `json:"msgRateIn"`
	MsgRateOut       float64                      `json:"msgRateOut"`
	MsgThroughputIn  float64                      `json:"msgThroughputIn"`
	MsgThroughputOut float64                      `json:"msgThroughputOut"`
	Publishers       []TopicPublisherStats        `json:"publishers"`
	Subscriptions    map[string]SubscriptionStats `json:"subscriptions"`
}

type TopicPublisherStats struct{}

type SubscriptionStats struct {
	MsgBacklog int64                       `json:"msgBacklog"`
	Consumers  []SubscriptionConsumerStats `json:"consumers"`
}

type SubscriptionConsumerStats struct{}

func NewClient(adminURL string) *Client {
	return NewClientWithToken(adminURL, "")
}

func NewClientWithToken(adminURL, authToken string) *Client {
	adminURL = strings.TrimRight(strings.TrimSpace(adminURL), "/")
	if adminURL == "" {
		adminURL = DefaultAdminURL
	}

	return &Client{
		baseURL:   adminURL,
		authToken: strings.TrimSpace(authToken),
		httpClient: &http.Client{
			Timeout: 10 * time.Second,
		},
	}
}

func (c *Client) ListTenants(ctx context.Context) ([]string, error) {
	var tenants []string
	if err := c.doJSON(ctx, http.MethodGet, "/admin/v2/tenants", nil, &tenants); err != nil {
		return nil, err
	}
	return tenants, nil
}

func (c *Client) ListNamespaces(ctx context.Context, tenant string) ([]string, error) {
	var namespaces []string
	path := "/admin/v2/namespaces/" + pathEscape(tenant)
	if err := c.doJSON(ctx, http.MethodGet, path, nil, &namespaces); err != nil {
		return nil, err
	}
	return namespaces, nil
}

func (c *Client) DeleteNamespace(ctx context.Context, tenant, namespace string) error {
	path := "/admin/v2/namespaces/" + pathEscape(tenant) + "/" + pathEscape(namespace)
	return c.doJSON(ctx, http.MethodDelete, path, nil, nil)
}

func (c *Client) DeleteTenant(ctx context.Context, tenant string) error {
	path := "/admin/v2/tenants/" + pathEscape(tenant)
	return c.doJSON(ctx, http.MethodDelete, path, nil, nil)
}

func (c *Client) ListTopics(ctx context.Context, tenant, namespace string) ([]string, error) {
	var topics []string
	path := "/admin/v2/persistent/" + pathEscape(tenant) + "/" + pathEscape(namespace)
	if err := c.doJSON(ctx, http.MethodGet, path, nil, &topics); err != nil {
		return nil, err
	}
	return topics, nil
}

func (c *Client) ListPartitionedTopics(ctx context.Context, tenant, namespace string) ([]string, error) {
	var topics []string
	path := "/admin/v2/persistent/" + pathEscape(tenant) + "/" + pathEscape(namespace) + "/partitioned"
	if err := c.doJSON(ctx, http.MethodGet, path, nil, &topics); err != nil {
		return nil, err
	}
	return topics, nil
}

func (c *Client) CreateTopic(ctx context.Context, tenant, namespace, topic string) error {
	path := "/admin/v2/persistent/" + pathEscape(tenant) + "/" + pathEscape(namespace) + "/" + pathEscape(topic)
	return c.doJSON(ctx, http.MethodPut, path, nil, nil)
}

func (c *Client) CreatePartitionedTopic(ctx context.Context, tenant, namespace, topic string, partitions int) error {
	path := "/admin/v2/persistent/" + pathEscape(tenant) + "/" + pathEscape(namespace) + "/" + pathEscape(topic) + "/partitions"
	return c.doJSON(ctx, http.MethodPut, path, partitions, nil)
}

func (c *Client) DeleteTopic(ctx context.Context, tenant, namespace, topic string) error {
	path := "/admin/v2/persistent/" + pathEscape(tenant) + "/" + pathEscape(namespace) + "/" + pathEscape(topic)
	return c.doJSON(ctx, http.MethodDelete, path, nil, nil)
}

func (c *Client) DeletePartitionedTopic(ctx context.Context, tenant, namespace, topic string) error {
	path := "/admin/v2/persistent/" + pathEscape(tenant) + "/" + pathEscape(namespace) + "/" + pathEscape(topic) + "/partitions"
	return c.doJSON(ctx, http.MethodDelete, path, nil, nil)
}

func (c *Client) ListSubscriptions(ctx context.Context, tenant, namespace, topic string) ([]string, error) {
	var subscriptions []string
	path := "/admin/v2/persistent/" + pathEscape(tenant) + "/" + pathEscape(namespace) + "/" + pathEscape(topic) + "/subscriptions"
	if err := c.doJSON(ctx, http.MethodGet, path, nil, &subscriptions); err != nil {
		return nil, err
	}
	return subscriptions, nil
}

func (c *Client) ClearSubscriptionBacklog(ctx context.Context, tenant, namespace, topic, subscription string) error {
	path := "/admin/v2/persistent/" + pathEscape(tenant) + "/" + pathEscape(namespace) + "/" + pathEscape(topic) + "/subscription/" + pathEscape(subscription) + "/skip_all"
	return c.doJSON(ctx, http.MethodPost, path, nil, nil)
}

func (c *Client) DeleteSubscription(ctx context.Context, tenant, namespace, topic, subscription string) error {
	path := "/admin/v2/persistent/" + pathEscape(tenant) + "/" + pathEscape(namespace) + "/" + pathEscape(topic) + "/subscription/" + pathEscape(subscription)
	return c.doJSON(ctx, http.MethodDelete, path, nil, nil)
}

func (c *Client) GetTopicStats(ctx context.Context, tenant, namespace, topic string) (TopicStats, error) {
	var stats TopicStats
	path := "/admin/v2/persistent/" + pathEscape(tenant) + "/" + pathEscape(namespace) + "/" + pathEscape(topic) + "/stats"
	if err := c.doJSON(ctx, http.MethodGet, path, nil, &stats); err != nil {
		return TopicStats{}, err
	}
	return stats, nil
}

func (c *Client) GetPartitionedTopicMetadata(ctx context.Context, tenant, namespace, topic string) (TopicMetadata, error) {
	var metadata TopicMetadata
	path := "/admin/v2/persistent/" + pathEscape(tenant) + "/" + pathEscape(namespace) + "/" + pathEscape(topic) + "/partitions"
	if err := c.doJSON(ctx, http.MethodGet, path, nil, &metadata); err != nil {
		return TopicMetadata{}, err
	}
	return metadata, nil
}

func (c *Client) GetPartitionedTopicStats(ctx context.Context, tenant, namespace, topic string) (TopicStats, error) {
	var stats TopicStats
	path := "/admin/v2/persistent/" + pathEscape(tenant) + "/" + pathEscape(namespace) + "/" + pathEscape(topic) + "/partitioned-stats"
	if err := c.doJSON(ctx, http.MethodGet, path, nil, &stats); err != nil {
		return TopicStats{}, err
	}
	return stats, nil
}

func (c *Client) doJSON(ctx context.Context, method, path string, body any, out any) error {
	var reader io.Reader
	if body != nil {
		data, err := json.Marshal(body)
		if err != nil {
			return err
		}
		reader = bytes.NewReader(data)
	}

	req, err := http.NewRequestWithContext(ctx, method, c.baseURL+path, reader)
	if err != nil {
		return err
	}
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if c.authToken != "" {
		req.Header.Set("Authorization", "Bearer "+c.authToken)
	}

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 400 {
		data, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
		return fmt.Errorf("%s %s: HTTP %d: %s", method, path, resp.StatusCode, strings.TrimSpace(string(data)))
	}
	if out == nil || resp.StatusCode == http.StatusNoContent {
		return nil
	}
	return json.NewDecoder(resp.Body).Decode(out)
}

func IsHTTPStatus(err error, code int) bool {
	if err == nil {
		return false
	}
	return strings.Contains(err.Error(), fmt.Sprintf("HTTP %d:", code))
}

// IsHTTPError reports whether err came from an HTTP response with any 4xx/5xx
// status, as opposed to a transport-level failure (timeout, connection
// refused). A server that returns any status code is reachable; the doJSON
// error format is "<method> <path>: HTTP <code>: <body>".
func IsHTTPError(err error) bool {
	if err == nil {
		return false
	}
	return strings.Contains(err.Error(), ": HTTP ")
}

func pathEscape(segment string) string {
	return url.PathEscape(segment)
}
