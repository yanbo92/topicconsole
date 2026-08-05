#!/usr/bin/env bash

set -euo pipefail

resolve_version() {
  local version="${TOPICCONSOLE_VERSION:-}"

  if [[ -z "$version" && "${GITHUB_REF_TYPE:-}" == "tag" ]]; then
    version="${GITHUB_REF_NAME:-}"
  fi

  if [[ -z "$version" && -n "${GITHUB_RUN_NUMBER:-}" ]]; then
    version="0.0.${GITHUB_RUN_NUMBER}"
  fi

  if [[ -z "$version" ]]; then
    version="$(git describe --tags --exact-match --match 'v[0-9]*.[0-9]*.[0-9]*' 2>/dev/null || true)"
  fi

  if [[ -z "$version" ]]; then
    version="0.0.$(git rev-list --count HEAD 2>/dev/null || echo 0)"
  fi

  version="${version#v}"
  if [[ ! "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
    echo "unsupported build version: $version (expected vX.Y.Z or X.Y.Z)" >&2
    exit 1
  fi

  printf '%s' "$version"
}

version="$(resolve_version)"
config_path="wails.json"
config_backup="$(mktemp "${TMPDIR:-/tmp}/topicconsole-wails.XXXXXX")"

cp "$config_path" "$config_backup"
restore_config() {
  if [[ -f "$config_backup" ]]; then
    cp "$config_backup" "$config_path"
    rm -f "$config_backup"
  fi
}
trap restore_config EXIT

BUILD_VERSION="$version" node <<'NODE'
const fs = require('node:fs')

const path = 'wails.json'
const config = JSON.parse(fs.readFileSync(path, 'utf8'))
config.info ??= {}
config.info.productVersion = process.env.BUILD_VERSION
fs.writeFileSync(path, `${JSON.stringify(config, null, 2)}\n`)
NODE

echo "Building TopicConsole version $version"
wails build "$@" -trimpath -ldflags "-X main.Version=$version"
