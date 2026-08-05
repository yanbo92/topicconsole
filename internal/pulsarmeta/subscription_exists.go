package pulsarmeta

import (
	"context"
	"strings"

	"github.com/yanbo92/topicconsole/internal/pulsaradmin"
)

// SubscriptionExists reports whether a subscription exists on the exact topic.
func SubscriptionExists(ctx context.Context, admin *pulsaradmin.Client, tenant, namespace, topic, subscriptionName string) (bool, error) {
	subscriptionName = strings.TrimSpace(subscriptionName)
	if subscriptionName == "" {
		return false, nil
	}

	stats, err := admin.GetPartitionedTopicStats(ctx, tenant, namespace, topic)
	if err != nil {
		if !pulsaradmin.IsHTTPStatus(err, 404) {
			return false, err
		}
		stats, err = admin.GetTopicStats(ctx, tenant, namespace, topic)
		if err != nil {
			return false, err
		}
	}

	_, ok := stats.Subscriptions[subscriptionName]
	return ok, nil
}
