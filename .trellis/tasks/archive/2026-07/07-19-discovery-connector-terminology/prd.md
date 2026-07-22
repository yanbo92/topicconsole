# Unify discovery connector terminology

## Goal

Give users one stable, concise vocabulary for importing and updating Pulsar connection configs
through discovery connectors. Distinguish the saved config, the environment connector, its HCL
definition, and the definition file without changing backend contracts or the HCL language.

## Background

- The creation dialog currently mixes `Import from environment`, `Discovery Connector`,
  `Discover`, and `Save Config` for one workflow
  (`frontend/src/features/discovery-import/ui/DiscoveryConnectorDialog.tsx:208-348`).
- The Chinese locale translates `Discovery Connectors` as `发现连接器` and `Discover` as
  `获取`, which do not name a stable product concept
  (`frontend/src/shared/lib/i18n.tsx:35-65`).
- The source editor exposes `Source`, `Connector Source`, `Bundled`, and `Restore Default`
  even though the user is editing a connector definition and restoring the bundled version
  (`frontend/src/features/connector-source-editor/ui/ConnectorSourceDialog.tsx:260-459`).
- Declared connector input identifiers, preview labels, diff field names, diff states, and
  run statuses can reach the localized UI as raw English or internal identifiers
  (`frontend/src/features/discovery-import/ui/DiscoveryConnectorDialog.tsx:237-249,313-368,376-407`).
- Internally, `profile.Profile` is explicitly a saved Pulsar connection configuration. The
  backend `Profile`, `Connector`, `ConnectorSource`, and `Preview` names are coherent and do
  not need to be renamed (`internal/profile/model.go:17-34`).

## Requirements

### Canonical Vocabulary

| Concept | English | Simplified Chinese | Usage |
| --- | --- | --- | --- |
| Saved object | Connection Config | 连接配置 | Do not expose internal `Profile` in this workflow |
| Execution mechanism | Discovery Connector | 环境连接器 | Do not translate as `发现连接器` or `探测连接器` |
| Editable HCL concept | Connector Definition | 环境连接器定义 | Replaces user-facing `Connector Source` |
| Editor file list | Definition Files | 定义文件 | Replaces generic `Source Files` |
| One physical HCL file | Connector Definition File | 连接器定义文件 | Used in file-specific messages |
| Embedded copy | Bundled Version | 内置版本 | Do not call it a default value |

The backend `Profile`, `Connector`, `ConnectorSource`, and `Preview` names remain unchanged.

### Workflow Copy

Use short visible actions and establish the full object/mechanism in surrounding descriptions:

| Flow | Surface | English | Simplified Chinese |
| --- | --- | --- | --- |
| Create | Entry and dialog title | Environment Import | 环境导入 |
| Create | Execute connector | Run | 运行 |
| Create | Persist result | Save | 保存 |
| Update | Entry and dialog title | Environment Update | 环境更新 |
| Update | Execute connector | Rerun | 重新运行 |
| Update | Persist result | Apply | 应用 |

- Creation descriptions and success messages must explicitly say that an environment connector
  produces a connection config.
- Update descriptions and success messages must explicitly say that an environment connector
  updates an existing connection config.
- Remove vague `Discover` / `获取` and `Run refresh` wording from this flow.

### Connector Definition Editor

- The Settings card remains the entry for discovery connectors but uses `环境连接器` in Chinese
  and opens an editor named `Connector Definitions` / `环境连接器定义`.
- Replace user-facing source terminology in the editor, confirmations, toasts, validation
  summaries, and empty states with the canonical definition terminology.
- Use `Restore Bundled` / `恢复内置` for the concise action and `Bundled Version` / `内置版本`
  in explanatory and confirmation text.
- Use this security warning: `Connector definitions can execute remote shell commands over SSH.
  Only use trusted definitions.` / `环境连接器定义可通过 SSH 执行远程 Shell 命令，请仅使用可信的定义。`

### Raw Identifier Localization

- Map stable bundled input identifiers to readable labels, falling back to the declared
  identifier for unknown user-provided inputs.

- Localize preview labels (`Credentials`, `Schemas`, `None`), credential token status
  (`discovered`, `missing`), refresh diff fields (`credentials`, `endpoints`, `schemas`), diff
  states (`changed`, `unchanged`, `added`, `removed`), and run statuses (`running`, `done`,
  `error`).
- Commands, connector-defined step identifiers, diagnostics, and command output remain
  technical/raw.
- Implement display mappings in the frontend; do not add localization fields to HCL.

### Compatibility and Scope

- Keep English and Simplified Chinese copy semantically aligned and preserve established Pulsar
  translations from `.trellis/spec/frontend/index.md`.
- Do not rename Go types, Wails RPC methods, JSON fields, frontend domain types, feature
  directories, or persisted configuration fields.
- Do not change connector execution, validation, save/restore, hot reload, refresh scopes, or
  security behavior.
- Do not rewrite terminology outside the discovery connector workflow unless a shared string
  is required for consistency within the touched UI.

## Acceptance Criteria

- [x] The create flow reads `Environment Import → Run → Save` / `环境导入 → 运行 → 保存` and its
      description identifies the environment connector and resulting connection config.
- [x] The update flow reads `Environment Update → Rerun → Apply` / `环境更新 → 重新运行 → 应用`
      and its description identifies the environment connector and existing connection config.
- [x] No user-facing `Discover` / `获取`, `Run refresh`, `Connector Source`, `Source Files`, or
      `Restore Default` wording remains in the touched workflow.
- [x] The Settings entry and editor use `环境连接器`, `环境连接器定义`, `定义文件`, and
      `连接器定义文件` according to the vocabulary table.
- [x] Restore actions and confirmation text explicitly distinguish the bundled version.
- [x] The security warning describes executable remote shell behavior and tells users to use
      trusted definitions only.
- [x] Every mapped bundled input has a readable English and Chinese label;
      unknown custom input identifiers retain a usable fallback.
- [x] Preview labels, token status, refresh diff fields/states, and run-status labels are
      localized while raw commands, step identifiers, diagnostics, and output remain unchanged.
- [x] Backend/HCL contracts and generated Wails bindings are unchanged.
- [x] Frontend lint and build pass.
- [x] `make verify` passes.

## Verification Notes

- `make verify` passed on 2026-07-19.
- Wails dev mode reached `http://localhost:34115`, but the in-app browser reported no available
  browser instances, so interactive visual smoke verification could not run in this session.

## Out of Scope

- Renaming the internal `profile.Profile` model or discovery APIs.
- Extending the HCL input schema with labels, descriptions, or locale maps.
- Reworking the discovery or connector editor layout.
- Localizing arbitrary connector-authored diagnostics, commands, output, or step identifiers.
