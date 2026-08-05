# Apache Trademark Requirements for the Rename

Date checked: 2026-08-05

This note summarizes the Apache Software Foundation's published trademark
policies as planning input. It is not legal advice.

## Official Sources

- ASF trademark FAQ:
  https://www.apache.org/foundation/marks/faq
- Apache Product Name Usage Guide:
  https://www.apache.org/foundation/marks/guide
- ASF formal trademark policy:
  https://www.apache.org/foundation/marks/
- ASF domain name branding policy:
  https://www.apache.org/foundation/marks/domains
- Apache Pulsar official website footer:
  https://pulsar.apache.org/

## Confirmed Rules

1. `Pulsar` and `Apache Pulsar` are ASF trademarks. The Apache Pulsar website
   explicitly identifies `Apache`, `Pulsar`, `Apache Pulsar`, and the Apache
   feather logo as ASF trademarks or registered trademarks.
2. The ASF FAQ says third parties may not use an Apache project or product name
   in the primary or secondary branding of a software product or service.
   Therefore a product brand that incorporates `Pulsar`, including a compound
   such as `PulsarDesk`, does not follow the published policy.
3. A disclaimer does not make an otherwise prohibited product name acceptable.
   Descriptive references remain allowed when they do not imply affiliation or
   endorsement and follow the name usage and attribution rules.
4. The first and prominent descriptive references should use the full form
   `Apache Pulsar`, not bare `Pulsar`. Website uses should link to
   https://pulsar.apache.org/ and provide an ASF trademark attribution.
5. Marketing and documentation must not imply that the renamed product is
   affiliated with, endorsed by, approved by, or the official client of the ASF
   or Apache Pulsar project.
6. Apache project logos may be used only to refer to the Apache project itself.
   They must be unmodified, visually separate from the third-party brand, and
   linked to the official project page where practicable. A confusingly similar
   derivative logo must not be applied to third-party software branding.
7. Domain names containing Apache marks generally require a confusion analysis
   and written permission. Bare marks cannot be used as second-level domains;
   other domains containing the mark must meet the domain policy and request
   permission from the relevant project and ASF trademarks contact.
8. The ASF permits a narrowly defined `Powered by Apache Project` form when all
   listed conditions are met. That is optional and is not needed for a plainly
   descriptive statement that the independent product is a client for Apache
   Pulsar.

## Impact on the Current Repository

- `PulsarDesk` should be replaced by a brand that contains neither `Apache` nor
  `Pulsar`.
- `pulsardesk.vercel.app` should be replaced by a domain or hosting subdomain
  based only on the new independent brand. Retaining a domain with `Pulsar`
  would require an ASF permission path and still would not solve the product-name
  restriction.
- `build/appicon.svg` says it is inspired by the official Apache Pulsar mark and
  embeds the mark's path in the application icon. The website logo embeds the
  same path. Both must be replaced by an independent visual identity rather than
  recolored or modified again.
- The current README non-affiliation statement is useful but incomplete as the
  full compliance mechanism. The renamed product should use a distinct name,
  identify itself factually as an independent desktop client for Apache Pulsar,
  link prominent `Apache Pulsar` references to the official project, attribute
  the ASF marks, and retain a clear non-affiliation statement.

## Recommended Naming Boundary

- Product name and logo: wholly independent brand.
- Product description: `An independent desktop client for Apache Pulsar.`
- Do not use `Apache Pulsar` as part of the product name, repository slug,
  executable, package/module identifier, app data directory, domain, or branded
  logo lockup.
- Prefer plain descriptive text over a `Powered by` badge unless there is a
  concrete reason to adopt and verify every condition of that program.

## Why Many GitHub Repositories Still Contain `pulsar`

Repository search results are not all equivalent to a third-party standalone
product brand:

1. Many prominent results are ASF-owned official products or components, such
   as `apache/pulsar`, `apache/pulsar-manager`, `apache/pulsar-client-go`, and
   `apache/pulsar-helm-chart`. The product-name restriction does not apply to the
   trademark owner's own branding.
2. Some third-party results are client libraries, framework integrations,
   connectors, charts, examples, or forks whose repository/package names
   describe compatibility, such as `streamnative/pulsar-rs` and
   `spring-projects/spring-pulsar`. This is closer to nominative description than
   a separately branded desktop software product, although repository existence
   alone does not prove ASF review or permission.
3. Many results use the ordinary astronomical word `pulsar` for software
   unrelated to Apache Pulsar, including editors, security tools, media tools,
   and scientific projects. Trademark risk depends on product category and
   likely confusion, so unrelated uses are not useful precedent for a messaging
   client.
4. Some repositories may simply be informal, old, unreviewed, or noncompliant.
   Open source status and public GitHub availability do not grant trademark
   permission or establish an ASF-approved precedent.

`PulsarDesk` is at the high-risk end of this spectrum: it is a polished,
standalone desktop product in the same software field; `Pulsar` is part of its
primary brand, release names, domain identity, and derived application logo.
The separate existing `PulsarDesk` organization/product collision remains even
if ASF permission were possible.

If a `Pulsar*` product brand is strongly preferred, the reliable next step is to
ask the ASF Brand Management contact and Apache Pulsar PMC for written guidance
on one concrete proposed name. The published FAQ should be treated as `not
permitted unless ASF explicitly says otherwise`, not as a conclusion that other
GitHub repositories provide implicit permission.

## Public Enforcement Evidence

No public trademark/rename issue was found in the checked Apache Pulsar,
Pulsar Manager, Pulsar website, `PulsarDesktopManager`, `pulsar-rs`, or
`spring-pulsar` repositories. This is evidence only about public GitHub history;
ASF trademark communication may occur through private PMC and Brand Management
email and never appear in the third-party repository.

A close Apache Kafka precedent is public:

- Yahoo's product was named `Kafka Manager` for roughly five years.
- In `yahoo/CMAK` issue 713, the Apache Kafka PMC wrote that external parties
  may not use Apache marks in product names without special permission, called
  `Kafka Manager` a misuse of the Apache trademark, and requested a rename.
- The maintainers proposed `CMAK`, meaning `Cluster Manager for Apache Kafka`,
  then renamed the project. The repository README states that CMAK was renamed
  because of issue 713.
- Public issue: https://github.com/yahoo/CMAK/issues/713

This precedent is strongly analogous to a standalone Apache Pulsar management
client. It also demonstrates that a project can remain public and useful for
years before the relevant PMC notices and requests a rename. The continued
existence of other `Pulsar*` repositories is therefore not reliable evidence of
permission or low future rename risk.
