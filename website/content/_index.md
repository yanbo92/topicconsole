---
title: Lightweight Apache Pulsar desktop client
description: Inspect, search, and manage Apache Pulsar from a lightweight cross-platform desktop app with observer mode and direct broker connectivity.
layout: hextra-home
images:
  - images/topicconsole-social-card.en.png
locale: en_US
---

{{< topicconsole/hero-container
  image="images/topicconsole-window.en.png"
  darkImage="images/topicconsole-window.en.dark.png"
  imageTitle="TopicConsole browsing topics and inspecting Pulsar messages"
  class="hero-stage"
>}}

<div class="hero-kicker"><span class="status-dot"></span> Open-source Apache Pulsar desktop client</div>

<div class="hero-copy">
{{< hextra/hero-headline >}}
  Your Pulsar topics<br />and messages<br />finally within reach
{{< /hextra/hero-headline >}}
</div>

<div class="hero-subtitle">
{{< hextra/hero-subtitle >}}
  Connect directly. Browse every namespace. Observe live traffic without creating a durable subscription—and get to the message that matters.
{{< /hextra/hero-subtitle >}}
</div>

<div class="hero-actions centered-actions">
  {{< hextra/hero-button text="Download TopicConsole" link="https://github.com/yanbo92/topicconsole/releases" >}}
  <a class="secondary-button" href="https://github.com/yanbo92/topicconsole">View source on GitHub</a>
</div>

<p class="hero-note">Free · Open source · macOS · Windows · Linux · No companion server</p>

{{< /topicconsole/hero-container >}}

<div class="proof-strip" aria-label="TopicConsole product principles">
  <span><strong>Direct</strong> broker and admin connections</span>
  <span><strong>Local</strong> credentials stay on your machine</span>
  <span><strong>Lightweight</strong> no Docker or JVM required</span>
</div>

<section class="story-intro" aria-labelledby="product-story">
  <p class="eyebrow">One focused workspace</p>
  <h2 id="product-story">From “is anything arriving?” to the exact payload, without changing tools.</h2>
</section>

<section class="story-row" aria-labelledby="browse-heading">
  <div class="story-copy">
    <span class="story-number">01</span>
    <p class="eyebrow">Navigate the cluster</p>
    <h2 id="browse-heading">See Pulsar the way it is organized.</h2>
    <p>Connect with your service and admin URLs, then move through tenants, namespaces, topics, and subscriptions from one desktop workspace, with partition counts visible at a glance.</p>
    <ul class="check-list">
      <li>Test connections before saving</li>
      <li>Discover resources from the live cluster</li>
      <li>Keep multiple environments close at hand</li>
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
    <p class="eyebrow">Observe safely</p>
    <h2 id="observe-heading">Watch live messages. Leave no durable cursor behind.</h2>
    <p>Reader-backed observer mode gives you a low-impact path for incident checks and development: inspect new traffic without creating a durable subscription.</p>
    <div class="callout"><strong>Observer mode</strong><span>Designed for looking first, before you decide to consume or administer.</span></div>
  </div>
  <div class="product-panel stream-panel" aria-hidden="true">
    <div class="panel-toolbar"><i></i><i></i><i></i><span>orders · observer</span></div>
    <div class="stream-toolbar"><strong>Local demo</strong><span>·</span><code>persistent://public/default/orders</code><span>·</span><span>latest</span><small>(3)</small></div>
    <div class="stream-columns"><span>Publish Time ↑</span><span>Value</span></div>
    <div class="message-row"><time>12:42:08.314</time><code>{ "event": "order.created", "orderId": "PD-1042" }</code></div>
    <div class="message-row"><time>12:42:08.126</time><code>{ "event": "payment.authorized", "orderId": "PD-1042" }</code></div>
    <div class="message-row"><time>12:42:07.982</time><code>{ "event": "inventory.reserved", "orderId": "PD-1042" }</code></div>
  </div>
</section>

<section class="story-row" aria-labelledby="search-heading">
  <div class="story-copy">
    <span class="story-number">03</span>
    <p class="eyebrow">Find the evidence</p>
    <h2 id="search-heading">Search history, inspect details, export what you found.</h2>
    <p>Scan from the beginning with bounded filters, open message metadata and payloads side by side, then export results as JSON or CSV for the next step in your investigation.</p>
    <ul class="check-list">
      <li>Filter by message key, payload text, JSONPath or JMESPath, and publish time</li>
      <li>Inspect metadata and content together</li>
      <li>Produce test messages and run explicit admin actions</li>
    </ul>
  </div>
  <div class="product-panel search-panel" aria-hidden="true">
    <div class="search-box"><span>⌕</span> orderId == 'PD-1042' <kbd>Search</kbd></div>
    <div class="result-count">3 messages found</div>
    <div class="result-card"><strong>order.created</strong><span>key: PD-1042</span><small>12:40:11</small></div>
    <div class="result-card"><strong>payment.authorized</strong><span>key: PD-1042</span><small>12:41:02</small></div>
    <div class="result-card"><strong>order.completed</strong><span>key: PD-1042</span><small>12:42:08</small></div>
  </div>
</section>

<section class="boundary-section" aria-labelledby="boundary-heading">
  <div>
    <p class="eyebrow">A desktop tool, not another platform</p>
    <h2 id="boundary-heading">Your connection goes from your machine to your Pulsar environment.</h2>
  </div>
  <div class="boundary-points">
    <article><strong>01</strong><h3>Bring your endpoints</h3><p>Use the Pulsar service and admin URLs you already operate.</p></article>
    <article><strong>02</strong><h3>Keep credentials local</h3><p>No hosted control plane or TopicConsole account sits in the middle.</p></article>
    <article><strong>03</strong><h3>Start in read mode</h3><p>Observe first; producing and administration remain explicit actions.</p></article>
  </div>
</section>

<section class="final-cta" aria-labelledby="download-heading">
  <p class="eyebrow">Early, open, and actively developed</p>
  <h2 id="download-heading">Put a clear window on your Pulsar cluster.</h2>
  <p>Download current builds for Apple Silicon and Intel macOS, Windows amd64, and Linux amd64. Source and issue tracking stay public under AGPL-3.0.</p>
  <div class="hero-actions centered-actions">
    {{< hextra/hero-button text="Open GitHub Releases" link="https://github.com/yanbo92/topicconsole/releases" >}}
    <a class="secondary-button" href="https://github.com/yanbo92/topicconsole/issues">Feedback and issues</a>
  </div>
  <nav class="project-links" aria-label="Project links">
    <a href="https://github.com/yanbo92/topicconsole">Source</a>
    <a href="https://github.com/yanbo92/topicconsole/releases">Releases</a>
    <a href="https://github.com/yanbo92/topicconsole/issues">Issues</a>
    <a href="https://github.com/yanbo92/topicconsole/blob/main/LICENSE">AGPL-3.0</a>
  </nav>
</section>
