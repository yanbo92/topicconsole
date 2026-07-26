# 桌面 app 语言与主题默认值跟随系统

## Goal

让 PulsarDesk 桌面 app（`frontend/`）在用户未手动设置过时，界面语言与主题的默认值跟随操作系统，与 Website 已有的能力对齐。

## Background

两处默认值目前硬编码、不读系统：

- 语言 [i18n.tsx](frontend/src/shared/lib/i18n.tsx)：`localStorage.getItem('locale') === 'en-US' ? 'en-US' : 'zh-CN'`，未设置过时一律中文。
- 主题 [useTheme.ts](frontend/src/shared/lib/useTheme.ts)：`localStorage.getItem('theme') ?? 'light'`，未设置过时一律浅色。

桌面 app 运行在系统 WebView 中，`navigator.language` 与 `matchMedia('(prefers-color-scheme: dark)')` 均可反映系统设置。

## Requirements

1. 首次启动（`localStorage` 无对应偏好）时，界面语言跟随系统语言：系统语言以 `zh` 开头 → 中文（`zh-CN`），否则 → 英文（`en-US`）。
2. 首次启动时，主题跟随系统外观：系统为深色模式 → `dark`，否则 → `light`。
3. 用户手动切换过语言/主题后，优先使用其选择（沿用既有 `localStorage` 持久化，系统检测不再覆盖）。

## Constraints / Non-goals

- 不改变已有的手动切换行为与持久化 key（`locale`、`theme`）。
- 不引入新的 `system` 中间态；语言仍为 `zh-CN`/`en-US` 两态，主题仍为 `dark`/`light` 两态。
- 仅改「初始默认值」逻辑，不动切换/持久化主流程。
- 实时跟随系统变化（运行中改系统语言/外观时 app 立即响应）**不在本次范围**；下次启动生效即可。
- `navigator.language` / `matchMedia` 不可用时应安全降级到既有默认（中文 / 浅色），不抛错。

## Acceptance Criteria

- [ ] 全新偏好（`localStorage` 无 `locale`）+ 系统语言以 `zh` 开头 → 首屏中文；非 `zh` → 首屏英文。
- [ ] 全新偏好（`localStorage` 无 `theme`）+ 系统深色模式 → 首屏 `dark`；浅色 → `light`。
- [ ] 手动切换语言/主题后写入 `localStorage`，重启后保留用户选择，不被系统检测覆盖。
- [ ] `make check` 通过（`go vet` + `go test`）；前端 `npm run build`（tsc + vite）通过。

## Notes

- 轻量任务，PRD-only。
- 参考实现：Website 端 [head-end.html](website/layouts/_partials/custom/head-end.html)（语言自动切换，commit `5bb65df`）、Hextra 主题 `head/theme.js`（主题跟随系统）。
