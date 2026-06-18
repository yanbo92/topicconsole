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
	ProducerCount     int    `json:"producerCount"`
	ConsumerCount     int    `json:"consumerCount"`
	BacklogCount      int64  `json:"backlogCount"`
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
		topicStats, err := admin.GetTopicStats(ctx, tenant, namespace, topic)
		if err != nil {
			if pulsaradmin.IsHTTPStatus(err, 404) {
				stats.TopicCount--
				continue
			}
			return NamespaceStats{}, fmt.Errorf("get Pulsar topic stats for %s: %w", topic, err)
		}
		stats.ProducerCount += len(topicStats.Publishers)
		stats.SubscriptionCount += len(topicStats.Subscriptions)
		for _, sub := range topicStats.Subscriptions {
			stats.ConsumerCount += len(sub.Consumers)
			stats.BacklogCount += sub.MsgBacklog
		}
	}
	return stats, nil
}
