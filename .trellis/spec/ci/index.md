# CI Guidelines

> Executable contracts for continuous integration and release workflows.

## Guidelines Index

| Guide | Description | Status |
|-------|-------------|--------|
| [GitHub Actions](./github-actions.md) | Build inputs, Windows package outputs, and validation | Current |

## Pre-Development Checklist

- Read [GitHub Actions](./github-actions.md) before changing
  `.github/workflows/build.yml`.
- Preserve tag-build defaults unless the task explicitly changes release
  behavior.

## Quality Check

- Run `actionlint` against every changed workflow.
- Parse the workflow as YAML and run `git diff --check`.
- Verify each changed input against its build, upload, and release behavior.
