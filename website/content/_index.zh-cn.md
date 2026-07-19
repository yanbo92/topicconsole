---
title: 轻量 Apache Pulsar 桌面客户端
description: 通过轻量跨平台桌面应用直连 Apache Pulsar，使用观察者模式检查消息、搜索历史并完成聚焦的管理操作。
layout: hextra-home
images:
  - images/pulsardesk-social-card.png
locale: zh_CN
---

{{< pulsardesk/hero-container
  image="images/pulsardesk-window.png"
  imageTitle="PulsarDesk 浏览主题并检查 Pulsar 消息"
  class="hero-layout"
>}}

{{< hextra/hero-badge link="https://github.com/yanbo92/pulsardesk/releases" >}}
  <span class="status-dot"></span>
  <span>v0.1.x · 早期阶段，持续开发中</span>
{{< /hextra/hero-badge >}}

<div class="hero-copy">
{{< hextra/hero-headline >}}
  看清 Apache Pulsar，<br />不必先搬来<br />一整套平台。
{{< /hextra/hero-headline >}}
</div>

<div class="hero-subtitle">
{{< hextra/hero-subtitle >}}
  PulsarDesk 是一款轻量桌面客户端：直连 broker，以不创建持久订阅的方式观察消息，搜索历史、导出数据，并完成聚焦的管理操作。
{{< /hextra/hero-subtitle >}}
</div>

<div class="hero-actions">
  {{< hextra/hero-button text="从 Releases 下载" link="https://github.com/yanbo92/pulsardesk/releases" >}}
  <a class="secondary-button" href="https://github.com/yanbo92/pulsardesk">前往 GitHub</a>
</div>

<p class="hero-note">macOS · Windows · Linux · AGPL-3.0</p>

{{< /pulsardesk/hero-container >}}

<section class="section-block" aria-labelledby="why-pulsardesk">
  <p class="eyebrow">为什么选择 PulsarDesk</p>
  <h2 id="why-pulsardesk">更少的运行负担，更直接地看清 Pulsar。</h2>
  <p class="section-lede">打开原生桌面应用，使用自己的 Pulsar service 和 admin URL 直连，把注意力留给正在排查的消息与资源。</p>
</section>

{{< hextra/feature-grid cols="2" >}}
  {{< hextra/feature-card
    title="观察而不创建持久订阅"
    subtitle="基于 Reader 的观察者模式可以检查主题，而不创建持久订阅游标。"
    icon="eye"
  >}}
  {{< hextra/feature-card
    title="无需 Docker、JVM 或云账号"
    subtitle="自包含的桌面应用快速启动，不要求额外运行配套服务。"
    icon="lightning-bolt"
  >}}
  {{< hextra/feature-card
    title="直接连接"
    subtitle="使用 Pulsar service 与 admin 端点，实时发现租户和命名空间，并把凭据留在本地。"
    icon="link"
  >}}
  {{< hextra/feature-card
    title="检查、搜索、导出与管理"
    subtitle="流式读取并过滤消息，从头搜索，导出 JSON 或 CSV，生产测试消息，并执行聚焦的主题操作。"
    icon="search"
  >}}
{{< /hextra/feature-grid >}}

<section class="section-block workflow" aria-labelledby="workflow-heading">
  <p class="eyebrow">聚焦的工作流</p>
  <h2 id="workflow-heading">四步从连接走到证据。</h2>
  <div class="workflow-grid">
    <article><span>01</span><h3>连接</h3><p>填写 Pulsar service 与 admin URL，选择凭据，并在保存前测试连接。</p></article>
    <article><span>02</span><h3>浏览</h3><p>实时发现租户、命名空间、主题、订阅与命名空间活动。</p></article>
    <article><span>03</span><h3>观察或搜索</h3><p>不创建持久游标地读取实时流量，或使用有上限的过滤条件扫描历史。</p></article>
    <article><span>04</span><h3>检查并行动</h3><p>查看消息详情、导出结果、生产测试消息，或执行明确的管理操作。</p></article>
  </div>
</section>

<section class="section-block trust-grid" aria-labelledby="built-for-desktop">
  <div>
    <p class="eyebrow">为桌面而生</p>
    <h2 id="built-for-desktop">一个项目，三个操作系统。</h2>
    <p>从 GitHub Releases 下载 Apple Silicon 与 Intel macOS、Windows amd64 和 Linux amd64 的当前构建。</p>
    <a href="https://github.com/yanbo92/pulsardesk/releases">查看可用下载 →</a>
  </div>
  <div>
    <p class="eyebrow">开放源代码</p>
    <h2>检查流数据的工具，本身也经得起检查。</h2>
    <p>PulsarDesk 采用 AGPL-3.0 许可证。源码、问题、发布历史与贡献入口都在 GitHub。</p>
    <a href="https://github.com/yanbo92/pulsardesk/blob/main/LICENSE">阅读许可证 →</a>
  </div>
</section>

<section class="final-cta" aria-labelledby="download-heading">
  <p class="eyebrow">主题没准备好时，它已经准备好了</p>
  <h2 id="download-heading">下载 PulsarDesk，从安全的只读路径开始。</h2>
  <p>这是仍在积极开发的早期软件。用你的 Pulsar 环境试试看，并告诉我们哪里阻碍了工作流。</p>
  <div class="hero-actions centered-actions">
    {{< hextra/hero-button text="打开 GitHub Releases" link="https://github.com/yanbo92/pulsardesk/releases" >}}
    <a class="secondary-button" href="https://github.com/yanbo92/pulsardesk/issues">反馈与问题</a>
  </div>
  <nav class="project-links" aria-label="项目链接">
    <a href="https://github.com/yanbo92/pulsardesk">源码</a>
    <a href="https://github.com/yanbo92/pulsardesk/releases">发布</a>
    <a href="https://github.com/yanbo92/pulsardesk/issues">问题</a>
    <a href="https://github.com/yanbo92/pulsardesk/blob/main/LICENSE">AGPL-3.0</a>
  </nav>
</section>
