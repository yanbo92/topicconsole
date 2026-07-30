#!/usr/bin/env sh
set -eu

ROOT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
IMAGE="${PULSARDESK_WIN_BUILDER_IMAGE:-pulsardesk-win-builder:latest}"
DOCKERFILE="$ROOT_DIR/build/Dockerfile.win-builder"
OUTPUT_DIR="${PULSARDESK_WIN_OUTPUT_DIR:-$ROOT_DIR/build/bin}"

require_command() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "missing required command: $1" >&2
    exit 1
  fi
}

require_command docker
require_command rsync

if ! docker image inspect "$IMAGE" >/dev/null 2>&1; then
  if [ ! -f "$DOCKERFILE" ]; then
    echo "builder image not found and Dockerfile is missing: $DOCKERFILE" >&2
    exit 1
  fi

  echo "Builder image not found: $IMAGE"
  echo "Building builder image..."
  docker build -f "$DOCKERFILE" -t "$IMAGE" "$ROOT_DIR/build"
else
  echo "Using builder image: $IMAGE"
fi

TMP_DIR=$(mktemp -d "$ROOT_DIR/build/.win-build.XXXXXX")
cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT INT TERM

WORKSPACE="$TMP_DIR/workspace"
mkdir -p "$WORKSPACE"

echo "Preparing clean build workspace..."
rsync -a \
  --exclude '/frontend/node_modules' \
  --exclude '/frontend/dist' \
  --exclude '/build/bin' \
  "$ROOT_DIR/" "$WORKSPACE/"

mkdir -p "$WORKSPACE/build/bin"

echo "Building Windows amd64 executable..."
docker run --rm \
  --user "$(id -u):$(id -g)" \
  -e HOME=/tmp \
  -e GOPATH=/tmp/go \
  -e GOCACHE=/tmp/go-build \
  -e XDG_CACHE_HOME=/tmp/.cache \
  -v "$WORKSPACE:/workspace" \
  -w /workspace \
  "$IMAGE" \
  make build-win

mkdir -p "$OUTPUT_DIR"
rm -f "$OUTPUT_DIR/PulsarDesk-amd64-installer.exe"
rsync -a "$WORKSPACE/build/bin/pulsardesk.exe" "$OUTPUT_DIR/"

echo "Windows amd64 executable copied to: $OUTPUT_DIR/pulsardesk.exe"
