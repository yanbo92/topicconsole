package pulsarmeta

import (
	"context"
	"fmt"
	"sort"

	"pulsardesk/internal/pulsaradmin"
	"pulsardesk/internal/pulsartopic"
)

type Subscription struct {
	Topic string `json:"topic"`
	Name  string `json:"name"`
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

		names, err := admin.ListSubscriptions(ctx, tenant, namespace, topic)
		if err != nil {
			return nil, fmt.Errorf("list Pulsar subscriptions for %s: %w", topic, err)
		}
		for _, name := range names {
			subscriptions = append(subscriptions, Subscription{
				Topic: topic,
				Name:  name,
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
