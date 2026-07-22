# Local Docker token discovery research

## Existing harness

- `docker-compose.pulsar-token.yml` already runs Pulsar 4.1.0 with token
  authentication and authorization enabled.
- `scripts/pulsar-token-local.sh` generates an admin token under
  `/tmp/pulsardesk-pulsar-token` by default, mounts that directory read-only at
  `/pulsar/tokens`, and bootstraps a smoke topic.
- The token-auth harness currently has no persistent demo-data `seed` command.
- Default host port mappings are broker `16650 -> 6650` and admin
  `18082 -> 8080`.

## Live validation on 2026-07-20

`make pulsar-token-bootstrap` completed successfully against the current Docker
runtime. The following command shapes were then validated without printing the
token value:

```text
docker inspect --format <json-template> pulsar
  -> {"brokerPort":"16650","adminPort":"18082"}

docker exec pulsar test -s /pulsar/tokens/admin-token
  -> success
```

The token value was intentionally not recorded. The mounted token file was only
checked for existence and non-zero length.

## Runtime choice

The current connector runtime only supports SSH and always creates an SSH
client before executing HCL steps. A local Docker example therefore needs a new
runtime and conditional UI.

Prefer a direct-exec local runner over `sh -lc` / PowerShell / `cmd.exe`:

- Split the HCL command with `github.com/google/shlex`, which is already an
  indirect repository dependency, and execute it with `os/exec`.
- Keep the existing timeout and bounded stdout/stderr behavior.
- Do not interpret pipes, redirects, variable expansion, or command chaining.
- Use Docker Go templates to emit simple JSON for the port step.
- Use `docker exec <container> cat /pulsar/tokens/admin-token` for the token
  step, avoiding host-specific file commands and mount-path discovery.

This keeps one bundled HCL command shape portable across supported desktop
operating systems as long as the Docker CLI is available.

## Proposed bundled HCL behavior

- ID / filename: `docker-pulsar` / `docker-pulsar.hcl`.
- Name: `Local Docker Pulsar`.
- Runtime: `local`.
- Required user-facing input: container name, default
  `pulsar`.
- Endpoint step, scope `endpoints`: run `docker inspect --format ...` and parse
  broker/admin host ports from JSON.
- Credential step, scope `credentials`: run `docker exec ... cat` and parse the
  result as sensitive text.
- Profile auth and the bundled `admin` credential both use `TOKEN`, with admin
  auth mode `SAME`.
- Schema discovery is intentionally empty because the local seed has no schema
  files to import.

## Publication policy

The product has not been released. Ship the generic local Docker definition as
the bundled example without upgrade detection, migration, legacy hashes, or
compatibility behavior.

## Relevant specifications

- `.trellis/spec/backend/discovery-connectors.md`
- `.trellis/spec/frontend/index.md`
- `.trellis/spec/guides/security-guidelines.md`
- `.trellis/spec/guides/pulsar-reference.md`
