---
title: 轻量 Apache Pulsar 桌面客户端
description: 通过轻量跨平台桌面应用直连 Apache Pulsar，使用观察者模式检查消息、搜索历史并完成聚焦的管理操作。
layout: hextra-home
images:
  - images/topicconsole-social-card.zh-cn.png
locale: zh_CN
---

{{< topicconsole/hero-container
  image="images/topicconsole-window.zh-cn.png"
  darkImage="images/topicconsole-window.zh-cn.dark.png"
  imageTitle="TopicConsole 浏览主题并检查 Pulsar 消息"
  class="hero-stage"
>}}

<div class="hero-kicker"><span class="status-dot"></span> 开源 Apache Pulsar 桌面客户端</div>

<div class="hero-copy">
{{< hextra/hero-headline >}}
  让 Pulsar <span class="hero-phrase">主题与消息</span><br />真正触手可及
{{< /hextra/hero-headline >}}
</div>

<div class="hero-subtitle">
{{< hextra/hero-subtitle >}}
  直接连接，浏览每个命名空间；不创建持久订阅地观察实时流量，更快找到真正重要的那条消息。
{{< /hextra/hero-subtitle >}}
</div>

<div class="hero-actions centered-actions">
  {{< hextra/hero-button text="下载 TopicConsole" link="https://github.com/yanbo92/topicconsole/releases" >}}
  <a class="secondary-button" href="https://github.com/yanbo92/topicconsole">在 GitHub 查看源码</a>
</div>

<p class="hero-note">免费 · 开源 · macOS · Windows · Linux · 无需配套服务</p>

{{< /topicconsole/hero-container >}}

<div class="proof-strip" aria-label="TopicConsole 产品原则">
  <span><strong>直接</strong>连接 broker 与 admin 端点</span>
  <span><strong>本地</strong>凭据保留在你的机器上</span>
  <span><strong>轻量</strong>到无需 Docker 或 JVM</span>
</div>

<section class="story-intro" aria-labelledby="product-story">
  <p class="eyebrow">一个聚焦的工作空间</p>
  <h2 id="product-story">从“消息到了吗”到看清完整载荷，不用在工具之间来回切换。</h2>
</section>

<section class="story-row" aria-labelledby="browse-heading">
  <div class="story-copy">
    <span class="story-number">01</span>
    <p class="eyebrow">浏览集群</p>
    <h2 id="browse-heading">按照 Pulsar 原本的组织方式看清它。</h2>
    <p>使用 service 与 admin URL 连接，在一个桌面工作空间内浏览租户、命名空间、主题和订阅，并快速查看主题的分区数量。</p>
    <ul class="check-list">
      <li>保存前测试连接</li>
      <li>从实时集群发现资源</li>
      <li>随时切换多个环境</li>
    </ul>
  </div>
  <div class="product-panel cluster-panel" aria-hidden="true">
    <div class="panel-toolbar"><i></i><i></i><i></i><span>production-pulsar</span></div>
    <div class="cluster-tree">
      <div><span>▾</span><strong>public</strong></div>
      <div class="tree-child"><span>▾</span>default</div>
      <div class="tree-child active"><span>●</span>persistent/orders</div>
      <div class="tree-child"><span>●</span>persistent/payments</div>
      <div><span>▸</span><strong>platform</strong></div>
    </div>
  </div>
</section>

<section class="story-row reverse" aria-labelledby="observe-heading">
  <div class="story-copy">
    <span class="story-number">02</span>
    <p class="eyebrow">安全观察</p>
    <h2 id="observe-heading">实时查看消息，不留下持久游标。</h2>
    <p>基于 Reader 的观察者模式为故障排查和开发提供低影响入口：检查新流量，而不创建持久订阅。</p>
    <div class="callout"><strong>观察者模式</strong><span>先看清现状，再决定是否消费、生产或管理。</span></div>
  </div>
  <div class="product-panel stream-panel" aria-hidden="true">
    <div class="panel-toolbar"><i></i><i></i><i></i><span>orders · 读取</span></div>
    <div class="stream-toolbar"><strong>Local demo</strong><span>·</span><code>persistent://public/default/orders</code><span>·</span><span>最新</span><small>（3）</small></div>
    <div class="stream-columns"><span>发布时间 ↑</span><span>值</span></div>
    <div class="message-row"><time>12:42:08.314</time><code>{ "event": "order.created", "orderId": "PD-1042" }</code></div>
    <div class="message-row"><time>12:42:08.126</time><code>{ "event": "payment.authorized", "orderId": "PD-1042" }</code></div>
    <div class="message-row"><time>12:42:07.982</time><code>{ "event": "inventory.reserved", "orderId": "PD-1042" }</code></div>
  </div>
</section>

<section class="story-row" aria-labelledby="search-heading">
  <div class="story-copy">
    <span class="story-number">03</span>
    <p class="eyebrow">找到证据</p>
    <h2 id="search-heading">搜索历史、检查详情、导出结果。</h2>
    <p>使用有上限的过滤条件从头扫描，将消息元数据和载荷并排查看，再把结果导出为 JSON 或 CSV，继续你的排查工作。</p>
    <ul class="check-list">
      <li>按消息 key、载荷文本、JSONPath / JMESPath 与发布时间过滤</li>
      <li>同时查看元数据与内容</li>
      <li>生产测试消息并执行明确的管理操作</li>
    </ul>
  </div>
  <div class="product-panel search-panel" aria-hidden="true">
    <div class="search-box"><span>⌕</span> orderId == 'PD-1042' <kbd>搜索</kbd></div>
    <div class="result-count">找到 3 条消息</div>
    <div class="result-card"><strong>order.created</strong><span>key: PD-1042</span><small>12:40:11</small></div>
    <div class="result-card"><strong>payment.authorized</strong><span>key: PD-1042</span><small>12:41:02</small></div>
    <div class="result-card"><strong>order.completed</strong><span>key: PD-1042</span><small>12:42:08</small></div>
  </div>
</section>

<section class="boundary-section" aria-labelledby="boundary-heading">
  <div>
    <p class="eyebrow">桌面工具，不是另一套平台</p>
    <h2 id="boundary-heading">连接从你的机器，直接抵达你的 Pulsar 环境。</h2>
  </div>
  <div class="boundary-points">
    <article><strong>01</strong><h3>使用现有端点</h3><p>连接你已经在运行的 Pulsar service 与 admin URL。</p></article>
    <article><strong>02</strong><h3>凭据留在本地</h3><p>中间没有托管控制平面，也不需要 TopicConsole 账号。</p></article>
    <article><strong>03</strong><h3>从只读开始</h3><p>先观察；生产消息和管理操作始终需要明确执行。</p></article>
  </div>
</section>

<section class="final-cta" aria-labelledby="download-heading">
  <p class="eyebrow">早期、开放、持续开发</p>
  <h2 id="download-heading">为你的 Pulsar 集群打开一扇清晰的窗口。</h2>
  <p>下载 Apple Silicon 与 Intel macOS、Windows amd64 和 Linux amd64 当前构建。源码与问题跟踪在 AGPL-3.0 下保持公开。</p>
  <div class="hero-actions centered-actions">
    {{< hextra/hero-button text="打开 GitHub Releases" link="https://github.com/yanbo92/topicconsole/releases" >}}
    <a class="secondary-button" href="https://github.com/yanbo92/topicconsole/issues">反馈与问题</a>
  </div>
  <nav class="project-links" aria-label="项目链接">
    <a href="https://github.com/yanbo92/topicconsole">源码</a>
    <a href="https://github.com/yanbo92/topicconsole/releases">发布</a>
    <a href="https://github.com/yanbo92/topicconsole/issues">问题</a>
    <a href="https://github.com/yanbo92/topicconsole/blob/main/LICENSE">AGPL-3.0</a>
  </nav>
</section>
