# Kafka-to-Pulsar Migration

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
- Reader-based observe mode should map to `client.CreateReader(...)` because Pulsar readers do not maintain subscription cursor state.
- Subscription-based consume mode should map to Pulsar consumers and acknowledge messages explicitly.

## Phases

## Priority Queue

1. Observe/read messages with Pulsar reader
   - Why: completes the core local loop: connect → list topics → produce → read.
   - Slice: `StartObserver` only; defer timestamp seek and subscription consume.
   - Verify: unit conversion tests, local Pulsar produce/read observer smoke, `make verify`.

2. Topic create/delete via Pulsar Admin REST
   - Why: lets the UI manage the same topic set it can list and produce to.
   - Slice: create/delete non-partitioned persistent topics in configured tenant/namespace.
   - Verify: admin REST unit tests, local Pulsar create/list/delete smoke, `make verify`.

3. Disable or replace Kafka-only metadata/config views
   - Why: current partition leader/ISR/config screens are misleading for Pulsar.
   - Slice: hide unsupported panels or replace with Pulsar-safe namespace/topic facts.
   - Verify: frontend lint/build plus Wails browser smoke.

4. Pulsar subscription consume
   - Why: durable cursor/ack workflow maps to Pulsar subscriptions, but has different semantics from Kafka groups.
   - Slice: `StartConsumer` with explicit ack on commit or immediate ack policy decision.
   - Verify: local Pulsar subscription smoke with produced messages and ack state.

5. Search
   - Why: valuable but depends on reader positioning and message-id/time semantics.
   - Slice: search from earliest with bounded limit first; timestamp search after semantics are decided.
   - Verify: local Pulsar seeded-topic search smoke.

6. Terminology and dependency cleanup
   - Why: safe only after core paths no longer need Kafka packages.
   - Slice: rename user-facing broker/Kafka language, then remove franz-go once all usages are gone.
   - Verify: `make verify`, Wails browser smoke, dependency graph check.

1. Harness foundation
   - Add this execution plan and Pulsar reference notes.
   - Verify: `make harness-check`
   - Commit: `docs(pulsar): add migration execution plan`
   - Status: complete

2. Local Pulsar integration harness
   - Add Docker-backed scripts or compose config to start standalone Pulsar.
   - Bootstrap tenant `codex`, namespace `default`, and topic `persistent://codex/default/smoke`.
   - Produce and consume a test message with Pulsar CLI on a temporary topic.
   - Verify: local script starts Pulsar, creates resources, sends and consumes a message, then leaves clear cleanup instructions.
   - Commit: `test(pulsar): add local standalone smoke harness`
   - Status: complete

3. Backend dependency spike
   - Add the Go Pulsar client dependency in isolation.
   - Add a tiny internal package or test helper that connects to local Pulsar and performs produce/read against the smoke topic.
   - Verify: Go test gated by an opt-in env var so normal `make verify` remains stable without Docker.
   - Commit: `test(pulsar): verify Go client against local standalone`
   - Status: complete

4. Domain model migration
   - Replace Kafka-shaped profile fields with Pulsar service/admin URL concepts.
   - Keep storage migration explicit so old fork data cannot silently corrupt new Pulsar profiles.
   - Verify: focused Go tests for profile persistence and import/export.

4a. Pulsar admin client foundation
   - Add a small REST client for tenant, namespace, and topic discovery.
   - Verify: default tests plus local Pulsar admin integration smoke.
   - Commit: `feat(pulsar): add admin client`
   - Status: complete

4b. Pulsar profile connection config
   - Add Pulsar service/admin URL plus tenant/namespace fields while keeping legacy addresses compatible.
   - Verify: profile default tests plus full local verification.
   - Commit: `feat(pulsar): add profile connection config`
   - Status: complete

5a. Pulsar connection test path
   - Replace Kafka ApiVersions connection tests with Pulsar client lookup against a probe topic.
   - Verify: pulsarconn tests, local Pulsar integration smoke, and full local verification.
   - Commit: `feat(pulsar): use pulsar connection test`
   - Status: complete

5b. Pulsar topic listing path
   - Replace App topic list with Pulsar Admin REST for the configured tenant/namespace.
   - Verify: pulsarmeta tests, local Pulsar integration smoke, and full local verification.
   - Commit: `feat(pulsar): list topics via admin api`
   - Status: complete

6a. Pulsar connection form
   - Replace the broker connection form's Kafka bootstrap fields with Pulsar service/admin URL plus tenant/namespace fields.
   - Verify: frontend lint/build, Wails dev endpoint in Codex in-app browser, and direct Pulsar connection test from the UI.
   - Commit: `feat(pulsar): add pulsar connection form fields`
   - Status: complete

6b. Pulsar produce path
   - Replace App produce with Pulsar producer sends while reusing the current produce request shape.
   - Verify: pulsarproduce tests, local Pulsar produce/read integration smoke, and full local verification.
   - Commit: `feat(pulsar): produce messages with pulsar`
   - Status: complete

7a. Pulsar observer read path
   - Replace observer sessions with Pulsar readers for latest/earliest reads.
   - Defer timestamp seek with an explicit unsupported error instead of falling back to Kafka offsets.
   - Verify: stream tests, local Pulsar produce/read observer smoke, and full local verification.
   - Commit: `feat(pulsar): observe messages with reader`
   - Status: complete

7b. Pulsar topic name qualification
   - Qualify short UI topic names into `persistent://tenant/namespace/topic` before produce and observe calls.
   - Keep topic list displaying short names while sharing one helper for short/full conversions.
   - Verify: topic name tests, local Pulsar smoke, and full local verification.
   - Commit: `fix(pulsar): qualify short topic names`
   - Status: complete

8a. Pulsar topic create/delete backend
   - Replace App topic create/delete with Pulsar Admin REST for non-partitioned persistent topics.
   - Explicitly reject partitioned topic creation and replication factor values that are not implemented yet.
   - Verify: root compile test, Pulsar admin/topic tests, local Pulsar smoke, and full local verification.
   - Commit: `feat(pulsar): manage topics via admin api`
   - Status: complete

8b. Pulsar topic create form
   - Remove Kafka partition and replication inputs from the create topic dialog.
   - Submit the currently supported non-partitioned persistent topic request shape.
   - Verify: frontend lint/build and full local verification.
   - Commit: `feat(pulsar): simplify topic create form`
   - Status: complete

9a. Disable Kafka-only topic info view
   - Replace the partition leader/ISR, consumer group lag, and config editor dialog with a Pulsar-safe metadata placeholder.
   - Avoid calling Kafka-only topic metadata/config/group RPCs from the topic info action.
   - Verify: frontend lint/build and full local verification.
   - Commit: `feat(pulsar): disable kafka topic info view`
   - Status: complete

9b. Disable unsupported timestamp observe UI
   - Remove timestamp observe option until Pulsar reader seek-by-time semantics are implemented.
   - Keep latest and earliest observer starts wired to Pulsar readers.
   - Verify: frontend lint/build and full local verification.
   - Commit: `feat(pulsar): hide timestamp observe option`
   - Status: complete

10a. Pulsar subscription consume path
   - Replace Kafka consumer group sessions with Pulsar subscriptions backed by explicit message acknowledgements.
   - Keep the existing frontend API field name while changing user-facing copy to subscription/ack terminology.
   - Verify: stream tests, local Pulsar subscription ack smoke, frontend lint/build, Wails browser smoke, and full local verification.
   - Commit: `feat(pulsar): consume with subscriptions`
   - Status: complete
10b. Pulsar subscriptions dashboard and active session panel
   - Replace the Consumer Groups dashboard tab with a Pulsar subscriptions list backed by the admin API.
   - Replace the Kafka lag/reset panel with a read-only active subscription panel.
   - Verify: metadata tests, local Pulsar subscriptions smoke, frontend lint/build, Wails browser smoke, and full local verification.
   - Commit: `feat(pulsar): show subscriptions`
   - Status: complete

10c. Pulsar namespace stats
   - Replace Kafka cluster stats with Pulsar namespace-level topic, producer, consumer, subscription, and backlog counts.
   - Verify: metadata tests, local Pulsar smoke, frontend lint/build, and full local verification.
   - Commit: `feat(pulsar): show namespace stats`
   - Status: complete

10d. Pulsar reader-backed search
   - Replace Kafka search with Pulsar reader search from earliest, bounded by the requested match limit.
   - Keep timestamp search deferred because publish-time/event-time/message-ID semantics need a product decision.
   - Verify: local Pulsar seeded-topic search smoke, frontend lint/build, and full local verification.
   - Commit: `feat(pulsar): search with reader`
   - Status: complete

10e. Kafka dependency removal
   - Remove Kafka runtime packages and the `franz-go` dependency after Pulsar-backed paths replaced them.
   - Verify: dependency graph check, Go tests, frontend lint/build, local Pulsar Go smoke, and full local verification.
   - Commit: `chore(pulsar): remove kafka client dependency`
   - Status: complete

10f. User-facing terminology cleanup
   - Remove visible Kafka/consumer group/offset/partition-produce wording that no longer matches the Pulsar implementation.
   - Keep legacy internal API field names where changing them would require a broader generated-binding/type migration.
   - Verify: frontend lint/build, Go tests, and diff check.
   - Commit: `chore(pulsar): clean kafka ui terminology`
   - Status: complete

10g. Pulsar-shaped field names
   - Rename `KafkaMessage` to `PulsarMessage`.
   - Rename subscription session fields from `groupId`/`GroupID` to `subscriptionName`.
   - Rename message entry fields from `offset` to `entryId`, and start position fields from `startOffset` to `startPosition`.
   - Verify: frontend lint/build, Go tests, local Pulsar smoke, and Wails browser smoke.
   - Status: complete

5. Backend feature migration
   - Replace `internal/broker` Kafka metadata with Pulsar admin API or client-backed equivalents.
   - Replace stream observe with Pulsar reader sessions.
   - Replace consume with Pulsar subscription sessions.
   - Replace produce with Pulsar producer.
   - Verify each feature against Docker Pulsar before commit.
   - Status: complete for no-decision P0 runtime paths.

6. UI and terminology migration
   - Replace Kafka terminology in user-facing UI and docs.
   - Adapt topic metadata views to Pulsar tenant/namespace/topic/subscription concepts.
   - Remove Kafka-only features that do not map cleanly, such as partition ISR/leader views.
   - Verify with `make verify` and Wails browser smoke tests.
   - Status: complete for no-decision P0 surfaces; final product naming remains open.

7. Cleanup
   - Remove Kafka dependencies, `franz-go`, Kafka-specific docs, and stale generated bindings.
   - Rename package/product surfaces when functionality is Pulsar-first enough to avoid confusion.
   - Verify: `make verify`, local Pulsar integration smoke, Wails browser smoke.
   - Status: complete for dependency removal; product/package rename remains open.

## Micro-Commit Rule

Each commit should have one small behavioral purpose and one matching verification result. Do not batch independent migration work into a single commit.

## Current Open Questions

- Final product name and config directory name.
- Which Pulsar auth modes are required first: token, OAuth2, mTLS, or unauthenticated only.
- Whether Schema Registry/Avro plugin behavior should be replaced by Pulsar Schema support or deferred.
- Whether search by timestamp should use Pulsar message publish time, event time, or message ID positioning.
