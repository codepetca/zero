# Zero privacy data inventory

Source snapshot:2026-10-25, base010ae629 plus this task's local policy UI.
Public notice: `website/app/privacy/page.tsx`; separate terms `/terms`. Old `/legal` redirects to Privacy.
This inventory verifies source behavior, not live provider settings or legal
compliance. No new collector, consent record or data store is added by the pages.

| Data / purpose | Storage and lifetime / control | Source |
| --- | --- | --- |
| Optional individual Pro billing | Stripe receives the numeric GitHub account ID as customer metadata and handles billing details. PostgreSQL keeps scoped customer and subscription IDs, access state, price, paid and access deadlines, and the latest checkout attempt and session identifiers. Cancellation does not delete records. No automatic retention deadline. Raw card details stay with Stripe. | `website/lib/zero-stripe-billing.mjs`, `website/sql/zero-stripe-subscriptions.sql` |
| GitHub numeric ID/login, user access token, CSRF; standalone or short-lived browser connection | Authenticated encrypted HttpOnly cookie, Secure on HTTPS. Maximum min(8h,token life) minus1minute. Sign-out clears cookie. | `website/lib/hub-github-auth.mjs` |
| Renewable browser GitHub connection | HttpOnly cookie with an opaque reference. Upstash holds the encrypted GitHub identity, access and refresh credentials, CSRF token, and WorkOS user and session identifiers for at most 180 days from sign-in. Access requires an active WorkOS session. The same browser can restore the connection within the original 180 days after sign-in verifies both account IDs. Sign-out clears the cookie and attempts to delete the record. If deletion fails, the original expiry still applies. | `website/lib/hub-github-auth.mjs`, `hub-github-grant-store.mjs`, `workos-github-binding.mjs` |
| Browser OAuth state/verifier | Encrypted flow cookie,10minutes; callback clears it. | `website/lib/hub-github-auth.mjs` |
| Desktop browser authorization and refresh | Broker processes codes/verifiers/access+refresh credentials; no credential DB. Flow10minutes, delivery2minutes; no-store responses. | `website/lib/desktop-github-auth.mjs` |
| Desktop account/connection/access+refresh tokens | VS Code SecretStorage; validity limits do not delete stored expired records. Desktop sign-out clears credential record. | `extension/src/github-app/credential-store.js`, `provider.js` |
| Desktop update reminders | The editor fetches the same public version list without an account, project or installed-version payload. It keeps the last check and reminder in local editor state. The Zero: Show Update Reminders setting controls the check. | `extension/src/update-reminder.js`, `website/app/updates/desktop.json/route.ts` |
| Recent desktop projects | Up to20paths/timestamps/optional repository URLs per numeric account in local editor state. No age-based expiry. Sign-out retains projects/history. | `extension/src/recent-projects.js` |
| Optional editor problem reports | Automatic collection starts after the student saves an enabled choice and respects the VS Code telemetry preference. First-time setup displays the public-reporting checkbox checked, with the option to clear it before continuing. The local setup marker stores no report or project data. Bounded technical versions, operation stages, stable codes, random retry IDs and structured breadcrumbs are queued locally and submitted to a separately configured public GitHub issue service. After public consent, automatic errors and explicit manual reports send without per-report confirmation; opted-out manual submission retains a one-off public confirmation. No free-text description is accepted. PostgreSQL coordinates receipts, grouping, rate budgets and uncertain delivery. GitHub holds public structured reports. Operator retention and deployed configuration require verification at activation. | `extension/src/problem-report-contract.js`, `problem-reporting.js`; `website/lib/problem-reports.mjs`; [operation and acceptance](PROBLEM-REPORTING.md) |
| Appearance preference | Browser localStorage `zero-learn-theme`; no coded expiry; user clears site data. | `website/app/learn/LearnTheme.jsx` |
| First homepage visit | Browser cookie `zero-hub-welcome-seen` records whether the headline has been shown. The value expires after one year and is not tied to an account. | `website/components/HubWorkspace.tsx`, `website/app/page.tsx` |
| Last documentation page | Browser localStorage `zero.docs.lastVisited` holds one tutorial or docs path and optional fragment, without query parameters; no coded expiry; user clears site data. | `website/components/DocsLocationTracker.jsx`, `website/lib/docs-resume.mjs` |
| ZeroHub app listings, when enabled | The desktop sends its GitHub access token to Zero for verification and a Pages publishing receipt. The listing database stores account and repository IDs, public links and project metadata, run identity, queue order and protection state. Apps outside public discovery retain their records for owner controls and safe publish retries. The listing table stores no access token. | `website/lib/hub-listings-http.mjs`, `website/sql/zerohub-listings.sql` |
| Aggregate Play activations | Browser sends only project ID, credentials omitted; server increments Upstash per-project Redis counter. No account/IP/visitor log in counter payload; no TTL. Hosting request metadata separate. | `website/lib/hub-metrics-client.mjs`, `hub-opens.mjs` |
| Library adoption summaries | Declared dependencies in public sharing snapshots; not private/unshared code or runtime surveillance. | `website/lib/hub-metrics.mjs`, `sharing/adoption.mjs` |
| Stars and operational diagnostics | GitHub user token authorizes read/write. Allowlisted stage/method/status/error reason/permission/quota logs; do not claim no logs. | `website/lib/hub-stars.mjs` |
| Public requests/releases/artifacts | Public GitHub issues, catalog source/contributor metadata, artifacts and Git history. Delisting is not erasure of history/distributed licensed copies. | `website/components/HubPrepare.tsx`, `extension/src/sharing/contracts.js`, `sharing/editor.js`, `website/lib/sharing-catalog.mjs` |
| Avatar / external destinations | Browser loads signed-in avatar from GitHub with no-referrer; Play/source/demo links go to external creators/GitHub/Pages. | `website/components/AccountMenu.tsx`, `HubProjectCard.tsx` |
| Public reachability status | Server checks GitHub/public Pages; process caches15m success/1m failure/catalog1m. | `website/lib/hub-project-status.mjs` |
| Local-only Jam preparation | Session-storage drafts/retry IDs; sandboxed preview. Production Jams pages/API remain hidden regardless of service credentials; no activation authorized. | `website/components/JamClient.tsx`, `JamPreparation.tsx`, `website/lib/jams-visibility.mjs`, `jams-runtime.mjs` |

Reporting-source addition, 2026-11-18. The endpoint and editor integration are
local source changes. This inventory does not establish a deployed collector,
configured public issue repository or telemetry-enabled student installations.
Maintainer AI triage uses OpenAI Codex to analyze only normalized fields from
already-public technical report issues, alongside maintained Zero source and
synthetic reproduction tests. It does not fetch student repositories, arbitrary
issue prose/comments or report database records. A private local SQLite ledger
stores technical context, source/evidence identities, outcomes and draft-PR
reservations; synthetic test logs remain private. No report-App or database
credential is supplied to this worker. Public draft PRs contain reviewed code
and a bounded technical explanation, not raw diagnostic logs. The local ledger
and public PRs have no automatic deletion policy. See [the workflow](AI-TRIAGE.md).

All reporting payloads reject source, filenames, paths, raw messages/stacks,
project URLs, student identities, credentials and free-text descriptions. The
server validates fixed fields and produces the public issue from that schema. Hosting infrastructure receives
normal connection metadata separately from the bounded report payload.

Current website source has no ad/session-replay/marketing analytics integration
identified by the source audit. This does not verify dashboard-injected analytics,
provider logging, external websites or future code. No privacy notice may infer
no tracking/no logs/no collection from the absence of a source SDK.

## Unknown deployment/operational facts

Provider logging fields/retention, active dashboard analytics, region placement,
backups/deletion, deployed Redis/artifact settings and private contractual
school/child arrangements have not been independently verified here. Vercel
hosting and optional Upstash integration are documented in website/README.md;
normal connection metadata and provider processing are disclosed without a
fabricated retention deadline. Do not promise universal deletion or Canadian-only
processing. Privacy contact is the owner-confirmed corporate info@codepet.ca.
Human request handling and legal/retention procedures need operational follow-up;
no automatic request/deletion or guardian-verification service is claimed.

A new purpose or collector requires updating this inventory/notice and obtaining
appropriate consent where required. Version2026-10-25 Terms use prospective
use-based agreement language after notice, but no explicit assent registry is
implemented. A page view or GitHub grant is not a recorded privacy-consent or
guardian-consent event. Relevant primary guidance: [OPC meaningful consent](https://www.priv.gc.ca/en/privacy-topics/collecting-personal-information/consent/gl_omc_201805/),
[OPC retention/accountability principles](https://www.priv.gc.ca/en/privacy-topics/privacy-laws-in-canada/the-personal-information-protection-and-electronic-documents-act-pipeda/pipeda-compliance-help/pipeda-compliance-and-training-tools/pipeda_sa_tool_200807/).
These support policy design, not a compliance certification.
