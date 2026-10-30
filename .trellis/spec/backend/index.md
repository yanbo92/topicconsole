# Backend Development Guidelines

> Best practices for backend development in this project.

---

## Overview

This directory contains guidelines for backend development. Fill in each file with your project's specific conventions.

---

## Guidelines Index

| Guide | Description | Status |
|-------|-------------|--------|
| [Directory Structure](./directory-structure.md) | Module organization and file layout | To fill |
| [Database Guidelines](./database-guidelines.md) | ORM patterns, queries, migrations | To fill |
| [Error Handling](./error-handling.md) | Error types, handling strategies | To fill |
| [Quality Guidelines](./quality-guidelines.md) | Code standards, forbidden patterns | To fill |
| [Logging Guidelines](./logging-guidelines.md) | Structured logging, log levels | To fill |
| [Discovery Connectors](./discovery-connectors.md) | HCL2 connector language, loading, and runtime expressions | Current |
| [Settings Certificate Restore](./settings-certificate-restore.md) | Generated certificate paths, permissions, failure propagation, and cleanup | Current |
| [Observer Filtering](./observer-filtering.md) | Go pre-emit filters, safe reader replacement, and activation ordering | Current |
| [Stream Session Buffering](./stream-session-buffering.md) | Cross-layer stream buffer, prefetch, and pending-ack contract | Current |

---

## How to Fill These Guidelines

For each guideline file:

1. Document your project's **actual conventions** (not ideals)
2. Include **code examples** from your codebase
3. List **forbidden patterns** and why
4. Add **common mistakes** your team has made

The goal is to help AI assistants and new team members understand how YOUR project works.

---

**Language**: All documentation should be written in **English**.
