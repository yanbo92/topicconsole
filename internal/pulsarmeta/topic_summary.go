package pulsarmeta

import (
	"context"

	"github.com/yanbo92/topicconsole/internal/pulsaradmin"
)

type TopicStatsSummary struct {
	Tenant            string `json:"tenant"`
	Namespace         string `json:"namespace"`
	Topic             string `json:"topic"`
	ProducerCount     int    `json:"producerCount"`
	SubscriptionCount int    `json:"subscriptionCount"`
	ConsumerCount     int    `json:"consumerCount"`
}

func GetTopicStatsSummary(ctx context.Context, admin *pulsaradmin.Client, tenant, namespace, topic string) (TopicStatsSummary, error) {
	stats, err := admin.GetPartitionedTopicStats(ctx, tenant, namespace, topic)
	if err != nil {
		if !pulsaradmin.IsHTTPStatus(err, 404) {
			return TopicStatsSummary{}, err
		}
		stats, err = admin.GetTopicStats(ctx, tenant, namespace, topic)
		if err != nil {
			return TopicStatsSummary{}, err
		}
	}

	summary := TopicStatsSummary{
		Tenant:            tenant,
		Namespace:         namespace,
		Topic:             topic,
		ProducerCount:     len(stats.Publishers),
		SubscriptionCount: len(stats.Subscriptions),
	}
	for _, sub := range stats.Subscriptions {
		summary.ConsumerCount += len(sub.Consumers)
	}
	return summary, nil
}
