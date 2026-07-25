# Design — 生产消息窗口 Monaco 化

## 现状

`ProduceDialog.tsx`：

- `DialogContent className="max-w-lg"`（512px）。
- value 用原生 `<textarea rows={5}>` + `register('value')`。
- 下方额外渲染 `{watchedValue && isValidJson(...) && <pre><JsonHighlight .../></pre>}` —— 这块预览就是「双份」的来源。
- 顶部有 `Format JSON` 按钮，调用 `prettyJson` + `setValue`。

## 关键技术调研结论

- 项目已依赖 `@monaco-editor/react` + `monaco-editor@0.55.1`，无需新增依赖。
- 现有参照实现：`features/connector-source-editor/lib/monaco.ts`（本地 ESM loader + worker 配置，避免 CDN）与 `ConnectorSourceDialog.tsx`（`<Editor>` 用法、主题探测、`options`）。
- Monaco 的 **JSON 语法高亮是主线程 tokenizer**（`monaco-editor/esm/vs/language/json/tokenization.js`），**不依赖 worker**；worker（`json.worker`）只用于校验/格式化/补全/hover。
- 项目对 `monaco-editor/esm/vs/editor/editor.api2.js` 已在 `src/vite-env.d.ts` 做了模块声明；沿用同一路径可复用该 singleton，避免重复打包 editor。

## 方案（采用：最小改动 + 纯高亮）

因为高亮走主线程、且 value 允许任意文本（不做 JSON 校验），本任务**只需高亮**，不需要 JSON worker，也**不改动 connector 功能**。

### 1. 新增 `features/message-produce/lib/monaco.ts`（镜像 connector 的做法，但注册 JSON 而非 HCL）

```ts
import { loader } from '@monaco-editor/react'
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api2.js'
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker'
import 'monaco-editor/esm/vs/language/json/monaco.contribution'

type MonacoGlobal = typeof globalThis & {
  MonacoEnvironment?: { getWorker: () => Worker }
}

;(globalThis as MonacoGlobal).MonacoEnvironment = {
  getWorker: () => new EditorWorker(),
}

// value 可为任意文本，关闭 JSON 校验，避免红波浪线；也避免请求 json worker。
monaco.languages.json.jsonDefaults.setDiagnosticsOptions({ validate: false })

loader.config({ monaco })

export { monaco }
```

要点：
- 与 connector 用同一 `editor.api2.js` singleton + 同样的 `EditorWorker`，两处 `MonacoEnvironment`/`loader.config` 赋值等价、互不破坏（HCL、JSON 高亮都走主线程，均不需专用 worker）。
- `setDiagnosticsOptions({ validate: false })` 关闭 JSON 诊断 → 不弹红波浪线，也不会去拉 `json.worker`。
- 编辑器 `options` 里再关掉自动补全（`quickSuggestions`、`suggestOnTriggerCharacters`），进一步保证不触发 json worker。

### 2. 改造 `ProduceDialog.tsx`

- 顶部 `import '../lib/monaco'`（副作用：先完成 loader 配置）+ `import Editor from '@monaco-editor/react'`。
- 用 RHF `Controller`（name=`value`）包裹 `<Editor>`：
  - `value={field.value}`，`onChange={(v) => field.onChange(v ?? '')}`。
  - `language="json"`，`theme` 用与 connector 相同的 DOM class 探测：`document.documentElement.classList.contains('dark') ? 'vs-dark' : 'light'`。
  - `options`：`automaticLayout`、`minimap:{enabled:false}`、`scrollBeyondLastLine:false`、`tabSize:2`、`wordWrap:'on'`、`lineNumbers:'off'`、`folding:false`、`quickSuggestions:false`、`suggestOnTriggerCharacters:false`、`renderLineHighlight:'none'`、`overviewRulerLanes:0`、`padding:{top:8,bottom:8}`、`fontSize:13`。
- 编辑器外层容器给固定高度与边框：`h-72 overflow-hidden rounded-md border border-input bg-[#fffffe] dark:bg-[#1e1e1e]`（Monaco 需要有明确高度的父容器）。
- `Format JSON` 按钮改用 `getValues('value')` 取值 → `prettyJson` → `setValue('value', ..., { shouldValidate: false })`；Controller 会随 RHF 值变化把新内容同步进编辑器。
- 删除下方 `<pre><JsonHighlight/></pre>` 预览块（消除双份）。
- 对话框放大：`DialogContent className="max-w-3xl"`（512 → 768px，与 TopicInfoDialog 一致）。

### 3. 清理由本次改动产生的 orphan import

- 移除本文件中不再使用的 `JsonHighlight`、`isValidJson`、`useWatch`（改用 `Controller` + `getValues`）。
- `prettyJson` 保留（Format 按钮仍用）。
- `JsonHighlight` 组件本身**不删**（可能他处引用；仅移除本文件的 import）。

## 取舍与备选

- **为什么用 Monaco 而不是自研 contenteditable+现有 JsonHighlight**：单一可编辑+高亮界面若自研，光标/选区/粘贴处理易出 bug；Monaco 已在依赖内且有现成配置范式，最稳。
- **为什么不做 shared monaco 模块 / 不迁移 connector**：纯高亮不需要 json worker，不存在全局 worker 冲突；按 Simplicity First / Surgical Changes，避免改动无关的 connector 功能。若将来需要 JSON 校验/格式化 worker，再抽 `shared/lib/monaco.ts` 统一 `getWorker(_, label)` 并迁移 connector（列为后续项，不在本任务范围）。
- **为什么关校验**：生产消息的 value 常见非 JSON（纯串、数字、Avro JSON 等），红波浪线是噪声。

## 影响面

- 新增 1 文件：`features/message-produce/lib/monaco.ts`。
- 改动 1 文件：`features/message-produce/ui/ProduceDialog.tsx`。
- 不触碰 `connector-source-editor`、`shared/ui/json-highlight.tsx`、`dialog.tsx`。
