# Token-auth Docker Pulsar discovery connector

## Goal

Provide a generic bundled example that imports the repository's
token-authenticated local Docker Pulsar environment. The example must
demonstrate real command-based discovery of broker/admin ports and the admin
token rather than hard-coding connection details.

## Requirements

- Extend the existing token-auth Docker harness with an idempotent seed command
  that creates `persistent://public/default/pulsardesk-demo` and sample messages.
- Expose the token-auth seed through a Make target without changing or removing
  the existing no-auth local Pulsar harness.
- Bundle a generic local Docker Pulsar connector.
- Add a local connector runtime that executes commands directly without a host
  shell. The bundled HCL must therefore work on macOS, Linux, and Windows when
  the Docker CLI is available in `PATH`.
- The connector must run a Docker inspection command to discover the host
  broker and admin port mappings from the seeded container.
- The connector must run a Docker command to read the admin token from the
  container's mounted token directory.
- The token-producing step must be marked sensitive so neither stdout nor the
  token appears in the discovery run log or normal error output.
- The imported connection must use token authentication for both Pulsar client
  and admin requests and must support endpoint-only and credential-only refresh.
- The discovery dialog must not request or persist SSH credentials for a local
  runtime connector.
- Keep connector definitions HCL2-only and preserve the existing preview,
  confirmation, persistence, and source-editor boundaries.
- Do not change website screenshots or deployment configuration in this task.

## Acceptance Criteria

- [x] `make pulsar-token-seed` starts the token-auth Pulsar environment and
      leaves the demo topic with sample messages available.
- [x] The new bundled connector is the only bundled example in a fresh config
      directory and contains no organization-specific Kubernetes, namespace,
      secret, or schema paths.
- [x] Running the connector against the default token-auth container discovers
      `pulsar://localhost:16650` and `http://localhost:18082` from Docker state
      rather than fixed port literals in profile outputs.
- [x] The saved connection contains a non-empty admin token and can list the
      seeded Pulsar resources using token authentication.
- [x] The run log shows the port-discovery and token-read commands but never
      shows token stdout.
- [x] Credential-only refresh does not run the endpoint step, and endpoint-only
      refresh does not run the token step.
- [x] Local connectors run without SSH fields; existing SSH connectors retain
      their current behavior.
- [x] Parser, runner, manager, source-management, frontend, integration smoke,
      and full repository checks pass.

## Notes

- The token is generated at runtime under the configured token directory. No
  real token or generated secret-key material may be committed.
- Saved Pulsar tokens continue to follow the existing product behavior and are
  stored in plaintext in `.pulsardesk.json` after user confirmation.
