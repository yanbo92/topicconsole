# Contributing to TopicConsole

Thanks for helping improve TopicConsole. The project is still evolving, so
focused changes and small, reproducible examples are especially useful.

## Before you start

- For a larger change, open an issue first and describe the problem and the
  proposed direction.
- For a security issue, do not open a public issue or pull request. Follow
  [`SECURITY.md`](./SECURITY.md) instead.
- Keep each pull request focused on one change and explain any user-visible
  behavior changes.

## Local development

Install the prerequisites described in [`README.md`](./README.md), then use the
Makefile targets that match the change:

```bash
make dev
make verify
```

If you change public methods on the Wails `App` struct, regenerate the bindings
before committing:

```bash
make generate
```

Run the relevant checks locally and include any limitations in the pull request
description. Documentation-only changes should still pass `git diff --check`.

## Public repository and Trellis content

This repository is public. Tracked files under `.trellis/`, including task
PRDs, designs, implementation plans, research, specifications, and journal
summaries, are reviewed project documentation and may be disclosed immediately.
They are not a private scratch space.

Before committing tracked Trellis content or any other project material:

- Do not include passwords, tokens, private keys, certificates, broker
  credentials, usable private endpoints, or other secrets.
- Do not include customer identifiers, internal account or team identifiers,
  private provider investigations, or undisclosed incident details.
- Keep vulnerability coordination, security incidents, private provider
  investigations, and customer-specific work in a private system until
  disclosure is approved. Use [`SECURITY.md`](./SECURITY.md) for security
  reports.
- Do not commit raw agent conversations, command dumps, connector output,
  screenshots, stack traces, or run logs. Keep only a short redacted summary
  and the minimum evidence needed to reproduce or review the change.
- Keep external task synchronization local. Linear team, project, assignee, and
  private issue mappings must not be written into tracked task metadata. Local
  hook configuration such as `.trellis/hooks.local.json` stays local and
  ignored.

Review generated files and the complete staged diff before committing. If a
change contains sensitive material, remove it and rotate or revoke the affected
credential before opening a public pull request.

## Pull requests

Include the following in a pull request:

- a concise problem statement and summary of the change;
- the verification commands that were run and their results;
- screenshots or recordings only after checking that they contain no private
  paths, account details, tokens, or internal hostnames;
- notes about follow-up work that is intentionally out of scope.

Contributions must remain compatible with the project licensing and attribution
requirements documented in [`LICENSE`](./LICENSE) and [`NOTICE`](./NOTICE).
