# Pulsar Reference Notes

These notes pin the external Pulsar facts used by the migration plan.

## Local Standalone

- Docker image: `apachepulsar/pulsar`
- Repo default image tag: `apachepulsar/pulsar:4.1.0`
- Standalone command: `bin/pulsar standalone`
- Broker service URL: `pulsar://localhost:6650`
- Host admin HTTP URL: `http://localhost:18081`
- Exposed Docker ports: `6650:6650` and `18081:8080`

## Repo Commands

- Start local standalone: `make pulsar-up`
- Create smoke resources: `make pulsar-bootstrap`
- Produce and consume one smoke message on a temporary topic: `make pulsar-smoke`
- Create persistent demo data for UI testing: `make pulsar-seed`
- Run Go client smoke test against local standalone: `make pulsar-go-smoke`
- Start token-auth local standalone: `make pulsar-token-up`
- Create persistent token-auth demo data: `make pulsar-token-seed`
- Produce and consume one smoke message with token auth: `make pulsar-token-smoke`
- Run Go client smoke test against token-auth local standalone: `make pulsar-token-go-smoke`
- Stop container: `make pulsar-down`
- Stop container and delete data volume: `make pulsar-clean`

## Admin CLI

- Create tenant: `bin/pulsar-admin tenants create codex`
- Create namespace: `bin/pulsar-admin namespaces create codex/default`
- Create topic: `bin/pulsar-admin topics create persistent://codex/default/smoke`
- List topics: `bin/pulsar-admin topics list codex/default`

`make pulsar-seed` creates `persistent://public/default/topicconsole-demo` with
sample messages. It is idempotent and leaves the topic available for browsing
in the desktop app.

`make pulsar-token-seed` creates the same persistent demo topic and message
shape in the token-auth standalone. Its default container is
`pulsar`, with broker port `16650`, admin port `18082`, and the
generated admin token mounted at `/pulsar/tokens/admin-token` inside the
container. The bundled `docker-pulsar.hcl` connector discovers those ports and
the token through Docker commands.

## Admin REST API

- List tenants: `GET /admin/v2/tenants`
- List namespaces: `GET /admin/v2/namespaces/{tenant}`
- List persistent topics: `GET /admin/v2/persistent/{tenant}/{namespace}`
- List partitioned persistent topics: `GET /admin/v2/persistent/{tenant}/{namespace}/partitioned`
- Get partitioned topic metadata: `GET /admin/v2/persistent/{tenant}/{namespace}/{topic}/partitions`
- Get partitioned topic stats: `GET /admin/v2/persistent/{tenant}/{namespace}/{topic}/partitioned-stats`
- Create non-partitioned persistent topic: `PUT /admin/v2/persistent/{tenant}/{namespace}/{topic}`
- Create partitioned persistent topic: `PUT /admin/v2/persistent/{tenant}/{namespace}/{topic}/partitions`
- Delete non-partitioned persistent topic: `DELETE /admin/v2/persistent/{tenant}/{namespace}/{topic}`

## Client CLI

- Produce: `bin/pulsar-client produce persistent://codex/default/smoke -m "hello" -n 1`
- Consume: `bin/pulsar-client consume persistent://codex/default/smoke -s codex-smoke -n 1 -p Earliest`

## Go Client

- Import path: `github.com/apache/pulsar-client-go/pulsar`
- Client creation: `pulsar.NewClient(pulsar.ClientOptions{URL: "pulsar://localhost:6650"})`
- Producer creation: `client.CreateProducer(pulsar.ProducerOptions{Topic: topic})`
- Message send: `producer.Send(ctx, &pulsar.ProducerMessage{Payload: []byte("hello")})`
- Reader creation: `client.CreateReader(pulsar.ReaderOptions{Topic: topic, StartMessageID: pulsar.EarliestMessageID()})`

## External References

- Wails v2 docs: <https://wails.io>
- Wails config schema used by `wails.json`: <https://wails.io/docs/reference/project-config>
- Apache Pulsar Go client: <https://github.com/apache/pulsar-client-go>

## Source Links

- Apache Pulsar Docker image: <https://hub.docker.com/r/apachepulsar/pulsar>
- Apache Pulsar namespace admin docs: <https://pulsar.apache.org/docs/4.1.x/admin-api-namespaces/>
- Apache Pulsar Go client docs: <https://pulsar.apache.org/docs/client-libraries/go/>
- Apache Pulsar Go client setup docs: <https://pulsar.apache.org/docs/client-libraries/go-setup/>
- Apache Pulsar Go client initialize docs: <https://pulsar.apache.org/docs/client-libraries/go-initialize/>
- Apache Pulsar Go client use docs: <https://pulsar.apache.org/docs/client-libraries/go-use/>
- Apache Pulsar reader docs: <https://pulsar.apache.org/docs/client-libraries/readers/>
