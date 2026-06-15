# Kafka-to-Pulsar Migration

## Status

Completed for the no-decision P0 runtime paths. Follow-up product decisions now live in the active Pulsar product decision cleanup plan.

## Goal

Turn this fork into a Pulsar desktop client with the same local-first shape as the original app, while removing Kafka-specific behavior, terminology, dependencies, and docs in small verified commits.

## Assumptions

- Product direction: this becomes a Pulsar-focused tool, not a dual Kafka/Pulsar client.
- Working name can stay `kafkalet` during early migration until the UI and packaging rename lands in a dedicated commit.
- Local integration tests must create their own Pulsar environment with Docker.
- The canonical local topic for integration smoke tests is `persistent://codex/default/smoke`.
- Pulsar client service URL for local tests is `pulsar://localhost:6650`; host admin HTTP URL is `http://localhost:18081`.

## Source Notes

- Apache Pulsar standalone Docker exposes broker port `6650` and admin/web port `8080`; this repo maps host admin port to `18081` to avoid common local conflicts.
- Pulsar tenant and namespace setup uses `pulsar-admin tenants create <tenant>` and `pulsar-admin namespaces create <tenant>/<namespace>`.
- Topics are fully qualified as `(persistent|non-persistent)://tenant/namespace/topic`.
- The Go client is `github.com/apache/pulsar-client-go/pulsar`, created with `pulsar.NewClient(pulsar.ClientOptions{URL: "pulsar://localhost:6650"})`.
- Producer send uses `client.CreateProducer(pulsar.ProducerOptions{Topic: ...})` and `producer.Send(ctx, &pulsar.ProducerMessage{Payload: ...})`.
- Reader-based observe mode maps to `client.CreateReader(...)` because Pulsar readers do not maintain subscription cursor state.
- Subscription-based consume mode maps to Pulsar consumers with explicit message acknowledgements.

## Outcome

- Added a Docker-backed local Pulsar smoke harness.
- Added the Apache Pulsar Go client dependency and validated it behind opt-in local integration tests.
- Added Pulsar profile connection fields for service URL, admin URL, tenant, and namespace.
- Replaced Kafka connection testing, topic listing, topic create/delete, produce, observe, consume, namespace stats, subscriptions, and search paths with Pulsar-backed implementations.
- Qualified short UI topic names into persistent Pulsar topic names before backend operations.
- Hid or replaced Kafka-only topic info, timestamp observe, group lag, config, partition, and ISR surfaces.
- Removed the Kafka runtime client dependency and cleaned up visible Kafka terminology.
- Renamed public message/session fields toward Pulsar terminology where the migration scope allowed it.

## Completed Steps

1. Harness foundation
   - Added this execution plan and Pulsar reference notes.
   - Verify: `make harness-check`
   - Commit: `docs(pulsar): add migration execution plan`

2. Local Pulsar integration harness
   - Added Docker-backed scripts or compose config to start standalone Pulsar.
   - Bootstrapped tenant `codex`, namespace `default`, and topic `persistent://codex/default/smoke`.
   - Produced and consumed a test message with Pulsar CLI on a temporary topic.
   - Commit: `test(pulsar): add local standalone smoke harness`

3. Backend dependency spike
   - Added the Go Pulsar client dependency in isolation.
   - Added a tiny internal package or test helper that connects to local Pulsar and performs produce/read against the smoke topic.
   - Commit: `test(pulsar): verify Go client against local standalone`

4. Pulsar admin client foundation
   - Added a small REST client for tenant, namespace, and topic discovery.
   - Commit: `feat(pulsar): add admin client`

5. Pulsar profile connection config
   - Added Pulsar service/admin URL plus tenant/namespace fields while keeping legacy addresses compatible.
   - Commit: `feat(pulsar): add profile connection config`

6. Pulsar connection test path
   - Replaced Kafka ApiVersions connection tests with Pulsar client lookup against a probe topic.
   - Commit: `feat(pulsar): use pulsar connection test`

7. Pulsar topic listing path
   - Replaced App topic list with Pulsar Admin REST for the configured tenant/namespace.
   - Commit: `feat(pulsar): list topics via admin api`

8. Pulsar connection form
   - Replaced the broker connection form's Kafka bootstrap fields with Pulsar service/admin URL plus tenant/namespace fields.
   - Commit: `feat(pulsar): add pulsar connection form fields`

9. Pulsar produce path
   - Replaced App produce with Pulsar producer sends while reusing the current produce request shape.
   - Commit: `feat(pulsar): produce messages with pulsar`

10. Pulsar observer read path
   - Replaced observer sessions with Pulsar readers for latest/earliest reads.
   - Deferred timestamp seek with an explicit unsupported error instead of falling back to Kafka offsets.
   - Commit: `feat(pulsar): observe messages with reader`

11. Pulsar topic name qualification
   - Qualified short UI topic names into `persistent://tenant/namespace/topic` before produce and observe calls.
   - Kept topic list displaying short names while sharing one helper for short/full conversions.
   - Commit: `fix(pulsar): qualify short topic names`

12. Pulsar topic create/delete backend
   - Replaced App topic create/delete with Pulsar Admin REST for non-partitioned persistent topics.
   - Explicitly rejected partitioned topic creation and replication factor values that are not implemented yet.
   - Commit: `feat(pulsar): manage topics via admin api`

13. Pulsar topic create form
   - Removed Kafka partition and replication inputs from the create topic dialog.
   - Submitted the currently supported non-partitioned persistent topic request shape.
   - Commit: `feat(pulsar): simplify topic create form`

14. Kafka-only topic info disablement
   - Replaced the partition leader/ISR, consumer group lag, and config editor dialog with a Pulsar-safe metadata placeholder.
   - Avoided calling Kafka-only topic metadata/config/group RPCs from the topic info action.
   - Commit: `feat(pulsar): disable kafka topic info view`

15. Unsupported timestamp observe UI disablement
   - Removed timestamp observe option until Pulsar reader seek-by-time semantics are implemented.
   - Kept latest and earliest observer starts wired to Pulsar readers.
   - Commit: `feat(pulsar): hide timestamp observe option`

16. Pulsar subscription consume path
   - Replaced Kafka consumer group sessions with Pulsar subscriptions backed by explicit message acknowledgements.
   - Kept the existing frontend API field name while changing user-facing copy to subscription/ack terminology.
   - Commit: `feat(pulsar): consume with subscriptions`

17. Pulsar subscriptions dashboard and active session panel
   - Replaced the Consumer Groups dashboard tab with a Pulsar subscriptions list backed by the admin API.
   - Replaced the Kafka lag/reset panel with a read-only active subscription panel.
   - Commit: `feat(pulsar): show subscriptions`

18. Pulsar namespace stats
   - Replaced Kafka cluster stats with Pulsar namespace-level topic, producer, consumer, subscription, and backlog counts.
   - Commit: `feat(pulsar): show namespace stats`

19. Pulsar reader-backed search
   - Replaced Kafka search with Pulsar reader search from earliest, bounded by the requested match limit.
   - Kept timestamp search deferred because publish-time/event-time/message-ID semantics need a product decision.
   - Commit: `feat(pulsar): search with reader`

20. Kafka dependency removal
   - Removed Kafka runtime packages and the `franz-go` dependency after Pulsar-backed paths replaced them.
   - Commit: `chore(pulsar): remove kafka client dependency`

21. User-facing terminology cleanup
   - Removed visible Kafka/consumer group/offset/partition-produce wording that no longer matches the Pulsar implementation.
   - Kept legacy internal API field names where changing them would require a broader generated-binding/type migration.
   - Commit: `chore(pulsar): clean kafka ui terminology`

22. Pulsar-shaped field names
   - Renamed `KafkaMessage` to `PulsarMessage`.
   - Renamed subscription session fields from `groupId`/`GroupID` to `subscriptionName`.
   - Renamed message entry fields from `offset` to `entryId`, and start position fields from `startOffset` to `startPosition`.

## Deferred Decisions

- Final product name and config directory name.
- Which Pulsar auth modes are required first: token, OAuth2, mTLS, or unauthenticated only.
- Whether Schema Registry/Avro plugin behavior should be replaced by Pulsar Schema support or deferred.
- Whether search by timestamp should use Pulsar message publish time, event time, or message ID positioning.
