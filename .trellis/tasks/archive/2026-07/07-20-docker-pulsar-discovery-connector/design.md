# Design: token-auth Docker Pulsar discovery connector

## Scope and boundaries

This change adds a generic bundled discovery example backed by the repository's
existing token-auth Docker test environment. It adds a local direct-exec runtime
because forcing the local example through SSH would make the default flow
unusable on ordinary desktops.

The HCL remains declarative. PulsarDesk continues to own command execution,
parsing, redaction, preview, persistence, and refresh behavior. The connector
does not write profiles or generate tokens itself.

## Token-auth seed

Extend `scripts/pulsar-token-local.sh` with a `seed` operation parallel to the
existing no-auth seed:

1. Generate/reuse the token and start the token-auth container.
2. Wait for the admin API and ensure the existing smoke resources.
3. Ensure `persistent://public/default/pulsardesk-demo` exists.
4. Produce the existing deterministic demo message shape only when the topic is
   first created, keeping repeated seed runs idempotent.

Expose the operation as `make pulsar-token-seed`. Do not change the existing
`pulsar-seed` behavior or port allocation.

## Local direct-exec runtime

Allow connector `runtime` values `ssh` and `local`.

The local runner:

- Parses one executable plus arguments with `github.com/google/shlex`.
- Rejects an empty command.
- Calls `exec.CommandContext` directly; it never invokes a host shell.
- Reuses the connector command timeout and bounded stdout/stderr behavior.
- Implements both `Run` and `RunStream` so the existing manager execution path
  remains unchanged.

Direct execution is deliberately narrower than shell execution. It supports the
Docker commands needed by the bundled example while avoiding OS-specific shell
syntax, pipes, redirects, and command chaining.

Manager runner selection is based on `connector.Runtime`:

- `ssh`: preserve the current SSH address/auth construction and persist SSH
  refresh metadata.
- `local`: create the direct-exec runner, ignore request SSH values, and persist
  no SSH metadata.

The same selection must apply to initial import and refresh.

## Bundled connector

Bundle `internal/discovery/connectors/docker-pulsar.hcl`, ID `docker-pulsar`.

Inputs:

- `containerName`: required and shown to the user, default `pulsar`; used by
  Docker commands.

Steps:

1. `docker_ports`, scope `endpoints`:
   - Run `docker inspect --format <template> <container>`.
   - The Docker template emits JSON containing the host ports mapped from
     container ports `6650/tcp` and `8080/tcp`.
   - Parse `brokerPort` and `adminPort` into connector state.
2. `admin_token`, scope `credentials`:
   - Run `docker exec <container> cat /pulsar/tokens/admin-token`.
   - Parse `adminToken` as sensitive text so successful stdout is omitted from
     progress events.

Outputs:

- Name: `Local Docker Pulsar`.
- Service URL: `pulsar://localhost:${state.brokerPort}`.
- Admin URL: `http://localhost:${state.adminPort}`.
- Profile and named `admin` credential use token auth with the discovered token
  and `admin_auth_mode = "SAME"`.
- Schema mappings remain empty.

Quoted container-name arguments must stay a single direct-exec argument.

## Frontend behavior

`ConnectorInfo.Runtime` already reaches the frontend. The discovery dialog will
render the SSH-auth section only when the selected connector runtime is `ssh`.
It may continue sending the existing request shape; the backend ignores SSH for
`local` connectors. Switching between connectors resets preview state as today.

Add render-time labels for the known `containerName` input. Preserve raw values for
unknown custom connector inputs.

## Publication policy

PulsarDesk has not been released. Fresh config directories seed only
`docker-pulsar.hcl`; no migration, compatibility shim, legacy hash, or startup
cleanup behavior is required.

## Security

- No generated token, secret key, or exported profile is committed.
- The token command contains no token value.
- Sensitive successful stdout is excluded from progress events.
- Command failure handling continues to include bounded stderr only, not stdout.
- A saved token remains plaintext in `.pulsardesk.json`, matching existing
  documented product behavior.
- Local connector commands run only after the user explicitly presses Run; no
  connector command executes during loading, validation, or editing.

## Compatibility and rollback

- SSH connectors remain supported without request or persistence changes.
- Existing no-auth and token-auth integration harness commands remain available.
- Rollback consists of removing the bundled example, local runtime, and token
  seed additions.
