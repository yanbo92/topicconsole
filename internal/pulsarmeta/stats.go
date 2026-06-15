package pulsarmeta

import (
	"context"
	"fmt"

	"pulsardesk/internal/pulsaradmin"
	"pulsardesk/internal/pulsartopic"
)

type NamespaceStats struct {
	Tenant            string `json:"tenant"`
	Namespace         string `json:"namespace"`
	TopicCount        int    `json:"topicCount"`
	SubscriptionCount int    `json:"subscriptionCount"`
}

func GetNamespaceStats(ctx context.Context, admin *pulsaradmin.Client, tenant, namespace string) (NamespaceStats, error) {
	fullNames, err := admin.ListTopics(ctx, tenant, namespace)
	if err != nil {
		return NamespaceStats{}, fmt.Errorf("list Pulsar topics: %w", err)
	}

	stats := NamespaceStats{
		Tenant:     tenant,
		Namespace:  namespace,
		TopicCount: len(fullNames),
	}
	for _, fullName := range fullNames {
		topic := pulsartopic.ShortName(fullName)
		if topic == "" {
			continue
		}
		subscriptions, err := admin.ListSubscriptions(ctx, tenant, namespace, topic)
		if err != nil {
			return NamespaceStats{}, fmt.Errorf("list Pulsar subscriptions for %s: %w", topic, err)
		}
		stats.SubscriptionCount += len(subscriptions)
	}
	return stats, nil
}
