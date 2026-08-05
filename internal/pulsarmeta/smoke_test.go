package pulsarmeta

import (
	"context"
	"fmt"
	"os"
	"slices"
	"testing"
	"time"

	"github.com/apache/pulsar-client-go/pulsar"
	"github.com/yanbo92/topicconsole/internal/pulsaradmin"
	"github.com/yanbo92/topicconsole/internal/pulsarconn"
)

func TestLocalPulsarMetaSmoke(t *testing.T) {
	if os.Getenv("TOPICCONSOLE_PULSAR_INTEGRATION") != "1" {
		t.Skip("set TOPICCONSOLE_PULSAR_INTEGRATION=1 to run local Pulsar metadata integration test")
	}

	adminURL := os.Getenv("TOPICCONSOLE_PULSAR_ADMIN_URL")
	authToken := os.Getenv("TOPICCONSOLE_PULSAR_TOKEN")
	client := pulsaradmin.NewClientWithToken(adminURL, authToken)

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	topics, err := ListTopics(ctx, client, "codex", "default")
	if err != nil {
		t.Fatalf("list topics: %v", err)
	}

	names := make([]string, 0, len(topics))
	for _, topic := range topics {
		names = append(names, topic.Name)
	}
	if !slices.Contains(names, "smoke") {
		t.Fatalf("topic names = %v, want smoke", names)
	}
}

func TestLocalPulsarSubscriptionsSmoke(t *testing.T) {
	if os.Getenv("TOPICCONSOLE_PULSAR_INTEGRATION") != "1" {
		t.Skip("set TOPICCONSOLE_PULSAR_INTEGRATION=1 to run local Pulsar metadata integration test")
	}

	serviceURL := os.Getenv("TOPICCONSOLE_PULSAR_URL")
	if serviceURL == "" {
		serviceURL = pulsarconn.DefaultServiceURL
	}
	authToken := os.Getenv("TOPICCONSOLE_PULSAR_TOKEN")

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	runID := time.Now().UnixNano()
	topicName := fmt.Sprintf("subscription-smoke-%d", runID)
	topic := "persistent://codex/default/" + topicName
	subscriptionName := fmt.Sprintf("codex-sub-%d", runID)

	admin := pulsaradmin.NewClientWithToken(os.Getenv("TOPICCONSOLE_PULSAR_ADMIN_URL"), authToken)
	defer func() {
		if err := admin.DeleteTopic(context.Background(), "codex", "default", topicName); err != nil {
			t.Logf("delete topic %s: %v", topicName, err)
		}
	}()

	clientOpts := pulsar.ClientOptions{URL: serviceURL}
	if authToken != "" {
		clientOpts.Authentication = pulsar.NewAuthenticationToken(authToken)
	}
	client, err := pulsar.NewClient(clientOpts)
	if err != nil {
		t.Fatalf("create pulsar client: %v", err)
	}
	defer client.Close()

	consumer, err := client.Subscribe(pulsar.ConsumerOptions{
		Topic:                       topic,
		SubscriptionName:            subscriptionName,
		SubscriptionInitialPosition: pulsar.SubscriptionPositionEarliest,
	})
	if err != nil {
		t.Fatalf("create subscription: %v", err)
	}
	consumer.Close()

	subscriptions, err := ListSubscriptions(ctx, admin, "codex", "default")
	if err != nil {
		t.Fatalf("list subscriptions: %v", err)
	}
	if !slices.ContainsFunc(subscriptions, func(sub Subscription) bool {
		return sub.Topic == topicName && sub.Name == subscriptionName
	}) {
		t.Fatalf("subscriptions = %#v, want %s/%s", subscriptions, topicName, subscriptionName)
	}

	count, err := GetNamespaceTopicCount(ctx, admin, "codex", "default")
	if err != nil {
		t.Fatalf("namespace topic count: %v", err)
	}
	if count.TopicCount == 0 {
		t.Fatalf("count = %#v, want non-zero topic count", count)
	}
}
