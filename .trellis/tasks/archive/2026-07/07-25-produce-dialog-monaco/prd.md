# 优化生产消息窗口：加大尺寸并用 Monaco 消除 JSON 双份

## Goal

优化「生产消息」对话框（`frontend/src/features/message-produce/ui/ProduceDialog.tsx`）：

1. 当前窗口太小（`max-w-lg` = 512px，`textarea` 只有 5 行），多行 JSON 查看/编辑不舒适。
2. 粘贴合法 JSON 后会「显示双份」——输入框里有一份，下方还渲染了一块高亮预览 `<pre>`。

改为：**加大对话框尺寸**，并把「文本域 + 独立预览」合并为**单一的、带语法高亮的编辑器**（复用项目已有的 Monaco），一个界面既能编辑又有高亮，从根源消除双份。

## Requirements

- 加大对话框宽度，并给 value 编辑器一个明显更高的固定高度，便于查看多行 JSON。
- value 输入改为单一语法高亮编辑器（Monaco，已是项目依赖，零新增依赖），删除下方独立的高亮预览块 → 不再双份。
- 保留现有行为：`Format JSON` 按钮、value 必填校验、`Options`（key + headers 增删）、Produce/Cancel、结果/错误提示、i18n。
- Monaco 必须使用本地 worker、禁止 CDN loader（遵循 `.trellis/spec/frontend` 约定）。
- value 允许是任意文本（不强制 JSON）：不得出现打扰性的 JSON 校验红波浪线。
- 不得破坏或改动既有的「连接器定义编辑器」（`connector-source-editor`）。

## Acceptance Criteria

- [x] 对话框肉眼可见地变大（更宽 `max-w-3xl` + value 编辑区 `h-[min(30rem,60vh)]`）。
- [x] 粘贴合法 JSON 时，内容只显示**一份**，且带语法高亮。
- [x] `Format JSON` 会在原地把当前 value 美化（缩进 2）。
- [x] 提交仍以编辑后的 value 生产成功；value 为空仍被校验拦截（「值不能为空」）。
- [x] `Options` 的 key 与 headers 增删仍正常工作。
- [x] 输入非 JSON 文本（如纯字符串）时不出现红色错误波浪线。
- [x] `npm run build`（tsc + vite）通过、`eslint --max-warnings 0` 通过；无 CDN monaco loader；连接器编辑器仍正常。

## Notes

- 用户在规划阶段明确二选一：消除双份采用「输入框内高亮（单一视图）」而非「删除预览只留纯文本框」或「编辑/预览切换」。
- 技术设计见 `design.md`，执行清单见 `implement.md`。
- 追加（实现中用户反馈）：① 生产成功弹 `sonner` toast「消息已发送」；② `Format JSON` 按钮由 `ghost` 改 `outline`（带边框）；③ 编辑区高度再加高到 `h-[min(30rem,60vh)]`。
- 关联但独立处理：`wails dev` 生成的 `frontend/wailsjs/go/models.ts` 空白 diff 已通过「提交生成器基线」单独修复（commit `a3d3456`），不属于本 feature 提交。
- 验证方式：`npm run build` + `eslint` + 隔离 Monaco harness 实测（截图确认尺寸/单份高亮/格式化/空值拦截/中文 i18n/console 0 报错）。
