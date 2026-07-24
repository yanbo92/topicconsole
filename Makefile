.PHONY: dev build build-mac build-mac-arm build-win build-linux build-all \
        test vet check lint frontend-lint frontend-build frontend-install \
        harness-check verify website-dev website-build website-check \
        pulsar-up pulsar-bootstrap pulsar-smoke pulsar-seed \
        pulsar-go-smoke pulsar-token-up pulsar-token-bootstrap \
        pulsar-token-smoke pulsar-token-seed pulsar-token-go-smoke pulsar-token-down \
        pulsar-token-clean generate clean help

VERSION := $(shell git describe --tags --always --dirty 2>/dev/null || echo "dev")
LDFLAGS := -X main.Version=$(VERSION)
HUGO ?= hugo
WEBSITE_BASE_URL ?= https://example.test/pulsardesk/

# ── Dev ────────────────────────────────────────────────────────────────────────

dev: ## Start development server with hot reload
	wails dev

# ── Build ──────────────────────────────────────────────────────────────────────

build: ## Build for current platform
	wails build -ldflags "$(LDFLAGS)"
	@if [ "$$(uname)" = "Darwin" ] && [ -d build/bin/PulsarDesk.app ]; then \
		codesign --force --deep -s - build/bin/PulsarDesk.app; \
		echo "✓ ad-hoc signed: build/bin/PulsarDesk.app"; \
	fi

build-mac: ## Build for macOS Intel (darwin/amd64)
	wails build -platform darwin/amd64 -ldflags "$(LDFLAGS)"
	codesign --force --deep -s - build/bin/PulsarDesk.app

build-mac-arm: ## Build for macOS Apple Silicon (darwin/arm64)
	wails build -platform darwin/arm64 -ldflags "$(LDFLAGS)"
	codesign --force --deep -s - build/bin/PulsarDesk.app

# For local Windows packaging, run scripts/package-win-amd64.sh. This target is
# intended for the Docker builder image and GitHub Actions runners.
build-win: ## Build for Windows amd64 with NSIS installer
	wails build -platform windows/amd64 -nsis -ldflags "$(LDFLAGS)"

build-linux: ## Build for Linux amd64
	wails build -platform linux/amd64 -ldflags "$(LDFLAGS)"

build-all: build-mac build-mac-arm build-win build-linux ## Build for all platforms

# ── Test & Lint ────────────────────────────────────────────────────────────────

test: ## Run Go tests
	go test ./...

vet: ## Run go vet
	go vet ./...

check: vet test ## Run go vet + tests

frontend-lint: ## Run frontend ESLint
	cd frontend && npm run lint

lint: vet frontend-lint ## Run all linters (go vet + eslint)

harness-check: ## Validate discoverable Trellis context structure
	./scripts/check-harness.sh

verify: harness-check check frontend-lint frontend-build ## Run full local verification

# ── Website ───────────────────────────────────────────────────────────────────

website-dev: ## Start the Hugo website development server
	cd website && $(HUGO) server --buildDrafts --disableFastRender

website-build: ## Build the production website
	cd website && $(HUGO) --gc --minify --cleanDestinationDir --baseURL "$(WEBSITE_BASE_URL)"

website-check: website-build ## Build and validate website output and SEO
	python3 scripts/check-website.py --site-dir website/public

# ── Pulsar local integration ──────────────────────────────────────────────────

pulsar-up: ## Start local Pulsar standalone with Docker
	./scripts/pulsar-local.sh up

pulsar-bootstrap: ## Create local Pulsar tenant/namespace/topic
	./scripts/pulsar-local.sh bootstrap

pulsar-smoke: ## Produce and consume one message on local Pulsar
	./scripts/pulsar-local.sh smoke

pulsar-seed: ## Create persistent demo data for local Pulsar UI testing
	./scripts/pulsar-local.sh seed

pulsar-go-smoke: pulsar-bootstrap ## Run Go Pulsar client integration smoke test
	PULSARDESK_PULSAR_INTEGRATION=1 go test ./internal/pulsarconn ./internal/pulsaradmin ./internal/pulsarmeta ./internal/pulsarproduce ./internal/search ./internal/stream -run 'TestLocalPulsar.*Smoke' -count=1

pulsar-token-up: ## Start local token-auth Pulsar standalone with Docker
	./scripts/pulsar-token-local.sh up

pulsar-token-bootstrap: ## Create local token-auth Pulsar tenant/namespace/topic
	./scripts/pulsar-token-local.sh bootstrap

pulsar-token-smoke: ## Produce and consume one message on token-auth local Pulsar
	./scripts/pulsar-token-local.sh smoke

pulsar-token-seed: ## Create persistent demo data for token-auth local Pulsar UI testing
	./scripts/pulsar-token-local.sh seed

pulsar-token-go-smoke: pulsar-token-seed ## Run Go integration smoke test against token-auth local Pulsar
	PULSARDESK_PULSAR_INTEGRATION=1 \
	PULSARDESK_PULSAR_URL=$${PULSARDESK_PULSAR_URL:-pulsar://localhost:16650} \
	PULSARDESK_PULSAR_ADMIN_URL=$${PULSARDESK_PULSAR_ADMIN_URL:-http://localhost:18082} \
	PULSARDESK_PULSAR_TOKEN="$$(./scripts/pulsar-token-local.sh token)" \
	go test ./internal/discovery ./internal/pulsarconn ./internal/pulsaradmin ./internal/pulsarmeta ./internal/pulsarproduce ./internal/search ./internal/stream -run 'TestLocalPulsar.*Smoke' -count=1

pulsar-down: ## Stop local Pulsar standalone
	./scripts/pulsar-local.sh down

pulsar-clean: ## Stop local Pulsar standalone and remove its data volume
	./scripts/pulsar-local.sh clean

pulsar-token-down: ## Stop local token-auth Pulsar standalone
	./scripts/pulsar-token-local.sh down

pulsar-token-clean: ## Stop local token-auth Pulsar standalone and remove its data volume/token dir
	./scripts/pulsar-token-local.sh clean

# ── Frontend ───────────────────────────────────────────────────────────────────

frontend-install: ## Install frontend npm dependencies
	cd frontend && npm install

frontend-build: ## Build frontend only (tsc + vite)
	cd frontend && npm run build

# ── Wails ──────────────────────────────────────────────────────────────────────

generate: ## Regenerate Wails bindings after changing app.go
	wails generate module

# ── Cleanup ────────────────────────────────────────────────────────────────────

clean: ## Remove build artifacts (build/bin)
	rm -rf build/bin

# ── Help ───────────────────────────────────────────────────────────────────────

help: ## Show this help
	@awk 'BEGIN {FS = ":.*##"; printf "Usage:\n  make \033[36m<target>\033[0m\n\nTargets:\n"} \
	  /^[a-zA-Z_-]+:.*?##/ { printf "  \033[36m%-20s\033[0m %s\n", $$1, $$2 }' $(MAKEFILE_LIST)

.DEFAULT_GOAL := help
