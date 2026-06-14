# Pulsar Reference Notes

These notes pin the external Pulsar facts used by the migration plan.

## Local Standalone

- Docker image: `apachepulsar/pulsar`
- Standalone command: `bin/pulsar standalone`
- Broker service URL: `pulsar://localhost:6650`
- Admin HTTP URL: `http://localhost:8080`
- Exposed Docker ports: `6650:6650` and `8080:8080`

## Admin CLI

- Create tenant: `bin/pulsar-admin tenants create codex`
- Create namespace: `bin/pulsar-admin namespaces create codex/default`
- Create topic: `bin/pulsar-admin topics create persistent://codex/default/smoke`
- List topics: `bin/pulsar-admin topics list codex/default`

## Client CLI

- Produce: `bin/pulsar-client produce persistent://codex/default/smoke -m "hello" -n 1`
- Consume: `bin/pulsar-client consume persistent://codex/default/smoke -s codex-smoke -n 1 -p Earliest`

## Go Client

- Import path: `github.com/apache/pulsar-client-go/pulsar`
- Client creation: `pulsar.NewClient(pulsar.ClientOptions{URL: "pulsar://localhost:6650"})`
- Producer creation: `client.CreateProducer(pulsar.ProducerOptions{Topic: topic})`
- Message send: `producer.Send(ctx, &pulsar.ProducerMessage{Payload: []byte("hello")})`
- Reader creation: `client.CreateReader(pulsar.ReaderOptions{Topic: topic, StartMessageID: pulsar.EarliestMessageID()})`

## Source Links

- Apache Pulsar Docker image: <https://hub.docker.com/r/apachepulsar/pulsar>
- Apache Pulsar namespace admin docs: <https://pulsar.apache.org/docs/4.1.x/admin-api-namespaces/>
- Apache Pulsar Go client docs: <https://pulsar.apache.org/docs/client-libraries/go/>
- Apache Pulsar Go client setup docs: <https://pulsar.apache.org/docs/client-libraries/go-setup/>
- Apache Pulsar Go client initialize docs: <https://pulsar.apache.org/docs/client-libraries/go-initialize/>
- Apache Pulsar Go client use docs: <https://pulsar.apache.org/docs/client-libraries/go-use/>
- Apache Pulsar reader docs: <https://pulsar.apache.org/docs/client-libraries/readers/>
