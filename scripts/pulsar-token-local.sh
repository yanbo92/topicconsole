#!/usr/bin/env sh
set -eu

ROOT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
COMPOSE_FILE="$ROOT_DIR/docker-compose.pulsar-token.yml"
SERVICE="pulsar"

TENANT="${PULSAR_TENANT:-codex}"
NAMESPACE="${PULSAR_NAMESPACE:-default}"
TOPIC_NAME="${PULSAR_TOPIC:-smoke}"
TOPIC="persistent://$TENANT/$NAMESPACE/$TOPIC_NAME"
DEMO_TOPIC="persistent://public/default/topicconsole-demo"
TOKEN_DIR="${PULSAR_TOKEN_DIR:-/tmp/topicconsole-pulsar-token}"
TOKEN_FILE="$TOKEN_DIR/admin-token"
SECRET_FILE="$TOKEN_DIR/secret.key"

export PULSAR_TOKEN_DIR="$TOKEN_DIR"

compose() {
  docker compose -p topicconsole-token -f "$COMPOSE_FILE" "$@"
}

generate_token() {
  mkdir -p "$TOKEN_DIR"
  if [ ! -s "$SECRET_FILE" ]; then
    docker run --rm -v "$TOKEN_DIR:/pulsar/tokens" "${PULSAR_IMAGE:-apachepulsar/pulsar:4.1.0}" \
      bin/pulsar tokens create-secret-key --output /pulsar/tokens/secret.key >/dev/null
  fi
  if [ ! -s "$TOKEN_FILE" ]; then
    docker run --rm -v "$TOKEN_DIR:/pulsar/tokens" "${PULSAR_IMAGE:-apachepulsar/pulsar:4.1.0}" \
      bin/pulsar tokens create --secret-key file:///pulsar/tokens/secret.key --subject admin > "$TOKEN_FILE"
  fi
  PULSAR_TOKEN="$(tr -d '\r\n' < "$TOKEN_FILE")"
  export PULSAR_TOKEN
}

exec_pulsar() {
  generate_token
  compose exec -T "$SERVICE" "$@"
}

wait_ready() {
  generate_token
  attempts="${PULSAR_READY_ATTEMPTS:-120}"
  i=1
  echo "Waiting for token-auth Pulsar admin API..."
  while [ "$i" -le "$attempts" ]; do
    if exec_pulsar bin/pulsar-admin tenants list >/dev/null 2>&1; then
      echo "Token-auth Pulsar admin API is ready"
      return 0
    fi
    sleep 2
    i=$((i + 1))
  done

  echo "Token-auth Pulsar did not become ready after $attempts attempts" >&2
  compose logs --tail=160 "$SERVICE" >&2 || true
  return 1
}

ensure_tenant() {
  if exec_pulsar bin/pulsar-admin tenants list | grep -Fxq "$TENANT"; then
    return 0
  fi
  exec_pulsar bin/pulsar-admin tenants create "$TENANT"
}

ensure_namespace() {
  if exec_pulsar bin/pulsar-admin namespaces list "$TENANT" | grep -Fxq "$TENANT/$NAMESPACE"; then
    return 0
  fi
  exec_pulsar bin/pulsar-admin namespaces create "$TENANT/$NAMESPACE"
}

ensure_topic() {
  if exec_pulsar bin/pulsar-admin topics list "$TENANT/$NAMESPACE" | grep -Fxq "$TOPIC"; then
    return 0
  fi
  attempts="${PULSAR_TOPIC_READY_ATTEMPTS:-30}"
  i=1
  while [ "$i" -le "$attempts" ]; do
    if exec_pulsar bin/pulsar-admin topics create "$TOPIC"; then
      return 0
    fi
    sleep 2
    i=$((i + 1))
  done

  echo "Token-auth Pulsar topic service did not become ready after $attempts attempts" >&2
  compose logs --tail=120 "$SERVICE" >&2 || true
  return 1
}

bootstrap() {
  generate_token
  compose up -d
  wait_ready
  ensure_tenant
  ensure_namespace
  ensure_topic
  echo "Token-auth Pulsar local resources ready: $TOPIC"
  echo "Token file: $TOKEN_FILE"
}

smoke() {
  bootstrap
  run_id="$(date +%s)"
  run_topic="$TOPIC-$run_id"
  payload="codex-pulsar-token-smoke-$run_id"
  subscription="codex-token-smoke-$run_id"

  exec_pulsar bin/pulsar-admin topics create "$run_topic"
  exec_pulsar bin/pulsar-client produce "$run_topic" -m "$payload" -n 1 >/dev/null
  output="$(exec_pulsar bin/pulsar-client consume "$run_topic" -s "$subscription" -n 1 -p Earliest 2>&1)"
  exec_pulsar bin/pulsar-admin topics delete "$run_topic" --force >/dev/null 2>&1 || true
  printf '%s\n' "$output"

  if ! printf '%s\n' "$output" | grep -Fq "$payload"; then
    echo "Token-auth Pulsar smoke message was not consumed: $payload" >&2
    return 1
  fi

  echo "Token-auth Pulsar smoke OK: $payload"
}

seed() {
  bootstrap

  if exec_pulsar bin/pulsar-admin topics list public/default | grep -Fxq "$DEMO_TOPIC"; then
    echo "Token-auth Pulsar demo topic already exists: $DEMO_TOPIC"
    return 0
  fi

  exec_pulsar bin/pulsar-admin topics create "$DEMO_TOPIC"
  for sequence in 1 2 3; do
    payload="{\"event\":\"topicconsole-demo\",\"sequence\":$sequence,\"status\":\"ready\"}"
    exec_pulsar bin/pulsar-client produce "$DEMO_TOPIC" -m "$payload" -n 1 >/dev/null
  done

  echo "Token-auth Pulsar demo data ready: $DEMO_TOPIC"
}

case "${1:-}" in
  up)
    generate_token
    compose up -d
    wait_ready
    ;;
  bootstrap)
    bootstrap
    ;;
  smoke)
    smoke
    ;;
  seed)
    seed
    ;;
  token)
    generate_token
    printf '%s\n' "$PULSAR_TOKEN"
    ;;
  logs)
    generate_token
    compose logs -f "$SERVICE"
    ;;
  down)
    generate_token
    compose down
    ;;
  clean)
    generate_token
    compose down -v
    rm -rf "$TOKEN_DIR"
    ;;
  *)
    cat <<'USAGE'
Usage: scripts/pulsar-token-local.sh <command>

Commands:
  up          Start token-auth Pulsar standalone and wait until admin is ready
  bootstrap   Create tenant, namespace, and smoke topic
  smoke       Produce and consume one smoke message with token auth
  seed        Create a persistent demo topic with sample messages
  token       Print the generated admin token for Go integration tests
  logs        Follow Pulsar container logs
  down        Stop token-auth Pulsar container
  clean       Stop token-auth Pulsar and remove its Docker volume/token dir

Environment:
  PULSAR_IMAGE              Docker image, default apachepulsar/pulsar:4.1.0
  PULSAR_TENANT             Tenant, default codex
  PULSAR_NAMESPACE          Namespace, default default
  PULSAR_TOPIC              Topic name, default smoke
  PULSAR_TOKEN_BROKER_PORT  Host broker port, default 16650
  PULSAR_TOKEN_ADMIN_PORT   Host admin port, default 18082
  PULSAR_TOKEN_DIR          Token dir, default /tmp/topicconsole-pulsar-token
USAGE
    exit 2
    ;;
esac
