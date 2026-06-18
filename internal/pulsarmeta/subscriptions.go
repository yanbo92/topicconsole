package pulsarmeta

import (
	"context"
	"fmt"
	"sort"

	"pulsardesk/internal/pulsaradmin"
	"pulsardesk/internal/pulsartopic"
)

type Subscription struct {
	FullTopicName string `json:"fullTopicName"`
	Topic         string `json:"topic"`
	Tenant        string `json:"tenant"`
	Namespace     string `json:"namespace"`
	Name          string `json:"name"`
	Backlog       int64  `json:"backlog"`
	ConsumerCount int    `json:"consumerCount"`
}

func ListSubscriptions(ctx context.Context, admin *pulsaradmin.Client, tenant, namespace string) ([]Subscription, error) {
	fullNames, err := admin.ListTopics(ctx, tenant, namespace)
	if err != nil {
		return nil, fmt.Errorf("list Pulsar topics: %w", err)
	}

	subscriptions := make([]Subscription, 0)
	for _, fullName := range fullNames {
		topic := pulsartopic.ShortName(fullName)
		if topic == "" {
			continue
		}

		stats, err := admin.GetTopicStats(ctx, tenant, namespace, topic)
		if err != nil {
			if pulsaradmin.IsHTTPStatus(err, 404) {
				continue
			}
			return nil, fmt.Errorf("get Pulsar topic stats for %s: %w", topic, err)
		}
		for name, sub := range stats.Subscriptions {
			subscriptions = append(subscriptions, Subscription{
				FullTopicName: fullName,
				Topic:         topic,
				Tenant:        tenant,
				Namespace:     namespace,
				Name:          name,
				Backlog:       sub.MsgBacklog,
				ConsumerCount: len(sub.Consumers),
			})
		}
	}

	sort.Slice(subscriptions, func(i, j int) bool {
		if subscriptions[i].Topic == subscriptions[j].Topic {
			return subscriptions[i].Name < subscriptions[j].Name
		}
		return subscriptions[i].Topic < subscriptions[j].Topic
	})
	return subscriptions, nil
}
