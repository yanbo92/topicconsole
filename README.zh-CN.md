<div align="center">
  <img src="build/appicon.png" width="128" height="128" alt="PulsarDesk 图标" />

  # PulsarDesk

  **一个跨平台的 Apache Pulsar® 桌面客户端。**
  为追求清晰、而非繁杂的开发者而生。

  <a href="https://github.com/yanbo92/pulsardesk/actions/workflows/build.yml"><img src="https://github.com/yanbo92/pulsardesk/actions/workflows/build.yml/badge.svg" alt="构建" /></a>
  <a href="https://github.com/yanbo92/pulsardesk/releases"><img src="https://img.shields.io/github/v/release/yanbo92/pulsardesk?include_prereleases" alt="发布" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-AGPL--v3-blue" alt="许可证：AGPLv3" /></a>
  <img src="https://img.shields.io/badge/平台-macOS%20%7C%20Windows%20%7C%20Linux-blue" alt="平台" />
  <img src="https://img.shields.io/github/downloads/yanbo92/pulsardesk/total?color=blue" alt="下载量" />
  <img src="https://img.shields.io/badge/Go-1.24+-00ADD8?logo=go&logoColor=white" alt="Go" />
  <img src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white" alt="React" />
  <img src="https://img.shields.io/badge/Wails-v2-00b395" alt="Wails" />

  [English](./README.md) · **简体中文**
</div>

---

> **当前状态：** PulsarDesk 处于 `v0.1.x` 阶段——项目早期，正在积极开发中。
> 在 `1.0` 之前，接口与界面都可能调整。欢迎反馈与提交 bug。

## 目录

- [为什么选择 PulsarDesk？](#为什么选择-pulsardesk)
- [功能特性](#功能特性)
- [界面截图](#界面截图)
- [安装](#安装)
- [快速上手](#快速上手)
- [配置](#配置)
- [从源码构建](#从源码构建)
- [架构](#架构)
- [技术栈](#技术栈)
- [参与贡献](#参与贡献)
- [许可证](#许可证)

## 为什么选择 PulsarDesk？

大多数流数据 GUI 又重、又慢，还往往需要先跑一个服务。PulsarDesk 是一个
**自包含的单文件二进制（约 15 MB）**，直连你的 Pulsar broker——无需 Docker、
无需 JVM、无需云账号。

|  | PulsarDesk | 常见的同类工具 |
|---|---|---|
| 安装体积 | 约 15 MB 单文件 | 200–500 MB + JVM / Docker |
| 启动速度 | 即开即用 | 5–30 秒 |
| 无副作用读取 | **观察者模式**——读取时不创建任何持久订阅 | 罕见甚至没有 |
| 凭据存储 | 存在本地配置文件中 | 配置文件 |
| 支持平台 | macOS · Windows · Linux | 通常仅 macOS / Linux |

**无需 Docker。无需 JVM。无需云账号。**

## 功能特性

**🔎 实时流式消息**
- **观察者模式（Observer）**——用 Pulsar *Reader* 读取，不创建任何持久订阅
- **订阅模式（Subscription）**——通过 Pulsar 订阅消费，准备好时再手动 ack
- **实时正则过滤**——流式过程中按 key / value 过滤
- **多标签页**——多个 topic 并排同时流式
- **导出**——把消息缓冲区保存为 JSON 或 CSV
- **虚拟列表**——5 万+ 条消息不卡顿

**🛠️ 管理操作**
- 浏览实时的 Pulsar 租户与命名空间，并在主视图里管理 topic
- 创建非分区或分区的持久化 topic；删除非分区持久化 topic
- 查看命名空间级别的 topic、producer、consumer、订阅与堆积数量
- 从 Pulsar Admin 列出 topic 的订阅
- 生产带 key、value 与 headers 的消息；匹配本地 Avro schema 时自动把 JSON value 编码为 Avro

**🔌 Broker 连接**
- Pulsar service / admin URL，支持租户与命名空间的实时发现
- 每个 broker 支持多套命名凭据——可从仪表盘一键切换当前凭据
- 以 JSON 导入 / 导出设置作为备份（包含 topic 分组与置顶 topic）

**📁 topic 组织**
- **置顶 topic**——给最常用的 topic 加星，永远排在最前
- **topic 分组**——把 topic 整理进命名的文件夹
- **高级搜索**——从头扫描，支持匹配上限与正则过滤

**🖥️ broker 管理**
- 把所有 Pulsar broker 作为扁平列表管理——界面里不做环境分组
- 从顶栏或 <kbd>⌘K</kbd> 瞬间切换配置，不打断正在运行的会话

## 界面截图

![PulsarDesk 从本地演示主题观察消息](website/assets/images/pulsardesk-window.zh-cn.png)

## 安装

从 [Releases](https://github.com/yanbo92/pulsardesk/releases) 页面下载最新构建。

| 平台 | 文件 | 说明 |
|---|---|---|
| macOS（Apple Silicon） | `pulsardesk-darwin-arm64.zip` | 将 `PulsarDesk.app` 拖入**应用程序** |
| macOS（Intel） | `pulsardesk-darwin-amd64.zip` | 将 `PulsarDesk.app` 拖入**应用程序** |
| Windows | `pulsardesk-amd64-installer.exe` | 需要 WebView2（Windows 11 已预装） |
| Linux | `pulsardesk-linux-amd64.tar.gz` | 见下方 Linux 说明 |

**macOS 首次启动：** 若被 Gatekeeper 拦截，右键点击应用 → _打开_。
若提示 _"PulsarDesk.app 已损坏，无法打开"_，清除隔离属性即可：

```bash
xattr -cr /path/to/PulsarDesk.app
```

**发布版 Linux 运行时依赖：**

GitHub Actions 构建的 Linux 压缩包使用 Wails 的 `webkit2_41` build tag。
在提供 WebKitGTK 4.1 的 Debian/Ubuntu 系统上安装：

```bash
sudo apt-get install libgtk-3-0 libwebkit2gtk-4.1-0 libsecret-1-0
```

## 快速上手

1. 启动 PulsarDesk——主窗口打开时侧边栏为空。
2. 按 <kbd>⌘,</kbd>（macOS）或 <kbd>Ctrl+,</kbd>（Windows/Linux）打开**设置**。
3. 点击**添加 Broker**，填入 Pulsar service / admin URL，然后点**测试连接**。
4. 保存并关闭设置——配置会出现在顶栏。
5. 用左侧边栏选择租户与命名空间，然后在主视图里管理 topic。
6. 点击某个 topic → **观察（Observe）**（reader，无持久游标）或**消费（Consume）**（带 ack 的订阅）。

**快捷键**

| 快捷键 | 功能 |
|---|---|
| <kbd>⌘K</kbd> / <kbd>Ctrl+K</kbd> | broker 切换器 |
| <kbd>⌘,</kbd> / <kbd>Ctrl+,</kbd> | 设置 |

## 配置

| 文件 | 位置 |
|---|---|
| `.pulsardesk.json` | 若当前工作目录下已存在该文件则用它；否则使用 `$HOME/.pulsardesk.json` |

`.pulsardesk.json` 以**明文**存储 Pulsar broker URL、连接元数据、topic 分组、
置顶 topic 以及 Pulsar bearer token。你可以随意备份或查看——但请注意：
任何能读到该文件的人，也就能读到你的 token。

## 从源码构建

**前置要求：** Go 1.25+、Node.js 18+，以及 Wails CLI。

```bash
# 1. 安装 Wails CLI
go install github.com/wailsapp/wails/v2/cmd/wails@v2.13.0
```

各平台前置依赖：

- **macOS：** `xcode-select --install`
- **Linux：** `sudo apt-get install libgtk-3-dev libwebkit2gtk-4.1-dev libsecret-1-dev`
- **Windows：** WebView2 运行时（Windows 11 已预装）

```bash
# 2. 克隆并运行
git clone https://github.com/yanbo92/pulsardesk.git
cd pulsardesk

make dev        # 开发模式，带热重载（等价于：wails dev）
make build      # 为当前平台做生产构建
```

如果要构建与 Actions 发布产物一致的 Linux 版本，请使用
`make build-linux`，它会应用 `webkit2_41` build tag。

通过内置的 Makefile 目标构建其他本地平台：

```bash
make build-mac       # macOS Intel        (darwin/amd64)
make build-mac-arm   # macOS Apple Silicon(darwin/arm64)
make build-linux     # Linux amd64
```

在 macOS 或 Linux 上本地构建 Windows amd64 可执行文件时，使用 Docker：

```bash
./scripts/package-win-amd64.sh
```

该脚本依赖 Docker 与 `rsync`，会将 `pulsardesk.exe` 写入 `build/bin/`。
GitHub Actions 仍是发布构建路径：可以手动运行
[workflow](https://github.com/yanbo92/pulsardesk/actions/workflows/build.yml)
选择目标，或推送 `v*` tag 构建完整发布矩阵。

产物输出到 `build/bin/`。运行 `make help` 查看全部目标；了解各模块如何协作请看
[`ARCHITECTURE.md`](./ARCHITECTURE.md)。

其他常用目标：

```bash
make check          # go vet + go test
make lint           # go vet + 前端 ESLint
make verify         # 完整本地校验（lint + 测试 + 前端构建）
make pulsar-up      # 用 Docker 起一个本地 Pulsar standalone 便于测试
```

## 架构

- `main.go` 启动 Wails，内嵌 `frontend/dist`，并绑定单个 `App`。
- `app.go` 是 Wails 的 RPC 边界——`App` 上的公开方法可被前端直接调用。
- `internal/` 存放后端领域逻辑、持久化、broker 集成与生命周期管理器。
- `frontend/src/` 是 React 桌面界面；`frontend/src/shared/api/` 是访问 Wails 绑定的唯一入口。

完整的包结构、事件流与不变式请见 [`ARCHITECTURE.md`](./ARCHITECTURE.md)。

## 技术栈

| 层级 | 技术 |
|---|---|
| 原生窗口与 RPC 桥接 | [Wails v2](https://wails.io) |
| Pulsar 客户端 | [pulsar-client-go](https://github.com/apache/pulsar-client-go) |
| UI 组件 | [shadcn/ui](https://ui.shadcn.com/) + Tailwind CSS |
| 状态管理 | [Zustand](https://github.com/pmndrs/zustand) |
| 前端构建 | Vite + React 18 + TypeScript |
| 列表虚拟化 | [@tanstack/react-virtual](https://tanstack.com/virtual) |

## 参与贡献

欢迎提交 Pull Request！如果是较大的改动，请先开一个 issue 讨论一下你想改什么。

修改了 `App` 结构体上的公开方法后，请重新生成 TypeScript 绑定：

```bash
make generate      # 等价于：wails generate module
```

提交 PR 之前，请确保本地校验通过：

```bash
make verify
```

## 许可证

PulsarDesk 基于 **GNU Affero General Public License v3.0**（[AGPLv3](./LICENSE)）授权。

本项目衍生自 [kafkalet](https://github.com/sneiko/kafkalet)，后者采用 MIT 许可证。
源自 kafkalet 的代码与文档仍保持 MIT 许可；完整的归属声明与第三方许可证文本请见
[`NOTICE`](./NOTICE)。

---

<sub>Apache Pulsar® 是 Apache 软件基金会的注册商标。PulsarDesk 是一个独立项目，
与 ASF 无隶属关系，也未获得其认可或背书。</sub>
