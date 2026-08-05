# Engineering-Tool Name Candidates

Date checked: 2026-08-05

This is a product-name collision screen, not a legal trademark clearance. Any
selected finalist still needs a deeper web and registered-mark check before
public release.

## Naming Direction

- Use a meaningful engineering-tool name.
- Do not include `Apache` or `Pulsar` in the product brand or identifiers.
- Prefer `Topic` as the domain word: it maps directly to the product's central
  messaging object, while `Broker` has financial ambiguity and `Stream` has
  strong video/live-streaming ambiguity.
- The name must remain credible for tenant, namespace, topic, subscription,
  schema, connector, message publish/consume, observe, and search workflows.

## Shortlist Reassessment

The initial `Topic*` shortlist is not ready to advance. Although the names are
meaningful engineering-tool brands, `Topic` is equally central to Kafka and does
not tell a prospective user that this product is specifically designed around
Apache Pulsar. The product's more differentiating concepts are:

- the `tenant -> namespace -> topic` resource hierarchy;
- Reader-based observation without creating a durable subscription;
- explicit subscription cursor, acknowledgement, and backlog workflows; and
- the Apache Pulsar broker/admin split.

These concepts can guide a second naming round, but none is individually a clean
product name. The other compliant route is a suggestive astronomical or signal
metaphor paired with a factual description such as `An independent desktop
client for Apache Pulsar.`

## Preliminary Shortlist

### 1. TopicConsole

Meaning: a central engineering console for inspecting and operating messaging
topics and their surrounding resources.

Strengths:

- Immediately reads as an operational developer tool.
- Broad enough for management, observation, publish/consume, and search.
- Straightforward identifier family: `TopicConsole`, `topicconsole`,
  `topicconsole.com`.

Trade-offs:

- More descriptive and therefore less distinctive than a coined brand.
- `Console` can suggest a web console or command-line tool even though this is a
  native desktop GUI.

Point-in-time checks:

- No exact-name GitHub repository found.
- Exact GitHub user/organization endpoint returned not found.
- Exact npm, PyPI, and RubyGems package endpoints returned not found.
- `topicconsole.com` returned not found from the `.com` RDAP service and had no
  DNS A record at check time.
- Preliminary exact-phrase web search did not surface a clearly conflicting
  software product.

### 2. TopicSmith

Meaning: an engineering tool for shaping, inspecting, and operating topics and
messages.

Strengths:

- More distinctive and ownable than `TopicConsole` while retaining tool meaning.
- Suggests hands-on engineering work rather than passive monitoring.
- Straightforward identifiers: `TopicSmith`, `topicsmith`, `topicsmith.com`.

Trade-offs:

- The meaning is less immediate for a first-time user.
- `Smith` can overemphasize creation or transformation relative to observation
  and administration.

Point-in-time checks:

- No exact-name GitHub repository found.
- Exact GitHub user/organization endpoint returned not found.
- Exact npm, PyPI, and RubyGems package endpoints returned not found.
- `topicsmith.com` returned not found from the `.com` RDAP service and had no DNS
  A record at check time.
- Preliminary exact-phrase web search did not surface a clearly conflicting
  software product.

### 3. TopicPort

Meaning: a single entry point into messaging topics and their operational data.

Strengths:

- Short, easy to pronounce, and visually compact.
- `Port` can suggest both an access point and a desktop tool that connects to
  remote systems.
- Straightforward identifiers: `TopicPort`, `topicport`, `topicport.com`.

Trade-offs:

- May be interpreted as a TCP/UDP port or as data migration/porting.
- Does not communicate management and inspection as directly as `Console`.

Point-in-time checks:

- No exact-name GitHub repository found.
- Exact GitHub user/organization endpoint returned not found.
- Exact npm, PyPI, and RubyGems package endpoints returned not found.
- `topicport.com` returned not found from the `.com` RDAP service and had no DNS
  A record at check time.
- Preliminary exact-phrase web search did not surface a clearly conflicting
  software product.

## Reserve Candidate

`TopicTerminal` passed the same preliminary exact-name and `.com` checks, but is
not shortlisted because `Terminal` strongly implies a command-line interface.

## Second Round: Pulsar-Distinctive Architecture

These names use concepts that are more prominent in Apache Pulsar workflows
than in Kafka workflows. They still cannot uniquely identify Apache Pulsar on
their own, and `namespace` in particular also has Kubernetes associations.

### NamespaceScope

- Signal: inspecting the `tenant -> namespace -> topic` hierarchy and the
  resources below it.
- Strength: strongest direct connection to a Pulsar-specific daily workflow.
- Weakness: sounds read-only and may be mistaken for a Kubernetes namespace
  inspection tool.
- Preliminary check: no exact GitHub repository, user/organization, npm, or
  PyPI match; `.com` RDAP returned not found.

### NamespaceDeck

- Signal: a desktop control surface for namespaces, topics, subscriptions, and
  messages.
- Strength: broad enough for both read and management workflows.
- Weakness: retains the Kubernetes ambiguity and is a relatively long brand.
- Preliminary check: no exact GitHub repository, user/organization, npm, or
  PyPI match; `.com` RDAP returned not found.

### BacklogScope

- Signal: subscription backlog and message inspection, both important Pulsar
  operator workflows.
- Strength: compact and strongly operational.
- Weakness: makes a multi-purpose client sound like a backlog monitoring tool.
- Preliminary check: no exact GitHub repository, user/organization, npm, or
  PyPI match; `.com` RDAP returned not found.

### ObserverDeck

- Signal: the product's Reader-based observer mode, which reads without creating
  a durable subscription.
- Strength: ties directly to a differentiating user-facing feature and still
  allows a control-surface interpretation.
- Weakness: can be mistaken for a generic observability dashboard and does not
  communicate tenants, namespaces, or administration.
- Preliminary check: no exact GitHub repository, user/organization, npm, or
  PyPI match; `.com` RDAP returned not found.

## Second Round: Astronomical or Signal Metaphor

These names evoke the physical object or behavior behind the word pulsar without
using the ASF trademark. They require the explicit descriptive line `An
independent desktop client for Apache Pulsar` to communicate product category.

### MagnetarConsole

- Signal: a magnetar is a highly magnetized neutron star; the relationship to a
  pulsar is real rather than decorative.
- Strength: distinctive brand plus an immediately recognizable engineering-tool
  suffix; broad enough for read and management workflows.
- Weakness: longer, and users unfamiliar with astronomy will not infer Apache
  Pulsar from the name alone.
- Preliminary check: no exact GitHub repository, user/organization, npm, or
  PyPI match; `.com` RDAP returned not found.

### MagnetarDeck

- Signal: the same neutron-star relationship, with `Deck` suggesting a compact
  desktop control surface.
- Strength: shorter and more brandable than `MagnetarConsole` while retaining
  an operational feel.
- Weakness: the product category is less obvious, and `Deck` may recall hardware
  control decks.
- Preliminary check: no exact GitHub repository, user/organization, npm, or
  PyPI match; `.com` RDAP returned not found.

### MagnetarScope

- Signal: inspecting a magnetar, indirectly evoking Pulsar message inspection.
- Strength: compact, distinctive, and naturally supports an independent visual
  identity.
- Weakness: `Scope` overemphasizes observation relative to producing messages
  and running admin operations.
- Preliminary check: no exact GitHub repository, user/organization, npm, or
  PyPI match; `.com` RDAP returned not found.

### StellarConsole

- Signal: a stellar engineering console with a broad astronomical association.
- Strength: clear tool meaning and room for an original visual identity.
- Weakness: much weaker connection to pulsars specifically and a more generic
  adjective.
- Preliminary check: no exact GitHub repository found through GitHub GraphQL;
  no npm or PyPI package found; `.com` RDAP returned not found. The exact GitHub
  user/organization check was deferred after the REST rate limit was reached.

### Weaker Metaphor Candidates

- `BeaconScope`: pulsars can be understood as cosmic beacons, but two exact
  GitHub repositories and a registered `.com` already exist.
- `OrbitConsole`: clear tool form but only loosely related to pulsars; an exact
  GitHub account exists and `.com` is registered.
- `SignalDeck`, `SignalScope`, `NovaScope`, and `AstroConsole`: substantial
  existing GitHub use or other obvious collisions.

## Candidates Rejected in the First Screen

- `TopicDeck`: existing GitHub repositories, npm package, and registered `.com`.
- `TopicLens`: many GitHub repositories and registered `.com`.
- `TopicPilot`: existing GitHub repositories and registered `.com`.
- `TopicScope`: existing GitHub repositories and registered `.com`.
- `TopicStation`: name used by an existing text-analysis product.
- `TopicHarbor`: existing media/content uses and registered `.com`.
- `TopicForge`, `TopicCraft`, `TopicBench`, `TopicControl`: existing exact or
  closely matching GitHub repository names.
- `BrokerDeck`: no exact repository collision, but an existing GitHub account,
  registered `.com`, and strong financial-broker ambiguity.
- `MessageHarbor`: broader than the product domain and reads more like message
  storage, archiving, or security software.

## Next Validation After Selection

For the selected finalist:

1. Run broader web searches for exact and confusingly similar names.
2. Check relevant registered-mark databases in primary release markets.
3. Recheck GitHub, major package registries, application stores, and domains.
4. Reserve the repository and web identifiers before announcing the rename.

## Final-Round Collision Check

Finalists selected on 2026-08-05: `TopicConsole`, `TopicDeck`, and `TopicDesk`.

### TopicConsole: advance

- No exact GitHub repository found through GitHub GraphQL.
- No exact GitHub user or organization was found when the endpoint was checked
  before the REST rate limit was reached.
- No exact npm, PyPI, RubyGems, official Docker image, US Mac App Store, or China
  Mac App Store match was found.
- `topicconsole.com` returned not found from the Verisign `.com` RDAP service and
  had no DNS record at check time.
- `topicconsole.vercel.app` returned HTTP 404 at check time. This indicates no
  live site at that URL, not a guarantee that the Vercel project slug can be
  reserved.
- Preliminary exact-phrase web searches did not surface a clearly conflicting
  software product.
- Remaining risk: the name is descriptive and therefore less distinctive. A
  registered-mark search through official databases is still required before
  public release; the USPTO interactive search site did not expose a usable
  unauthenticated query endpoint in this environment.

### TopicDeck: reject

- `PaulKinlan/topicdeck` is an unarchived GitHub repository for an npm module
  that aggregates RSS feeds; it was updated in 2025.
- `PaulKinlan/topicdeck.com` describes TopicDeck as a column-based topical news
  reader.
- The exact npm package `topicdeck` exists with 42 published versions.
- `topicdeck.com` has been registered since 2009, is renewed through 2027, and
  currently resolves through Google Domains nameservers. Its root page returned
  a 404 during the check, but the established code, package, and domain identity
  remain.
- This is an exact software-product collision and repeats the problem that
  triggered the current rename.

### TopicDesk: reject

- The GitHub user `topicdesk` identifies itself as `topicdesk.com` and links to
  the live website.
- The live website title is `topicdesk.com - Tools, Support and Consultancy for
  OS X and macOS Server` and exposes an established TopicDesk logo and brand.
- Its GitHub repository contains macOS Server mail utilities.
- `topicdesk.com` has been registered since 2005, is renewed through 2027, and
  currently resolves through Cloudflare.
- Although the existing product is not a messaging client, it is an exact name
  in the adjacent software-tool category and is not a safe replacement brand.

### Final-Round Recommendation

Advance only `TopicConsole`. Reject `TopicDeck` and `TopicDesk` because their
exact names already have established software or tooling identities.

### Decision

The user selected `TopicConsole` as the replacement product name on 2026-08-05.
The selection accepts the name's descriptive trade-off in exchange for clear
engineering-tool meaning, preliminary identifier availability, and an identity
independent of Apache Pulsar trademarks.

## Conditional Candidate: PulsarDeck

`PulsarDeck` was proposed after the independent-name final round. Its ordinary
name availability is stronger than `TopicDeck` or `TopicDesk`:

- No exact GitHub repository was returned by the connected GitHub repository
  search.
- No exact npm, PyPI, or RubyGems package was found for `pulsardeck` or
  `pulsar-deck`.
- No exact US or China App Store software match was found.
- `pulsardeck.com` returned not found from the Verisign `.com` RDAP service and
  no DNS records were found for the checked `.com`, `.dev`, `.io`, or `.app`
  names at check time.
- Preliminary exact-phrase web search did not surface a conflicting software
  product.

The blocker is ASF trademark policy, not ordinary name availability. The
official Apache Pulsar website identifies `Pulsar` and `Apache Pulsar` as ASF
trademarks or registered trademarks, and the ASF FAQ says third parties may not
use Apache project marks in the primary or secondary branding of software
products or services. Because `PulsarDeck` would be a standalone client for
Apache Pulsar, the shared software field increases the likelihood that users
would infer an official or approved relationship.

Treat `PulsarDeck` as conditional on written ASF guidance. Do not reserve it as
the implementation name or publish it based only on the absence of ordinary
name collisions.
