#!/usr/bin/env sh
set -eu

ROOT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
COMPOSE_FILE="$ROOT_DIR/docker-compose.pulsar.yml"
SERVICE="pulsar"

TENANT="${PULSAR_TENANT:-codex}"
NAMESPACE="${PULSAR_NAMESPACE:-default}"
TOPIC_NAME="${PULSAR_TOPIC:-smoke}"
TOPIC="persistent://$TENANT/$NAMESPACE/$TOPIC_NAME"
DEMO_TOPIC="persistent://public/default/topicconsole-demo"

compose() {
  docker compose -p topicconsole -f "$COMPOSE_FILE" "$@"
}

exec_pulsar() {
  compose exec -T "$SERVICE" "$@"
}

wait_ready() {
  attempts="${PULSAR_READY_ATTEMPTS:-90}"
  i=1
  echo "Waiting for Pulsar admin API..."
  while [ "$i" -le "$attempts" ]; do
    if exec_pulsar bin/pulsar-admin tenants list >/dev/null 2>&1; then
      echo "Pulsar admin API is ready"
      return 0
    fi
    sleep 2
    i=$((i + 1))
  done

  echo "Pulsar did not become ready after $attempts attempts" >&2
  compose logs --tail=120 "$SERVICE" >&2 || true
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

  echo "Pulsar topic service did not become ready after $attempts attempts" >&2
  compose logs --tail=120 "$SERVICE" >&2 || true
  return 1
}

bootstrap() {
  compose up -d
  wait_ready
  ensure_tenant
  ensure_namespace
  ensure_topic
  echo "Pulsar local resources ready: $TOPIC"
}

smoke() {
  bootstrap
  run_id="$(date +%s)"
  run_topic="$TOPIC-$run_id"
  payload="codex-pulsar-smoke-$run_id"
  subscription="codex-smoke-$run_id"

  exec_pulsar bin/pulsar-admin topics create "$run_topic"
  exec_pulsar bin/pulsar-client produce "$run_topic" -m "$payload" -n 1 >/dev/null
  output="$(exec_pulsar bin/pulsar-client consume "$run_topic" -s "$subscription" -n 1 -p Earliest 2>&1)"
  exec_pulsar bin/pulsar-admin topics delete "$run_topic" --force >/dev/null 2>&1 || true
  printf '%s\n' "$output"

  if ! printf '%s\n' "$output" | grep -Fq "$payload"; then
    echo "Pulsar smoke message was not consumed: $payload" >&2
    return 1
  fi

  echo "Pulsar smoke OK: $payload"
}

seed() {
  bootstrap

  if exec_pulsar bin/pulsar-admin topics list public/default | grep -Fxq "$DEMO_TOPIC"; then
    echo "Pulsar demo topic already exists: $DEMO_TOPIC"
    return 0
  fi

  exec_pulsar bin/pulsar-admin topics create "$DEMO_TOPIC"
  for sequence in 1 2 3; do
    payload="{\"event\":\"topicconsole-demo\",\"sequence\":$sequence,\"status\":\"ready\"}"
    exec_pulsar bin/pulsar-client produce "$DEMO_TOPIC" -m "$payload" -n 1 >/dev/null
  done

  echo "Pulsar demo data ready: $DEMO_TOPIC"
}

case "${1:-}" in
  up)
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
  logs)
    compose logs -f "$SERVICE"
    ;;
  down)
    compose down
    ;;
  clean)
    compose down -v
    ;;
  *)
    cat <<'USAGE'
Usage: scripts/pulsar-local.sh <command>

Commands:
  up          Start local Pulsar standalone and wait until admin is ready
  bootstrap   Create tenant, namespace, and smoke topic
  smoke       Produce and consume one smoke message
  seed        Create a persistent demo topic with sample messages
  logs        Follow Pulsar container logs
  down        Stop local Pulsar container
  clean       Stop local Pulsar and remove its Docker volume

Environment:
  PULSAR_IMAGE          Docker image, default apachepulsar/pulsar:4.1.0
  PULSAR_TENANT         Tenant, default codex
  PULSAR_NAMESPACE      Namespace, default default
  PULSAR_TOPIC          Topic name, default smoke
  PULSAR_BROKER_PORT    Host broker port, default 6650
  PULSAR_ADMIN_PORT     Host admin port, default 18081
USAGE
    exit 2
    ;;
esac
