---
title: Lightweight Apache Pulsar desktop client
description: Inspect, search, and manage Apache Pulsar from a lightweight cross-platform desktop app with observer mode and direct broker connectivity.
layout: hextra-home
images:
  - images/pulsardesk-social-card.png
locale: en_US
---

{{< pulsardesk/hero-container
  image="images/pulsardesk-window.png"
  imageTitle="PulsarDesk browsing topics and inspecting Pulsar messages"
  class="hero-layout"
>}}

{{< hextra/hero-badge link="https://github.com/yanbo92/pulsardesk/releases" >}}
  <span class="status-dot"></span>
  <span>v0.1.x · early and actively developed</span>
{{< /hextra/hero-badge >}}

<div class="hero-copy">
{{< hextra/hero-headline >}}
  See what is happening in Apache Pulsar—without bringing a platform with you.
{{< /hextra/hero-headline >}}
</div>

<div class="hero-subtitle">
{{< hextra/hero-subtitle >}}
  PulsarDesk is a lightweight desktop client for connecting directly to brokers, observing messages without a durable subscription, searching history, exporting data, and handling focused admin work.
{{< /hextra/hero-subtitle >}}
</div>

<div class="hero-actions">
  {{< hextra/hero-button text="Download from Releases" link="https://github.com/yanbo92/pulsardesk/releases" >}}
  <a class="secondary-button" href="https://github.com/yanbo92/pulsardesk">View on GitHub</a>
</div>

<p class="hero-note">macOS · Windows · Linux · AGPL-3.0</p>

{{< /pulsardesk/hero-container >}}

<section class="section-block" aria-labelledby="why-pulsardesk">
  <p class="eyebrow">Why PulsarDesk</p>
  <h2 id="why-pulsardesk">A direct view into Pulsar, with less operational weight.</h2>
  <p class="section-lede">Run a native desktop app, connect with your own Pulsar service and admin URLs, and stay close to the messages and resources you are debugging.</p>
</section>

{{< hextra/feature-grid cols="2" >}}
  {{< hextra/feature-card
    title="Observe without a durable subscription"
    subtitle="Reader-backed observer mode lets you inspect a topic without creating a durable subscription cursor."
    icon="eye"
  >}}
  {{< hextra/feature-card
    title="No Docker, JVM, or cloud account"
    subtitle="A self-contained desktop application starts quickly and does not require a companion server."
    icon="lightning-bolt"
  >}}
  {{< hextra/feature-card
    title="Connect directly"
    subtitle="Use Pulsar service and admin endpoints, discover tenants and namespaces live, and keep credentials local."
    icon="link"
  >}}
  {{< hextra/feature-card
    title="Inspect, search, export, administer"
    subtitle="Stream and filter messages, search from the beginning, export JSON or CSV, produce test messages, and perform focused topic operations."
    icon="search"
  >}}
{{< /hextra/feature-grid >}}

<section class="section-block workflow" aria-labelledby="workflow-heading">
  <p class="eyebrow">A focused workflow</p>
  <h2 id="workflow-heading">From connection to evidence in four steps.</h2>
  <div class="workflow-grid">
    <article><span>01</span><h3>Connect</h3><p>Add Pulsar service and admin URLs, choose credentials, and test before saving.</p></article>
    <article><span>02</span><h3>Browse</h3><p>Discover tenants, namespaces, topics, subscriptions, and namespace activity.</p></article>
    <article><span>03</span><h3>Observe or search</h3><p>Read live traffic without a durable cursor, or scan history with bounded filters.</p></article>
    <article><span>04</span><h3>Inspect and act</h3><p>Open message details, export results, produce a test message, or run an explicit admin action.</p></article>
  </div>
</section>

<section class="section-block trust-grid" aria-labelledby="built-for-desktop">
  <div>
    <p class="eyebrow">Built for the desktop</p>
    <h2 id="built-for-desktop">One project, three operating systems.</h2>
    <p>Download current builds for Apple Silicon and Intel macOS, Windows amd64, and Linux amd64 from GitHub Releases.</p>
    <a href="https://github.com/yanbo92/pulsardesk/releases">See available downloads →</a>
  </div>
  <div>
    <p class="eyebrow">Open source</p>
    <h2>Inspect the tool you use to inspect your streams.</h2>
    <p>PulsarDesk is licensed under AGPL-3.0. Source, issues, release history, and contribution paths stay public on GitHub.</p>
    <a href="https://github.com/yanbo92/pulsardesk/blob/main/LICENSE">Read the license →</a>
  </div>
</section>

<section class="final-cta" aria-labelledby="download-heading">
  <p class="eyebrow">Ready when your topic is not</p>
  <h2 id="download-heading">Download PulsarDesk and start with the safe read path.</h2>
  <p>Early software, actively developed. Try it with your Pulsar environment and tell us where the workflow gets in your way.</p>
  <div class="hero-actions centered-actions">
    {{< hextra/hero-button text="Open GitHub Releases" link="https://github.com/yanbo92/pulsardesk/releases" >}}
    <a class="secondary-button" href="https://github.com/yanbo92/pulsardesk/issues">Feedback and issues</a>
  </div>
  <nav class="project-links" aria-label="Project links">
    <a href="https://github.com/yanbo92/pulsardesk">Source</a>
    <a href="https://github.com/yanbo92/pulsardesk/releases">Releases</a>
    <a href="https://github.com/yanbo92/pulsardesk/issues">Issues</a>
    <a href="https://github.com/yanbo92/pulsardesk/blob/main/LICENSE">AGPL-3.0</a>
  </nav>
</section>
