package pulsarmeta

import (
	"context"

	"github.com/yanbo92/topicconsole/internal/pulsaradmin"
)

type NamespaceTopicCount struct {
	Tenant     string `json:"tenant"`
	Namespace  string `json:"namespace"`
	TopicCount int    `json:"topicCount"`
}

// GetNamespaceTopicCount returns the number of topics in the tenant/namespace.
// It is intentionally a lightweight, list-only call: it does NOT fetch per-topic
// stats, so it stays fast for namespaces with many topics.
func GetNamespaceTopicCount(ctx context.Context, admin *pulsaradmin.Client, tenant, namespace string) (NamespaceTopicCount, error) {
	topics, err := listNamespaceTopics(ctx, admin, tenant, namespace)
	if err != nil {
		return NamespaceTopicCount{}, err
	}
	return NamespaceTopicCount{Tenant: tenant, Namespace: namespace, TopicCount: len(topics)}, nil
}
