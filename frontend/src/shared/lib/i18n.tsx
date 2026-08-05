import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type Locale = 'zh-CN' | 'en-US'

const STORAGE_KEY = 'locale'

const zhCN: Record<string, string> = {
  'Switch to Chinese': '切换到中文',
  'Switch to English': '切换到英文',
  'Switch to light theme': '切换到浅色主题',
  'Switch to dark theme': '切换到深色主题',
  'Settings (⌘,)': '设置 (⌘,)',
  'Settings': '设置',
  'Something went wrong': '出错了',
  'Try again': '重试',
  'Back': '返回',
  'Get Started': '开始使用',
  'No brokers yet. Add one to connect to a Pulsar cluster.': '还没有 Broker。添加一个来连接 Pulsar 集群。',
  'No configs yet. Add one to connect to a Pulsar cluster.': '还没有配置。添加一个来连接 Pulsar 集群。',
  'Select a namespace from the left sidebar to open its detail view.': '从左侧栏选择一个命名空间以打开详情。',

  'Select broker': '选择 Broker',
  'Select config': '选择配置',
  'No brokers yet.': '还没有 Broker。',
  'No configs yet': '还没有配置',
  'No configs yet.': '还没有配置。',
  'Click + to add one.': '点击 + 添加一个。',
  'Add broker': '添加 Broker',
  'Add config': '添加配置',
  'Show all configs': '展开全部配置',
  'Show fewer configs': '收起配置列表',
  'Collapse sidebar': '收起侧边栏',
  'Expand sidebar': '展开侧边栏',
  'Search tenants across configs...': '搜索所有配置的租户...',
  'No tenants match.': '未找到匹配的租户。',

  'Import Settings': '导入设置',
  'Export Settings': '导出设置',
  'Environment Import': '环境导入',
  'Environment Update': '环境更新',
  'Discovery Connector': '环境连接器',
  'Docker Container': 'Docker 容器',
  'SSH auth': 'SSH 认证',
  'SSH Host': 'SSH 主机',
  'SSH Port': 'SSH 端口',
  'SSH User': 'SSH 用户',
  'Private key': '私钥',
  'SSH password': 'SSH 密码',
  'Private key path': '私钥路径',
  'Private key passphrase': '私钥口令',
  'Refresh scope': '刷新范围',
  'Rerun': '重新运行',
  'Run log': '执行日志',
  'Failed to copy run log': '复制执行日志失败',
  'Run failed': '运行失败',
  'Rerun failed': '重新运行失败',
  'Apply': '应用',
  'Apply failed': '应用失败',
  'Save failed': '保存失败',
  'Connection config imported': '连接配置已导入',
  'Connection config updated': '连接配置已更新',
  'ssh host is required': 'SSH 主机必填',
  'ssh user is required': 'SSH 用户必填',
  'ssh password is required': 'SSH 密码必填',
  'Failed to load environment connectors': '加载环境连接器失败',
  'Discovery Connectors': '环境连接器',
  'Manage the local HCL definitions used by discovery connectors.': '管理环境连接器使用的本地 HCL 定义。',
  'Edit Definitions': '编辑定义',
  'Connector Definitions': '环境连接器定义',
  'Edit the local HCL definitions used by discovery connectors.': '编辑环境连接器使用的本地 HCL 定义。',
  'Definition files': '定义文件',
  'Loading...': '加载中...',
  'No connector definitions found.': '未找到环境连接器定义。',
  'Bundled': '内置',
  'No definition selected': '未选择定义文件',
  'Unsaved': '未保存',
  'Connector definitions can execute local commands or remote shell commands over SSH. Only use trusted definitions.': '环境连接器定义可执行本地命令或通过 SSH 执行远程 Shell 命令，请仅使用可信的定义。',
  'Diagnostics': '诊断',
  'Validation request failed': '校验请求失败',
  'Validating...': '校验中...',
  'Valid connector definition': '环境连接器定义有效',
  'Connector definition has errors': '环境连接器定义存在错误',
  'No validation errors.': '没有校验错误。',
  'Validation results will appear here.': '校验结果将显示在这里。',
  'Restore Bundled': '恢复内置',
  'Validate': '校验',
  'Restore bundled version?': '恢复内置版本？',
  'Discard unsaved changes?': '放弃未保存的更改？',
  'This replaces the selected connector definition file with the bundled version and reloads it immediately.': '这将用内置版本替换所选连接器定义文件，并立即重新加载。',
  'Your unsaved connector definition changes will be lost.': '未保存的环境连接器定义更改将丢失。',
  'Discard': '放弃',
  'Failed to load connector definitions': '加载环境连接器定义失败',
  'Failed to read connector definition file': '读取连接器定义文件失败',
  'Connector definition saved': '环境连接器定义已保存',
  'Failed to save connector definition': '保存环境连接器定义失败',
  'Connector definition restored': '环境连接器定义已恢复',
  'Failed to restore connector definition': '恢复环境连接器定义失败',
  'Credentials / tokens': '凭据 / Token',
  'Pulsar endpoints': 'Pulsar 端点',
  'Schema files and mappings': 'Schema 文件与映射',
  'Run the selected discovery connector, preview the result, then save it as a connection config.': '运行所选环境连接器，预览结果后保存为连接配置。',
  'Rerun the saved discovery connector and apply selected changes to this connection config.': '重新运行已保存的环境连接器，并将选定更改应用到该连接配置。',
  'Missing': '缺失',
  'Changed': '已更改',
  'Unchanged': '未更改',
  'Removed': '已移除',
  'Running': '运行中',
  'Create': '创建',
  'Edit': '编辑',
  'Delete': '删除',
  'Cancel': '取消',
  'Save': '保存',
  'Done': '完成',
  'Now': '现在',
  'Select date and time': '选择日期和时间',
  'Previous month': '上个月',
  'Next month': '下个月',
  'Local time': '本地时间',
  'Brokers': 'Broker',
  'Add Broker': '添加 Broker',
  'Configs': '配置',
  'Resources': '资源',
  'Add Config': '添加配置',
  'Saved Pulsar connections. Add one to browse topics and observe messages.': '已保存的 Pulsar 连接。添加一个以浏览主题并读取消息。',
  'Stream Memory Limit': '会话内存限制',
  'Limit memory used by messages kept per stream and pre-fetched by new stream sessions.': '限制每个会话保留和新会话预取消息所占用的内存。',
  'Messages per stream': '每个会话的消息数',
  'Changing it immediately trims displayed messages to reduce memory use; it applies to the Pulsar receiver queue after sessions restart.': '调整后会立即裁剪已显示的消息，以减少内存占用；Pulsar 接收队列将在重启会话后生效。',
  'About': '关于',
  'App': '应用',
  'Version': '版本',
  'Check for Updates': '检查更新',
  'Check for updates': '检查更新',
  'Checking...': '检查中...',
  'Open GitHub': '打开 GitHub',
  'Include secrets': '包含密钥',
  'Export': '导出',
  'Import': '导入',
  'Delete Broker': '删除 Broker',
  'This action cannot be undone.': '此操作无法撤销。',
  'Settings exported': '设置已导出',
  'Settings imported': '设置已导入',
  'Export failed': '导出失败',
  'Import failed': '导入失败',
  'Failed to delete broker': '删除 Broker 失败',
  'Failed to delete config': '删除配置失败',
  'Failed to reorder configs': '调整配置顺序失败',
  'Update available': '有可用更新',
  'Download': '下载',
  'You are on the latest version': '当前已是最新版本',
  'Update check failed': '检查更新失败',
  'Avro schema matched': '已匹配 Avro Schema',
  'Schemas': 'Schema',
  'Local Avro schemas': '本地 Avro Schema',
  'Map topic patterns to local .avsc files for stream and search decode.': '将主题模式映射到本地 .avsc 文件，用于消息流和搜索解码。',
  'Choose local Avro schema files for mappings already defined in this config.': '为此配置中已定义的映射选择本地 Avro Schema 文件。',
  'Add mapping': '添加映射',
  'No schema mappings.': '没有 Schema 映射。',
  'No schema mappings. Add topic patterns in .topicconsole.json first.': '没有 Schema 映射。请先在 .topicconsole.json 中添加主题模式。',
  'Topic Pattern': '主题模式',
  'Schema File': 'Schema 文件',
  'Actions': '操作',
  'Browse': '选择',
  'Browse for schema file': '选择 Schema 文件',
  'Validate schema mapping': '验证 Schema 映射',
  'Delete schema mapping': '删除 Schema 映射',
  'Topic pattern is required': '主题模式不能为空',
  'Topic pattern is missing in this config': '此配置缺少主题模式',
  '(missing topic pattern)': '（缺少主题模式）',
  'Schema file is required': 'Schema 文件不能为空',
  'Duplicate topic pattern': '主题模式重复',
  'Use a full Pulsar topic name': '请使用完整的 Pulsar 主题名',
  'Only one wildcard is supported': '仅支持一个通配符',
  'Use persistent://*/namespace/topic': '请使用 persistent://*/namespace/topic',
  'Use persistent://tenant/namespace/*': '请使用 persistent://tenant/namespace/*',
  'Unsupported wildcard pattern': '不支持的通配符模式',
  'Fix schema mappings before saving': '请先修正 Schema 映射再保存',
  'Edit broker': '编辑 Broker',
  'Delete broker': '删除 Broker',
  'Delete broker “': '删除 Broker “',
  'Edit config': '编辑配置',
  'Delete config': '删除配置',
  'Delete Config': '删除配置',
  'Move config up': '上移配置',
  'Move config down': '下移配置',
  'Include tokens and passwords': '包含令牌和密码',
  'The exported file will contain your config tokens and passwords in plaintext. Store it securely and do not share it.': '导出的文件将以明文形式包含你的配置令牌和密码。请妥善保存，不要分享。',
  'Tokens and passwords will not be included. Safe to share with your team.': '不会包含令牌和密码，可安全地分享给团队。',

  '(no auth)': '（无认证）',
  'Switch user': '切换用户',
  'Add user': '添加用户',
  'active': '当前',
  'Topics': '主题',
  'Subscriptions': '订阅',
  'Sessions': '会话',
  'Connection': '连接',
  'Auth': '认证',
  'Auth Mode': '认证方式',
  'None (no auth)': '无（不认证）',
  'Add Token': '添加令牌',
  'New Token': '新建令牌',
  'Bearer Token': 'Bearer 令牌',
  '(stored in .topicconsole.json)': '（明文存储在 .topicconsole.json）',
  'Admin auth': '管理端认证',
  'Same token': '使用相同令牌',
  'No admin auth': '管理端不认证',
  'Separate admin token': '独立管理端令牌',
  'Admin Bearer Token': '管理端 Bearer 令牌',
  'New admin token': '新管理端令牌',
  'Tokens': '令牌',
  'Add token': '添加令牌',
  'Token name (optional)': '令牌名称（可选）',
  'Delete Token': '删除令牌',
  'Delete token "': '删除令牌 “',
  'Add credential': '添加凭据',
  'Credential name (optional)': '凭据名称（可选）',
  'No named credentials yet.': '还没有命名凭据。',
  'Active': '当前',
  'Update token': '更新令牌',
  'New token': '新令牌',
  'Test': '测试',
  'Delete Credential': '删除凭据',
  'Delete credential "': '删除凭据 “',
  '"? Its stored tokens will also be removed.': '”？其保存的令牌也会被删除。',
  'Delete User': '删除用户',
  'Delete user "': '删除用户 “',
  '"? Their stored tokens will also be removed.': '”？其保存的令牌也会被删除。',

  'Search topics...': '搜索主题...',
  'Regex pattern...': '正则表达式...',
  'Substring...': '子串...',
  'Regex': '正则',
  'Feature Display': '功能显示',
  'Control which actions are visible in the workspace.': '控制工作区中显示哪些操作。',
  'Read-only mode': '只读模式',
  'Hide topic creation, deletion, producing, consuming, and acknowledgement actions by default.': '默认隐藏主题创建、删除、生产、消费和确认操作。',
  'Tab Bar': '标签栏',
  'Control how workspace tabs are laid out.': '控制工作区标签页的排列方式。',
  'Multi-line tab bar': '多行标签栏',
  'Wrap tabs onto multiple rows instead of scrolling horizontally, like Notepad++.': '标签过多时换行成多行显示，而不是横向滚动（类似 Notepad++）。',
  'Avro Decoding': 'Avro 解码',
  'Control compatibility behavior when local Avro schemas decode message values.': '控制本地 Avro Schema 解码消息值时的兼容行为。',
  'Allow trailing bytes in Avro payloads': '允许 Avro payload 中存在尾部字节',
  'Decode the Avro value even when extra bytes remain after the first record.': '即使第一条记录之后仍有额外字节，也继续解码 Avro 值。',
  'Apply defaults for missing trailing Avro fields': '为缺失的尾部 Avro 字段应用默认值',
  'When older payloads omit trailing fields that have defaults, fill those defaults during display.': '当旧 payload 缺少带默认值的尾部字段时，展示时补齐这些默认值。',
  'Message Export': '消息导出',
  'Control how buffered messages are written to files.': '控制缓存消息写入文件的格式。',
  'Export valid JSON values without message metadata': '有效 JSON Value 不包含消息元数据',
  'Write only the value when it is valid JSON. Non-JSON values keep the complete message envelope.': '当 Value 是有效 JSON 时仅写入 Value；非 JSON Value 仍保留完整消息信息。',
  'Resource Display': '资源显示',
  'Control which Pulsar resources are shown in the sidebar and topic lists.': '控制侧边栏和主题列表中显示哪些 Pulsar 资源。',
  'Show Pulsar system resources': '显示 Pulsar 系统资源',
  'Includes system namespaces and internal topics. Hidden by default.': '包括系统命名空间和内部主题。默认隐藏。',
  'Min partitions': '最小分区数',
  'New Group': '新建分组',
  'Create Topic': '创建主题',
  'Refresh topics': '刷新主题',
  'Refresh namespaces': '刷新命名空间',
  'Loading topics...': '正在加载主题...',
  'Loading namespaces...': '正在加载命名空间...',
  'No topics found.': '未找到主题。',
  'No namespaces found.': '未找到命名空间。',
  'Select a namespace from the left tree to load topics.': '请从左侧树选择命名空间以加载主题。',
  'Pinned': '已固定',
  'Ungrouped': '未分组',
  'No topics in group': '分组中没有主题',
  'Invalid regex pattern': '正则表达式无效',
  'Delete Topic': '删除主题',
  'Delete topic': '删除主题',
  'Create Topic Group': '创建主题分组',
  'Group name': '分组名称',
  'Group': '分组',
  'Add to group': '添加到分组',
  'Remove from group': '从分组移除',
  'Delete group': '删除分组',
  'Create topic': '创建主题',
  '? All data will be permanently lost.': '？所有数据都将永久丢失。',
  'Failed to load topics': '加载主题失败',
  'Topic deleted': '主题已删除',
  'Failed to delete topic': '删除主题失败',
  'Failed to create group': '创建分组失败',
  'Failed to delete group': '删除分组失败',
  'Failed to assign topic to group': '分配主题到分组失败',
  'Failed to remove topic from group': '从分组移除主题失败',
  'Failed to update pin': '更新固定状态失败',

  'Search subscriptions...': '搜索订阅...',
  'Refresh subscriptions': '刷新订阅',
  'Loading subscriptions...': '正在加载订阅...',
  'No subscriptions found.': '未找到订阅。',
  'Subscription': '订阅',
  'Topic': '主题',
  'No Pulsar subscriptions found.': '未找到 Pulsar 订阅。',
  'No subscriptions match "': '没有匹配 “',
  'Failed to load subscriptions': '加载订阅失败',
  'Clear backlog': '清除堆积',
  'Backlog cleared': '堆积已清理',
  'Failed to clear backlog': '清理堆积失败',
  'Delete subscription': '删除订阅',
  'Subscription deleted': '订阅已删除',
  'Failed to delete subscription': '删除订阅失败',
  'Clear backlog confirmation': '清空当前堆积消息',
  'Delete subscription confirmation': '删除订阅',
  'on topic': '于主题',

  'Active Sessions': '活动会话',
  'No active sessions': '没有活动会话',
  'No active sessions for this broker.': '此 Broker 没有活动会话。',
  'No active sessions for this config.': '此配置没有活动会话。',
  'Observer': '读取',
  'Consumer': '消费者',
  'Search': '搜索',
  'Stop': '停止',
  'Stop session': '停止会话',
  'Stopped': '已停止',
  'Session stopped': '会话已停止',
  'Close session': '关闭会话',
  'Close detail view': '关闭详情',
  'Workspace tabs': '工作区标签页',
  'Scroll tabs left': '向左滚动标签页',
  'Scroll tabs right': '向右滚动标签页',
  'Messages': '消息',
  'Matches': '匹配',
  'subscription:': '订阅：',

  'Tenants': '租户',
  'Namespaces': '命名空间',
  'Producers': '生产者',
  'Consumers': '消费者',
  'Backlog': '积压',
  'Type': '类型',
  'Partitions': '分区数',
  'Full topic name': '完整主题名',
  'Overview': '概览',
  'Local schema': '本地 Schema',
  'Avro schema mapping': 'Avro Schema 映射',
  'No subscriptions on this topic.': '此主题没有订阅。',
  'No local schema mapping matched this topic.': '没有匹配此主题的本地 Schema 映射。',
  'Refresh': '刷新',
  'Failed to load namespace stats': '加载命名空间统计失败',
  'Failed to load topic stats': '加载主题统计失败',
  'Refresh namespace stats': '刷新命名空间统计',
  'Refresh topic stats': '刷新主题统计',
  'Select a namespace to load stats.': '选择一个命名空间以加载统计信息。',
  'Select a namespace to load subscriptions.': '选择一个命名空间以加载订阅。',

  'Observe Topic': '读取主题',
  'Consume Topic': '消费主题',
  'Subscribe to Topic': '订阅主题',
  'Produce Message': '生产消息',
  'Search Topic': '搜索主题',
  'Topic Info': '主题信息',
  'Failed to load topic details': '加载主题详情失败',
  'Topic actions': '主题操作',
  'Observe topic': '读取主题',
  'Observe': '读取',
  'Consume': '消费',
  'No namespace selected': '未选择命名空间',
  'Key': '键',
  'Value': '值',
  'Headers': '消息头',
  'Headers (': '消息头（',
  'Expand headers': '展开消息头',
  'Collapse headers': '收起消息头',
  'Entry ID': 'Entry ID',
  'Ledger ID': 'Ledger ID',
  'Batch Index': '批次索引',
  'Message ID': '消息 ID',
  'Header key': '消息头键',
  'Header value': '消息头值',
  'Add Header': '添加消息头',
  'Produce': '生产',
  'Produce to': '生产到',
  'Producing...': '生产中...',
  'Message produced': '消息已发送',
  'Options': '选项',
  '(empty)': '（空）',
  'Format JSON': '格式化 JSON',
  'Add': '添加',
  'Added': '已添加',
  'Start': '启动',
  'Starting...': '启动中...',
  'Close': '关闭',
  'Start Position': '起始位置',
  'Start From': '起始位置',
  'Earliest': '最早',
  'Latest': '最新',
  'earliest': '最早',
  'latest': '最新',
  'Publish time': '发布时间',
  'Start from a selected publish time': '从选定的发布时间开始',
  'Invalid publish time': '发布时间无效',
  'Subscription Name': '订阅名称',
  'Subscription name is required': '订阅名称不能为空',
  'Used only when creating a new subscription.': '仅在创建新订阅时使用。',
  'Publish time seeks the subscription cursor before consuming.': '发布时间会在消费前移动订阅游标。',
  'Move existing subscription cursor?': '移动已有订阅游标？',
  'Subscription existence could not be verified': '无法确认订阅是否已存在',
  'Subscription "{name}" already exists on this topic.': '订阅 “{name}” 已存在于此主题。',
  'Starting from a publish time will seek that subscription and change where future consumers resume.': '从发布时间启动会 seek 该订阅，并改变后续消费者恢复消费的位置。',
  'Continue only if you intend to move this subscription cursor.': '仅在你确实想移动此订阅游标时继续。',
  'TopicConsole could not confirm whether "{name}" already exists.': 'TopicConsole 无法确认 “{name}” 是否已存在。',
  'If it does, starting from a publish time will move that subscription cursor.': '如果它已存在，从发布时间启动会移动该订阅游标。',
  'Seek and subscribe': 'Seek 并订阅',
  'Continue and subscribe': '继续并订阅',
  'Batch': '批量',
  'Batch open': '批量打开',
  'Batch open streams': '批量打开消息流',
  'Build a reusable launch list, then open observers or consumers with the same start position.': '先整理一组待启动主题，再用相同起始位置批量打开读取或消费。',
  'Batch start complete': '批量启动完成',
  'Batch result': '批量结果',
  'Choose source': '选择来源',
  'Pick a config, tenant, and namespace to browse topics.': '选择配置、租户和命名空间来浏览主题。',
  'Topics in namespace': '命名空间内主题',
  'Available': '可用',
  'Launch list': '启动队列',
  'These streams will open when you start the batch.': '启动批量任务时会打开这些消息流。',
  'Nothing queued yet.': '启动队列还是空的。',
  'Start settings': '启动设置',
  'Launch plan': '启动方案',
  'Open read-only stream sessions without a subscription.': '打开不带订阅的只读消息流会话。',
  'Open subscription-backed stream sessions for every selected topic.': '为每个已选主题打开带订阅的消费会话。',
  'New messages only': '仅新消息',
  'Replay from earliest available message': '从最早可用消息回放',
  'Seek to a publish timestamp': '定位到指定发布时间',
  'Ready to open': '可以启动',
  'Fix the highlighted settings before launching.': '启动前请先补齐必填设置。',
  'Selected': '已选择',
  'Selected topics': '已选择主题',
  'No topics selected.': '未选择主题。',
  'Select at least one topic': '至少选择一个主题',
  'Select topic': '选择主题',
  'Remove topic': '移除主题',
  'Add topics from any config': '从任意配置添加主题',
  'Add all visible topics': '添加所有可见主题',
  'Observe selected': '读取所选',
  'Consume selected': '消费所选',
  'Clear selection': '清除选择',
  'selected': '已选择',
  'opened': '已打开',
  'failed': '失败',
  'Opened': '已打开',
  'Failed': '失败',
  'Mode': '模式',
  'Move existing subscription cursors?': '移动已有订阅游标？',
  'Starting from a publish time will seek existing subscriptions and change where future consumers resume.': '从发布时间启动会 seek 已有订阅，并改变后续消费者恢复消费的位置。',
  'Existing subscriptions': '已有订阅',
  'Could not verify': '无法验证',
  'Failed to load configs': '加载配置失败',
  'Failed to load tenants': '加载租户失败',
  'Pulsar Admin could not list tenants': 'Pulsar Admin 无法列出租户',
  'You can add a tenant manually with the + button.': '可以点击 + 手动添加租户。',
  'You can add a tenant manually from the resource tree.': '可以在资源树中手动添加租户。',
  'Loading tenants...': '正在加载租户...',
  'No tenants found.': '未找到租户。',
  'Refresh tenants': '刷新租户',
  'Add tenant': '添加租户',
  'Tenant name': '租户名称',
  'Remove tenant': '移除租户',
  'Delete tenant': '删除租户',
  'Delete namespace': '删除命名空间',
  'Tenant deleted': '租户已删除',
  'Namespace deleted': '命名空间已删除',
  'Failed to add tenant': '添加租户失败',
  'Failed to remove tenant': '移除租户失败',
  'Add namespace': '添加命名空间',
  'Namespace name': '命名空间名称',
  'Remove namespace': '移除命名空间',
  'Failed to add namespace': '添加命名空间失败',
  'Failed to remove namespace': '移除命名空间失败',
  'Failed to delete tenant': '删除租户失败',
  'Failed to delete namespace': '删除命名空间失败',
  '? This cannot be undone.': '？此操作无法撤销。',
  'Confirm': '确认',
  'Tenant not verified': '租户未通过校验',
  'Subscribe': '订阅',
  'Start Observing': '开始读取',
  'Key Pattern': '键模式',
  'Value Pattern': '值模式',
  'Max Results': '最大结果数',
  'Max Scan': '最大扫描数',
  'Use regex': '使用正则',
  'Use Regex': '使用正则',
  'Publish Time Range': '发布时间范围',
  'Publish time from': '发布时间起',
  'Publish time to': '发布时间止',
  'At least one pattern or publish time bound is required': '至少需要一个模式或发布时间边界',
  'Invalid publish time range': '发布时间范围无效',
  'Publish time To must be after From': '发布时间结束必须晚于开始',
  'Start Search': '开始搜索',
  'This topic can be inspected through Pulsar Admin. Management actions can be enabled in settings.': '可以通过 Pulsar Admin 查看此主题。管理类操作可在设置中启用。',
  'Legacy leader, ISR, group lag, and mutable topic config views have been removed. Pulsar topic details will be added as admin metadata support expands.': '旧的 leader、ISR、group lag 和可变主题配置视图已移除。随着管理端元数据支持扩展，这里会补充更多 Pulsar 主题详情。',
  'Search session not found.': '未找到搜索会话。',
  'Scanned:': '已扫描：',
  'Matches:': '匹配：',
  'Export results': '导出结果',
  'Stop search': '停止搜索',
  'Close search': '关闭搜索',

  'Broker': 'Broker',
  'Config': '配置',
  'Name': '名称',
  'Service URL': '服务 URL',
  'Admin URL': '管理 URL',
  'Tenant': '租户',
  'Namespace': '命名空间',
  'Authentication': '认证',
  'None': '无',
  'Token': '令牌',
  'Bearer token': 'Bearer 令牌',
  'TLS': 'TLS',
  'Test Connection': '测试连接',
  'Connection successful': '连接成功',
  'Connection failed': '连接失败',
  'Users': '用户',
  'Credentials': '凭据',
  'Credential name': '凭据名称',
  'Default': '默认',
  'Password': '密码',
  'Schema Registry': 'Schema Registry',

  'Message Detail': '消息详情',
  'Avro Decode Error': 'Avro 解码错误',
  'Avro Decode Notice': 'Avro 解码提示',
  'Copy': '复制',
  'Copy topic': '复制主题',
  'Copy message ID': '复制消息 ID',
  'Search message text': '搜索消息中的文本',
  'Previous match': '上一个匹配',
  'Next match': '下一个匹配',
  'Clear search': '清除搜索',
  'No matches': '无匹配',
  'Previous message': '上一条消息',
  'Next message': '下一条消息',
  'Copied': '已复制',
  'Partition': '分区',
  'Entry': '条目',
  'Export CSV': '导出 CSV',
  'Acknowledge': '确认',
  'Acknowledging...': '确认中...',
  'Clear': '清空',
  'Filter': '筛选',
  'Sort Asc': '升序排序',
  'Sort Desc': '降序排序',
  'Remove Sort': '移除排序',
  'From': '从',
  'To': '到',
  'key (regex)…': '键（正则）…',
  'value (regex)…': '值（正则）…',
  'key contains…': '键包含…',
  'value contains…': '值包含…',
  'Contains': '包含',
  'JSONPath': 'JSONPath',
  'JMESPath': 'JMESPath',
  'partition (e.g. 0)': '分区（如 0）',
  'entry ≥': '条目 ≥',
  'entry ≤': '条目 ≤',
  'Select a topic and click ▶ to observe, or 👥 to subscribe': '选择一个主题，点击 ▶ 读取，或点击 👥 订阅',
  'Produce message': '生产消息',
  'Acknowledge pending Pulsar messages': '确认待处理的 Pulsar 消息',
  'Ack': '确认',
  'Export messages': '导出消息',
  'Messages exported': '消息已导出',
  'Filtered messages': '筛选后的消息',
  'All messages': '全部消息',
  'One JSON file per message': '每条消息一个 JSON',
  'Combined JSONL': '汇总为 JSONL',
  'Combined CSV': '汇总为 CSV',
  'Clear messages': '清空消息',
  'No messages match the filter.': '没有消息匹配当前筛选。',
  'Waiting for messages…': '等待消息…',
  'Ack from stream toolbar': '从消息流工具栏确认',

  'Run': '运行',
  'Failed to load namespaces': '加载命名空间失败',
  'Pulsar Admin could not list namespaces': 'Pulsar Admin 无法列出命名空间',
  'You can add a namespace manually with the + button.': '可以点击 + 手动添加命名空间。',
  'You can add a namespace manually from the resource tree.': '可以在资源树中手动添加命名空间。',

  'Topic Name': '主题名称',
  'Partitioned topic': '分区主题',
  'Partition count': '分区数',
  'Partition count must be greater than 1.': '分区数必须大于 1。',
  'Selected namespace': '当前命名空间',
  'Creates a non-partitioned persistent topic in the selected namespace.': '在当前选中的命名空间中创建一个非分区持久主题。',
  'Creates a partitioned persistent topic in the selected namespace.': '在当前选中的命名空间中创建一个分区持久主题。',
  'Select a namespace in the main tree before creating a topic.': '请先在主树中选择一个命名空间，再创建主题。',
  'empty': '空',

  'From beginning': '从头开始',
  'From now (new messages only)': '从现在开始（仅新消息）',
  'Read all available messages': '读取所有可用消息',

  'Sort ascending': '升序排序',
  'Sort descending': '降序排序',
  'Clear sort': '清除排序',
  'Clear filter': '清除筛选',

  'Publish Time': '发布时间',
  'No matches found.': '未找到匹配项。',
  'Searching...': '搜索中...',

  'Pin topic': '固定主题',
  'Unpin topic': '取消固定主题',
  'Pin tenant': '固定租户',
  'Unpin tenant': '取消固定租户',
  'search': '搜索',

  'topic': '主题',
  'received': '已接收',
  'msgs': '条消息',
  'Edit Broker': '编辑 Broker',
  'Edit Config': '编辑配置',
  'Testing...': '测试中...',
  'Saving...': '保存中...',
  'Value is required': '值不能为空',

}

function translateDynamic(text: string): string | null {
  let match = text.match(/^No topics match "(.+)"$/)
  if (match) return `没有匹配 "${match[1]}" 的主题`

  match = text.match(/^No subscriptions match "(.+)"$/)
  if (match) return `没有匹配 "${match[1]}" 的订阅`

  match = text.match(/^Version (.+) is ready$/)
  if (match) return `版本 ${match[1]} 已可下载`

  match = text.match(/^Acknowledged \((.+) msgs\)$/)
  if (match) return `已确认（${match[1]} 条消息）`

  match = text.match(/^✓ Acknowledged \((.+) msgs\)$/)
  if (match) return `✓ 已确认（${match[1]} 条消息）`

  match = text.match(/^subscription: (.+)$/)
  if (match) return `订阅：${match[1]}`

  match = text.match(/^publish time: (.+)$/)
  if (match) return `发布时间：${match[1]}`

  match = text.match(/^Applied Avro defaults for missing trailing fields: (.+)$/)
  if (match) return `已用 Avro 默认值补齐缺失的尾部字段：${match[1]}`

  return null
}

function translate(locale: Locale, key: string): string {
  if (locale === 'en-US') return key
  return zhCN[key] ?? translateDynamic(key) ?? key
}

function preserveWhitespace(source: string, translated: string): string {
  const leading = source.match(/^\s*/)?.[0] ?? ''
  const trailing = source.match(/\s*$/)?.[0] ?? ''
  return `${leading}${translated}${trailing}`
}

interface TranslationState {
  original: string
  translated: string
}

const textStates = new WeakMap<Text, TranslationState>()
const attributeStates = new WeakMap<Element, Map<string, TranslationState>>()

const translatableAttributes = ['placeholder', 'aria-label', 'title']

function shouldSkipNode(node: Node): boolean {
  const element = node.nodeType === Node.ELEMENT_NODE ? node as Element : node.parentElement
  if (!element) return true
  return Boolean(element.closest('script,style,code,pre,textarea,[data-i18n-skip]'))
}

function translateTextNode(node: Text, locale: Locale) {
  if (shouldSkipNode(node)) return
  const current = node.nodeValue ?? ''
  let state = textStates.get(node)
  if (!state || (current !== state.original && current !== state.translated)) {
    state = { original: current, translated: '' }
    textStates.set(node, state)
  }

  const trimmed = state.original.trim()
  if (!trimmed) return

  const next = locale === 'en-US'
    ? state.original
    : preserveWhitespace(state.original, translate(locale, trimmed))

  state.translated = next
  if (node.nodeValue !== next) {
    node.nodeValue = next
  }
}

function translateElementAttributes(element: Element, locale: Locale) {
  if (shouldSkipNode(element)) return
  for (const attr of translatableAttributes) {
    const current = element.getAttribute(attr)
    if (!current) continue

    let states = attributeStates.get(element)
    if (!states) {
      states = new Map()
      attributeStates.set(element, states)
    }

    let state = states.get(attr)
    if (!state || (current !== state.original && current !== state.translated)) {
      state = { original: current, translated: '' }
      states.set(attr, state)
    }

    const next = locale === 'en-US' ? state.original : translate(locale, state.original)
    state.translated = next
    if (element.getAttribute(attr) !== next) {
      element.setAttribute(attr, next)
    }
  }
}

function walkAndTranslate(root: ParentNode, locale: Locale) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let textNode = walker.nextNode()
  while (textNode) {
    translateTextNode(textNode as Text, locale)
    textNode = walker.nextNode()
  }

  if (root instanceof Element) {
    translateElementAttributes(root, locale)
  }
  root.querySelectorAll?.('*').forEach((element) => translateElementAttributes(element, locale))
}

interface I18nContextValue {
  locale: Locale
  setLocale: (locale: Locale) => void
  toggleLocale: () => void
  t: (key: string) => string
}

const I18nContext = createContext<I18nContextValue | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored === 'zh-CN' || stored === 'en-US') return stored
    // 未设置过时跟随系统语言
    return navigator.language?.toLowerCase().startsWith('zh') ? 'zh-CN' : 'en-US'
  })

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next)
    localStorage.setItem(STORAGE_KEY, next)
  }, [])

  const toggleLocale = useCallback(() => {
    setLocale(locale === 'zh-CN' ? 'en-US' : 'zh-CN')
  }, [locale, setLocale])

  const t = useCallback((key: string) => translate(locale, key), [locale])

  useEffect(() => {
    document.documentElement.lang = locale
    const translateBody = () => walkAndTranslate(document.body, locale)
    translateBody()

    let scheduled = false
    const observer = new MutationObserver(() => {
      if (scheduled) return
      scheduled = true
      window.requestAnimationFrame(() => {
        scheduled = false
        translateBody()
      })
    })

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: translatableAttributes,
    })

    return () => observer.disconnect()
  }, [locale])

  const value = useMemo(() => ({ locale, setLocale, toggleLocale, t }), [locale, setLocale, toggleLocale, t])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const context = useContext(I18nContext)
  if (!context) {
    throw new Error('useI18n must be used within I18nProvider')
  }
  return context
}
