# Implement — 生产消息窗口 Monaco 化

## 执行清单（有序）

1. 新增 `frontend/src/features/message-produce/lib/monaco.ts`
   - 按 design.md「方案 1」写入：本地 ESM loader + EditorWorker + `json/monaco.contribution` + `validate:false` + `loader.config({monaco})`。
   - verify：文件存在，import 路径与 connector 版一致（`editor.api2.js`、`editor.worker?worker`）。

2. 改造 `frontend/src/features/message-produce/ui/ProduceDialog.tsx`
   - 顶部加 `import '../lib/monaco'` 与 `import Editor from '@monaco-editor/react'`；`react-hook-form` 引入 `Controller`。
   - `DialogContent` 的 `max-w-lg` → `max-w-3xl`。
   - value 区：用 `Controller` 包 `<Editor>`，外层容器 `h-72 ...`（见 design.md「方案 2」的 options 与容器 class）。
   - 删除下方 `<pre><JsonHighlight/></pre>` 预览块。
   - `Format JSON` 按钮：`setValue('value', prettyJson(getValues('value') ?? ''), { shouldValidate: false })`。
   - 从 `useForm` 解构补充 `getValues`。
   - verify：移除本文件 orphan import（`JsonHighlight`、`isValidJson`、`useWatch`），保留 `prettyJson`。

3. 构建校验
   - `cd frontend && npm run build`
   - verify：tsc 无类型错误、vite 打包成功。

4. 运行时自查（能起桌面/浏览器时）
   - `make dev` → 打开生产消息对话框。
   - verify：窗口更大；粘贴 JSON 只显示一份且高亮；Format JSON 生效；纯文本无红波浪线；空 value 被拦截；Options 正常；连接器编辑器仍正常。

## 校验命令

```bash
cd frontend && npm run build
# 可选运行时：make dev  → http://localhost:34115/
```

## Review Gates

- 第 2 步完成后先做一次自读 diff，确认「只改了 value 输入与对话框宽度」，未动 Options / 提交逻辑 / connector。
- 第 3 步构建必须通过方可进入运行时自查与收尾。

## Rollback

- 改动仅集中在 message-produce feature 的 2 个文件；如需回滚：
  - 删除新增的 `lib/monaco.ts`；
  - `git checkout -- frontend/src/features/message-produce/ui/ProduceDialog.tsx`。
- 无后端 / 无生成产物（`wailsjs/`）改动，无需 `make generate`。
