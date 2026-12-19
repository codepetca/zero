# Zero Jams private read indexes — 2026-12-19

Local code at `653df00da` on `codex/jam-read-models`. The [rollout instructions](../jams/README.md#neon-registry-reads)
cover migration, rebuilding, compatibility and rollback. No production writes,
migration, publication or plan changes were part of this verification.

- Devq 3008 ran `npm run test:jams` with disposable PostgreSQL 14 and 18,
  enabling all optional fixtures. All 814 tests passed with zero skips.
  This included role and RLS checks, actual registry transactions, HTTP
  integration, missing and forged indexes, changed epochs, time boundaries,
  a restricted pilot and the PG18 provisioner grant and revocation.
- A read-only comparison on the 11-event registry measured 181,114 bytes
  of PostgreSQL JSON text. In-memory signed payloads measured 88 bytes
  for admission, 1,003 for visibility, 6,135 for the public directory and
  7,095 for the signed-in directory. Public and synthetic signed-in results,
  held repositories and deleted Jam IDs agreed with full discovery. These
  figures exclude wire overhead, permissions queries and warm cache hits.
  They do not measure a monthly saving. No live rows were saved.
- Independent reviews of `53eaeef47..fe39764d5` used GPT-6.3 Astra high
  (model_integrity/1, three accepted findings) and GPT-6.1 Terra high
  (model_compat/1, clean). Astra high (model_integrity/2) cleared the
  corrections through `653df00da` including scoped owner access, epoch on
  miss, custom limits, compressed indexes and admission proof. Three launches
  across one initial and one targeted wave, one correction batch, about four
  minutes elapsed. Per-turn usage and effective model settings unavailable.
  Reviewers did not verify a live rollout.

# Individual Pro billing verification — 2026-12-16

Local branch `codex/stripe-subscriptions` merged `origin/main` at `2d469f883`
without conflicts in `edcb2aa6c`. [Policy and rollout](ENTITLEMENTS.md) covers
US$36 each year, fixed seven-day renewal grace, and independent complimentary
grants. No school billing, live credentials, deployment or release changes.

- Two GPT-6.1 Terra workers at high reasoning handled the billing UI and
  disposable PostgreSQL tests. Integration tightened return routing, invoice
  term matching, UI identity checks and expiry assertions. The coordinator
  corrected one test to enforce a blocked ambiguous retry after a price change.
- Independent GPT-6.1 Sol (high, authority) and Terra (high, compatibility)
  source reviews of `2d469f883..6c6f2c53b` found no blockers. Terra rechecked
  the account UI and framing delta through `8e1ab3f53` with no blockers.
  Requested configurations recorded. Effective model and worker usage unknown.
  Local work ran approximately 13:22–13:38 UTC, including coordination and
  verification.
- Website typecheck passed and 123 focused tests passed with no skips. Disposable PostgreSQL covered
  entitlement and listing transactions, signed synthetic events, replay,
  grace expiry, recovery and independent manual grants. Other coverage included
  WorkOS sessions, GitHub return paths, jam authority, admin and privacy pages.
  Reused matching local dependencies and the lockfile-verified Stripe SDK
  while the fresh install was queued. No full production build or remote CI.
- Chrome exercised the local Next account page with simulated authentication
  and billing responses, including disabled billing, a checkout error, grace
  at 375px, refresh, renewal recovery, cancellation, overdue and pending states.
  Verified framing denial and generic 503 responses on all five unconfigured
  routes. No real customer or public webhook was used.
- Follow-up on revision `0d8b8b181` used a local test copy, isolated PostgreSQL,
  a staging GitHub App and a real WorkOS staging account. Enabled GitHub OAuth
  token return in staging and confirmed the app and token owner matched.
  The in-app browser completed Stripe sandbox checkout for US$36 annually
  after Chrome returned HTTP 431 on localhost. Two signed webhook responses
  succeeded. Pro granted ten listings and jam hosting without manual grants.
  After portal cancellation, the webhook set the nonrenewing state before
  browser reconciliation. Access continued through the paid date, which
  matched the account page. Removed temporary diagnostics and closed the relay.
- All 31 focused billing, policy, UI and entitlement tests passed. The renewal
  failure and recovery checks used fixtures. Live pricing, portal settings,
  retries, database migration and production activation remain separate steps.

- Restricted key follow-up on [PR 515](https://github.com/codepetca/zero/pull/515)
  at `5d80bb530` passed all 32 focused tests. GPT-6.1 Sol (high) reviewed
  authority checks and GPT-6.1 Terra (medium) reviewed compatibility for
  `779929e47..5d80bb530`. Both static reviews found no blockers. Live key
  permissions still require verification. Effective model and usage unknown.

# Jam submission and publishing recovery — 2026-12-10

The student editor submits the verified build before offering any browser
action. The confirmed result offers the Jam receipt and, when the accepted
build still matches the saved publication, the game. Both actions are scoped
to the displayed project and submitted version.

The focused publisher and sidebar fixtures cover browser-independent
submission, stale publication buttons, the standalone browser action, and
recovery from an interrupted upload, incomplete cleanup or a tracked run.
The editor, Jam service and sidebar suites passed 183 tests with one
case-sensitive filesystem skip. All three interrupted-upload cases passed
with the Git publisher fixture. Astra High reviewed both changes and
verified the follow-up corrections.

Browser tools matched `origin/main` and the reviewed baseline. DevQ 1871
built and played the pinned Zero 0.5.91 Coin Game in Chrome after its existing
tool update requirement. The changed Jam ordering was exercised with fixtures.

# One review for student publishing — 2026-12-10

The editor now shows the name, cover, public destination and applicable
consequences in one Publish details screen. Jam submission, replacement,
rules and eligibility appear in the same review. Existing publishing-file
upgrades and GitHub permission grants retain their own decisions. A changed
source, account, Pages destination or Jam route stops the approved operation.

The sidebar offers the relevant permission, deployment, failed-run, setup
retry or Jam submission action. A deployment check uses the saved run. A
submission retry uses the same repository ID and saved operation. Pages
availability and Jam acceptance are shown separately. The read-only path
for verified unchanged builds still works for ordinary, Jam and Pages-only
destinations.

The production form ran in a browser fixture with simulated services.
Keyboard confirmation of an ordinary publish and keyboard cancellation of
Jam publishing passed. The in-memory editor-host fixture also completed an
ordinary publish and a Jam submission through one combined review each.
The focused local suites passed 226 tests at `8b23f5379`, with one skip
requiring a case-sensitive filesystem. The Git publisher and upload suite
passed 130 tests, including fresh and interrupted setup with a local Git remote.
DevQ 1869 passed the repository check and 501 web tests with one skip. The
final focused run covers the later cached-review fixes.

The browser tools match both the baseline and the released 0.5.103 VSIX.
DevQ 1870 used the pinned 0.5.91 Coin Game. It confirmed the existing explicit
browser-tool update requirement, then built and played the updated copy in
Chrome. The editor change adds no browser-tool update requirement of its own.

Independent Astra High consent and Sol High compatibility reviews covered the
source through the corrections at `8b23f5379`. Hosted GitHub first publish,
a real Jam receipt and school-managed Windows acceptance remain pending.

# First publish syncs the generated workflow — 2026-12-10

The 0.5.103 live pilot reached publishing setup and left five generated files
untracked. The ordinary editor upload path requested a commit message for
setup. The pilot did not establish whether the prompt appeared. This patch
uses the destination approval to start the guarded upload with a generated
commit message and verifies the staged paths, modes and bytes. The editor
deploys the exact commit confirmed by the upload.

The real-Git tests used a disposable local remote and GitHub API fixtures.
**Publish & open app** created and synced one setup commit and opened the
matching deployment for both a clean project and a complete unchanged
untracked kit. Cases with edited, partial, ignored or staged files, unrelated
changes, a changed remote or an existing Pages site retained review controls.
The Git attribute test transformed the staged workflow and verified that
Zero stopped before commit or upload.

DevQ 1861 ran the older Coin Game browser journey with the final runtime,
the production Git upload operation, a local bare remote and GitHub API
fixtures. Both fresh setup and interrupted setup passed from one Publish
action without a separate Commit or Sync. Chrome played the staged output
and verified L, Right Arrow and Restart. All 72 editor upload and
authorization tests passed.

The review used GPT-6.2 Astra High for security and GPT-6.2 Sol High for
compatibility on the patch based on `1c4c1c8a5`. The final changes disclose
the setup upload in Jam consent and recheck remote main and Pages against
the verified staged plan. Zero keeps its existing non-force Git push.
A concurrent remote reset after the final read remains a Git race.
All five generated publishing files and the browser tools match the
released 0.5.103 VSIX. The repository check and 493 web tests passed in DevQ
1860. One test requires a case-sensitive filesystem and was skipped on this
Mac. Hosted GitHub and native Windows acceptance for the patch remain pending.

# Ordinary game keys in browser exports — 2026-12-09

The contract shipped in Mac 0.5.99 and kit 0.5.101 rejected `KeyCode.L` during
browser attribution. The same checker accepted `KeyCode.R`. This change groups
81 exact JavaFX key constants in the browser contract. The saved builder inventory
changes only the contract and generated `builder.json`.

DevQ job 1825 compiled the helpers and Zero UI fixtures with pinned WebFX.
Job 1829 reran the final Chrome checks with 86 press, hold and release cases,
covering the 81 constants, four physical aliases and L with Shift held. The
checks also verified focus traversal, text entry, and clearing input on blur.
WebKit job 1828 verified L, 4, numpad 3, semicolon, Left arrow, Tab, Shift+Tab,
and typing in a focused control. The web test suite in job 1830 passed 480 tests.
The case-sensitive filesystem test was skipped on this Mac. Twelve
fixture-selection tests and twenty-five API and documentation tests passed.
Local `/docs` rendered the expanded support and the L and Shift examples.

Job 1831 put Java bindings for L and 4 in a copy of the Zero 0.5.91 Coin Game
before opening it with the candidate tools. The original tools produced an
update-required result. After the project tool updater ran, the same Java
source built with WebFX, and each key collected a coin in Chrome. Both project
copies retained the exact Java source throughout the update and replay. The
standard older Coin Game check in job 1832 also passed with the Right arrow
and restart after the tool update.

The release build retains the exact previously published compatibility
contract in the tutorial scaffold overlay. All four tutorial digests still
match their published templates, and the installed browser builder includes
the expanded key set.

Independent review requested GPT-6.2 Astra at high effort on the patch based on
`ea6188952`. The final review accepted corrections to the action-key test
boundary, the blur precondition and the keyboard documentation. Testing used
local fixtures. The change is pending a release.

# Compact Game Jam calendar in the main card — 2026-12-03

Chrome and WebKit exercised the local Game Jam detail route with fixture data.
Both confirmed the 1440px desktop layout, 320px reflow, and tap at 390px, in
the website's light and dark appearances. The checks covered a three-day Jam,
the December–January split, an intervening month without milestones, the clock
icon, multiple milestones on one date, Toronto midnight and time formatting,
today outside the visible months, arrow-key navigation, and Escape dismissal.
The fixture also verified that a configured late cutoff stays available under
Theme and rules while the calendar omits it.

DevQ job 1632 passed type checking. The website suite passed 977 tests with
four skips at concurrency six in job 1635. Job 1636 passed the production
website build and its TypeScript phase. The build reported file-tracing warnings
from the unchanged macOS updater.

# Game Jam organizer controls in the card — 2026-12-03

Chrome verified the organizer card at 1200, 390 and 320 CSS pixels. WebKit
verified 390 and 320 pixels. Browser fixtures covered the owner, maintainer
and signed-out visitor. The Edit and Play Jams links shared the same desktop
row. Enter on Edit opened the organizer page, and mobile widths fit the
viewport in light and dark appearance.

DevQ job 1623 passed website typecheck, the production build and 99 focused
tests. The tests include count visibility and independent organizer access
before gallery reveal or during a gallery failure.

Chrome verified the solid Edit fill across all six jam themes. WebKit verified
the violet card at 320 CSS pixels. White text meets at least 5.19:1 contrast
against the fill across the six palettes. The website production build passed
in DevQ job 1624.

# Direct ZeroHub game launch — 2026-12-03

Chrome reproduced the ZeroHub loading document from a live Browse Projects
card and a live Game Jam card. The same cards opened their GitHub Pages games
through the local redirect handler with fixture authority and a 1.8-second
availability delay. Both responses were empty HTTP 302 redirects and both
games rendered their canvases. A separate same-origin anchor check reached the
counter callback in Chrome and WebKit. The browser checks used fixture counts.

At 320 CSS pixels in WebKit, the local Next.js recovery page fit the viewport,
showed the Jam return link and retried the same reference with Enter. The retry
target met the website's 44 px default. Focused tests covered published and
maintained Play, Game Jam Play and source, invalid and hidden requests, and
counter scheduling failure. The browser tools matched the reviewed baseline
and `origin/main`.

DevQ job 1618 passed website typecheck, the production build, the function
bundle audit and traced runtime checks. The website suite passed 975 tests
with four skips. The final assertion-only review delta also passed all 40
focused tests.

After the same-tab follow-up, Chrome opened fixture-backed games from Browse
Projects by click and from Jams by Enter. Both used one browser tab and Back
returned to the respective gallery. The new-tab modifier opened a separate
Play request, leaving the gallery in its original tab. Focused tests also
covered the existing new-tab behavior of exact release links. Website
typecheck passed. DevQ job 1621 passed the production build and 976 website
tests with four skips using four test workers. An earlier suite run hit a
Jam Pages binding timeout assertion in unchanged code. Its full test file
passed in isolation and in the retry.

# ZeroHub homepage and downloads — 2026-12-03

[PR #478](https://github.com/codepetca/zero/pull/478) moves the existing
gallery to the homepage and gives Mac, Windows and Windows Portable one
downloads page. The signed-out desktop and mobile browser checks covered
the headline link, navigation, legacy download bookmarks and portable setup.
DevQ job 1613 passed website typecheck, the production build, the function
bundle audit and the traced runtime check.

Independent Astra High review covered the source through `639955444` and
cleared the fixes through `534083d5d`. The reviewer verified one welcome
animation across Back and keyboard navigation, no animation with reduced
motion, visible focus after Next page, and preservation of the selected
Hub view in the sign-in link. The browser checks used local catalog and
signed-out session fixtures.

# Game Jam gallery and Play availability — 2026-12-02

Game Jam tests covered 0, 29, 30, 31, 60, 61, and 200 eligible cards, release
and withdrawal boundaries, old API cursors, and no provider calls for the
database card projection. The local website and a disposable PostgreSQL
registry showed 30 and 6 cards from a 36-entry jam. Paging moved keyboard
focus to the gallery heading. On both Jam and Published Projects cards,
the main Play overlay was hidden at rest and visible on keyboard focus.

Local browser Play opened a guarded retry page for missing Jam and listing
fixtures. A reload kept each card visible with its saved retry state.
Provider fixtures and the disposable health database verified that a fresh
successful check saved recovery for both publications. PostgreSQL tests
covered concurrent claims and reversed completion of a successful check and
a later inconclusive one. The shared browser tools comparison matched
`origin/main` and the reviewed baseline.

DevQ job 1551 passed website typecheck, 971 website tests (four skips), and
the Next.js production build. The optional health-store PostgreSQL test ran
separately and passed. The build reported four file-tracing warnings in the
existing updater and Jam template code.

The browser run used local desktop IAB and fixture GitHub responses. Live
Neon/provider latency, physical touch, production configuration, and the
hosted scheduler remain unverified.

# Game Jam late submissions — 2026-12-01

Local organizer and editor fixtures exercised setting the late date after
gallery reveal, submitting from a linked project, and rejecting a new build at
the cutoff. The earlier publish receipt still recovered. Clearing the date
preserved both entries and resumed winner selection. Both Postgres selector
fixtures carried the rollout flag to the service and persisted a late date.
The focused suite passed 267 tests with one skip, and two dedicated selector
regressions passed separately.
The broader Jam and publishing suites, website typecheck, and repository check
passed through DevQ jobs 1512 and 1513. Saved browser tools matched the reviewed
baseline and `origin/main`. The pinned 0.5.91 Coin Game built and played in
Chrome with its original saved browser tools. Participation and publish
admission used local fixture providers.

# Game Jam submission reports — 2026-12-01

The disposable cross-system test accepted repo A, started its analysis,
accepted repo B as a replacement, and then completed both reports. Each saved
result kept its own repository and commit. A remained reopenable with its
original feedback. The same workspace's bound and unbound API read keys
could not read either Jam report. The test used synthetic GitHub responses.

Focused tests on the current Organizer tools surface also covered organizer
and maintainer access, distinct historical revisions, reopening after
cancellation, and the active project name after a rename. Credential setup
and an authenticated live organizer run are separate rollout steps.

# Project display names — 2026-12-01

56 focused Jam and editor tests passed, including desktop authentication,
stale name edits, lost-response settlement, republishing, older writer
compatibility, and verified gallery and winner bindings. The native menu
test uses the editor command with a stubbed VS Code host.

22 listing and client tests passed using a disposable PostgreSQL instance.
The additive migration preserved an existing listing's fallback title.
Concurrent edits from the same baseline accepted one title, and later
publishes preserved the saved display name. Local Chrome exercised the real
My Projects page with fixture responses at 390 px. It verified editing,
keyboard focus, cancellation, stale refresh, and explicit replacement after
another action refreshed the listing. Website typecheck and browser-tool
comparison passed. The local change requires the listings migration before
the website rollout.

# Game Jam visitor and organizer views — 2026-12-01

Local Chrome exercised the built Next.js pages with fixture data. The released
visitor gallery opened a sample game in a new tab, and the title opened the
details. The mobile check covered adjacent closing and checkpoint timers,
receipt display after acceptance, and organizer navigation and access denial.

All 152 focused tests and website typechecking passed. Coverage includes
schedule ordering and optional checkpoint edits, accepted
publish history and retries, signed organizer authorization, calendar clock
boundaries, and exposed or withheld entry states. The desktop join and publish
tests exercise the existing handoff and submission contract. Browser tools
matched the reviewed baseline and `origin/main`. Live GitHub Pages and native
editor publishing were outside this run. The implementation is local.

# Repeat-preview fallback — 2026-12-01

Disposable local Git histories exercised the optional Vercel ignore command from
the website root. A repeat update limited to the three reviewed GitHub workflows
returned the skip status. The command requested builds for a first deployment,
a duplicate SHA, an explicitly requested preview, divergent and shallow history,
a missing or mismatched branch ref, a fork, a merge, a mixed edit, a rename,
a site edit followed by a revert, and installer and teaching inputs.
The CLI evaluated a symlinked entrypoint and built when that path changed.
The documented dashboard command bypassed repository code for production,
custom environments, other branches, and missing or mismatched Git metadata.
Provider Git checkout metadata,
GitHub check conclusions, alias behavior, manual redeploy, and billed build
CPU still require the [hosted canary](../website/README.md#repeat-preview-canary).

# Sync problem reporting — 2026-11-30

The registered sidebar Sync and saved-commit Sync commands were exercised with
the real opted-in reporter and a fake report endpoint. An injected internal
error in each command sent the existing `sync` / `git` report with an internal
type-error code and with no raw message, repository URL, or local path. Both
cases failed on the unpatched source. Tests also exercised the real Git helpers
through destination checks, push confirmation, and incoming branch updates,
preserving only the approved diagnostic code across error sanitization. A
handled network failure and a Source Control handoff preserved Sync context for
**Report a problem**. No
production reports were sent. The reported student failure remains unreproduced.

# Game Jam Neon connection timeout — 2026-11-30

The desktop destination regression simulated a 3.5-second Neon acquisition.
The previous selector returned HTTP 503. The candidate returned the linked Jam
with submissions open using both the legacy and current desktop queries.
The fixture uses a test pool and a simulated clock.

Focused Game Jam, authority, Hub listings and editor publishing checks passed
208 tests with two skips for filesystem behavior and opt-in Postgres. The
repository check and browser-tool comparisons against the reviewed baseline
and `origin/main` passed. Live Neon timing and publishing from a previously
shipped editor remain unverified.

# ZeroHub listing credential recovery — 2026-11-30

Focused editor authentication, publishing, Game Jam and website suites passed
276 tests with two skips. The separately exercised listing suite passed all
17 tests against a disposable Postgres instance. Website typecheck and root
`npm run check` passed. Browser tools matched the reviewed baseline,
`origin/main`, and the shipped Zero 0.5.93 VSIX.

The tests exercise renewal of an unexpired token after a confirmed rejection,
the exact same Pages receipt on retry, account changes, cancellation, and a
queued sign-out between credential capture and sending the request. The
provider-error test distinguishes invalid tokens from GitHub App authentication
and throttling responses. Production accepted both newly issued and renewed
credentials. The Pages proof used the maintainer's live fixture and an in-memory
test store. Classroom accounts and Windows remain unverified. This change is local.

# Game Jam sign-in progress — 2026-11-30

The registered Game Jam link and Start Page sign-in command were exercised on
macOS with a stubbed editor and the real loopback listener. A new profile, a
legacy Zero account and a saved GitHub identity all reached the browser
handoff. Start Page cancellation closed the listener and kept the linked jam
open for retry. The original notification could cancel the retried attempt.
A page refresh could neither discard cancellation of the current attempt nor
allow an old attempt to cancel a new one.

The production Start Page renderer in the Zero Dev Chromium preview showed
the waiting message, accepted **Cancel sign-in**, and re-enabled **Connect to
GitHub** at 320 px with simulated sign-in state. All 215 focused extension
tests and `npm run check` passed. The full `npm test` suite passed 2,844 tests
with 155 skips after removing inherited Git configuration overrides from the
test process.

For the 0.5.94 candidate, regression tests dispatch a click after the jam list
changes, reject a replay after account eligibility changes, and cancel from a
replacement Start Page before retrying. The registered command also shows
its preflight status during a delayed SecretStorage read, then makes Cancel
available once the browser handoff starts. All 217 focused tests passed.
Live sign-in with an existing GitHub account on the student's device needs
separate verification.

# Catalog refresh Blob verification — 2026-11-29

The publisher adapter fixture counted two metadata checks and two delivery
GETs for an unchanged catalog before the fix. The same refresh now uses one
metadata check and one GET. A new snapshot still gets a final verification
before the registry pointer advances. A corrupt snapshot fails verification,
and a missing snapshot is recreated and verified.

These counts come from the fixture SDK and delivery transport. Live usage
depends on the active publisher revision and the number of unchanged runs.

# Automatic repair on browser actions — 2026-11-28

On macOS, the registered Export for Web command repaired a disposable Zero
0.5.91 Coin Game from the published starter after its saved builder README
was removed. In a stubbed VS Code host the command ran once, saved the prior
incomplete folder, restored the installed tools and completed a real WebFX
build. Chrome 158 collected a coin and restarted the game (score 0 → 1 → 0).

All 33 command integration tests passed. They exercise absent and partial
tools through Run in Browser, Export, Publish, Publish & Open, and the Jam
destination with simulated GitHub and Jam services. Separate tests cover
cancellation and publication consent. All 25 builder upgrade and recovery
tests passed. The candidate's saved browser tool files match the reviewed
baseline and the shipped 0.5.92 VSIX. Windows and live publication were
outside this local verification.

The full macOS suite passed 2,839 tests with 155 skips and zero failures.
The [hosted Windows command log](https://github.com/codepetca/zero/actions/runs/46164885106/job/141040168235)
also recorded both Jam cases passing. Each restored the expected tools and
reached Jam confirmation once without a Repair click. Two separate fixture
teardowns then encountered locked temporary folders. The test now disposes
the extension before removing the project and retries transient Windows locks.

Independent Terra medium review of `011ddb4e9` found the command paths and
publication confirmations intact. Sol high filesystem review identified a
rollback race with a concurrent file edit. The follow-up review of
`51d58f4a8` verified the fix and its regression test. Interrupted installations
are retained intact in an ignored recovery folder.

# Older project build and play in CI — 2026-11-28

The macOS run used the checksum-pinned Zero 0.5.91 starter, the shipped Coin
Game sources, and candidate editor build service at `392b7c96c`. Chrome held
Right until the score changed from 0 to 1 and clicked Restart to return to 0.

| Local run | Original tools | Second copy |
| --- | --- | --- |
| Branch candidate | WebFX build and Chrome play passed | Update unnecessary |
| Temporary candidate with different browser-builder README bytes and a matching regenerated manifest | Editor required a tool update before compilation | Real updater, WebFX build and Chrome play passed |

Both runs checked the original saved-tool hash. The fixture and changed test
bundle were disposable. All 33 focused CI and project-builder contract checks
passed, as did actionlint for the browser workflow. An independent GPT-6.1
Terra medium review of the implementation found no actionable issues.
Hosted Linux CI, physical Windows and live publishing were outside these runs.

# Browser tool development check — 2026-11-28

The source assembler produced the same 65 project-builder paths and bytes as the
installed Zero 0.5.92 VSIX on macOS. The dedicated CI test exercises unchanged,
added, removed and edited files, a missing change rationale, an intentional
baseline update, and comparison against a packaged extension. The nine saved
builder contract tests passed. The change affects development tooling only.
Hosted CI and student publishing were outside this local verification.

An independent GPT-6.1 Terra medium review of `fb8668083` requested regression
coverage for the comparison command. The added fixture runs in both the PR
CI contract step and the normal extension test suite.

# Sidebar during sign-in — 2026-11-27

In isolated Mac VS Code 1.148.0 profiles, both shipped extensions left an
open Zero project in standard Explorer during sign-in. The behavior also
reproduced after installing 0.5.91 over 0.5.90 in the same editor profile.
On shipped 0.5.91,
**View: Open View** → **Zero 0.5.91** reopened Project and Files while the
browser sign-in notification was pending. The local patch on the extracted
0.5.91 extension showed Project and Files before sign-in, while waiting for
the browser, and after cancellation.

The 136 focused onboarding, sidebar, Start Page, WorkOS and GitHub browser
tests and `node scripts/check.mjs` passed. The full `npm test` suite passed
2,815 tests with 155 skips and zero failures. The new test exercises sidebar
navigation and the native Run guard while first-use sign-in is pending. It
failed against the previous source because the sidebar was never revealed.
The packaged 0.5.92 VSIX showed Project and Files before sign-in, during the
browser wait and after cancellation in an isolated Mac editor. The
[0.5.92 hosted Windows run](https://github.com/codepetca/zero/actions/runs/46046954607)
verified Project, Files and Run at all three stages with the provisioned
editor and exact candidate extension source. A separately test-signed copy
of the Store candidate passed installation, first run and cleanup. The
editor trials stopped before completing GitHub sign-in. Physical and
school-managed Windows devices were outside the trial.

# ZeroHub Java library packages — 2026-11-25

New original current-core extractions use `zero.lib`. The contract tests verify
that old `zero.contrib` releases keep their IDs, Maven coordinates and artifact
paths. A managed publication test rejects a package change on the same minor
line and records the correction. The v2 catalog passed a mixed-release fixture
with the exact Zero 0.5.87 decoder. The v3 catalog includes both packages.

The four published tutorial scaffold inventories still match their verified
hashes. Lesson 11 keeps its practice package for the existing saved builder.
The disposable pilot author project re-extracted Collision Helper 0.2.0 with
`zero.lib.r1471779330.collision_helper`, passed all three checks and compiled
under JDK 17. The local withdrawal tests verify exact-key authorization and
preserve accepted artifact bytes.

[PR #421](https://github.com/codepetca/zero/pull/421) passed all 13 exact-head
checks before deployment. The [withdrawal run](https://github.com/codepetca/zero/actions/runs/45661227349)
removed 0.1.0 from browse results and preserved all three verified artifacts.
The [hosted checker](https://github.com/codepetca/zero/actions/runs/45662300206)
accepted [issue #422](https://github.com/codepetca/zero/issues/422). The
[delivery recovery](https://github.com/codepetca/zero/actions/runs/45664685586)
made 0.2.0 available using the accepted bytes. The exact release appeared in
ZeroHub, and the v2 catalog excluded the new package. The updated editor
command, driven with automated prompts, added all three verified artifacts
to a second project. JDK 17 collision assertions passed. The saved WebFX
export validated, and Chrome displayed the expected message.

# ZeroHub library request status — 2026-11-25

The regression reproduced the `library-closed` result for a queued library on
base `b9f22e42e`. With the fix, game and library request tests verify the queued,
retrying, paused, failed and cancelled results and their messages. All 76 focused
website sharing, request deadline and Jam route tests passed. GPT-6.2 Astra was
requested at high reasoning for the independent review of the status and test
diff. It found no actionable issues and independently passed all 23 request
tests. Verification was local.

# Current-format ZeroHub library verification — 2026-11-24

GPT-6.2 Astra at high reasoning reviewed the existing checker and publication
path before implementation. Independent changed-source security and compatibility
reviews used Astra High and GPT-6.1 Sol High. Follow-up reviews verified strict
MIT text, worker-side JAR inspection and mixed-catalog isolation fixes.

A disposable current-core project extracted an original MIT-licensed Hit Test
helper, passed local Check and committed its exact source. The Share editor
command produced the prefilled form. The Linux ARM64 Docker checker ran all six
stages against the reviewed Zero core JAR. The managed evidence verifier and
publisher wrote a schema 2 release to a disposable registry and artifact store.
GitHub issue and Actions responses were fixtures. A second project verified
and saved the published dependency and used it in Maven and in a real WebFX
build. Chrome rendered the expected result. A separate Docker test exercised a
widget returning `zero.ui.Element` on the JavaFX thread. All 22 checker and
end-to-end tests passed with JDK 17 and the exact Linux ARM64 image.

Production policy promotion, real GitHub Actions provenance and public catalog
delivery remain pending the authorized rollout. No new editor installer is part
of this local proof. See [sharing operations](SHARING-OPERATIONS.md#current-format-rollout).

# Zero 0.5.86 release verification — 2026-11-24

Source PRs [#405](https://github.com/codepetca/zero/pull/405) and
[#406](https://github.com/codepetca/zero/pull/406) passed all 12 checks. The
[canonical run](https://github.com/codepetca/zero/actions/runs/45410523444) used
the release VSIX and the public starter for Project → New and built the native
and WebFX outputs.

The packaged Mac extension and the [exact Windows Store package](https://github.com/codepetca/zero/actions/runs/45412895310)
displayed the release version on Start Page. A deliberate native compile error
produced a source diagnostic and one **Show Problems** action on both systems.
The Mac action opened the exact error. The Windows trial used a separately
test-signed MSIX and an isolated editor, with real first-run setup verified.
Apple notarization, Gatekeeper, the Mac download bytes and the sealed build 85
appcast were verified independently of the Mac editor exercise.

See the [release ledger](RELEASE-LEDGER.md) for published artifact identities,
Store distribution evidence and remaining device coverage.

# Starter preparation fallback local checks — 2026-11-24

116 tests pass across `release-review`, `release-publish`, `verify-project-new`,
`ci-gate` and `ci-scope`; actionlint passes for `release-review.yml`.
The new synthetic-token cases preserve public identity/tree/size/second-read
checks and restrict authentication to one retry at fixed public API endpoints.
The existing publisher tests still require anonymous starter requests.
Independent source review, exact-head hosted checks and the manual native/WebFX
replay passed in PR #406 and preparation run 45410523444.
See [evidence and primary sources](EVIDENCE.md#manual-preparation-starter-api-fallback--2026-11-24).

# Zero 0.5.85 release verification — 2026-11-23

[Source PR #403](https://github.com/codepetca/zero/pull/403) passed all 12 checks.
The signed, notarized Mac installer provisioned the native editor and a signed-in
Pages publication completed from that editor. The exact submitted Store package
passed the hosted repair and fresh browser export on a test-signed copy.
Package 1.5.85.0 x64 appeared in the Canadian Store catalog. The kit, Mac and
both Portable releases passed anonymous size and checksum verification. The
reporting reconciliation and tutorial links were verified in production.

The promotion CI exercises the exact public complete Portable ZIP on hosted
Windows. Production installer links and signed appcast are checked after merge.
See the [release ledger](RELEASE-LEDGER.md) for runs, artifact identities and
device coverage.

# AI triage operational acceptance — 2026-11-19

PR396 merged `8d87dcd3c`; all 12 checks pass on reviewed `398962e8b`.
Independent initial security/compatibility, targeted correction and cumulative
integration reviews are clear after one batched fix. Local 37-case validation,
queued source check, website typecheck/build and actionlint pass. Hosted source,
real WebFX/browser and Windows installer/Portable lanes pass; see [evidence](EVIDENCE.md).

The four-hour local Codex heartbeat was enabled and read back ACTIVE with the
reviewed prompt. Production privacy disclosure is live (HTTP200, exact merge's
READY deployment). Actual post-merge intake/investigation recorded report6 as
insufficient-evidence, ended the run and left zero active leases, outbox entries
or proposals. The unchanged expected missing-tooling guard test passes.

This proves intake and a conservative real triage outcome, not a Windows bug
reproduction, scheduled wake, defect fix or live draft publication. No existing
issue was edited/closed, and no student project or reporting credential was read.
The worker remains draft-only and requires Codex/Mac running.

# Zero 0.5.82 release completed — 2026-11-19

Promotion PR393 merged `6638d24d2` after all 12 final-head checks passed.
Independent promotion reviews and the single fixture correction are clean.
All kit/native/Portable public assets pass anonymous size/hash checks; the exact
public complete Portable ZIP passes hosted cold/warm opening. Store submission 17
is live with the validated 1.5.82.0 package. Installed-VSIX consent/reporting and
actual hourly recovery are verified. Production deployment `dpl_BqrdVB6pyBEi6fiSG5ZhdENcimGz`
is READY from the exact merge; live links, public DMG and signed feed match the seal. The AI runner, physical school devices and interactive updater delivery
remain separate. See [final evidence](EVIDENCE.md) and [release ledger](RELEASE-LEDGER.md).

# Zero 0.5.82 release verification — 2026-11-19

Source PR392 passed all 12 checks; canonical preparation 44550447823 and Windows
preparation 44550453843 passed. Anonymous downloads verified the three-file kit,
Mac setup and its two source archives, and the small Portable ZIP. Installed VSIX
reporting passed its actual editor walkthrough. Complete Portable is public after
authenticated verification; anonymous ZIP/source-TAR and exact public ZIP
cold/warm proof are pending. Store submission 17 remains in
certification. Promotion CI and live website/feed read-back are pending. Physical
school devices, interactive updater delivery and the AI runner remain separate.
Detailed artifact identities and proof references are in [the release ledger](RELEASE-LEDGER.md)
and [evidence](EVIDENCE.md).

# One-time setup choice — 2026-11-19

The revised editor offers explicit public consent once during first-run setup.
Accepted consent gives silent automatic errors and direct manual submission;
opted-out manual reports retain confirmation. Workspace values, a local offer
marker and legacy private settings never grant public permission.115 focused
cases, source checks, website typecheck and3legal-page cases pass. Actual native
setup acceptance, reload persistence and direct manual flow are verified against
the still-disabled service. Native success follows reviewed production deployment.

All Windows/browser/source gates passed at prior head `4f83811f3`; the new consent
delta requires its own independent review and final CI. See [receipt](EVIDENCE.md#one-time-public-consent-and-silent-reporting--2026-11-19).

# Reporting merge/activation gate — 2026-11-19

Reviewed Windows source `7a929a131`: published assets bind original release source
and hashes; new candidate parity/compilation remains strict. 24 focused cases,
actionlint and source checks pass. Two independent full-delta reviewers plus one
targeted parent-directory correction review are clean. Final hosted CI is pending.

Actual installed VS Code/current extension in a separate walkthrough profile
verifies the concise public confirmation, Cancel, default-off opt-in and safe
Retry/Copy fallback while the service is not deployed. Final native success is
pending production deployment. The reporting Neon project's history window is
verified at6h; records/public issues have no automatic expiry. See
[the complete receipt](EVIDENCE.md#windows-reporting-gate-and-native-walkthrough--2026-11-19).

# Reporting live backend acceptance — 2026-11-18

Source `d41f4582bfd09878ecb87a59041e6d127ddd1b0c`: real collector/local HTTP receiver
with real Neon and GitHub App passes automatic/manual delivery, same-ID dedup,
recovery, legacy/free-text rejection and privacy-canary exclusion. Two bot-authored
public test issues are labelled and closed. Read-only health and authenticated
local reconciliation pass with no pending groups. Independent security/integration
setup reviews and final Vercel environment isolation verification are clean.

Hosted source and browser checks pass. Windows packaging is blocked by comparing
the already published 0.5.81 kit to newer PR source; preserve strict verification
and bind published-artifact checks to its release source. Production collection
is staged disabled. Native UI, hosted route/scheduler, physical Windows and release
acceptance remain pending. See [the complete receipt](EVIDENCE.md#reporting-appdatabase-live-acceptance--2026-11-18).

# Reporting integration acceptance — 2026-11-18

Source `118409a91d1f6526802519e1b3bf51d53d9c979b` passes 128 focused cases and
`npm run check`. Independent targeted integration review is clean, with 32
reviewer-run cases passing and unchanged public-policy coverage reused.
[Draft PR386](https://github.com/codepetca/zero/pull/386) is pushed and mergeable;
full hosted CI started and is pending. Website code retains its prior successful
typecheck/build coverage. This receipt changes documentation only.

# Public reporting repository — 2026-11-18

GitHub readback verifies `codepetca/zero-reports` is public, numeric ID `1463652567`,
with issues enabled and README present. Service activation, App credentials and
live report attribution remain pending. Historical provisioning limits below
refer to the earlier implementation checkpoint.

# Public structured reporting refinement — 2026-11-18

Owner selected public structured-only issues and a concise user confirmation.
Schema version 2 rejects legacy requests, free text and extra fields. A separate
public opt-in and queue prevent private-consent carryover. The server validates
stored payloads, public visibility and canonical App-bot issue authorship.

Reviewed source `65580f1093661b3d9d62cca4163d99cc3dac2edb` passes all 116
consolidated schema, reporter, native/browser, onboarding and service cases.
Actual isolated PostgreSQL and fake GitHub cover provenance, visibility and
legacy payload checks. Source checks, website typecheck and the current
production build pass. Independent security and compatibility reviews found no
actionable blockers in the complete public-policy delta.
Live GitHub App attribution, repository provisioning, deployment and native
report-dialog acceptance remain separate. See [the current reporting guide](PROBLEM-REPORTING.md).

# Automatic problem reporting — 2026-11-18

Reviewed source `2aad43a5d4bfe74a886b351a0e301941b4721476`, based on `d098d0d2f`.
See [operation and activation](PROBLEM-REPORTING.md) and
[review receipts](EVIDENCE.md#automatic-problem-reporting-implementation--2026-11-18).
Automatic collection defaults off and requires both the Zero setting and VS Code
telemetry permission. The service requires a verified private destination and
explicit server configuration.

| Evidence | Result and limits |
| --- | --- |
| Schema, collector, native/browser context and service | All 57 cases are covered on final source or unchanged reviewed code and pass. The collector's final 17-case run includes consent epochs, retry identities and disabled startup. |
| Service concurrency and failure injection | 7 cases, actual temporary socket-only PostgreSQL, fake GitHub. Includes private destination/permission refusal, delivery ambiguity, orphan recovery rejection and read-only health. |
| Existing startup behavior | Both affected onboarding cases pass with no default profile write. |
| Sidebar gallery | 10 cases pass after adding the fixture's report state. Actual browser view shows Report a problem beside local error guidance. |
| Publishing | New failed-result/browser-open UI cases and actual GitHub conclusion fixture pass. Expected cancelled/action-required/skipped outcomes stay unreported. |
| Git regressions | All 31 cases across branch-status UI, network-denied cleanup and saved-commit synchronization pass sequentially on final source. |
| Website suite | 873 passed, 2 timing failures, 3 skipped in the broad run. Both affected unchanged files then pass 37/37. |
| Source checks and website | Configuration/syntax/local links and typecheck pass. Production build succeeds with both new API routes. Guard-only corrections reuse build coverage with current focused/typecheck evidence. |
| Broad source run | Interrupted after 25 minutes because it spanned intermediate fixes and remained nongreen. Its failing files were corrected or rerun successfully. No complete green full-source/hosted-CI run is established. |
| Native and external acceptance | Dedicated source extension host activated. Actual report-dialog walkthrough, physical Windows and live GitHub/App/private service remain unverified. |
| Independent review | Security and compatibility complete, 5 review turns / 2 correction batches, no remaining source blockers at the reviewed source. |

Source implementation does not activate production collection. The private
repository/App, dedicated PostgreSQL schema/credentials, scheduler enablement,
full hosted CI and an authorized editor release remain rollout work. Reports
carry bounded technical evidence. Java and builder release versions, macOS
product version and unmarked distributions can remain `unknown`. Initial
recovery transitions cover matching publishing operations in the same session.

# Verification

## ZeroHub publish guide — 2026-11-17

Local web changes on `6bdcfa7cc` move listing help into **Publish an app** and
forward the old help URL to the new section. Chromium verified the old URL,
keyboard focus and 320 px reflow with doubled guide text. Mobile WebKit at
393 px verified the guide and the sidebar link to **My Projects**. Browser
checks used a local server with listings enabled and no account credentials.
TypeScript passed. The website suite passed 823 tests with 3 skipped, and the
production build passed on retry after Next.js displayed a dependency advisory.
One independent Terra/medium review (`publish_guide_review`) covered the scoped
diff and listing feature gate with no actionable findings or fixes.

## Automatic Git commit identity — 2026-11-16

On local base `353707d42`, 85 focused extension tests and 17 generated
example-project tests passed. The extension tests exercise sign-in with an
open project, opening a project with a restored session, workspace trust,
simulation to live, inherited Git settings, an occupied config lock, and
a real local Git commit using the generated identity. Zero Dev preparation and
`npm run check` passed. The full repository suite passed with 2,497 passed and
154 skipped. Physical Windows and live GitHub sign-in and attribution remain
unverified.

## Restore a saved ZeroHub connection after sign-in — 2026-11-13

On `289c94b80`, the website suite passed with 835 tests passed and 3 skipped.
The production build, bundle audit, runtime checks and diff check passed.
Fixtures verify restoration after a three-day break, the original expiry,
both account checks, browser cookie binding, callback retries, simultaneous
sign-ins, GitHub token recovery and deletion on sign-out. They use simulated
WorkOS and GitHub responses. A hosted restore after inactivity remains untested.

## Renewable ZeroHub GitHub connection — 2026-11-13

On `e059077c9`, the website suite passed with 825 tests passed and 3 skipped.
The production build, bundle audit, runtime trace checks and
`git diff --check` passed. Redis 7.2.7 verified conditional creation, one
winner for concurrent replacements, unchanged expiry, and refusal to restore
a deleted grant. Session tests cover returning after a day, WorkOS session
mismatch, temporary provider and store failures, sign-out during renewal,
and a delayed Stars 401 from the previous credential.

Chromium fixtures on the local production build verified that the account menu
keeps the Zero sign-in visible during a GitHub connection error and returns to
the GitHub-connected state on retry. Hosted WorkOS and GitHub renewal require
a live acceptance run after deployment.

For the 180-day cap in `ffda99f70`, TypeScript and 22 focused tests passed.
The fixture renewed on day 179 and stopped authorizing requests at day 180.
The production WorkOS session length and inactivity timeout are unverified.

## My Projects account status — 2026-11-12

Local changes on `6bdcfa7cc` share the website account check between the
header and ZeroHub. TypeScript and 19 focused account and auth tests passed.
The website suite passed with four test workers (823 passed, 3 skipped) after
timing failures in the default-concurrency run.
Chromium fixtures verified navigation to My Projects, signed-out, Zero-only
and GitHub-connected states, the connection return path, account menu keyboard
focus, and 320 px reflow. Mobile WebKit emulation verified the Zero-only layout
in dark mode at 393 px. Independent Terra/medium review found no actionable
issues in one pass. Browser checks used fixture sessions.

The owner then limited the prompt to My Projects. TypeScript and 70 focused
account, auth and Jam UI checks passed for the narrowed change. Chromium
fixtures verified the prompt on My Projects and the previous wording in
the header and My Libraries. A targeted Terra/medium review found no
actionable issues.

## My Projects and My Libraries — 2026-11-10

Source `04577d541` moves the existing listing controls under Projects and
adds an account-filtered main catalog view under Libraries. TypeScript and
103 focused tests passed. Chromium fixtures verified both accounts, the
existing project controls and the signed-out library prompt. Independent
Terra/medium review found no actionable issues. The changes are local.

## ZeroHub section navigation — 2026-11-10

Source `7ad7abdb7` on `bd28ba1f9` keeps one sidebar and content pane across
ZeroHub routes. The selected section expands, the discovery blurb is removed,
and Jams uses the existing account-bound hosting grant for its creation form.
The production build, root check and 101 focused tests passed on the initial
implementation. At `373d48c00`, TypeScript and 86 affected tests passed.

Local Chromium fixtures verified the persistent sidebar, section guides,
jam rules and schedule, Free direct-route denial, and Pro draft restoration
at 390 px. A browser clock confirmed the submission cutoff and reveal
countdown transition. Tutorial practice kept Libraries expanded. The browser
used sample accounts and no live writes. Next.js logged the existing
smooth-scroll warning during navigation.

Independent Terra/medium review identified the practice navigation issue.
Targeted review confirmed the fix at `373d48c00`. The changes are local.

## ZeroHub Jams directory — 2026-11-10

Source `e31ab4781` against `77b89406c` adds **Jams** to the shared ZeroHub
sidebar and uses the existing server Pro policy for the create action. The
production directory link has a separate discovery flag.

TypeScript, `npm run check`, whitespace and all 104 focused tests passed.
Local Chromium with fixture API responses followed **Jams**, searched and
filtered cards, checked the no-results state, and verified signed-out, Free
and Pro views. At 390 px, the selected Jams link stayed visible with no
horizontal overflow and the Pro fixture opened the creation form. This
used local fixtures without live sign-in or creation. Next.js logged the
shared smooth-scroll development warning during navigation.

An independent Terra/medium review of the source delta found no actionable
issues. The change remains local.

## Game Jam winners — 2026-11-10

Local branch `codex/zerojams-winners` adds host selection and the gallery and
ZeroHub app badges on main `eb65bf16d`. The Jam and Hub listing suites passed
665 tests with six skips at `48eacbef5`. The focused rerun at `44249fe8b` passed
53 tests with one skip. The disposable local Postgres integration used fixture
GitHub identities and Pages responses and verified host authority, deadline and
reveal enforcement, both public badges, and removal after withdrawal.
`npm run check` passed at `44249fe8b`. Website typecheck and three focused UI
tests passed after the pagination fix at `f5f23959c`.

A local browser with fixture API responses confirmed winner selection, the
refreshed chooser, and both badges. The fixture Hub page reported a navigation
hydration mismatch and catalog 503 while rendering the badge. Live sign-in
and deployment were outside this check.

Independent Sol/high and Terra/high reviews covered authority and compatibility.
Two targeted Sol/high reviews confirmed the fixes for pre-reveal timestamp
privacy, direct-link pilot visibility, judging during gallery failures, and
refresh after paging during a save. The final delta had no actionable findings.

## Learn to Build product copy — 2026-11-10

Local branch `codex/learn-to-build` applies the owner-selected title and tagline
to the website and editor Start Page. Product, design, student and AI guidance
cover Java, GitHub workflows, reading documentation and publishing. The Store description
draft is in [Windows MSIX](WINDOWS-MSIX.md#store-listing-copy).

Repository checks, website typecheck and production build passed. All 76 focused
Start Page, playground, MSIX, navigation, API reference, download and GitHub
destination tests passed on main base `6d1a3b083` plus the local changes. Chrome
verified the local home at 1280 and 320 pixels, including dark mode, both download
links, browser and share metadata, and the Beta notice's border, keyboard focus,
Escape dismissal and focus return. The Start Page fixture rendered at 390
pixels. The Docs link opened the searchable API reference. Native editor and
Windows installation acceptance remain separate.

The two broad website runs encountered timing failures in existing ZeroJams
tests. All 29 tests across the three affected files passed when rerun from the
website directory. The broad suite did not pass end to end.

Independent Luna/medium review of the copy and targeted reviews of the Beta
styles and the final “learn to read documentation” wording found no actionable
issues. Website typecheck and all 76 focused checks passed again on base
`eb65bf16d` with the final wording. The Store draft is ready for a separate
Partner Center update.

## ZeroHub navigation integration — 2026-11-10

[PR #309](https://github.com/codepetca/zero/pull/309) integrated the navigation
changes with main `eb65bf16`. Resolved source `912d4dc3` keeps the newer app
visibility wording and uses **My Apps** for the page. Lesson 11 and the
Zero editor continue to open the practice badge catalog.

TypeScript, whitespace and focused website and editor tests passed on the
integrated source. Local WebKit with a sample account followed **My Apps**
and showed **Do not replace** and **Remove from ZeroHub**. One independent
Terra/medium review of `eb65bf16..912d4dc3` found no actionable issues.

## ZeroHub My listings label — 2026-11-10

Local implementation `9cda1d5e8` renames the ZeroHub link and its destination
heading to **My listings**, with matching guidance in the editor and docs.
TypeScript, whitespace and focused listing, navigation and editor publish
tests passed. Chrome followed the link by keyboard and showed the signed-in
sample account's protection and unlist controls at desktop and 390 px.
At 320 px, WebKit showed the sign-in prompt for a signed-out sample session.
Both browser checks used fixtures. Independent Luna/medium review of
`386f192f4..9cda1d5e8` found no actionable issues.

The follow-up `f30d20bb3` changes the label to **My Apps**. TypeScript and
focused navigation, listing and editor publish tests passed. At 320 px,
WebKit followed **My Apps** to the matching heading at `/hub/listings`.
Independent Luna/medium review of `9d00a51b2..f30d20bb3` found no issues.

## ZeroHub practice badge navigation — 2026-11-10

Local implementation `58add2787`, based on `791d465d0`, removes the Tutorial
practice tab. Lesson 11 links directly to the badge catalog. The Zero editor
offers **Browse tutorial practice** in **Libraries and games**.

TypeScript and whitespace checks passed. The website suite passed 775 tests
with three skips, and all 39 editor sharing tests passed. Local Chrome and
Playwright WebKit verified the navigation at desktop, 390 px and 320 px. The
lesson link targets the practice catalog. A sample badge appeared in the
practice view and stayed out of Libraries after keyboard navigation in Chrome.
The local dev server reported a hydration mismatch for the ZeroJams preview
link. The browser check used catalog fixtures, and editor coverage used tests
in place of a native editor walkthrough.

One independent Luna/medium review of `791d465d0..58add2787` found no
actionable issues. Browser snapshots are in the ignored `.playwright-cli/`
folder in the local worktree.

## ZeroHub app wording — 2026-11-10

Source `ec9adc8bee` against `791d465d0` uses **Manage apps** across
ZeroHub and desktop publishing. The browser preview with a local fixture
showed the navigation link, the app-slot count, the protected app, and
the **Add to ZeroHub** and **Remove from ZeroHub** controls. Website
typecheck, focused Hub and editor tests, and `npm run check` passed.
One independent Terra/medium review covered the complete source diff and
found no actionable issues. This verification used a local website and
did not publish a deployment or desktop release.

## Automatic ZeroHub listings — 2026-11-10

Local branch `codex/automatic-zerohub-listings` uses main `7fd8eb09a`.
Reviewed implementation `e5b907e4a` lists a verified Zero publish, atomically
replaces the oldest eligible card at quota, and supports one protected card
and moving a card to the back. A protected Free slot leaves the new Pages
deployment live and the new project available for listing later.

Six focused listing tests passed with a disposable Postgres 14 database and
a restricted runtime role. They cover concurrent replacement, replay,
protection, ordering, owner history paging, held search results, and provider
failures. Eighty-two editor publishing and transport checks passed. Chromium
with a fixture account verified protection transfer, queue order, a 390 px
viewport, and retry after an injected paging failure. The production build,
bundle audit and emitted runtime checks passed on the final implementation.
The full website suite passed 773 tests with three skips on `e43436b82`.
The separately exercised Postgres check is one of those skips.

Independent Sol/high and Terra/high reviews covered security and
compatibility. Three targeted reviews checked the fixes. The final review
found no actionable issues in the direct Pages marker check. Effective model
and token usage are unavailable. Live GitHub and WorkOS account flows and
provider capacity remain unverified. Production activation requires the
listing database, a dedicated public metadata credential, and rollout checks
in [website setup](../website/README.md#automatic-zerohub-app-listings).

## Merge latency — 2026-11-09

Merge preparation starts while a separate branch status check runs. The merge
path skips the download phase when the verified local and GitHub main tips
match. The locked Git transactions perform the full checks before moving refs.

A three-run macOS benchmark used disposable repositories, a 2 MiB tracked
asset, and a local bare remote with a 120 ms delay per transport call. Median
preparation fell from 2.23 to 1.39 seconds and median execution from 6.99 to
5.16 seconds. The measured Git command counts fell from 163 to 111 before
confirmation and from 496 to 378 after it. The benchmark measured the workflow
outside the editor with network access denied. Focused UI checks passed 181
tests with 12 skips. Eleven real-Git checks passed, including drift, a push
race and interrupted checkout recovery. `npm run check` passed.
The Sol/high safety and Terra/medium compatibility reviews
found no blockers. Live GitHub and native editor timing were not measured.

## Short Merge confirmation — 2026-11-09

The normal Merge confirmation names the feature branch and main in one line.
Focused UI checks passed 180 tests with 12 skips, including cancellation,
unverified main and state changes after confirmation. The Terra/medium review
found no blockers.

## Keep branches after Merge — 2026-11-09

Merge retains the local feature branch and any GitHub copy. On clean main,
the branch menu offers **Delete merged local branch…**. The picker lists
local branches already included in main and asks for confirmation before deletion.

The macOS Git lifecycle under network denial verified the merge and manual
deletion with a disposable bare remote. The remote copy and an unfinished branch
were preserved. The combined checks passed 197 tests with 12 skips. Targeted
checks covered cancellation, pending reminders, changed tips, a replacement Git
folder, and broken pending merge refs. The Sol/high safety and Terra/medium
compatibility reviews verified the fixes. Native editor interaction was not
exercised for this change.

## Quiet Files refresh — 2026-11-09

The Files source delta on `3246f9a85` uses one sentence in each discard
confirmation. Saves, ordinary Git status changes, and discard update affected
rows or folders. Focused checks passed 219 tests with 14 skips. They covered
atomic saves, Git refs and index events, deleted rows, new-file removal from
the Other group, and a path switching between file and directory.
The macOS real-Git lifecycle passed under network denial, including exact
confirmation copy, cancellation, late-edit protection and recovery.
`npm run check` and `git diff --check` passed.
The Terra/medium review identified two stale-row cases and verified the fixes.
The available macOS editor showed only the Start Page during inspection.
Visual refresh behavior in the Files pane remains unverified.

## Native Files badges — 2026-11-09

Files rows use VS Code's native Git badge and color while keeping accessible
change labels. The focused Files and menu checks passed 36 tests with three
skips. The Terra/medium review found no blockers. The macOS editor displayed
the Start Page during inspection, so Files rendering was not verified there.

## Files discard actions — 2026-11-09

The Zero Dev source delta on `3246f9a85` adds **Discard All Changes…** to Files
and **Discard File Changes…** for unstaged modifications. Tests in a disposable
repository with macOS Git and OS network denial covered cancellation, unsaved
edit rejection, changes saved during confirmation, scope of single-file discard,
staged and untracked changes, ignored files, and unchanged HEAD. The tests also
verified the local stash and exact working copy when Git normalizes file bytes.

The focused Files, menu, saved Git and recovery checks passed 227 tests with 15
skips. The real Git lifecycle, `npm run check`, and `git diff --check` passed.
The Sol/high safety review identified an untracked clean-filter bypass,
normalization of stash bytes, and a late save race. Targeted real Git re-review
confirmed the fixes. The Terra/medium compatibility review found no blockers.
Native VS Code interaction and Linux were not exercised for these actions.
Windows uses Source Control for discard.

## Zero Dev GitHub profile — 2026-11-09

`npm run dev:github` opens the source extension with a dedicated sign-in
profile. On macOS, the command opened Zero Start Page in the extension
development host with `GIT_ALLOW_PROTOCOL=file` set in its parent shell.
The extension host inherited zero `GIT_*` variables. The existing Zero Dev
watcher continued serving its preview. All nine Zero Dev tests, `npm run check`,
and `git diff --check` passed. The independent Terra/medium review found no
blockers. Live sign-in and repository writes await the owner's walkthrough.

## Direct local branch selection — 2026-11-09

The branch dropdown lists other local branches by name. Selecting a branch
uses the existing guarded switch and prompts when current changes need to move.
Focused editor, dropdown, and preview checks passed 86 tests with one existing
skip. The tests covered stale target commits, local ref filtering, direct
dispatch, and keyboard focus. Zero Dev preparation, `npm run check`, and
`git diff --check` passed. The independent Terra/medium review found no
blockers. Interactive editor and physical Windows testing remain pending.

## One-button branch sync — 2026-11-09

Local source based on `3246f9a85` separates local Commit from Sync on the
selected branch. The sidebar shows one routine status. GitHub branch creation,
retry after lost confirmation, incoming fast-forward, divergent history, and a
concurrent local commit were exercised with disposable bare repositories and
intercepted authenticated transport. Tests also covered Git URL aliases, a
local ref named after the saved commit ID, automatic tag configuration, and
legacy recovery records.

The focused editor, transport, and preview suite passed 379 tests with 12
existing skips. The final branch-status and disposable Git cases passed
separately. The network-denied student lifecycle passed on macOS, including two
local commits, an offline Sync retry, and Merge. `npm run check`, Zero Dev
preparation, and `git diff --check` passed.
The broader suite used an intermediate revision and was stopped after
targeted verification. Its two observed failures passed when rerun after fixes.
Live GitHub, interactive editor use,
and physical Windows remain outside this verification.

Requested reviewers were Sol/high for Git safety and Terra/high for editor
compatibility. Two targeted Sol/high reviews covered the two remediation
batches. The final targeted diff `ab98fa12` had no remaining blockers. A
Terra/high follow-up reviewed the offline status wording. Effective model and
per-review usage are unavailable.

## Minimal project sidebar — 2026-11-08

Local source based on main 9b174c3 removes recent commit rows, the routine
matched-GitHub message, and the Check connection and Review changes sidebar
buttons. The branch name remains a dropdown; history and actionable sync
states remain. Zero Dev on macOS displayed the sidebar and opened the branch
picker with New branch. Focused workflow, branch-status, saved-commit UI, and
real local-Git sync checks passed; deferred safety cases remain skipped. An
independent Sol/medium review covered the sidebar and follow-up accessibility
and stale-state assertions; effective model and usage are unavailable. Change
History currently reports undo and restore as temporarily unavailable, and
removing the recent rows also removes their inline undo action. Physical Windows
and Linux editor UI and live GitHub sync were not retested for this change.

## Publisher scoped checks — 2026-11-04

Metadata publication accepts only explicitly scoped browser or Windows job skips
when the same workflow run has successful scope and aggregate checks. Missing or
pending evidence waits; unrelated skips and failed checks remain rejected. The
89 release publisher/review tests and root configuration checks pass locally.
The published 0.5.64 manifest is retained as the fallback; 0.5.65 is a local
next-development candidate only. Its local package and extracted-kit verification
pass, as do the seven published-fallback website tests. No native 0.5.65 installer
or 0.5.65 release is published.

## Personal and organizational license — 2026-11-04

The four public tutorial templates now contain the Zero Source-Available License
1.1 and its manifest-bound browser-export notice. Their merged commits, trees and
scaffold digests are recorded in `teaching/tutorial-templates.json`; anonymous
archives passed exact inventory, byte and executable-mode checks. Existing MIT
rights and separate third-party notices remain intact. Project Update preserves
an existing project LICENSE and carries the current Zero notice with updated
builder files; a migration/recovery test covers an older builder without it.

Independent reviews covered licensing, template parity and update/export notice
propagation; the export notice location was corrected and the delta re-reviewed.
All 48 focused tutorial, builder and project-update tests passed. Website tests
(253), typecheck and production build passed. Chrome verified the local download
notice and its terms link. These checks do not prove physical Windows installation
or Store publication; existing published binaries retain their shipped licenses.

## Manual-kit publisher contract correction — 2026-11-04

The next candidate is local 0.5.64 only, using the documented development-version
transition after publication. The exact published 0.5.63 manifest is retained in
`release/published-kit.json`; all three anonymous fallback assets match its sizes
and SHA256 values. Public README links, native installer manifests and signed
appcast/feed bytes remain pinned. The local Mac build counter advances to 64 as
required by the existing build-order guard; no Mac 0.5.64 installer was built.
Local kit/VSIX 0.5.64 packaging and extracted Maven/source/license verification
passed. All 88 release tests, 253 website tests, website typecheck, root checks
and whitespace passed. Added current-version-only verify-only regressions and
refreshed exact published-fallback expectations. No CI worktree machinery, tag,
release publication or merge was introduced; fresh CI/review remain required.

The publisher now targets README's general Manual setup kit link and validates
that slot and public platform metadata before dispatch/publication. It preserves
the website's Mac/Microsoft Store choices, separately verifies their visible
links and exact Mac bytes, and retains all three kit asset/tag/source checks.
All 88 release publisher/review tests and root configuration/syntax/documentation
checks passed; whitespace passed. Fixtures cover the actual README, Mac/Store-only
markup, independent Mac fallback, hidden/stale/duplicate links, corrupt downloads,
preflight failures and mutation-free verify-only. The suites use mocked GitHub/HTTP.
A subsequent real read-only `verifyOnly` run for 0.5.63 passed against current main:
public release/tag/README, all three anonymous manual assets, both live platform
pages and exact public Mac bytes matched. No release publication, live publishing
cycle or merge was performed. Independent review and exact-head CI remain pending.
The targeted review correction pins the final fetched main commit for kit,
README and platform metadata reads. Two concurrency regressions advance the
remote Mac release during kit publication: stale live Mac bytes fail and the
newly promoted target passes. Both fail against the prior implementation and
pass with the correction; kit asset integrity and publication guards stay covered.

## Store first-run source integration — 2026-11-04

Integrated the four prior Store preparation commits (3e7de865, ffbe4de3,
8f4b85a0, ed42e8bc) onto current main f726a77d with cherry-pick provenance.
Store children now receive physical redirected runtime/kit paths while extraction
uses the shorter virtual path; managed Java recognizes the actual package profile.
The launcher has explicit DPI configuration and Store packaging requires an x64
PE. Download receipts still require the complete SHA-256 even where the editor
folder uses a shortened locator. No release version or published bytes changed.

The one-off same-certificate upgrade diagnostic keeps the pinned 0.5.58 baseline
and accepts explicit expected current kit/package versions instead of the
obsolete 0.5.60 constant. The harness verifies an increasing package version,
source-bound receipts, preserved student/profile state, private Java and a fresh
visible editor window. This is a local MSIX upgrade test, not Store delivery.

Local macOS checks passed: `npm run check`; actionlint for both changed workflows;
12 CI selection/gate tests; 14 focused managed-Java/MSIX tests (two additional
Windows/PowerShell tests skipped); and all four `npm run test:windows` C# harness
builds/executions under Mono (2697 wrapper, 2442 Store feasibility and 2480 Store
production assertions plus updater scenarios). An actual Store launcher build
with a compile-only fixture kit passed locked restore and produced the expected
x64 PE and DPI config. That build is not a releasable kit or MSIX candidate.
`git diff --check` passed. Actual WACK execution, real Windows installation,
first-run, same-certificate upgrade, Store signing/certification/delivery and
physical school-device acceptance were not performed locally. Exact final-source
CI and independent integration review remain required before publication.

Review correction batch: first-run and upgrade now share an exact-profile,
fresh-process visible editor-window proof. A window must retain its process and
handle for three seconds; CLI-only, hidden, stale, wrong-profile, unnamed and
unrelated windows fail, and disappearance or replacement resets the interval.
Windows CI now requests real MSIX first-run and executes both the WACK parser and
window-proof regression suites. Removed the proposed optional upgrade workflow
because its pinned Actions artifact expires; no permanent gate depends on it.
The strict diagnostic remains available only with retained exact .58 candidate
bytes/receipt. A real upgrade run must be established separately before claiming
upgrade acceptance; no durable artifact was uploaded in this correction.

Verified all seven relevant PowerShell files parse. Official portable PowerShell
7.4.6 for macOS ARM64 (SHA-256 a482d668787ef98c37f0a5a7696107dffdb3dc340c5be3d1c153ec9d239072a8,
matched to the official release checksum) executed the 21 window-proof assertions
and the WACK parser fixture suite locally. All 15 combined regression/CI tests
passed without skips, plus configuration checks, actionlint and whitespace.
This executes pure fixtures on macOS, not Windows UIAutomation or actual WACK.

## Project-owned library Add prototype — 2026-11-03

Subsequent owner direction selects one supported browser builder. Explicit
browser builds and checks now require the current tooling; opening a project
or viewing a retained site does not update it. On macOS, the host rejected a
historical builder before spawning it; after an explicit update it preserved
the original hash in a backup and completed a real WebFX export with Node 22
and JDK 21. Mocked-editor tests exercise acceptance, cancellation, retry, trust
and workspace changes. A physical editor confirmation and other operating
systems remain untested. Published tutorial evidence was updated separately as
recorded below.
The later pre-release clarification removes historical compatibility promises.
The update prompt and local beta notice warn that updates may permanently break
projects and recommend a commit/push or independent backup first. Successful
updates remove unchanged temporary staging files; failures and unexpected files
are retained rather than recursively deleted. These changes are not published.

The local prototype retains exact library, source, POM and license bytes in the
student project, including scoped Git attributes to preserve them on checkout.
An actual macOS VS Code extension host exercised Add, save, Undo, Redo and a
second Add from retained files using fixture catalog responses and prompts. The
first Add fetched each of three artifacts once; the second fetched none.

Separate real fresh-clone proofs used `core.autocrlf=true` and an unavailable
library host. Native Maven compiled the saved JAR and executed a probe returning
42; a WebFX build compiled the saved source JAR and a nested-path browser page
displayed its distinct value 37. Maven Central and normal WebFX dependencies
remained available; this is not a completely offline build. A Git fixture also
preserved an embedded CRLF license byte for byte. Focused tests cover interrupted
bundle installation, conflict preservation, tampering and the explicit saved
builder upgrade and backup. An older saved builder was explicitly upgraded in a
copy, its original profile checked in the backup, and the updated copy built and
validated with WebFX; that check called the upgrade backend, not its editor UI.
Game sharing with owned libraries remains blocked
until its archive can carry them safely.

These are local prototype checks. They do not establish a physical Windows or
Linux run, a native JavaFX window, a live ZeroHub account/service journey,
Firefox/Safari behavior, update/revert builds, or complete offline rebuilding.
The broader acceptance gates in [ZEROHUB-PLAN.md](ZEROHUB-PLAN.md) remain open.
The initial full local suite exposed the published-tutorial scaffold gate: the
changed saved builder changed scaffold fingerprints before the public templates
were updated. That gate remained in place until the publication checks below.

Local PR preparation: all four draft tutorial scaffolds passed exact inventory,
byte and executable-mode checks. Relative to the recorded published commits,
each adds the saved owned-library module and changes five browser-builder files;
no lesson source or executable mode changed. A focused integration run passed
194 tests. A separate 45-test editor run passed after fixing an independent
review finding: trust is rechecked after project lookup and before bundle writes.
The initial lesson-project run passed 20 of 22 tests; the remaining two required
current published-template evidence.
Raw Maven commands outside Zero do not seed the owned native library cache;
the verified native path uses Zero's Run integration. Actual Windows execution,
physical editor interaction and live service flows remain unverified.

On 2026-11-03 the owner authorized publication of the four prepared tutorial
drafts. Independently reviewed template PRs [greeting #5](https://github.com/codepetca/zero-tutorial-greeting/pull/5),
[study #5](https://github.com/codepetca/zero-tutorial-study/pull/5),
[game #5](https://github.com/codepetca/zero-tutorial-game/pull/5), and
[pet #4](https://github.com/codepetca/zero-tutorial-pet/pull/4) were merged.
Each resulting fixed commit was downloaded anonymously and checked against its
exact generated scaffold, including bytes and executable modes. Repository IDs,
public visibility, template status, main heads and Git trees were checked before
updating `teaching/tutorial-templates.json`. The evidence identifies those fixed
commits; it is not a guarantee that mutable remote main remains unchanged.
An independent read-only review repeated the archive and GitHub metadata checks.
The lesson-project and upload-auth suites passed 65 tests after recording the
verified publications and updating the trusted-workspace test fixture.
The subsequent full local `npm test` run passed 1,501 tests with four skipped.

## Library ownership planning and local proofs — 2026-11-02

At base `f76d931e`, the owner selected source in the existing student project,
ZeroHub Blob hosting for accepted releases, and proposed project-owned consumer
copies. Monitor storage and compute; consider deprecation without automatic
removal. The plan and tests are local only; no feature, publication, external
service or policy change follows from them.

The Add transaction prototype passed 13 tests, including process termination
at 16 boundaries, drift, tampering and repeat recovery under cooperative POSIX
locking. The project-owned bundle fixture compiled a clone with offline Maven
and exercised JVM behavior; a WebFX/Chrome nested-path run used the same clone,
an experimental bridge, warm caches and an external exporter. Five actual-code
registry/publication and consumer integrity tests and 22 existing focused tests
passed. These checks do not establish authenticated evidence, the GitHub Contents
adapter, real VS Code integration, native JavaFX window, complete offline builds,
resources, physical Windows/Linux, live account flows or production recovery.
The phased implementation and acceptance gates remain open.

Independent reviews led to fixes for transaction aliasing, clone/browser proof
and late-upload coverage. Earlier creator-hosted and simulated release/recovery
experiments explored alternatives and do not establish the selected Blob flow.
No external state or product code changed.

## Actor contact and Coin lesson — 2026-10-31

Local work adds overridable `Actor.touches` using axis-aligned centred size
bounds; touching edges count and rotation is ignored. `ActorCheck` and the
shared browser API probes cover contact and separation. The real WebFX helper
fixture passed in headless Chrome. Both the Actor-only and student-owned World
Coin games compiled natively, exported with WebFX, and were played in the
in-app browser through collecting all three coins, winning and Restart. The World
experiment was removed at the owner's direction; no World API is introduced. Physical-device and other
browser testing remain separate.

Owner clarified on 2026-10-31 that Zero is prerelease with no users, so prior
project backwards compatibility is not required for this work. The lesson is
now in the local tutorial sequence. Local testing found that the updated editor's
exact core fingerprint rejects an older 0.5.59 Coin project's core for some
managed-library sharing operations; the project-owned source remains untouched.
The owner waived that backwards-compatibility requirement. Four tutorial template
PRs were subsequently authorized, independently reviewed and merged: greeting,
study and game PR 4, pet PR 3. Anonymous public archives matched all 95 files and
executable modes per template; `teaching/tutorial-templates.json` records verified
commits, trees and digests. The website deploys on source merge; the app release
remains separate. Independent review initially identified the old-project and
template mismatches; the owner waived the former and authorized the latter rollout.
Final source review: GPT-6.1 Sol/high independently reviewed the complete staged
tree `47106d0d` against `e17979f7`, including collision behavior, lesson flow,
WebFX coverage and template readiness; no blocking findings. Effective model,
reviewer time and token usage were unavailable. The new lesson rendered locally
and its copy control worked; full Mac editor walkthrough was not completed.

## Pet sprite sheet explanation — 2026-10-30

Against base `32732dd10a8c8e9f488e32e682363e5f7e5200f3`, Pet lessons and both
checkpoint sets use `loadImage` before selecting animation frames with
`imageRegion`. The Pet lesson verifier and native Maven compile passed.
One independent Terra/medium reviewer inspected implementation revision
`208edd51`, the affected lessons, checkpoints and image API; no actionable
findings. The reviewer did not independently run the specific artwork in a
browser. Effective model, elapsed time and token use were not exposed. Review
ledger: one initial launch and wave, no remediation batches.

## Pet lessons and Coin game revisited — 2026-10-29

Local curriculum changes based on `6036272466e8c1fcc55cb068c11785f86d024538`
split Pet into four lessons in one project and make Coin media an open-ended
challenge. Existing routes and published scaffold inventories remain unchanged.
Terra/high reconstructed the screen lesson from its preceding checkpoint: native
Maven compilation and WebFX export passed. Chrome runtime checks confirmed Start,
Back, movement, pause on the welcome screen and retained position; the sound
playback promise resolved and playback advanced, but audible output was not verified.
The 254 website tests, 31 project-picker tests, 22 scaffold tests, 27 focused
navigation/tutorial tests and website build passed. Sol/high independently reviewed
the complete diff; stale guide references were corrected. Physical iPhone, Windows,
and a student GitHub/publishing walkthrough were not tested. Effective models,
elapsed time and task-specific usage are unknown. No PR, merge or publication.

Tutorial sidebar headings: increased section-heading emphasis using existing
theme colours. Website build and a dark-mode browser visual check passed;
Sol/high source review found no actionable issues and checked both theme colours.
The subsequent subtle heading backgrounds passed a website build, dark-mode visual
check and Sol/high source review of light/dark contrast and forced-colours behavior.
Tutorial intro wording was shortened and unavailable-template advice removed from
lesson start cards; Sol/high source review, 24 focused tests and the build passed.

Tutorial navigation and code-context follow-up: the sidebar retains its position
across lesson changes and reveals the selected lesson, including after direct entry
or a mobile-to-desktop resize. Browser checks covered selection, Back, direct entry
and resize. Sol/high review identified and verified a responsive correction.
The full visible curriculum was audited for fixed code edits lacking context;
added diff blocks were independently checked against the preceding lesson states.
The website build, 27 focused website tests, 22 scaffold tests and Pet verifier
passed. Physical-device and screen-reader checks remain separate.

Lesson purpose cards: each tutorial displays its short description immediately
after its title; duplicate introductory wording was removed. Sol/high review
found and verified corrections to one description and two duplicate sentences,
and checked both theme contrasts. The website build, 27 focused tests and a
dark-mode browser visual check passed. Light-mode was reviewed from theme values.

Combined tutorial PR: independent Sol/high cumulative review against `60362724`
found no actionable issues, including Pet progression, contextual edits, sidebar
behavior, links and preserved scaffold inventories. Reviewer checks passed; the
coordinator also ran 255 website tests, 31 project-picker tests, 22 scaffold
tests, the Pet verifier and the website build. Prior WebFX/Chrome runtime evidence
is recorded above. Physical-device, audible-output and authenticated publishing
checks were not repeated. Effective model, elapsed time and attributable usage
are unknown.

## Tutorial code context — 2026-10-29

Local changes based on `1aca5bb6d3896b7d6af53c9a4db9a0904cd939a3` add
non-copyable, highlighted after-excerpts alongside the existing copyable snippets
in active tutorials. The website production build and 248 website tests passed;
the Greeting lesson was inspected in the local browser. Independent complete-diff
review requested Terra/high: no outstanding findings (one initial concern was
withdrawn after checking the preceding lesson). Unused older lessons were then
removed from the diff. Effective model, elapsed time and task-specific usage are
unknown. Changes remain local; no PR, merge, deployment or release.

Follow-up: clarified insertion headings and shortened the context label. Terra/high
review identified that Markdown readers also need the label; it was moved into the
lessons and the targeted re-review found no remaining issues. The production build,
four focused navigation/emphasis tests, and the local Greeting reader check passed.
Effective model, elapsed time and attributable usage are unknown.

Lesson-zero follow-up: recovery now displays as 0 and the remaining current
sequence as 1–10; stable lesson routes and published scaffold inventories are
unchanged. Terra/medium reviewed the numbering and identified setup wording,
which was corrected while retaining the existing account-setup link anchor.
Website learning/navigation tests (19), extension project-picker tests (31),
and lesson-project tests (22) passed; the recovery page and numbering were
checked in the browser over Tailscale. Published template READMEs retain their
historical numbering until a separately authorized template update. Effective
model, elapsed time and attributable usage are unknown; changes remain local.

Project Explorer lesson paths: tutorial directions now use the visible java,
resources and library tree labels, including Import assets. Terra/medium review
confirmed the explorer mapping; its test-scope and optional-media wording findings
were fixed and the targeted re-review was clean. Website learning tests (17),
lesson-project tests (22), production build and a browser check of Greeting passed.
Published template inventories were not changed. Effective model, elapsed time
and attributable usage are unknown; these changes are local.

Lesson 0 title follow-up: renamed it to Back to Zero in the lesson, navigation
and page metadata. Terra/medium review found no remaining title issues. The 17
learning tests, website build and served-page title check passed. Effective model,
elapsed time and attributable usage are unknown; the change remains local.

Tutorial change blocks: consolidated incremental examples into copyable context
blocks with additions and removals; copy omits removed lines and display markers.
Terra/high review found two lesson-boundary issues; both were fixed and targeted
re-review was clean. Website learning tests (19), lesson-project tests (22) and
production build passed. Browser showed Copy success and accessible Add/Remove
labels; the browser clipboard readback was unavailable, so byte-for-byte clipboard
verification relies on the focused copy-text test. Screen-reader interaction was
not tested. Effective model, elapsed time and attributable usage are unknown.

Copy fallback follow-up: the code-copy control now falls back to a selected
temporary textarea when Clipboard API access is unavailable or denied, and
reports failure if neither path succeeds. Terra/high review found no actionable
issues. The 22 focused copy/tutorial tests and production build passed; clicking
the contextual setup block over Tailscale HTTP displayed Copy success in the
in-app browser. The automation clipboard could not paste or read the resulting
system clipboard, so pasted bytes and iPhone Safari remain unverified. Effective
model, elapsed time and attributable usage are unknown; changes are local.

Tutorial explanation follow-up: Greeting explains `show()` as displaying UI;
the Coin game explains the explicit Player draw call and canvas rectangle. A
Terra/high review confirmed the API descriptions against the lesson code. The
19 website learning tests passed after the requested removal of canvas references
from Greeting. Effective model, elapsed time and attributable usage are unknown.

Combined tutorial PR review: independent Sol/high full-diff review against
`1aca5bb6d3896b7d6af53c9a4db9a0904cd939a3` found no actionable blockers;
reviewer ran 84 focused tests. Coordinator checks passed: 254 website tests,
31 project-picker tests, 22 lesson-project tests, website production build and
`git diff --check`. Browser checks covered the lesson reader and copy feedback;
system clipboard paste and physical iPhone Safari remain unverified. Published
template README numbering is historical; scaffold inventories are unchanged.
Effective model, elapsed time and attributable usage are unknown.

## Git checks and native Git prototype accepted locally — 2026-10-25

Reviewed implementation head9d68fc860a44af9021253597d721f79f157e66fe,
basea9fb85c4; branch `codex/git-flow-efficiency`. Local only: no source push,
new PR/update to PR203, merge, deployment, publication or release. Student UI
keeps its existing guarded actions. Native Git adapter remains defaultOFF.

Independent initial complete-diff review: Astra/high security2P2 and Sol6.1/high
compatibility1P2. One combined correction batch closes pending-signout session
resurrection before lock acquisition, retries delayed Git initialization via the
public enablement event, and explicitly documents persistent Git-helper storage
separately from Askpass's60s cache. Empty effective helpers are a maintainer
prototype prerequisite; fresh editor profiles alone do not isolate host Git config.
Astra/high targeted review of the complete7file delta and interactions is clean,
0remaining findings;7independent targeted regressions pass.3review launches,
1initialwave/1targetedwave/1fixbatch; no redundant integration wave needed per
reviewer. Effective models, attributable tokens/cost and elapsed review time are
unknown. Completed workers remain retained; no supported runtime-close control.

Current correction checks:147focused tests pass plus npmcheck. The earlier full
suite1201pass/3skip remains valid for unchanged paths; targeted coverage handles
the corrections. Full actual Mac command-level student-flow and real native
Askpass fixture proof above remain distinct from successful live-account uploads,
minimumVSCode/Windows and full click acceptance. The owned isolated QAhost was
retired; fixtures/receipts retained. Source changes require their own future CI.
Request-count comparison remains22/25REST vs144/180; see comparison/provenance
receipts rather than the copied baseline label inside raw study output. No live
speed-up timing is claimed. Remaining full-byte scans are deliberate drift guards.

Existing Zero Dev was reloaded through the native Command Palette after review.
Actual sidebar/Start Page returned ready for armorup/my-greeting on main, with
Run/Commit & push and existing two unpushed commits retained. No prototype opt-in
or settings change was applied to that profile.

Final receipts `.verification/git-flow-efficiency/review-ledger.json`,
`review-fixes-focused.log`, `check-review-fixes.log`, `native-acceptance.json`,
`comparison.json`, `counts-current-provenance.json`, `qa-retired.json`.


## Git validation efficiency and native Git prototype — 2026-10-25

Local implementation based on a9fb85c4, branch `codex/git-flow-efficiency`.
Owner authorized implementation, prototype and student-flow checks; no source
push/PR update, merge, publishing, deployment, account changes or release.
PR203 remains unchanged at7e4c2231, open/unmerged; its prior CI is not evidence
for these changes. No Java/framework/build-tool/version changes.

Private operation receipts reuse verified identity only for the exact provider
session, complete credential record/configuration and invalidation generation.
Every assertion rereads locked SecretStorage; normal capture/session lookup
still validates remotely. Signout invalidates captured tickets before its storage
clear. Transport still checks live repository/installation access and dispatches
with the final synchronous guard. Workflow no longer repeats that access check
in beforeNetwork. Existing reviewed main objects skip redundant pinned fetches;
missing objects still fetch, and drift/concurrency/ignored-file guards remain.

Instrumented real-code local fixtures: New branch REST144→22, Git remote6→5,
full fingerprints15→12, local Git247→199 (tutorial310→250). Merge+cleanup
REST180→25, remote7→6, fingerprints25→22, local Git405→357 (tutorial501→441).
HTTP/remote spawn/session storage mocked, warm valid token, one-page membership,
clean main/descendant feature, tiny files. These are conditional counts, not live
latency; after timings competed with the full test suite. Baselinea9fb85c4 retained.
Receipt `.verification/git-flow-efficiency/comparison.json`, runnable
`probe-current.cjs`, original study receipts in `.verification/git-flow-study/`.

Native bridge defaultOFF, application/User Settings opt-in only; trusted window,
integrated Askpass, terminalAuthentication=false, github.gitAuthentication=false.
No settings mutation or OAuth fallback. Host-only API deliberately broadens native
Git authority compared with Zero's exact URL/SHA transport; ambient helpers may
win, native cache can survive signout60s, generic Git prompts remain possible.
Student controls continue using guarded transport. See DEVELOPMENT for limits.

Actual Mac VSCode1.143.1/JDK17 command-level integration passed in disposable
profile: fixture sign-in → New branch → edit → native Run/UI_READY → Stop →
Commit & push to local bare → Merge to main → confirmed local cleanup → native
SCM → Show Zero → signout. Real native Git Askpass requested the same fixture
Zero credential during read-only nonexistent GitHub repository access, then
received expected refusal. No real account credential or GitHub upload used.
Full click walkthrough unproven: Mac controller kept selecting existing Dev,
so actual public editor commands drove the isolated host with fixture text inputs.
Native source trace `.verification/git-flow-efficiency/native-acceptance.json`.
Unrelated my-greeting and existing profiles/watcher preserved. Two fixture setup
errors (module path/JAVA_HOME) corrected before successful run.

Validation: npm run check passes; npm test1201pass/3skip (1204total), no failures.
Auth/provider/browser/native/UI/upload focused108pass; worker final auth57pass;
real Git/transport/UI initial29pass/1failure from now-skipped cached fetch fixture;
updated focused fetch regressions4pass, updated workflow UI1pass. Remaining
unchanged realGit cases passed in full suite. Windows/minimumVSCode/live-account
native upload, fresh Mac/school-network and click acceptance remain separate.
Independent auth/security and compatibility review pending at this receipt.
Requested workers Sol6.1/high (2 implementation assignments); effective model,
attributable token/time cost unknown. Weekly81%remaining at start, storage230GB
healthy. Shared usage is not task cost. Bulky outputs remain ignored.


## Branch progress and Zero navigation PR203 ready — 2026-10-25

[PR203](https://github.com/codepetca/zero/pull/203) is ready, open and mergeable at
reviewed head7e4c2231a690540c4209a96cfa092af0136ff1dd, base010ae629. All11checks pass:
[source](https://github.com/codepetca/zero/actions/runs/40237189497),
[WebFX/browser](https://github.com/codepetca/zero/actions/runs/40237189441),
[Windows](https://github.com/codepetca/zero/actions/runs/40237189461). No unresolved
threads or changes-requested review. Source PR/CI delivery is complete; owner
merge decision and publishing/releases remain separate. No production/version/
feed/framework inputs changed, and no new installer was built or released.

Final Sol6.1/high independent integration review covers the complete11file diff
and immediate callers, including plain Zero label, progress/serialization/errors,
StartPage and navigation lifecycle. Clean, no findings or new remediation; prior
three scoped turns/one lifecycle fix are reused. One final integration turn;
effective model, attributable time and token cost unknown. Current root+65focused
tests pass. Prior realGit/native Mac proof remains scoped as recorded below.
Final receipts `.verification/ux-source-pr/{progress,ci-final,pr-final}.json` and
PR description record exact head/checks/holds. This local completion note is not
pushed into the ready PR; its reviewed head remains unchanged.


## Branch progress and Zero navigation source PR preparation — 2026-10-25

Owner authorized a source PR and CI for both local Dev fixes, with publishing
kept separate. This authorizes the source push/PR, not merging, an installer
build or release. Existing published Mac0.5.50 assets/feed remain unchanged.
The PR uses current main010ae629 and includes native branch activity feedback,
the persistent status-bar Zero return action, and its StartPage lifecycle fix.
Owner's final label refinement removes the arrow; visible text is simply Zero.
Existing scoped reviews and actual native Mac checks below are reused. One final
independent integration pass checks the combined source/docs and label delta;
required CI runs on its fixed head. No new feature/framework/package/version,
auth permission, student-repository write or ZeroJams activation is included.
The existing local Mac50 completion record is retained as maintainer evidence.
Ignored PR/review/CI receipts: `.verification/ux-source-pr/`.


## Return to Zero navigation in Dev — 2026-10-25

User lost Zero after Review changes opened native Source Control while the
ActivityBar was hidden. Local source9bc584e0 adds native **← Zero** at bottomleft,
accessiblelabel Back to Zero, existingzero.showSidebar command. It opens Explorer
and expands/focuses Zero independently of auth or busy work. Native host styling
and the hiddenActivityBar/minimal sidebar remain; no Git/file action runs.

One Sol6.1/medium complete4file review370d0dc8→9bc584e0 found a P2: opening/closing
StartPage outside a Zero folder did not refresh shortcut visibility. One batch
3f37e4ea adds deduped open/restore/close/dispose notifications and regression
coverage. Targetedreview9bc584e0→3f37e4ea completeclean; unchanged initialcoverage
reused, no extra fullwave. Two reviewturns,oneinitial/onetargeted,onefixbatch;
effective configuration, tokens and attributabletime unknown.
Rootchecks pass; initial extension/onboarding/recovery65tests pass; corrected
extension/onboarding/StartPage64tests pass (including unrelatedfolder visibility
without other events and restoredpanel lifecycle). NativeMacDev reload and actual
Reviewchanges→SourceControl→BacktoZero click pass: button remains available,
Explorer/expandedZero/Run/projectcontrols restore. All95tracked studentfiles,
HEAD/branch/status unchanged; no Git/network write. Screenshots/receipts ignored
under `.verification/sidebar-return/`. Windows, assistivetechnology and broader
physical/theme coverage notclaimed. LocalDev sourceonly; no push/PR/release.
Earlierbranchprogress fixes and publicMac50 remain separate/preserved.


## Branch activity feedback in Zero Dev — 2026-10-25

User reported New branch looked frozen; logs confirmed their tester branch had
completed. Local source196fac7c on codex/branch-progress wraps the existing guarded
New branch/Merge to main operation in native VSCode noncancellable progress after
name confirmation. Sidebar and notification report GitHub access/project/repository,
branch-name/main/fetch/create stages. No percentage or completion is invented;
existing auth/snapshot/Git mutations/serialization/conflict/cleanup checks stay.
Public Mac50 bytes/feed are unchanged; no push/PR/release was authorized here.

Root configuration/docs checks pass. Corrected workflowUI+extension4tests pass;
17realGitworkflow cases passed in original combined run (its separate newUI
selector assertion initially failed, corrected to the actual repository control).
Current focused realGit2/2 also pass. One Sol6.1/high independent complete4file
review3dd1d69b→196fac7c is clean,1launch/1wave/0reviewfixbatches; effective model,
tokens and attributable time unavailable. No broader suite/remoteCI/release run.

Actual native Dev reload/restoration passes. New Branch using the existing tester
name visibly exposes native progress/checking stages, then the existing feature
branch guard refuses and progress ends/controls reenable. No branch or network
write occurred; all95tracked student files, HEAD, tester and cleanstatus match
baseline. An isolated mock-profile fixture was first opened but the controller
selected the userDev process; only the owned QA app was stopped and its files kept.
The real Dev guard path provided native acceptance. Final reload clears test
feedback and keeps Main/Tutorials tabs. No full successful live branch creation was
performed by the agent. Proof `.verification/branch-progress/acceptance.json`;
Mac visual/focus/animation/theme breadth and Windows remain outside this check.


## Mac0.5.50 delivery complete — 2026-10-25

[SourcePR199](https://github.com/codepetca/zero/pull/199) merged2de6bc54 after11greenchecks
at reviewedc923d2a4; [promotionPR201](https://github.com/codepetca/zero/pull/201) merged
010ae629 after11greenchecks at reviewed9f8826d3. Promotion had2Sol/high independent
complete/clean reviews, one initialwave/0fixbatches; no extra integrationwave was
needed for unchanged head. Actual model/token/elapsed cost remain unknown.
Local root/typecheck/240website/build and11updater tests pass,2optional signing
skips separate from actual signed/notarized artifact proof. Final exact-head CI:
[source](https://github.com/codepetca/zero/actions/runs/40212449012),
[browser](https://github.com/codepetca/zero/actions/runs/40212449086),
[Windows](https://github.com/codepetca/zero/actions/runs/40212448958).

The [public Mac50release](https://github.com/codepetca/zero/releases/tag/setup-v0.5.50)
retains one immutable5918971byteDMG/SHA256
7effba8ea273dbff3629b6dca3ee84f0d3d9243d1fe67ada7d6ea892b67ae6c1,
targetprep66e6ce90/built4675e862. Production deploymentGAdRJ1W3hvpPFvZsLzGoMk38G16X
succeeded. At2026-10-25T16:48:27Z the anonymous live homepage/downloads anchors and
DMG bytes verify; live1178bytefeed exactly matches sealedSHA256
ca5036bada568573ba93bd857db1ac4ae3ac8529059259698490900e785b090a and its Ed25519
signature verifies. Windows21/manual21links, retainedkit17 and canonicaljam404hold
remain. Proof `.verification/mac50/live-verification.json`; PRdescriptions also
carry final delivery. No distributed or sealed asset was replaced.

Local probe rework: initial homepage assertion allowed only a chooser; corrected
to the documented direct-anchor-or-chooser contract after observing approved direct
anchors. Firstprobe precededrollout and saw49; finalprobe validates50. No product
or gate was weakened. InstalledQA/124sourcefiles/249preservedfiles/settings/note
and realbrowserlogin/RunStop proof are retained in corrected candidate record.
FreshMac/schoolnetwork/novice/physicalgameplay/actualSparkledelivery remain pilot
limits; publication does not mark them passed. This completion receipt is local
maintainer history; no additional release or metadata change follows it.


## Mac0.5.50 published; download/feed promotion — 2026-10-25

[SourcePR199](https://github.com/codepetca/zero/pull/199) merged2de6bc54 after all11checks
passed integratedc923d2a4: [source](https://github.com/codepetca/zero/actions/runs/40211289366),
[browser](https://github.com/codepetca/zero/actions/runs/40211289363),
[Windows](https://github.com/codepetca/zero/actions/runs/40211289474). MainPR200's guided
jam work and evidence were preserved in a reviewed prose-only conflict resolution;
all41protected native inputs remain equivalent to built4675e862. Sol/high targeted
integration review and Luna/medium final candidate-doc review complete/clean.

The owner-authorized [native release](https://github.com/codepetca/zero/releases/tag/setup-v0.5.50)
targets prep66e6ce90 and contains exactly the sealed DMG. Draft target/singleasset,
authenticated draft download and anonymous published download match5,918,971bytes/
SHA2567effba8ea273dbff3629b6dca3ee84f0d3d9243d1fe67ada7d6ea892b67ae6c1;
public Ed25519 verification passes. No bytes were rebuilt or replaced after sealing.
This metadata promotion changes only native publication/snapshot, copies sealed
signedXML exactly, and changes feedJSON publication.status. Signed key/build/source/
URL/size/digest stay fixed; manualkit17, Windows21 and productionZeroJams hold stay.
Promotion review/CI/merge and live download/feed verification are separate final
gates recorded on the promotionPR and ignored `.verification/mac50/` receipts.
Installed native sign-in/Run/Stop/preservation proof is in the corrected candidate
record below. FreshMac/school/novice/physicalgameplay/Sparkle delivery remain unproven.


## Corrected Mac0.5.50 acceptance — 2026-10-25

The first private50candidate below was superseded before publication: real installed
browser sign-in succeeded but retained stale “Signed out of Zero” feedback. Commit
4675e862 clears only authentication-owned feedback; later runtime errors survive.
49focused integration tests pass, including cancellation/unavailable retry and
pending-sign-in/runtime-failure interleaving. Sol/high independent targeted review
of33553e9e..4675e862 is complete, no blocker; source/auth authority is unchanged.

Final build4675e862c993d5582bddf568ffb6254f5572decd, prep66e6ce901e116ce90466924514faf4cd514c4ee3.
Seal `dist/candidates/mac-0.5.50-66e6ce901e11/` retains13checksummed entries.
DMG5,918,971bytes/SHA2567effba8ea273dbff3629b6dca3ee84f0d3d9243d1fe67ada7d6ea892b67ae6c1;
AppleAccepted4079be41-9d30-4872-a64b-af4162ec28c2. Actual signature/staple/Gatekeeper,
source/archive/license/Maven and final feed/DMG Ed25519 checks pass. Sol/high
independent corrected-artifact review confirms13hashes,41protected equivalent
paths and exact source/manifest/feed agreement; no blocker. Native platform
assessment reused coordinator logs; reviewers did not repeat mounts. Effective
model and token cost unknown; review turns reused coverage, not duplicate full waves.

Installed acceptance: actual49→first50app replacement retained the authenticated
account, settings and48character unsaved note. Final50app was manually replaced;
because private same-version setup skips reinstall/reload, the official isolated
VSCode CLI force-installed its exact bundled VSIX and the normal Reload Window
command activated it. Installed critical source and kit VSIX hashes match the
final source/bundle. Real sign-out→primary Sign in to GitHub→existing GitHub
account picker→browser return→armorup/Start tutorial succeeds, clears stale status,
and requires no device code or new permissions. Run/Stop reaches App UI ready then
App stopped on a retained49starter; all249original source/build files, settings
hash and saved48character note match baseline. No originalstudent-project root
existed at baseline. This is manual replacement/explicit same-version QA, not an
actual Sparkle delivery or a fresh-device/school-network pass. No student remote
writes were performed. Both private seals/backups are retained. PR199/CI and
separate publication promotion remain gates. Detailed ignored proof:
`.verification/mac50/corrected-installed-acceptance.json` and corrected-* logs.


## Mac0.5.50 candidate preparation — 2026-10-25

Owner authorized mergePR198 and conditional50release after installed/normal gates.
PR198 merged73847c88 with11green checks. Clean build ecf95cd0, preparationfc7001e4,
core0.3.0/native50; signed/notarized/stapled seal contains exact DMG
5,918,773bytes/SHA2568120ada9ad2c999117615e0f6b7e4de67ccc4ea43f4d833005c2dc9220fe41b1 and signed feed.
Apple Acceptede880824d-30a3-48ef-912e-878d861d441b; actual app/DMG signature,
Gatekeeper, source/archive/license/extracted Maven and13checksum checks pass.
Root and34focused release/installer tests pass;2optional signing skips are
separate from actual artifact proof. Old code-flow guidance corrected beforebuild.

Private49rollback prepared; baseline student-project root absent, not a preservation
pass for earlier repositories. Explicit49starter249file fixture/settings hash and
48character unsaved note support subsequent installed acceptance. Exact candidate,
review/runtime/CI/publication receipts and limits: [candidate record](MAC-CANDIDATE-0.5.50.md)
and `.verification/mac50/`; final delivery links/results on source/promotion PRs.
Public49/feed/manual17/Windows21/ZeroJams production hold remain separate and
unchanged at preparation. No fresh-device/school/novice/updater-delivery pass inferred.


## Simpler desktop GitHub entry — 2026-10-25

Owner requested browser-only new sign-in and the main Start Page action as
Sign in to GitHub while signed out. Local branch codex/simplify-github-sign-in,
base77b371db. Removed the duplicate action, code command and automatic code
fallback; legacy saved device sessions retain identity/storage/secretless renewal.
The same main control becomes Start tutorial after sign-in, gated by verified
repository access. Sign-in itself never creates a project. Tutorials and Open
remain available signed out; stale actions and busy guards remain enforced.
No broker/PKCE/callback/permission/schema/JavaAPI/version changes or publication.

Root checks and69focused UI/onboarding/command/playground tests pass. Worker ran
128GitHubApp tests, final owned subset40pass. Actual CUA browser fixture using
production renderer verifies light/dark/highcontrast signed-out, ready and
install-disabled states, sign-in dispatch and keyboard Tutorials. Fixture actions
are simulated. Native Dev process launched, but computer controls selected the
installed profile rather than the separate Dev window: actual native interaction
and real OAuth could not be automated. On2026-10-25 the owner replied “yes, looks
good” to the requested manual Dev UI check (one sign-in button, no code option,
browser handoff). This is human UI smoke acceptance; completed OAuth/token
exchange and post-login native state were not separately reported. No installed
account/work change or remote write was performed by the agent.
Sol/high bounded implementation worker; parent owns UI/docs/integration. Effective
model/elapsed/token metrics unknown. Independent source-review receipts, exact
head and final verdicts retained in `.verification/simplify-sign-in/` with tests
and screenshots. Two independent Sol/high source reviews at0a525808 found no
actionable implementation issues; one P3 current-doc fallback inconsistency was
corrected in a docs-only batch. Targeted closure is recorded with those receipts.
Public49/metadataPR195 remain unchanged; next shipping requires
normal source/CI and a separately authorized new immutable release. Pilot limits
remain as recorded in LOCAL-MAC-01; no fresh Mac or school pass inferred.


## Mac0.5.49 authorized publication — 2026-10-25

Owner authorized publication after [sourcePR194](https://github.com/codepetca/zero/pull/194)
merged294d0c97 with all11checks and complete clean independent integration review.
Published the exact sealed one-DMG [Mac release](https://github.com/codepetca/zero/releases/tag/setup-v0.5.49),
target52fa3120, built e5953f05. Draft and anonymous public download match
5,916,593bytes/SHA256182b79fffebb7bce665db242a5867e5592a1510f62472ee86841262c14e879ee.
All13checksums, DMG/feedEd25519 signatures, staple andGatekeeper pass. No rebuild,
clobber or priorrelease mutation. This metadata promotion copies the exact signed
feed bytes (SHA256d97d488fe12ef607a72ec2b8ed4ef0c1d6eec84e6942070ff34a32d4440cfde2)
and promotes the verified installer/snapshot; review, exact-headCI and live
website/feed checks are recorded on its PR and `.verification/publish-mac49/`.
Manualkit0.5.17 andWindows0.5.21 preview retain their versions.
Fresh-Mac/school-network, physical nativeplay/novice and49productionSparkle delivery
remain separate unproven acceptance, owned by the user; no claims that publication
completes them. Candidate, pilot pack, projects/settings and private backups preserved.


## Mac 0.5.49 source PR / CI — 2026-10-25

Owner authorized source push/PR and CI, keeping publishing separate and taking the
fresh-Mac/school-network pilot. [PR194](https://github.com/codepetca/zero/pull/194)
targets main at base cebd3b8e. No source conflict or base sync is needed. Existing
candidate48/49 reviews and exact protected-source checks remain applicable;
27focused native/preview tests and root checks pass again. Full PR CI is selected
by the unchanged classifier. Cumulative source integration review and exact-head
CI results are retained on the PR; pilot gaps remain as recorded in LOCAL-MAC-01.
This step grants no merge, tag/release, feed/download/site/template publication,
student remote write, or production update activation. Candidate bytes and public
47delivery remain unchanged. Execution receipts: `.verification/mac-source49/`.


## Existing-Mac pilot LOCAL-MAC-01 — 2026-10-25

Ran the installed 49 pilot as far as the enabled Mac controls allowed. Actual
browser-first sign-in/cancel/retry, read-only HTTPS clone, native readiness for
Greeting/Study/Coin/current starter, three fresh installed WebFX exports and
embedded/external behavior pass. Study finished 3/3 and reset; Coin won with arrows
and WASD in both previews. Normal Quit→Zero reopen retained unsaved notes,304 copied
files and original repositories/settings. All 9 separate warm-cache CLI build/export/
validate checks passed under deny-network sandbox, with EPERM control,104.96s total.

Native physical-window input was outside the enabled app inventory. Cold fresh-Mac
setup, real school network/proxy/CA downloads and sign-in/clone, physically offline
GUI use and actual novice authorship remain unproven. Optional code fallback
reached the account-holder passkey step and was cancelled uncompleted; initial
signed-out state restored. No publishing, remote writes, broader permissions or
product code changes. Exact P01–P16coverage/gaps: [local result](pilots/mac-0.5.49/LOCAL-MAC-01.md).
Luna/medium independent result review clean at 6c0dce18; parent checked final cleanup.
Evidence `.verification/mac-pilot49/local-run/`; original sealed pilot pack unchanged.

## Mac 0.5.49 fresh-device / school pilot prepared — 2026-10-24

Prepared a supervised two-session [pilot](pilots/mac-0.5.49/README.md), source-backed
[IT inventory](pilots/mac-0.5.49/NETWORK.md) and [blank results](pilots/mac-0.5.49/RESULTS.md).
All16physical checks remain NOT_RUN. No account/network operation, publication or
product-code change occurred. Existing candidate49DMG bytes and public47feeds are
unchanged. Cold downloads, proxy isolation, native physical play, fresh WebFX,
offline rebuild/reopen and novice evidence are separate observed gates.

Ignored transfer folder/ZIP: `dist/pilots/mac-0.5.49-52fa3120f045` / matching `.zip`;
5,907,792-byte ZIP SHA256 `d4cca01caa49ffb4ed0794c9cf8a33755409995f0ecda68d265f641416684157`.
Prepared from06c51235;10file checksums, ZIP extraction/integrity, portable links,
exact reviewed-document copies and16unrun statuses pass. Source equivalence to
built e5953f05passes. Proof `.verification/mac-pilot49/`. Public provenance only;
no profiles, private backups, credentials or student repositories copied.

Sol/medium read-only source inventory and one independent Luna/medium complete
pilot-document review found no actionable issues (one review launch/wave, zero
fix batches). Effective model/token/timing telemetry unavailable; account usage
was41%weekly remaining at start, not attributable task cost. Root/diff checks pass.
Publishing, remote create/push/merge/Pages/ZeroHub and49updater delivery remain
separate; this preparation does not close fresh-machine/school/classroom adoption.

## Corrected local Mac 0.5.49 candidate — 2026-10-24

Clean reviewed source e5953f05 fixes task-discovery side effects, host task identity
collisions, repeated configured Run, stale ownership/trust timing and fast-exit
error reporting. Source fullsuite1,141pass/3Windows-PowerShellskips/0fail;19focused
pass. Signed/notarized/stapled candidate52fa3120sealed and independently verified.
Actual installed48→49preserves unsaved note/settings/projects and passes first Run,
picker stability, keyboard restarts, rejected retry/Stop, compiler Problem/recovery
and retained real WebFX Cmd+A. No push/publication/feed/site/template changes.
Public Mac remains47. Source review and artifact review are clean; fresh machine,
school network, physical Windows/native gameplay and production delivery remain
separate. Exact bytes, review receipts and limits: [acceptance](MAC-CANDIDATE-0.5.49.md).

## Live tutorial rollout and Mac acceptance — 2026-10-24

Source PR188 merged atdd4368dd765603c90b276faf0cce4f9a0c0938fe after all selected
checks passed on20c092d2: root/native/examples/lesson progression/site/package
40136183217; real WebFX/browser40136183105; Windows40136183121; isolated Linux
40136183142. Production deployment7305153156 reports success for that merge.
Actual production /docs exposes the current Zero UI, Actor face() and Zero keys;
Tutorial practice is separate from ordinary discovery and currently empty.
Broker PR190b376a903 and all three template PR1 publications are deployed/verified.
The current source preserves approved main PR191 profile-photo code exactly.

Actual source-based Zero Dev on this Mac completed fresh Greeting, Study and Coin
repository creation/clone, lessons0–11 code progression via editor UI, native Run
readiness and actual WebFX interactions. Greeting0–2, quiz3–7/10–11 and game8–11
pass their input/count/reset/win/refactor/caption/badge checks. ScoreDisplay was
copied between the actual student projects. Missing semicolon produced exactly
one Problem at Main27:50; its link selected that position. Correction/Run reached
the first game frame with zero Problems before Stop. Separate native-window
physical gameplay is not claimed.

CreditsBadge alone was extracted into the actual repository namespace
zero.contrib.r1432612868.tutorial_credits_badge. Check Library0.1.0 passed with
LibraryCheck and both finite consumers against its separate JAR. The extracted
game exported through WebFX and won with WASD and arrows, with badge and Restart.
README records checks/MIT credit and the optional original-contribution extension.
Initial New branch correctly required a first main save; after that, a supported
work-branch name, Commit & push and Merge to main succeeded. Anonymous public
reads independently confirm the UI-pushed heads:

- Greeting:59774687dd2b7ced6c52e242c9fc43d1b5776a99.
- Study:7fbd5ae54cce700747f3761e21c7e35fd40d9133.
- Coin:ba4db04a253b3e74f6b8f5612df94668090ae327.

The exact-commit practice GitHub form opened with the correct owner/repository,
folder/version/descriptor and existing policy revision. It was closed without
submission. Native lesson11 explicitly says publication is paused and retains
its optional original extension. Hosted core-dependent admission, accepted
listing/classmate installation and native releases remain separately held.
Browser-first sign-in and explicit code fallback both completed real GitHub
sessions; existing installed clients receive new client behavior only in a
separate release. No credential values were inspected or regenerated.

Method: student project actions used CUA native editor/browser typing/clicking,
including code comparison copy/paste. Maintainer publication/build/CI/provenance
checks are separate. An operator helper initially selected the prior project;
source was restored, explicit paths enforced and the actual resulting UI retested.
Embedded Cmd+A did not replace input once (Sam became SamAlex); external-browser
comparison remains. Combined physical key chords, physical Windows/Safari,
forced-expiry refresh, school networks and Pages publication are not claimed.
Proofs: .verification/live-tutorial-rollout/{mac-walkthrough.json,
STUDENT-WALKTHROUGH.md,student-public-heads.json} and retained screenshots/logs.
Temporary apps/auth/form/gallery tabs are closed; useful Zero Dev and the public
student Main code tab remain. Primary funding work and prior student copies stay
preserved. This accepts the authorized rollout, not the entire broader vision.

## ZeroHub play-count icon — 2026-10-24

Project card footers show a filled play triangle and numeric open count at left,
with stars at right. Tooltips and screen-reader text identify opens as repeated
Play-link activations, without claiming unique visitors or gameplay. Library
adoption text is unchanged; unknown counts stay hidden and observed zero shows.

All 189 website tests, production build (including TypeScript), root checks and
whitespace checks pass. Chrome/Playwright production-build fixtures verify zero,
one, unknown and ordinary counts, filled 14px icon, accessible unit and limits,
left/right footer alignment, 320px dark reflow and desktop light styling. Library
fixtures show the existing adoption text without a play icon. No real auth, star
or Play writes. Physical Safari/touch and text enlargement were not reverified.
Screenshots: output/playwright/zerohub-play-count/; review/CI/live receipts:
.verification/zerohub-play-count/ and the PR handoff.


Concurrent approved main dd4368dd was merged with practice-only metric suppression
retained. Combined-source 205 website tests, production build/TypeScript, root
and whitespace checks pass. Combined browser and integration review receipts
are recorded with PR192 and the ignored delivery evidence.


## Authorized tutorial publication and sign-in activation — 2026-10-24

Final source01fa7d48 passes all selected CI gates: root/native/examples/lessons/
website/package40135021342, WebFX/browser40135018654, Windows40135018544 and
isolated Linux40135018583. The final six standalone harness corrections passed
all six actual Mac checks and an old-stop negative control, with independent
Sol/high closure. Framework/Main/public template bytes remain unchanged by them.
The attempted merge met concurrent main PR191 profile-photo changes. Integration
396b1b61 retains incoming AccountMenu source/CSS byte-for-byte and preserves both
handoffs.205website tests/types/root and19independent auth tests PASS; complete
Sol/high five-file compatibility review has only an extra EOF blank line, removed
in this documentation receipt. New exact-head CI remains required. No release.

Owner authorizes the three template publications, browser sign-in activation and
real Mac student walkthrough through lesson11; native releases remain separate.
All3template PR1s merged after independent Sol/medium artifact review CLEAN:
Greeting6c8bb13c, Study7abe7590, Gameaed2f3e9. Anonymous pinned GitHub archives each
pass the exact95-file/bytes/executable-mode check and recorded scaffold digest;
public repository IDs/template status/main commit/tree are verified. No generated
output or private files were published. Current source publication gate passes.
Artifact review also ran26builder tests; previous native/WebFX checkpoint proof
shares94/95files with each minimal scaffold (Main is the completed checkpoint).

Integration preserves current main throughd24d87bb, including approved ZeroHub
sidebar/account/metrics and Play.Share.Learn. Parent merged6adb87dc/05ef3c49;
Sol/high worker resolved4source conflicts, retaining schema2 rejection before
compatible-policy intake and practice separation. Existing publisher policy/config
revisions and gates stay unchanged. Worker29sharing/205website tests/typecheck
PASS; parent55focused/root/websitebuildPASS. Preview actually shows current
sidebar/tagline and separate practice navigation; its unconfigured catalog error
is not a claim of production catalog availability.

Astra/high integration/security reviewed all38integration files and relevant
boundaries,81independent tests PASS. Sol/high compatibility reviewed the same
integration,180focused tests and all3public archives PASS. Both COMPLETE with
only2P3documentation findings; one2-file correction batch9bce780a and targeted
Sol/high closure COMPLETE/CLEAN. No runtime correction. Prior phase and auth
reviews remain applicable to byte-identical implementations. Integration ledger:
2initial reviewers+1targeted turn,1fixbatch,0unresolved findings. Effective model,
tokens and elapsed effort unknown. Template review is a separate1turn artifact
review, no corrections. Exact-head GitHub CI still pending at this record.

GitHub App UI confirms exact desktop callback added alongside the existing Hub
callback; wildcard matching remains off and Device Flow remains enabled. Existing
server credentials are reused, not regenerated/read. Vercel production flag
ZERO_DESKTOP_GITHUB_ENABLED=1 added; reviewed source deployment/live OAuth and
student walkthrough remain pending. No native release or publisher config change.
Proofs: .verification/live-tutorial-rollout/{public-verified,template-candidates}.json,
focused/root/build logs andgithub-callback.png. PR188 carries source activation.

### CI-discovered Zero Dev sample correction

Final-head390e8972 passed Windows real JavaFX/cached rebuild and isolated Linux
checker, but source review correctly stopped at missing PlayerInput/CreditsBadge
in the maintained Zero Dev assembler. Its old4-class list no longer matched the
6-class checkpoint11. Add the two source classes with the existing preserve flag;
fixture inputs now come from the canonical checkpoint directory, with a complete
emitted-class regression. The new regression fails on the old assembler and all
8Dev tests pass after correction. Existing4scratch source files are byte-identical
after preparation; two missing helpers were seeded.

Actual smoke then exposed an old harness assumption: Restart fired during draw
uses the documented deferred showGame commit, so checking focus inside the same
draw precedes the commit. The harness now checks focus at the next update before
NativeFocus can request it. The same game passes real frame movement/win/Restart/
recollection; all native framework/input/media checks and21UI tests pass, ending
ZERO_DEV_SMOKE_OK. A disposable negative control omitted only contentChanged's
focus request: it fails at the next-frame Restart focus assertion, demonstrating
that focus repair cannot mask this check. No framework or tutorial bytes changed.
Root check PASS. Corrected-commit independent review and CI follow before merge.
The earlier checker Java-version setup timeout passed on the unchanged final-head
checker rerun; infrastructure cause is plausible but unproven. No check was relaxed.

### Hosted JDK evidence preparation

Browser run40128845988 built all10WebFXfixtures and completed130ordinary browser
assertions, then failed while sealing tool identity at the hosted JDK's linked
lib/security/cacerts. Mobile checks/final API coverage were not reached. Strict
api-evidence traversal is retained. Both native JDK17 and browser JDK21 jobs now
snapshot only that selected certificate link into an ordinary file before any
execution/evidence. Bytes and permissions are preserved, the original shared
target is unchanged, linked parents are refused and unrelated links still fail
strict traversal. The CLI requires hosted-Linux CI markers as an accident guard.
No developer/student JDK or publisher configuration is changed.

Correction8fafde02:37CI/evidence tests PASS0skip androotPASS. Independent targeted
Astra/high review COMPLETE/CLEAN over5files/immediateboundaries; independently
37tests anddirectjavaToolFileslink-rejectionprobePASS. Dev correction20b9291b
also has complete clean targeted Sol/high review with8independent tests. Current
integration review ledger:2initial+3targetedturns,3fixbatches,0unresolvedfindings.
Actual corrected-hosted execution, deployment/liveOAuth andstudentUIstillpending.

### Executed Maven realm evidence correction

Hosted native run40129914693 completed the actual game and Padding checks, then
correctly refused evidence whose old descriptor-based dependency inventory named
an unused, absent commons-io2.2. Correctioned619550 records Maven's actual plugin
class realms, retaining exact selected JAR identities and classloader order.
Incomplete/malformed transcripts and linked or changed selected inputs fail;
receipt reload reparses the retained transcript before validating input bytes.
No broad debug output, cache inventory substitution or relaxed scanner is used.

35focused tests, root checks and all7actual native cases PASS. A separate isolated
repository with commons-io2.2 absent also passes Padding and receipt reload;
15covered targets/371gaps are expected for that partial case. Independent
Astra/high targeted four-file review COMPLETE/CLEAN, independently35tests and
the actual Padding reload PASS. Full evidence is retained under
.verification/live-tutorial-rollout/maven-realm-full-evidence. Corrected hosted
CI remains required. Ledger now2initial+5targeted turns,4fixbatches,0unresolved
review findings; effective configuration/tokens/timing unknown. Latest browser
run40130988588 failed separately and is under investigation, not accepted.

The isolated broker PR190 (8425c52a) copies the already-reviewed implementation
without the broader evidence tooling changes. Independent Sol/high integration
review COMPLETE/CLEAN;19auth/189website tests, typecheck and root checks PASS.
Its selected GitHub CI gates, production deployment and actual sign-in remain
pending. No native release is included.

### Live deployment and Mac return-listener correction

PR190 merged atb376a903 after every selected GitHub gate passed. Production
deployment2szA4vDjUBVoYcPLxLhqbjuuXXpr is READY at that SHA. The public desktop
start endpoint returns200/no-store with the registered client ID. Actual Mac
Zero browser authorization reaches GitHub's account chooser without a code;
selecting armorup returned HTTP431 from the local listener, so completion was
not accepted. The explicit code fallback subsequently completed real GitHub
authorization and restored armorup in Zero. A fresh public Greeting tutorial
repository was created/cloned through the editor from the updated template.

Correctionbb552fa9 raises only the bounded listener header cap to64KiB while
retaining8KiB URLs and all callback identity guards. Synthetic9/32KiB cookies
reproduce the old failure and pass the correction;70KiB still receives431 without
exchange and a subsequent valid callback recovers. Real browser header/cookie
values were not inspected; accumulated loopback cookies are a plausible cause,
not an observed value.42author auth tests/root PASS; independent Astra/high
two-file closure COMPLETE/CLEAN with38tests/0skips. Actual Mac retry is pending.

The separate browser coverage correctionbbdf0c3b presses six previously omitted
keys and awaits exact completed Java assertions before retaining the snapshot.
All10builds/130desktop/136mobile assertions passed on the earlier run, but its
six coverage gaps correctly failed the gate.39focused tests/root PASS. Sol/high
cumulative integration review through71a77006 COMPLETE/CLEAN,54independent tests
and retained native evidence reload PASS:193/193native targets. Final corrected
hosted browser/CI and the full student walkthrough remain required. Ledger:
2initial+6targeted+1integration turns,6fixbatches;0unresolved findings. Native
release and hosted core-dependent library admission remain separate.

The corrected Mac browser retry passed atbb552fa9: account chooser → armorup →
Returning to Zero, followed by editor armorup/account menu. No code was entered.
Greeting0–2 fresh-template WebFX interactions passed and Commit & push confirmed
Pushed to main. Study was created/cloned; the remaining walkthrough is in progress.

Hosted browser40133171869 at184f4114 now PASS, including its selected compatible
gate. Root40133172061 passed the complete native/Dev step, then failed an older
finite-example harness that called stop() before firing Restart; stop disables
the root. Correctioned3f9d87 uses pause() in four live-event cases, adds enabled
Start/Restart assertions and retains stop() for cleanup. Four actual Mac examples,
fresh reproducible Starter UI/exact-JAR check and both packaged examples PASS.
Restoring early stop() fails the enabled-Restart assertion. Sol/high one-file
targeted closure COMPLETE/CLEAN; corrected hosted root execution remains required.
No framework/student-source change. Ledger2initial+7targeted+1integration turns,
7fixbatches,0unresolved findings; effective configuration/tokens/timing unknown.

## Tutorial readiness and browser-first sign-in — 2026-10-24

Local source only. Tutorial phase87a9b4ef prepares the three coherent current
scaffolds and verifies recorded scaffold digests before NEW Start tutorial forms
or repository creation. Existing Open/Clone/Run remain independent. Official
publication metadata remains stale, so the strict publication checker intentionally
fails for all three templates. This is recorded evidence, not a live guarantee of
mutable remote contents; direct GitHub links/manual Clone stay outside the gate.

70focused+17legacy tests passed. Fresh generated Greeting checkpoint2, Study7 and
Coin11 each passed an actual finite native behavior check and project-owned
saved-builder GWT export. Actual browser UI: Greeting Sam→Hello, Sam!, Study
Correct/attempts1/score1, Coin startup score0/threecoins/CreditsBadge. New browser
win is not claimed; native checks cover win/reset. Actual Mac Start tutorial stops
with useful stale-template guidance before repository forms. The failed public
walkthrough clone is preserved separately. Independent Sol/high readiness review
COMPLETE/CLEAN over all18files. Full-suite follow-up fixed fixture-only publication
evidence, the offline reader's exact practice URL and authored link rendering;
58focused onboarding/reader/content tests pass. Actual Mac lesson11 renders the
practice button and retains the optional original contribution extension.

Browser authadfdc267 with corrections throughaa8d4c3d defaults to GitHub browser
authorization, keeps explicit Start Page/command code sign-in and offers that
fallback on unavailable browser service. The server is OFF by default. A fixed
first-party broker, state/per-flow HttpOnly cookie, desktop-held PKCE verifier,
short-lived purpose-separated seals and temporary IPv4 listener bind the return.
Access/refresh tokens never enter callback URLs/cookies; the server does not
persist desktop tokens. SecretStorage marks the issuing flow. Legacy device
sessions retain direct secretless renewal; browser sessions use server renewal.
The inherited lock/uncertain-rotation/reconnect and account drift guards remain.
GitHub enforces one-use OAuth codes; there is no local durable replay database.

147focused auth/start checks passed, then19account-selection/routing and28final
server/website-learning checks passed; website author reports190/190 full tests.
Root check and final website typecheck pass. Controlled browser UI exercised the
actual provider/client/server modules against fake GitHub: browser sign-in
completed without a code and explicit code fallback completed a device session.
These are local protocol proofs, not live GitHub OAuth or native SecretStorage
acceptance. Real Mac source editor retained armorup after reload and discovered
Zero: Sign in using a code; no existing account was removed for QA.

Independent initial Astra/high security and Sol/high compatibility reviews covered
all24files plus dependencies. Both found the same P2 missing account selection;
prompt=select_account and query/reconnect regressions close it. Targeted Sol/high
closure covered all9correction files and immediate boundaries, COMPLETE/CLEAN;
3focused checks independently pass. Auth ledger:3reviewer turns,1initial and
1targeted wave,2correction commits,0unresolved findings. No additional full wave
was needed: targeted closure plus unchanged initial coverage covers source head
aa8d4c3d. Effective configurations, tokens and elapsed effort are unavailable.

Full extension/configuration matrix:1,134tests,1,131passed,0failures,3existing
Windows/PowerShell checks skipped on this Mac (320.75s).

Proofs: `.verification/tutorial-readiness/builds.json`,
`.verification/browser-auth-ui/{browser-session,device-session}.png`, focused/full
logs and `.verification/tutorial-readiness-auth-receipt.json`. Owned test servers
and browser tab stopped/closed; original Zero Dev watcher/profile preserved.
Physical Windows/Safari, deployed web OAuth, live refresh/revocation and school
network return behavior remain unproven. Activation requires separate website
publication, matching server secrets/flag and exact App callback registration.
No push/PR/merge/deploy, official tutorial publication, App settings/secret changes
or release occurred.

## Native compiler recovery — 2026-10-24

Local source fix: the Zero native task owns a separate compiler diagnostic
collection, reset at new Run and retained after failed exit/Stop. Actual Mac UI: lesson11 Coin Main line22
missing semicolon produced one Problem; double-click selected Ln22/Col50.
After correction and Run, Problems cleared while status showed “App running ·
first game frame ready”, without Stop. Stop separately retained the current
failed-build error. Repeated the same failure/navigation/correction sequence via
Tasks: Run Build Task: exactly one Zero Java compiler Problem, then No Problems
while first-frame-ready. Final source saved; app stopped.
The first background-matcher implementation passed this UI sequence but was
rejected by independent review: VS Code's watching collector can clear delivered
errors on delayed failure exit. It was replaced with explicit compiler ownership
and delayed-failure/Stop/new-run and bounded streaming-parser regressions.
Early PTY output and reconstructed configured tasks are covered by metadata
replay/execution identity tests. Actual host testing also exposed VS Code's
configured-matcher precedence; the retained matcher name is now inert under a
separate owner, preserving pinned project files and the standalone inline matcher.
39 focused task/runtime/menu tests pass, zero skips; root checks and diff check
pass. The broader test initially exposed missing saved-check state bindings in
the playground renderer fixture; those bindings are now supplied and it passes.
No public Java API, WebFX output or student project build files changed. Physical
Windows and standalone fallback task recovery were not exercised. Independent
Sol/high source review through aec1468f COMPLETE/CLEAN. Five reviewer turns
(one initial, three targeted, one host-merge investigation), three remediation
batches, four accepted findings fixed; effective configuration/tokens/timing
unknown. Logs/receipt: .verification/compiler-recovery*. No framework push,
publication or release.

Connected-repository UI attempt: GitHub device code retry reached Codepet Zero's
authorization page. User confirmed its displayed Starring permission step;
Authorize led to sudo/passkey confirmation, which timed out. Editor sign-in was
cancelled. No repository create/clone/commit/push or library extraction was
completed; live transport acceptance remains unverified. No bypass, credential
copy or alternate authentication was used.

## Website GitHub profile photo — 2026-10-24

Signed-in headers load the public GitHub avatar directly by the existing
verified numeric account ID. A 44px circle shows the initial while loading or
after an error; loaded photos hide the initial. Image state is keyed by account
ID. Anonymous CORS and no-referrer avoid sending credentials or page paths to
the avatar CDN. Auth/session shape, permissions and API request count are unchanged.

All 189 website tests, production build (including TypeScript), root checks and
whitespace checks pass. Chrome/Playwright fixtures verify a real public Octocat
avatar (88px source,44px circle), delayed load O→photo,404 fallback, failed-photo
account A→account B loading its own image without a page reload, mock sign-out
removing the photo and restoring focus, and dark/light plus320px reflow. The
menu still opens from the photo and Escape restores focus. One initial CLI
loading-test syntax mismatch was corrected; the final loading test passed.
No real OAuth/star/Play writes; account identity was mocked and public CDN
images were real. Physical Safari/touch and text enlargement were not reverified.
Screenshots: output/playwright/zerohub-profile-photo/; delivery/review/CI receipts:
.verification/zerohub-profile-photo/ and the PR handoff.


## Website GitHub initial avatar — 2026-10-24

Signed-in profile triggers show the uppercase first username character in the
existing purple/on-accent colors. The full username remains in the accessible
name and tooltip. Signed-out and attention icons, menus and auth are unchanged.

All 177 website tests, production build (including TypeScript), root checks and
whitespace checks pass. Playwright/Chrome fixtures verify fixture-user → F,
44px circular target, white-on-purple in light mode and dark-on-light-purple
in dark mode, 320px reflow without overflow, menu/Escape focus, and local mocked
sign-out returning to the profile icon. An injected session 503 retains the
attention icon and label; no initial persists while disconnected. No real
OAuth/star/Play writes or extra GitHub request was introduced. Physical
Safari/touch and text enlargement were not reverified. Browser screenshots
are ignored in output/playwright/zerohub-profile-initial/; delivery/review/CI
receipts remain in .verification/zerohub-profile-initial/ and the PR handoff.

## ZeroHub exact tagline — 2026-10-24

Owner-selected tagline is now exactly “Play. Share. Learn.” The lower
description, divider removal and layout are unchanged. All 177 website tests,
production build (including TypeScript), root checks and whitespace checks pass.
Reuse the unchanged paragraph/layout and interaction coverage from PR186; the
replacement text is shorter. Final production text/source verification and
review/CI receipts belong in the PR handoff and ignored
.verification/zerohub-tagline/.

## ZeroHub sidebar introduction — 2026-10-24

Removed the vertical divider, added “Discover and share Java projects.” below
the title, and placed a short playing/libraries/sharing description below the
buttons. Existing sidebar/gallery and mobile layout remain intact.

All 177 website tests, production build (including TypeScript), root checks and
whitespace checks pass. Chromium verifies desktop dark copy placement, 0px
sidebar border, readable 16px tagline/14px description, no sidebar clipping, and
320px light/dark stacking without horizontal overflow. No real auth/star/Play
writes. Physical Safari/touch and text enlargement were not reverified.
Review/CI/live evidence: PR handoff and ignored .verification/zerohub-sidebar-copy/.

## ZeroHub sidebar layout — 2026-10-24

Desktop discovery now places the title, search, purple Share action and vertical
Projects/Libraries filters in a sticky 240px sidebar, with the gallery at right.
At 800px and below, the controls stack above the cards. Existing card, identity,
metrics and exact-release semantics remain intact.

All 177 website tests, production build (including TypeScript), root checks and
whitespace checks pass. Chromium production-build fixtures verify 1280px
light/dark two-pane placement with 304px square cards; 320px/390px stacked
controls; 801px sidebar reflow; no horizontal overflow; at least 44px controls;
Search → Share → Projects keyboard order; search filtering, Libraries selection,
withdrawn exact-release selection without substitution, and details/Escape focus
restoration. No real auth, star or Play writes. Physical Safari/touch and text
enlargement were not reverified. Review/CI/live receipts are in the PR handoff
and ignored .verification/zerohub-sidebar/.

## ZeroHub sharing action emphasis — 2026-10-24

Share your work now uses the existing purple token for a tinted fill, border
and semibold label. Hover deepens the tint; size, position and link are retained.
All 177 website tests, production build (including TypeScript), root checks
and whitespace checks pass. Chromium checks cover dark/light phone styling,
320px inline reflow without overflow, 44px action height, and the existing 3px
keyboard focus outline. Desktop uses the same treatment. No auth, star or Play
writes were performed. Physical Safari/touch and text enlargement were not
reverified. Review/CI/live receipts: PR handoff and ignored
.verification/zerohub-share-emphasis/.

## ZeroHub header cleanup — 2026-10-24

Shared profile dropdown replaces the standalone theme button; it contains
GitHub sign-in or username/Sign out and appearance switching. ZeroHub removes
the subtitle/account row, reduces title spacing, aligns sharing with the filters,
and uses an inset search icon with the “search zerohub” placeholder.

All 177 website tests, TypeScript, production build, root checks and whitespace
checks pass. Chromium production-build fixtures verify signed-out and connected
states (no duplicate sign-in), guarded local sign-out/focus restoration,
connection failure/Retry/focus restoration, Tab and Escape, outside dismissal,
light/dark switching, search filtering, and 320px/390px inline toolbar reflow
without horizontal overflow. No real account, star or Play writes were made.
The independent review identified hidden OAuth callback failure feedback; the
correction shares that state with the profile trigger and automatically opens
the existing failure/sign-in content after a failed or cancelled callback.
Physical Safari/touch, text enlargement and real OAuth were not reverified.
Review/CI/live delivery receipts are retained in the PR handoff and ignored
.verification/zerohub-header-cleanup/.

## ZeroHub inline flag and stars — 2026-10-24

Owner aligns the flag at the right of the username/version row in project
popovers and stars at the right of visits in the compact-card footer. This is
pure markup/CSS.177website tests, TypeScript, production build and whitespace
pass; browser alignment, review, CI and live delivery receipts belong in .verification/zerohub-inline-actions/ and the PR handoff.

## ZeroHub title information control — 2026-10-24

Owner places the single availability-colored info trigger in the old top-right
About/question-mark position. The old control showed the description; the
replacement opens the existing full details popover. Footer retains visits and
one borderless star control. Shared status/report/details rendering is pure,
without mounting another authenticated feedback control in the heading.

177website tests, TypeScript, production build and whitespace pass. Chromium
checks verify top/right0px offsets, one44px info trigger per card, none in the
footer, Play→Info→Star keyboard order, Enter/Escape focus restoration, both
availability states and320px light/dark popover reflow with no horizontal overflow.
The readable light status green remainsrgb(21,128,61). Physical Safari/touch and
text enlargement are not reverified. Review/CI/live receipts and final delivery
belong in the PR handoff and ignored .verification/zerohub-header-info/.

## ZeroHub visit labels and star styling — 2026-10-24

Owner follow-up changes the display to visit/visits and removes the star-control
border/background in both library and compact project cards. The expanded request
adds one native availability-colored info popover to each compact project card,
containing description, status/time, author/version and report flag. Counting/storage,
GitHub star behavior,44px targets and focus outlines remain unchanged. All177
website tests, typecheck, production build and whitespace pass. Browser and
independent review receipts are retained in ignored .verification/zerohub-visits/;
Chromium desktop/320px fixture checks verify native toggling, outside dismissal,
Escape and focus restoration, borderless44px stars and both availability colors.
The readable light-theme status green was corrected after review; final color,
390px and production verification remain in receipts/PR handoff. No physical
Safari or touch-device acceptance is claimed. This follow-up changes no
Free-plan resource or publisher source pin.

## ZeroHub metrics — implementation and publication preparation, 2026-10-24

Vercel-native Free setup follow-up: integration credential-pair precedence,
partial-pair rejection, preview isolation and a disable switch pass the focused
15-test metrics suite, all 177 website tests, typecheck and production build.
Independent review of `230401b3` is complete with no findings. After the owner's
terms acceptance, Vercel provisioned `zero-hub-opens` on Free with creation
metadata autoUpgrade=false, prodPack=false and primaryRegion=iad1. The connection
result and dashboard confirm only `zero` Production, Free/500K monthly commands
and Available. Integration credentials are injected; their values were not
copied or printed. Screenshots and sanitized CLI receipts are retained locally.
No application or publisher deployment occurred. The current public site has
not yet run the new counters, so actual application counter writes/durability
remain unverified until separately authorized publication.

The implementation adds aggregate Play opens and library adoption from accepted
shared-game dependency declarations. All 176 website tests and 86 sharing tests pass;
four existing Docker/managed-environment checks skip. Website typecheck and
production build, root configuration/syntax/local-link check and whitespace
check pass. New checks cover frozen-source extraction, immutable evidence,
unknown historical coverage, repository deduplication, withdrawal/version
selection, interrupted delivery/recovery, origin and input validation, atomic
counter protocol, preview isolation, batching/cache, provider failure and labels.

Controlled browser checks pass primary/middle/keyboard Play and original-URL
navigation when the metrics POST fails; 320px light/dark reflow, library partial,
unknown/observed-zero and usage disclosure states pass. The thirteen-library
regression verifies lazy bounded loading after scrolling to the last card.
Independent complete review of `67031a42` found one P2 first-twelve-only metrics bug;
the corrected path uses visible-card batches and a 25-ID unit regression. Targeted
Sol/high review of `76f52630` is complete with no blockers. Together with unchanged
initial coverage this covers the final code. Review used two turns, one fix batch
and no extra integration wave; effective model/tokens/elapsed telemetry is unknown.
Browser fixture screenshots and action receipts are kept in ignored
`.verification/zerohub-metrics/` and `output/playwright/`. Review verdicts are
recorded alongside them. Fixtures do not establish hosted Redis durability,
production counter writes or adoption rollout. No resources, credentials,
publisher pins, student binaries, public registry entries or production website
were changed. Physical touch/Safari/Windows/Linux are untested. The operational
plan and compatibility rollout are in [metrics](ZEROHUB-METRICS.md).

Publication compatibility at e3f3218a: full sharing90pass/4Docker-only skips and
rootcheck pass. Two fresh independent Sol6.1/high reviewers completed the entire
five-file delta from2dc0611e; no findings. Security reviewer ran26focused tests,
compatibility reviewer22; both confirmed checker/verifier/workflow byte identity
with shipped11c545. Source review is complete; actual CI/merge/deployment and live
receipts are tracked in PR179 and ignored publication records. Review budget:
2launches/1initial wave/0fix batches, no further wave required; effective model,
per-turn tokens and elapsed reviewer time unavailable.

## System editor appearance — 2026-10-22

New Zero settings enable native OS light/dark detection. Existing settings remain
preserved. In the owner's existing Zero window, enabling the setting visibly
changed the sidebar, Start Page and Tutorials to dark, matching macOS Dark.
Source PR171 passed the complete release/browser/Windows CI workflows and suites
atccf060f1, then merged0b4a2ec2. Local configuration,17installer tests,319native
assertions and extracted kit Maven checks pass. Signed/notarized/stapled Mac46
and anonymous exact-byte download verification pass; signed feed metadata is
awaiting promotion. Independent source and sealed candidate reviews are clean.
No OS appearance roundtrip, fresh-machine, physical Windows/Intel or46install
claim. See EVIDENCE.md for exact source, CI, notarization, digest and review receipts.

## Corrected editor popups — Mac0.5.43 publication, 2026-10-21

https://github.com/codepetca/zero/pull/162 merged as 63bbf25d96a2ff953c48f806a2f7a0b23f041575 with five exact-head checks.
Build 27c18737c0f21bdaeed419b562e8b29227e399a7; measured manifest b1fb96ce99b6f9b7b50fa19b5b0307cf8fca54c2; sealed candidate mac-0.5.43-b1fb96ce99b6.
Apple Accepted 959aaad8-6d64-40b9-bbee-f95463392a5d; staple and actual app/DMG Gatekeeper passed.
Public DMG 4602116 bytes SHA256 53d1b32079f30d063eda59f7a49a0504dedb34ee136378979a5725a0f908670a matches sealed candidate,
authenticated draft and anonymous download. Signed feed advances42→43 using the
same feed URL and public signing key.

The shared popup helper now renders the requested short title above text entry
and the keyboard hint below it. Commit & push and Publish show Commit Message
above an empty field. Stable-version detection keeps native InputBox fallback
before1.108; proposed-only setters in1.106–1.107 are never invoked.
55focused and16isolated recovery checks passed; broader167passes/1recovery timeout
under parallel load passed on the isolated rerun. Configuration and99release
checks/2skips passed. Independent initial/correction/version source reviews passed
with one accepted compatibility P2 fixed. Candidate/promotion reviews and final
website/CI/public-byte evidence are retained under primary ignored
.verification/popup-release0.5.43 at completion. Effective model, per-task tokens
and attributable active time unknown; weekly36%remaining and healthy269GB at start.
Native rendered-popup/update, live student Publish and physical Windows remain
user acceptance checks. Prior public assets, Windows21/manualkit17 and primary
funding work preserved. No account credentials changed.

## Prompt titles and keyboard hints — local correction, 2026-10-21

Installed Mac0.5.42 still uses the shared QuickPick wrapper that puts the keyboard
helper in the title and uses the requested label as placeholder text. The earlier
Commit Message/title edits remained uncommitted in the primary funding checkout;
changing those call sites alone would not fix the wrapper.

Local branch `codex/prompt-title-hint` now uses a short title above the input and
`<Enter> to confirm · <Esc> to cancel` in the prompt below. Commit & push and
Publish use the explicit `Commit Message` title and an empty input. Supported
editors before1.108 use native InputBox; the version guard avoids proposed-only
QuickPick.prompt setters in1.106–1.107. The fixture now preserves title, placeholder
and prompt separately. Enter/Escape, validation, stale async results and fallback
coverage pass.

Final focused55/55 passed; the broader sweep passed167 with one unchanged recovery
10s timeout under parallel load; isolated recovery16/16 passed. Initial test run
without generated design/lesson fixtures was stopped and rerun after preparation.
Syntax and whitespace pass. Independent initial Sol/medium review found the
proposed-API compatibility P2 and the stable-version guard corrects it. Exact
review/check receipts are retained in ignored `.verification/prompt-title-hint/`.
No new installer, native prompt rendering or live Publish flow was tested. No
student-project commit/push, account change, source push/merge or release occurred.
The primary dirty checkout and immutable Mac0.5.42 remain intact.

## Publish commit/push — Mac0.5.42 publication, 2026-10-21

https://github.com/codepetca/zero/pull/160 merged as f994c178704a553e35e088a383b186dc0b5258e2 with five exact-head checks.
Clean build 5e877200510fbbc209145c75d8385cd87caac1b0; measured manifest 462166892a0ba937c423e92e952ffae617ad851a; exact candidate mac-0.5.42-462166892a0b.
Apple Accepted 269100f6-79b9-45d6-9a28-a3b2ab8ff719; staple/app/DMG Gatekeeper passed.
Public DMG 4601119 bytes SHA256 37316ab8f7f5e9af1134f2140918146a11bd154eedf3849c92cc7a5c92976d45 matches sealed candidate,
authenticated draft and anonymous downloads. Signed feed advances40→42.

Publish now saves open files, commits changes when needed, pushes main and deploys
that exact version. Already committed work needs no message. Change branches get
Merge to main guidance. Cancellation/failure stops publication; verified results
keep Open app/Copy playable link and log the URL. Existing native Explorer retained.
85affected source tests,99release/2skips,162website/type/build, exact kit and
candidate verification passed; earlier publisher45+1preflight coverage reused.
Full source safety/compatibility, cancellation correction, main integration,
version correction and exact candidate reviews passed. Promotion/live evidence
and review ledger are retained under primary ignored
.verification/publish-flow-release0.5.42 after completion. Effective model,
task-attributable tokens and active time unknown. Weekly42%remaining, healthy
storage at release start. Native editor/update and live student Pages acceptance
are owner smoke tests; physical Windows/fresh-machine flows untested. Prior
immutable versions, Windows21/manualkit17 and primary funding changes preserved.
No account credentials changed.

## Publish saves source before deploying — local implementation, 2026-10-21

Branch `codex/publish-save-deploy`, source `264ebcd7` on base `9ad376d9`.
Publish now hands pending main changes to the existing guarded uploader, asks for
an ordinary commit message only when creating a commit, pushes existing commits
without another message, and revalidates the exact uploaded SHA before deployment.
An already uploaded main skips upload. Change branches get Merge to main guidance.
Cancellation/failure stops deployment. Verified live results keep Open app/Copy
playable link in the sidebar and include the actual URL in Zero Output.

Final UI/native upload suite81/81; affected Git/prompts103/103; existing full
publisher regression45/45 plus added upload-preflight1/1; additional bundle,
verification, migration, upload-auth, extension and workflow checks50/50.
These suites overlap. Configuration/syntax/doc-link and whitespace checks pass.
GitHub responses and network dispatch are mocked; Git fixtures are disposable.
Native VS Code interaction, live GitHub Pages and physical Windows were not tested.
No push, merge, installer release, deployment, visibility or credential change.

Independent GPT6.1Sol/high safety and compatibility reviews completed the full
nine-file initial diff. One P2 late-cancellation race was reproduced and fixed by
propagating synchronous Publish cancellation/live-mode checks into transport's
final session guard. Targeted independent review accepted the complete three-file
delta and independently passed3 regression cases.3reviewer turns/1initial wave/
1targeted wave/1fix batch,0unresolved findings; effective model, tokens and
attributable time unknown. Weekly43%remaining and healthy274.7GB at start.
Logs, prior CURRENT and review ledger: ignored `.verification/publish-save-deploy/`.

## Tutorials/API publication preparation — 2026-10-21

PR159 integrates main70a72b04 without native/release changes. Fresh176website/
tutorial tests, root checks, website typecheck and production webpack build pass.
Full initial review plus main-sync/README delta reviews cover source0bf923d1;
3reviewer turns,1documentation correction batch,no remaining actionable findings.
Prior compile/browser coverage applies to unchanged source. Final exact-head CI,
merge and live website proof are in primary ignored
`.verification/docs-simplification-publication/` after completion. Native editor,
physical mobile/WebKit and browser/text zoom limits remain as recorded below.

## Tutorials and API documentation — local, 2026-10-21

Full website and focused native tutorial suites pass; final focused28tests cover
API inventory, tutorial content/reader and legacy destinations reaching real
headings. Root checks, website typecheck and production webpack build pass.
Checkpoints0,2,8,10/game compile. Exact new settings/font snippets also compile
together in a generated Greeting scaffold. Independent complete31file review
at35eb05e9 found no actionable issue. API declarations and production Java unchanged.

Real IAB verifies API search/jump, old app-guide/UI chapter redirects, two-entry
Help and teacher navigation, light/dark and Tab-to-search. API/lesson2/Help320px
iframe layouts inspected; cross-frame mobile pointer actions unavailable.
Physical mobile, WebKit, text/browser zoom and native editor/Windows interactions
not tested. Receipts/screenshots in `.verification/docs-simplification/`.
One unchanged obsolete lesson9 fragment remains in the retained UI source guide;
new lesson/API/help links are valid. This is local source, not a published update.

## Passing the app to Player — local docs, 2026-10-21

29 focused checks pass: `node --test extension/test/tutorial-content.test.js
extension/test/tutorial-reader.test.js website/tests/learning.test.mjs`. The first
reader run lacked the generated tutorial bundle; running the existing
`node scripts/prepare-tutorials.mjs` resolved it before the passing run.
`node scripts/verify-project-progression.mjs --compile-only --only=8` compiles.
Website preparation includes the updated docs; rendered Markdown exposes the
new lesson8 heading and both guide links resolve to its `/tutorials/8` fragment.
`git diff --check` passes. Independent complete source-doc review at5e7d62b4
found no issues. No runtime Java or API changes, native interactive/OS checks,
push, deployment or installer release. These docs remain local.

## Native Explorer — Mac0.5.40 publication, 2026-10-21

https://github.com/codepetca/zero/pull/157 merged as 5eb1e8952344166f67fbbd59c5d9c216ad8c64b5 with five exact-head checks.
Clean build e508cf063223870a503c014d50a2876fc516907c; measured manifest aed95fca0806198bb093c522110d2f195cf82337; exact candidate mac-0.5.40-aed95fca0806.
Apple Accepted 9a9d5e62-182a-44b3-927e-3869f3e45e86; staple/app/DMG Gatekeeper passed.
Public DMG 4591706 bytes SHA256 702f63902c61179413ab016bb0a99fcb17068a8619308b447711ca923d62a800 matches sealed candidate,
authenticated draft and anonymous public downloads; feed advances39→40.

78affected checks plus corrected project-menu regression, root checks,116release/
2skips,159website tests/type/build and kit verification passed. Complete source and
CI-correction review plus measured candidate review passed. Initial obsolete test
was corrected without runtime changes and final build uses the corrected source.
Chromium checked actual controls HTML themes/narrow200/240px,200%text and menus.
Final source CI passed890tests/3skips. The bundled general student README still
uses the earlier Files menu label in its helper section; the teaching menu is
New. This nonblocking guide carryover is recorded for the next immutable version;
the current public setup guides name New. Native Explorer itself was not simulated. Source/metadata exact-head CI, review,
production/live and retirement receipts are preserved in primary ignored
.verification/native-explorer-release0.5.40. Native Explorer order/selection/rename/
drag and Mac update interaction await owner smoke test under the prior Code Key
hold. No native VSCode launch or credentials changes; Windows/fresh-provider flows
remain untested. Prior immutable versions and primary funding work preserved.

## Native Explorer integration — 2026-10-21

Owner authorized replacing the custom file tree and publishing Mac0.5.40.
Controls now use `zero.controls` inside built-in Explorer; guarded teaching New
actions remain. Existing projects migrate once without using private layout APIs.
View order is editor-owned: drag the Zero heading above files once if necessary.
78 affected extension/design checks and root configuration/syntax/docs checks
passed. Chromium checked actual controls HTML at240px light,200px dark and200px
high contrast with200% text, keyboard/pointer helpers, focus restoration, empty
and busy states; no horizontal overflow. Only review-server favicon404 observed.
Full regression suite, independent review and release receipts are retained in
ignored `.verification/explorer40` during work and primary
`.verification/native-explorer-release0.5.40` at completion.
No native editor launch after Code Key popup: actual Explorer order, selection,
rename/drag and Mac update interaction remain owner smoke tests. Windows and
fresh-machine/live-provider acceptance remain untested. No credentials changed.

## Project dropdown and Tutorials — Mac0.5.39 publication, 2026-10-21

https://github.com/codepetca/zero/pull/154 merged as c853cfac5de94a51510bb483e2b10177f7739d29 with five exact-head checks.
Clean source 64eba2c2fba9c4776e6fe08acb010edf35dba767; measured manifest 2a7e3bfd304609746ecb671163cbf247ad712829.
Exact candidate mac-0.5.39-2a7e3bfd3046 verified; signed feed38→39. Apple accepted
d23942a0-0343-42de-a28a-7bc0b1c03340; staple and app/DMG Gatekeeper passed.
Public DMG 4596133 bytes SHA256 debeb620f78abf32169ba91e56f6c059d16535a1bcc939bba2289b4406012fc1 matches candidate,
authenticated draft download and anonymous public download.

99affected tests/root checks,116release/2skip,159website tests/type/build and kit
verification passed; exact-source CI897pass/3skip proof is retained with release logs.
Independent Sol/medium source, release delta and exact-candidate reviews passed;
source coverage reused without runtime changes. Effective model/tokens/attributable
elapsed unknown. Final promotion/CI/live acceptance receipts are retained in primary
.verification/start-page-menu-release0.5.39. Initial dependency-download timeout was
retried after the owner explicitly resumed the paused task; no source fix required.
Actual Mac editor/Windows/provider acceptance remains untested; no further native
VSCode launch or keychain/credential changes. Primary funding work preserved.

## Shared padding and native focus tests — 2026-10-21

API follow-up: the website padding entry explicitly explains inheritance from
App, settings/setup/handler use, padding(0), replacement semantics and fixed
canvas/window behavior. All11 API-reference checks pass; the actual local
`/docs#padding` entry and example were inspected in the in-app browser.
`AGENTS.md` now requires canonical API, guide, website metadata/examples and
coverage updates with API changes. Source updates remain in PR156, not a claim
of published website changes. Preview evidence is retained in ignored
`.verification/shared-padding/api-padding-preview.png` in the primary checkout.

App.padding is shared with GameApp and now supports settings, setup and later
JavaFX handlers. Zero removes padding; negative and non-finite values preserve
the prior amount and fail clearly. Focused native checks cover replacement
content, fractional values, initial game sizing and unchanged canvas coordinates.

NativeFocus is test-only: capability-checked application activation, throttled
stage focus requests, actual node focus and a three-second deadline. Smoke phases
advance only after checks finish; the example verifier shares the same readiness
helper. Browser helper fingerprint remains exact and includes the updated App.
The minimal greeting starter is preserved; the quiz example uses padding(20).

The implementation's original macOS checks passed full smoke, all seven examples,
three repeated smoke runs, a delayed-focus case and an expected unavailable-focus
failure. Integration checks for current main are recorded with the PR. Physical
Windows/Linux and manual input acceptance are not claimed. No release assets,
installer versions, credentials or product input handling are changed.

## Keep the Start Page tab — Mac0.5.38, 2026-10-21

https://github.com/codepetca/zero/pull/152 merged as 6f6146b12fc04216d686cb3d58197c6238bca059 with five exact-head checks.
Clean reviewed source fc7de603; measured manifest f52d6204. Exact13-file candidate
mac-0.5.38-f52d6204268b verified, signed feed37→38. Apple accepted
e63b521a-386f-4bef-8693-4ecbe32c8865; stapled, app/DMG Gatekeeper accepted.
Public DMG 4595428 bytes SHA256 4f93454771c4cfc7781c0b617ea311e0bf61ed74b20645faf8a34013a55bf48b matches
candidate, authenticated draft download and anonymous public download.

Exact-source CI894full/3skip;119affected locally,116release/2skip,159website tests,
type/build/root/kit checks passed. Independent Sol/high initial review found one
cancellation-during-persistence issue; fixed once and reviewed with version38.
Exact-candidate review verified13hashes, runtime parity and signatures/provenance.
Effective model/tokens/attributable elapsed unknown. Promotion review/CI/live
completion receipts retained in primary .verification/keep-start-page-release0.5.38.
No further native VSCode QA after earlier Code Key popup; no keychain/credentials
changed. Interactive Mac tab/focus/unsaved-work and Windows/live-provider acceptance
pending. Windows21/manualkit17 and primary funding work preserved.

## Current-window projects — Mac0.5.37 publication, 2026-10-21

https://github.com/codepetca/zero/pull/150 merged as c7d5cd2a54bd063c99f43b7a1cd1c46b7069e333 after independent code/version/
candidate review and all five exact-head CI checks. Clean build4ab9a8ff; measured
manifest9e016e77. Apple accepted b89ec916-0e8e-41ff-aa6a-3726f8eed11b; staple and
actual app/DMG Gatekeeper checks passed. Sealed candidate mac-0.5.37-9e016e77e3fe has13verified
hashes plus SHA256SUMS. Published DMG 4594169 bytes SHA256 6ab7785e8f2a354d4fc9d38c2c964bc91ec0f74d3d8d77b748f04a323054f3c0
matches draft download, sealed candidate and anonymous public download. Signed
feed advances36→37; Windows21/manualkit17 remain unchanged.

109affected,38finalonboarding,116release/2skips,159website tests, root/type/build/
kit checks pass. Independent Sol/high original review found P2 recovery loss on
resolved native veto; one fix batch retains the receipt until matching active
workspace verification. Complete targeted review plus unchanged initial coverage
covers runtime; receipt/version/candidate deltas independently reviewed. Effective
configuration/tokens/attributable elapsed telemetry unknown. Detailed turn receipts
and final metadata/CI/live proof retained in primary
.verification/current-window-release0.5.37 after completion.

Native QA was stopped after the isolated Code temporary HOME prompted for Code
Key storage. Owner confirmed Cancel plus stopping ownedPID15107 ended it. No
keychain/credential reset, ordinary editor-profile changes or further Code launch.
Actual current-window/unsaved interaction, Windows/fresh-machine and real provider
flows remain untested. Promotion review/CI/merge/live checks pending until the
final ignored completion receipt records them. Primary funding work preserved.

## Current-window project opening — local, 2026-10-21

Owner requested Start Page Clone/Open/New reuse the current VS Code window.
The shared folder opener now uses supported vscode.openFolder forceReuseWindow
for clones, tutorial/new projects, local folders and recent entries. VS Code owns
workspace-switch and unsaved-editor handling; Zero adds no save/discard operation.
Creation/resume recovery stays saved if native Cancel vetoes the window switch.
Only an actually active workspace with the matching account/repository clears it.
Installation test and separate ZeroHub project opening keep their own behavior.

109 affected checks, npm run check and git diff --check pass. GitHub transports
are mocked; no actual sign-in, repository creation/clone or account writes.
Independent initial review found one P2: native Cancel can resolve without
switching. Corrected by retaining recovery until an active workspace matches its
account/remote;109 final affected checks pass. Native QA stopped when the isolated
VS Code profile triggered a Code Key keychain prompt. Owner confirmed Cancel plus
stopping the owned editor ended it; no keychain/credential change. Native window/
unsaved-flow acceptance remains unverified. Independent Sol/high targeted review resolved the P2 at44f2b354, with complete
cumulative coverage and no remaining blockers:2turns/1fixbatch. Effective
configuration, tokens and reviewer elapsed telemetry unknown. Initial coverage
plus the targeted activation/account/recovery integration pass covers final source;
a further integration wave adds no uncovered behavior. Final38onboarding checks
also pass after the unchanged-record guard.
Mac0.5.36 remains public with its original behavior; this is local source only.
Isolated branch codex/start-page-current-window preserves primary funding work.
Weekly57% remaining, storage healthy282GB; task cost/elapsed telemetry unknown.
Detailed logs under .verification/current-window.

## Zero Start Page — Mac0.5.36 publication, 2026-10-21

https://github.com/codepetca/zero/pull/148 merged as 4cf34f9d1b455945e7dff58e0d232453a47b6c64 after independent source/candidate
review and five exact-head CI checks. Built reviewed ad2ced03 cleanly; preparation
ff23b5e7 changes only measured installer metadata. Public DMG 4593053 bytes
SHA256 f7f216fc7d8349abce3c454f9cb10cde1ba3ca34c762165c0e4f47085e371c9c matches authenticated draft, sealed candidate and anonymous
public download. Apple accepted b4ab91b7-1d7a-4270-af6e-bb0a6a5ffa6a; staple and
actual app/DMG Gatekeeper verified. Signed feed advances35→36.

92 affected,116release/2skips and159website tests, root/type/build/kit checks pass.
Broad local matrix881pass/1fixturefailure/3skip; fixture correction passes affected
checks and complete exact-head CI passes. Native isolated VS Code confirmed auto
signed-out Start Page, local-open availability, tab reuse/reload restoration,
unsaved-editor retention when revealing, and empty sidebar. Real provider/repo
mutations, project-sidebar native interaction, Windows and fresh-machine acceptance
remain untested. Primary profile/auth and dirty education-funding branch untouched.
Two Sol/high implementation workers delivered bounded components; one independent
Sol/high reviewer covers source plus candidate delta. Initial source review had
one P3 version-attribution finding corrected here; no code blockers. Effective
configuration/tokens and elapsed effort unknown. Detailed final review/CI/live and
archive receipts retained under primary .verification/start-page-release0.5.36.
Promotion review/CI/merge and production/live checks pending until final receipt.

## Zero Start Page — local source, 2026-10-21

Owner authorized a native Start Page, development-only sidebar, merge and Mac
publication. Start Page owns tutorial, new/clone/open, account setup and scoped
recent projects; stable guarded project/auth commands remain the action boundary.
The native overflow and Command Palette reopen one reusable/restorable page.
An empty window opens it automatically while existing editors stay intact.

Two bounded GPT-6.1 Sol/high implementation workers supplied the controller/tests
and onboarding-test migration. Coordinator integrated and inspected both. Effective
model configuration, tokens and attributable coordination time are unavailable.
Weekly allowance at start was61% remaining; storage healthy285GB. No DeepSeek
used (pilot paused). Working data/screenshots/logs: .verification/start-page36.

92 affected checks, root syntax/check,159website tests, website typecheck/build
pass. Broad matrix:881pass,1fail,3skip; the single failure was a missing native
panel test fixture, corrected and passing in the92affected checks. Exact-head CI
will rerun the full matrix. Isolated native VS Code verifies automatic signed-out
page, local-open availability, reuse, reload restoration, an intact unsaved editor,
and empty sidebar navigation. Real provider sign-in/repo mutation and Windows
interactive acceptance are untested. Source review and release remain pending.

## Project menu simplification — local, 2026-10-20

123 affected tests passed across project/menu keyboard behavior, onboarding,
repository controls, setup diagnostics, native overflow contribution contracts,
Run options and design fixtures. npm run check and git diff --check pass.
Independent complete review plus two bounded targeted passes covers83b7374c.
Browser fixture light/dark and dark200% text verified exact three-item Project
menu and Escape focus restoration; this does not prove actual VS Code/native
overflow, GitHub account flow or Windows interaction. No installer built or
published. Broad matrix logs and reviewer details are under
.verification/project-menu-cleanup; see docs/EVIDENCE.md.

Broad npm test completed:847passed,5failed,3skipped at its earlier snapshot.
Two stale menu expectations were corrected and pass within the final123affected
checks. Three test files could not import fflate in the fresh worktree; npm ci
restored pinned dependencies and all23 tests in those files passed. No remaining
failure is unaccounted for; the full matrix was not rerun after these targeted
corrections. Existing platform skips remain separate from native acceptance.

## Minimal prompts — Mac 0.5.29 publication, 2026-10-20

Source PR 135 merged after all five exact-head checks and independent source,
integration and candidate review. Local root check, 274 affected checks, eight
helper lifecycle checks, website typecheck, 159 website tests and production
build passed. Actual installed Mac Class name input has no extra copy/footer.
Signed/notarized public DMG bytes match the sealed candidate. This change
promotes its measured URL and exact signed feed; final promotion CI and live
verification remain pending until recorded in the ignored completion receipt.
See [publication evidence](EVIDENCE.md#minimal-prompts--mac-0529-publication-2026-10-20).

## Files dropdown — Mac 0.5.28 publication, 2026-10-20

SourcePR131 merged after all five exact-head checks and independent source,
integration and candidate review. Signed/notarized DMG public bytes match the
sealed candidate; this change promotes its exact signed feed and verified URL.
Website deployment/live checks remain pending until the final completion receipt.
See [publication evidence](EVIDENCE.md#files-dropdown--mac-0528-publication-2026-10-20).


## Anchored Files dropdown — local, 2026-10-20

Sourcef4f27eb8 supersedes the original Files picker with a dropdown directly
beneath Files. Finalcheck/94focused/whitespace pass. Actual Mac light/dark and
210px sidebar verify anchoring, keyboard/Escape/Tab, outside dismissal and class
creation. Independent Sol/medium complete12-file delta review clean; previous
filesystem review reused. Windows/screen-reader acceptance unverified. Screens,
logs and review receipt: ignored `.verification/files-create/dropdown/`.
See [delivery evidence](EVIDENCE.md). Local source only; no installed-app update.

## Files creation menu — local source, 2026-10-20

Reviewed source22200b3: final `npm run check`,45focused tests, separate24
upload-auth tests, generated-class javac compilation and whitespace checks pass.
Actual isolated Mac extension host: Files picker light/dark; new class opens;
nested Resources file/folder creation and refresh; duplicate-class inline error;
Escape cancellation. Physical Windows and assistive technology remain unverified.
Initial full suite:785pass/6fail/3platformskips. Two stale assertions pass after
correction in45; a UI wait timeout passes in the separate24. Three missing-fflate
packaging files pass23/23 after reusing the existing pinned0.8.3 dependencies.
All initial failures have passing targeted reruns; the full suite was not repeated.
Detailed logs remain ignored under `.verification/files-create/`.
See [delivery evidence](EVIDENCE.md#files-creation-menu--local-source-2026-10-20)
for source/review/authority and test receipts. No release or installed-app update.

## Project card icons — 2026-10-20

Availability uses circled-check/warning/question-mark icons with a local date and
time formatted `Oct 20 · 12:56 PM`. Report uses a flag; stars use only an icon and
count, with a filled selected state. Accessible action/status labels and report
destinations remain. TypeScript and 19 focused feedback/status/star tests pass.
React rendering checks pass for reachable/unreachable/unknown/unchecked, zero and
unknown counts, signed-in/out, starred, pending and retry states. No interactive
browser or real account action was tested. Receipts are in ignored
`.verification/project-card-icons/`; change remains local and unpublished.

## Website navigation — 2026-10-20

Removed Download from the shared header menu; Tutorials, Docs and ZeroHub remain.
TypeScript and a React server-render check pass, including the current-page link,
mobile toggle attributes and logo link to Home. Home still renders its existing
download controls. `git diff --check` passes. The broader website suite was stopped
after 28 passing checks because unrelated project-packaging fixtures took several
minutes; no full-suite pass is claimed. Interactive browser flows were not rerun.
Change is local on `codex/remove-download-menu`; no publication.

## Goal and gap audit — 2026-10-19

Audited current `main` at `79b0762638ef9cfb153a3a516b9194be76dadb79` in an
isolated worktree. The older funding checkout, installed apps/profiles, accounts,
student repositories and published artifacts were preserved. This task authorizes
local audit/fixes only; there is no push, release, deployment or account change.

The goal remains student understanding: start an owned tutorial repository, write
ordinary Java, run and repair it, explain state/events/object updates, and retain
the work in GitHub. Optional publishing and community reuse support that goal.
The audit does not propose a new engine, account system or required hosting step.

| Student outcome / boundary | Audit result | Remaining evidence or work |
| --- | --- | --- |
| Install and reach the right starting project | Mac 0.5.23 has tutorial-first onboarding; setup test is separate. Launcher/kit checks and extracted build pass. | Fresh-device, novice and school-network installation; measure time and interventions. |
| Start a student-owned repository | Verified scaffolds and guarded creation/clone source exist. | Empty-account first installation/App-created repository flow, cancellation and recovery with the released app. |
| Learn without replacing prior work | Greeting, Study and Game scaffolds compile; lessons keep explicit objects/updates and unchanged shared source. | A novice completing lessons 0–12 and explaining changes; no complete lesson walkthrough performed here. |
| Run, stop and diagnose | Broad unit/compatibility checks; native pending-run bug fixed below. | Actual browser focus, keyboard/touch, audio, cold/warm build and Stop/rerun in the installed release. No new native-window or real WebFX browser-build acceptance claimed. |
| Keep source and recover from Git failures | Real disposable local-Git and mocked transport tests cover drift, conflicts, retries and guarded cleanup. | Live two-account, expired/revoked authorization and branch/merge cycle in an authorized disposable repository. |
| Publish an optional app | Local build/exact run verification exists; editing during deployment no longer interrupts tracking. | Real first/repeat Pages publication, setup permission guidance and exact public-version confirmation. |
| Share original work | Game admission/publication source and immutable artifacts are tested; cancellation recovery fixed below. | Owner-authorized submit/cancel/reopen and public discovery. Tutorials remain ineligible for original-work admission. |
| Reuse and contribute libraries | Pinned consumption/local checking and managed-admission source are present. | Generic managed library admission remains gated by `LIBRARY_EVIDENCE_CONTRACT.implementationActive:false` and deployment/workflow acceptance. Local Check does not establish public admission. |
| Browse and learn without sign-in | Website tests/type/build pass; Home, Learn, Docs, Downloads and Hub serve locally. | Live provider/network failure UX, optional browser stars, clipboard/keyboard/mobile and Safari observations. |
| Download the intended version | Mac 0.5.23, Windows unsigned 0.5.21 + matching ZIP, general fallback kit 0.5.17 are explicit metadata selections. | Windows lacks Mac's 0.5.23 tutorial-first onboarding; physical Windows/signing/update acceptance remains separate. No installer release changed here. |
| Understand readiness | PRODUCT now separates shipped Mac source, older Windows/ZIP versions and unobserved acceptance. | Keep the version-specific smoke receipt; do not convert historical mocks or a public download into classroom acceptance. |

Accepted local corrections:

- P2: native diagnostic command/task preparation could launch the old project
  after a workspace switch, or launch after extension disposal. Capture/recheck
  root, generation and disposal; invalidate on workspace changes/disposal and
  terminate late task results. Delayed-save regressions cover command/task entry
  and disposal; existing Stop/queue ownership checks remain.
- P2: publication status checks unnecessarily required unchanged local source
  after dispatch. Only the narrow read-only tracking path tolerates later edits;
  source mutations/dispatch retain strict guards. Session, origin, repository ID,
  installation, Pages destination and exact source/run marker remain checked.
  Tests edit before and during access checks, reject account/install/origin drift,
  and confirm no second dispatch.
- P2: a cancelled immutable request stayed cancelled when its owner reopened or
  resubmitted it. Only trusted intake observing an open authenticated owner issue
  may requeue cancellation. Duplicate events alone do not resume; failed, paused
  and accepted states/history remain intact. Closure is rechecked at acceptance.
- P3: Hub repeated `id`/`version` query selectors silently selected the first value.
  They now return 404 consistently with repeated `kind` selectors. Actual local
  production HTTP checks verify both invalid cases and ordinary Hub navigation.
- Verification repair: the onboarding check waited for sidebar initialization,
  which can precede asynchronous project rendering. Wait for its expected setup
  label before asserting it; no runtime assertion or timeout was relaxed.

Scope and limits: three bounded read-only Sol/high audits covered learning/native
lifecycle, GitHub/publishing/sharing and website/download/feedback. Coordinator
verified accepted findings. An initial collapsed-native-code candidate was rejected:
the approved native design intentionally makes full code/explanation optional.
This is a coverage-oriented repository audit, not a claim that every compiler,
sandbox, OS or provider path was independently exercised. Automated checks cannot
replace the owner's smoke test or novice classroom trial.

Local evidence and final review receipts are summarized in [EVIDENCE.md](EVIDENCE.md).
Bulky logs remain ignored under `.verification/goal-audit/`. Locally packaged
0.5.23 artifacts are verification outputs, not a new published version; these
corrections need a newly versioned authorized release to reach installed users.

## Student friction candidate 0.5.19 — 2026-10-17

Owner authorized local fixes from the armorup Grove Guard trial. Isolated branch
`codex/student-friction` starts at 382b74f; runtime commits 2fd6087, 55bfac6 and
fc7ac40 add exact browser APIs, native asset import, guided file recovery and game
metadata/upload/publish/share handoffs. No published release, compiler/helper pin,
credential store, armorup game or funding checkout was changed.

Fifteen attribution tests, native shared JDK math/list and pinned JavaFX RGB
checks, five real pinned WebFX/GWT builds and 56 Chrome assertions pass. Parent
rehashing confirms those eight source fingerprints remain exact. Final full matrix: 587 passed, 3 platform skips, 0 failed. Focused
assets/recovery/auth/publish/share matrix: 108 passed; sharing service: 48 passed.
Native finite framework retry passes SMOKE, GAME_HELPERS and all 57 audio checks.
The earlier framework run timed out at focus phase 2 during concurrent UI work;
no runtime assertion was weakened. Three setup cases timed out during a loaded
full run; all 62 setup tests passed on their isolated retry.

Actual computer use in an isolated Mac development host imported a PNG via the
native picker, exposed Copy asset paths, previewed/restored historical README text,
verified native Undo/Redo, then used native per-file discard to restore the committed
README while preserving the imported image. A native retest after reload confirms
discard guidance leaves Zero controls enabled while its notification stays visible.
VS Code auto-save preferences apply; Zero's restore does not call save.

Two fresh Sol/high reviews covered security/correctness and compatibility/workflow.
One initial P2 exposed normalization-equivalent Mac filenames causing endless
EEXIST retries; 55bfac6 normalizes names and bounds/progresses attempts (18 asset
tests). Native acceptance found guidance awaiting a nonmodal toast; fc7ac40 releases
the guard and handles notification rejection (16 recovery tests). Both targeted
reviews cleared the fixes; final metadata/documentation integration review is clear.
Ledger: 5 launches, 1 initial wave, 2 targeted waves, 1 integration wave,
3 batches (two runtime fixes plus candidate metadata), no unresolved P0–P2. Worker/reviewer tokens and per-worker elapsed
are unavailable; the initial 30% weekly remaining is shared usage, not cost.

Bulk receipts: ignored `.verification/student-friction/plan.json`, logs and native
AX/screenshots; browser proof `.verification/student-friction-api/receipt.json`.
Physical Windows, other browser engines, new installed-kit/live account-provider
and new public deployment acceptance remain unverified. The package is local;
public push/merge/release needs explicit authorization. Local 0.5.19 uses next
native build counter 19; the published 0.5.18/build18 feed and installer remain exact. Student instructions:
[Assets, recovery and game sharing](STUDENT-FRICTION.md).

## Approved guide correction complete — 2026-10-16

Direct owner approval released the prepared three-guide batch plus one focused
review. Source4a9e889 corrects the removed confirmation prompts and optional local
branch deletion in GETTING-STARTED, SETUP and starter README. One independent
Sol/medium complete three-file delta review found no actionable issues against
immediate Git/publish callers. Legacy ledger now6launches,1initial/5targetedwaves,
5fixbatches; this authorized extension is complete, with no further loop requested.
Effective reviewer model/tokens/elapsed unavailable. No new Java/runtime changes.

Current109website tests/check/build pass; actual Chrome guide includes direct
Enter/click actions, retained remote branch and safe-cleanup Output recovery, with
obsolete prompts absent and no captured warnings/errors. Package/extracted-kit
pass; corrected starter README is exact in the kit. All106source/package/installed
extension files still match, so no redundant reinstall or native retest was needed.
Existing student project READMEs were preserved. Prior510root/onePowerShellskip,
34clone-preference and website type checks retain unchanged-runtime coverage.

Local candidate dist/candidates/zero-0.5.18-guides-4a9e889 and unsigned universal
Mac dist/installers/candidate-4a9e889 preserved. Sol/medium artifact worker rebuilt
in37.590s and verified in5.097s, one attempt/no rework. Independently rehashed all
preserved files. DMG4443455bytes SHA256
`f4066be957e3f1cce16fa309bd772b9ac93e61e48eab61af2c6321e0503a3058`.
Source/kit/release manifests/feed/historical candidates remained exact. Ad-hoc '-'
only; no app execution, DeveloperID/notary/staple or public action.

Mac preview is locally ready; public student release is not. Next missing authority
is pushing reviewed codex/release-readiness and opening a draft PR for CI. A concrete
PR body is prepared locally. Public template/policy/Play, final live Git/Pages,
signing/classroom gates remain; Windows is separately deferred. Current native
finite framework focus harness has no passing verdict and remains honestly reported.
No workflow assertion was weakened. Receipts guide-correction/review.md,
review-budget.json, candidate.json, chrome-guide.json/png and final-mac-4a9e889/RESULT.*.
Weekly45%remaining and healthy316.6GB are shared observations, not attributable cost.

## Remember clone location installed and accepted — 2026-10-16

Owner requested remembering the chosen clone parent. Peer source87ba673 integrated
asce12fa7; five reviewed file hashes exactly match. One Sol/medium independent
complete-diff review was clean with no findings/fixes. Effective model/tokens and
review elapsed unavailable. Root34folder/onboarding/extension tests, check,
package and extracted-kit verification pass. Existing510root/109website passes
are reused for unchanged behavior; no redundant full suite was run.

Installed candidate source0f033c1 (CURRENT-only metadata after runtimece12fa7):
VSIX SHA256`cd802b11f41018bcfa344bc43a4c869d935f440be07d530812d985733fa9d1a6`,
106authoredfiles exact source/package/installed. Native test chose an owned alternate
parent with Clone here, reopened with that parent selected, navigated elsewhere
and cancelled, then reloaded the editor: the chosen parent remained. Finally
restored the original ~/Zero Projects via UI and verified it by reopening/cancelling.
Main left and Study lesson3right restored/raised. Existing armorup session and
ordinary Java retained; native Git reused an existing clone, with no fresh transport
or public mutation claimed. The machine-local preference is not registered for
Settings Sync. Unavailable paths/storage failure have focused test coverage, not
native fault injection; no actual Sync or physical Windows trial.

Receipts `.verification/release-readiness-20261016/remember-clone/`: delivery.json,
source-hashes.json, integration.json, integrated-tests.log, candidate.json,
native-acceptance.json and remembered-after-reload.png/study-restored.png. Candidate
preserved in dist/candidates/zero-0.5.18-remember-0f033c1. Unsigned3bf5304 DMG is now
historical and must be refreshed with final guide/policy inputs before release.
The legacy three-guide correction remains prepared/unapplied pending its explicit
extra-batch review approval; no new review session was used to bypass that hold.
Weekly46%remaining/healthy317.7GB are shared observations, not attributable cost.

## Combined Project menu and installed Mac preview — 2026-10-16

Installed source `3bf5304` integrates the reviewed Project/Clone feature and aligned
website guides. Full combined root suite: 511 tests, 510 pass, one PowerShell runtime
skip, zero failures in 297.116 seconds with ARM JDK 17. Website 109 tests, typecheck
and production build pass; check/package/extracted-kit verification pass. The later
sole development-guide correction reuses unchanged runtime coverage. Root verified
all 26 peer-reviewed source hashes exactly. New-feature independent Sol/high review:
one complete initial wave, two targeted waves, two fix batches, no remaining finding;
effective model, tokens and review elapsed unavailable. Accepted fixes let another
location work when the default folder is unavailable and correct stale menu wording.
The peer stopped its stale root run, preserved logs and handed one coherent full run
to this coordinator; no duplicate install or UI writer.

Final candidate VSIX SHA256 `586ba6d6ec5b3013fe4c660c48d732daaea33b4cd60a355167a47b24fca105d2`,
431186 bytes, has 106 authored files matching source and installed extension. Native
current host is VS Code 1.142.0. Existing armorup account retained. Project menu,
invalid URL recovery and Clone location / Zero Projects / Clone here passed. Native
Git reused the already-open Study clone; this repeat does not claim fresh transport
or new authentication. Open local project opened a separate owned canonical Study
folder in a new window, showed its folder name and Connect to GitHub; all 23 authored
files unchanged. Actual installed Run → Chrome wrong 4 / right 5 → Stop passed;
Stop removed the iframe. Main and Tutorials lesson 3 restored; the requested Study
window was reopened, fitted and raised. No GitHub/account/publication mutation.

All five canonical complete template drafts compile and pass Chrome acceptance.
Study retry, scoring once, all three answers, completion and restart pass. Drawing
click paints and secondary click clears. Coin game held-arrow input collects three
coins, reaches win and restarts. Starter renders Hello world; Hello blank/name/Enter/
Reset was accepted earlier. No captured browser console warnings/errors. Four new
builds each have 59 served files, 2161473–2263775 bytes, exact to their local manifests;
Hello has 59 files/2263877 bytes exact. Final generated drafts retain exact compiled
inputs; only instructions and the standalone Hello preview illustration changed.
Public complete templates remain old and require separate authorized publication.

Sol/medium bounded artifact worker rebuilt the unsigned universal Mac DMG in
69.589 seconds and verified the payload in 7.992 seconds, one attempt/no rework.
Preserved candidate-3bf5304 DMG: 4442988 bytes, SHA256
`9b0922ab565eb1c81234312216cb0b0483b26f669f5c5f7fe359761abcbc5af1`.
Kit: 2945203 bytes, SHA256
`bf64bb2884c72a0699c4573f286022a9aeba7a377e5321069322c601b3ca7504`.
Source, kit, previous artifact and published manifests/feed remained unchanged.
Ad-hoc build signing only; no Developer ID, notarization or installer execution.

Final Chrome guide inspection found remaining legacy descriptions of removed
confirmation dialogs and optional finished-branch cleanup. A concrete three-guide
patch is prepared but not applied; an explicit extra-batch/focused-review question
is pending because the legacy review exhausted four fix batches/targeted waves.
This is a release blocker, not hidden behind the clean new-feature review. Remaining
public policy/template/Play, CI, real Git/Pages, signing and classroom gates remain;
physical Windows is deferred for the Mac preview. The current focus-dependent native
framework harness still has no passing verdict. No public release is claimed.

Receipts under `.verification/release-readiness-20261016/`: combined-candidate.json,
native-combined-acceptance.json, open-local-before/after.json, project-menu-integration.json,
project-menu-peer-*, root-tests-combined-4adb2fa.log, website-*-combined-*,
final-mac-3bf5304/RESULT.*, template-chrome-acceptance.json, template-http-parity.json,
final-template-input-parity.json and guide-correction-proposal.patch. Current weekly
47% remaining and fresh healthy319 GB are shared account/host observations, not
attributable cost. Worker effective configurations/tokens and coordinator active
seconds are unknown. DeepSeek pause honored.

## 0.5.18 Mac preview integration baseline — 2026-10-16

Local reviewed baseline e049c9d integrates main456b490 with the browser-first
student workflow, seven helper profile, tutorial editor and browser actions.
Versions are local0.5.18/core0.2.1/native18; published17 assets/feed remain exact.
Hello now uses ordinary themed JavaFX controls and a supported Font. Its actual
unmodified generated project compiles in WebFX; Chrome blank/name/Enter/reset
and59servedfiles/2,263,877bytes match. Native Hello ARM17 also passes. Actual
installed0.5.18 Study Run→ChromeCorrect→Stop, tutorial placement and Publish menu
pass;105authoredfiles match the accepted9aa candidate/installation. Eight trial
Main hashes and original main HEAD/status are preserved.

Baseline root502tests501pass/1PowerShellskip; website109/types/build pass; final
33guide/lesson/auth checks pass. Three scaffold compiles,16progressionvariants and
two media reruns pass. Release tooling115pass/2optional skips. Unsigned9aa universal
Mac DMG build/payload verification pass; ad-hoc only, no Developer ID/notarization
or installer execution. Historical candidate retained; later changed inputs must
be rebuilt. Current finite native framework checks remain inconclusive at window
focus (x86helpersphase0; ARMsmokephase2twice), not a passed current native suite.

Independent Sol/high review: complete62file baseline then four targeted waves,
four correction batches, finalclean. One P2 stale Hello preview resolved with the
verified canonical capture; subsequent guide/menu fixture corrections accepted.
Legacy review budget closed; no extra remediation authorized by the workflow.
A first root run loaded the obsolete Hello-CSS rejection while source was repaired;
it was stopped, logged and replaced by the coherent passing ARM17 run. No task
cost/worker token/runtime savings inferred from account usage. Recent49%weekly
remaining and healthy319GBstorage; DeepSeek stays paused.

Five anonymously retrieved public example archives match their exact pinned Git
trees, but all retain two outdated helpers and fail the strict profile; local
corrected drafts prepared. Three tutorials already match all21helperhashes.
Published17 kit/starter/VSIX/MacDMG and updater feed were anonymously rechecked:
all exact. Pinnedbeaaca4 trusted policy rejects web receipts; local current
contract accepts them. No public policy/template update, live Git/Pages/ZeroHub
operation, push/deploy/signing or release was performed. Windows physical testing
is explicitly deferred by owner in favor of Mac preview first.

Next owner-approved Project/Clone flow is being integrated separately with the
same coordinator and one final installer/UI owner; this baseline is not a final
release claim. Local records: `.verification/release-readiness-20261016/` review,
tests, template audit/drafts, native/Chrome captures, candidate parity, preservation,
public-downloads-17/receipt.json and release-tooling-9aa3f6a/RESULT.md.

## Tutorials beside Java and Open in browser accepted — 2026-10-16

Owner selected tutorial option 2: an editor tab beside ordinary Java, with Open in
browser for the current lesson and running app. Final source `c89b6ef` includes all
13 bundled canonical lessons and illustrations, optional explanations/source,
copy/navigation, root-specific reader state and supported WebviewPanel restoration.
Run uses the matching tutorial column, keeping Java in the other editor group.
Native detach/reattach and reload retain the lesson and reading position.

The running-app browser command opens an immutable snapshot of the validated
WebFX build on loopback. Its preview-only shell is excluded from exports. Stop,
rerun and server closure remove the browser iframe/audio through a liveness channel;
the fallback watchdog is bounded while browser timers run (suspension can delay it).
The browser link is local; GitHub publication remains a separate guarded action.

Actual Mac acceptance used a separate local clone of the previously authorized
armorup Study trial and existing sign-in. Empty Main + Tutorials opened together;
Copy code, ordinary Java paste/save, Run, lesson browser opening in Chrome, wrong
answer 4 / correct answer 5, Stop and cached rerun passed. Chrome received 59 exact
compiled files, 2,254,060 bytes, matching local bytes and manifest hashes; build ID
526e6bf2-e86c-4e66-9ced-7ff7245ef60e. Final installed c89 candidate repeated Chrome
correct-answer/Stop checks without console errors. Seven prior trial Main hashes
are unchanged; only Main in the dedicated clone was edited. No GitHub mutation,
new consent, live push/merge/Pages, website deployment or release was performed.

Full root run: 499 tests, 498 pass, one PowerShell runtime skip. Final c89 delta:
36 targeted tests pass. Website: 108 pass, types and production build pass.
Configuration/syntax/command contracts/docs links and extracted-kit verification
pass. Accepted VSIX SHA256 a5ab068c9683811ef0430525e3afc8ff53311c712793f56992ac70c1d0bded81;
105 authored files match package/source and installed nested Zero/editor extension
(native __metadata excluded). Preview version 0.5.16 is not a student release.

Bounded GPT-6.1-sol/high implementation/review delegation: one initial and three
targeted review waves, four correction batches, final review clean. Native testing
rejected the earlier focus heuristic at 6639c12; explicit column contract replaced
it. Serializer restoration and a suppressed initialization error were corrected.
Final source accepted; exact model telemetry, worker tokens/runtime and savings are
unknown. Recent account-wide weekly remaining 52%; healthy storage ~326.6 GB reused.

Receipts: ignored `.verification/tutorial-browser-20261016/` final-root-tests.log,
accepted-delta-tests.log, website-final-{tests,types,build}.log, check-accepted.log,
verify-kit-final.log, package-accepted-parity.json, chrome-served-build.json,
preservation-final.json and native/Chrome screenshots. Independent installed parity:
`.verification/sidebar-repository-20261016/installed-parity.json`. Visual comparison
and intentional canonical-content/native-host adaptations: [design QA](../design-qa.md).
Website source instructions now describe repository-menu Clone, Tutorials beside
Java and both browser actions; the public website still contains older ZIP setup.
Release remains held for current-main/version/pin integration, website/template
alignment, physical Windows and school/novice acceptance, final Git/Pages/ZeroHub
acceptance and separately authorized signing/publication.

Peer combined-preview acceptance completed after unlock: account and repository
menus, New branch cancellation, native Switch to an existing disposable local
branch and return to main passed. Current branch/direct Merge controls updated;
no success popup appeared. Temporary branch removed after verifying original HEAD
and working status; all eight trial Main hashes preserved. No credential change
or GitHub mutation. Receipts: `.verification/sidebar-repository-20261016/RESULT.md`,
`delivery.json`, `local-switch.json` and `installed-sidebar-final.png`.

## Quiet sidebar success feedback installed — 2026-10-16

Owner requested removing success popups. Sourcebd66546 on codex/web-export routes
routine Git, repository connection/link, publication, export and library results
to the accessible sidebar status and Zero Output. Native warnings/errors,
required choices and first-publication consent remain. Successful publication
keeps Open app/Copy playable link buttons for the matching root/account/repository
in live mode, using the existing reverified commands. A completed current-project
export exposes Preview export/Save ZIP/Share export buttons. No raw URL dispatch
or new mutation authority is introduced.

76focused UI/auth/workflow/publishing/export/sharing tests and32sidebar/onboarding/
browser-run integration cases pass. Syntax and whitespace pass. One independent
GPT-6.1Sol/medium review covers complete14file diff plus immediate render/command,
publication persistence/verification, export validation and sharing-host paths:
zero findings,1review turn,0fix batches. Effective model/tokens/reviewer duration
unknown. Unchanged engine/transport/root-suite evidence reused; known archived-doc
link check blocker remains. No additional production review wave.

Candidate `dist/candidates/zero-0.5.16-sidebar-results-bd66546/zero-0.5.16.vsix`
is installed in the existing nested Zero/editor profile; all87package files match
source and installation (native manifest metadata excluded). Prior extension
backed up. Current Mac Study window reloaded. Actual local Export for Web reused
the validated cached build; completion shows Web export ready ·2.3MB and the three
action buttons in sidebar. Cancellable progress disappeared with no success popup.
No browser was auto-opened or remote publication performed. All7trial Main hashes
preserved. Live publish/link actions covered by tests/source; physical Windows,
native dark/high-contrast/narrow layout and live success flows remain untested.

Receipts: ignored `.verification/sidebar-results-20261016/` delivery.json,
package-parity.json, tests.log, integration-tests.log, package.log, install.log and
preservation/backup. Direct coordinator implementation and one bounded reviewer;
recent55%weekly remaining/cached327GBhealthy reused, exact task effort unknown.
No public push/deploy/release, account/credential change, new goal/chat/automation.

## Automatic finished local-branch cleanup installed — 2026-10-16

Owner requested automatic cleanup after a successful merge, without another popup.
Production code0b317de on codex/web-export calls the existing guarded cleanup only
for a confirmed finished result, after checking project identity. Failed pushes,
conflicts and the Run-after-main-update pause skip cleanup. Clean main, exact SHA,
ancestry, shared-worktree and atomic compare/delete guards remain unchanged. The
remote branch stays available. A refused cleanup preserves the merge-success
outcome and explains the retained branch through a nonmodal notice/Zero Output.

Two independent GPT-6.1Sol/high complete6file reviews found no production issue;
both identified a fixture missing the real finished:true receipt. One test-only
fix9ca8f14 and one targeted review accepted final source.42unchanged boundary cases
pass plus the corrected UI case passes, covering direct cleanup, exact arguments,
paused/conflicted cases, account drift/serialization and cleanup refusal. Syntax
and whitespace pass.3review turns,1fix batch; effective model/tokens/exact reviewer
time unknown. No repeated full-suite or unchanged engine review wave.

Candidate `dist/candidates/zero-0.5.16-auto-cleanup-0b317de/zero-0.5.16.vsix` is
installed in the existing nested Zero/editor profile. All87package files match
current corrected source and installation; the corrected test is excluded from
the VSIX. Prior extension backed up. Current Mac Study window reloaded; all7trial
Main hashes unchanged. No actual student GitHub merge/push or branch deletion
was invoked; automated cases use disposable repositories/mocks. Physical Windows
remains untested. Known archived-doc link-check blocker unchanged. No public
publication, release, account/credential change or new goal/chat/automation.

Receipts: ignored `.verification/auto-cleanup-20261016/` delivery.json,
package-parity.json, tests-initial.log, ui-final.log, package.log, install.log and
preservation/backup. Direct coordinator implementation, bounded native reviewers;
cached327GBhealthy and recent55%weekly remaining reused; attribution unknown.

## Direct Merge to main installed — 2026-10-16

Owner requested removing the merge confirmation. Source2377d0b on codex/web-export
removes only the modal before execution; account/project/destination/SHA checks,
clean-tree/remote-main rules, operation locking, updated-main Run pause and conflict
recovery remain. Optional local-branch deletion still asks separately. Product,
design, manifest and README reflect the direct action.

43workflow/UI/auth/transport tests pass, including disposable bare-remotes,
session drift during preparation, serialization, conflicts and cleanup. Syntax
and whitespace pass. Independent GPT-6.1Sol/high safety and compatibility reviews
cover the complete6file delta over8bedf8f and immediate callers: zero findings,
2review turns,0fix batches. Effective model/tokens/exact reviewer time unknown.
Unchanged earlier publication tests/reviews reused; existing archived-doc link
blocker remains outside this change.

Candidate `dist/candidates/zero-0.5.16-direct-merge-2377d0b/zero-0.5.16.vsix`
installed into the existing nested Zero/editor profile. All87package files match
source and installation (native package metadata excluded). Prior extension
backed up. Current Mac Study preview reloaded, sidebar/editor ready; no actual
merge or push invoked. All7trial Main hashes unchanged. Other open windows may
need Reload Window. Physical Windows/live GitHub merge untested. No public source
push, app publication, student release or credential changes.

Receipts: ignored `.verification/direct-merge-20261016/` package-parity.json,
delivery.json, tests.log, package.log and install.log. Coordinator handled this
small edit directly; two bounded reviewers retained the prior configuration.
Cached327GBhealthy and recent55%weekly remaining reused; no new goal/chat/automation.

## Simplified confirmations integrated and installed — 2026-10-16

Owner authorized local browser-branch integration and installed-preview update.
`codex/web-export` fast-forwarded ddbaf47→3238295; reviewed code6c3cde8 remains
byte-identical. Integrated focused48/48pass; prior full471pass/1expected skip and
clean independent reviews reused for unchanged source. No additional code delta
or reviewer wave. The known archived-document link check blocker remains.

Built candidate `dist/candidates/zero-0.5.16-confirmations-6c3cde8/zero-0.5.16.vsix`,
SHA2563433dd9a6602af122611f16a59383cd714f25d2fc629cdc1dbb485e3bf8672d5.
All87packaged extension files match source and installed nested Zero/editor profile;
only VSCode's added package metadata is excluded. Previous extensions backed up
under ignored .verification/confirmations-20261016/. Existing test projects,
accounts and settings preserved; all7trial Main source hashes unchanged.

Actual Mac preview Study window reloaded through Developer: Reload Window. Its
Commit & push input shows the real repository and main branch; Escape cancels
and restores actions/editor focus. No commit, push or live publish was performed.
First-publish warning remains source/automated-test verified; physical Windows
and new live publication untested. Other already-open windows need their own
reload to activate newly installed code. No student release, website deployment,
public GitHub change, new chat/goal/automation or credential change.

Receipts: ignored .verification/confirmations-20261016/{integration-install.json,
package-parity.json,integrated-focused.log,package.log,install.log}; source review
and preservation receipts copied alongside. Direct integration/install reused
reviewed source; no new implementation worker. Fresh storage327GBhealthy,
weekly55%remaining reading reused; exact coordination time/tokens unknown.

## Routine confirmations — 2026-10-16

Local implementation on `codex/simplify-confirmations`, based on browser-preview
source `ddbaf47`; code commits `42140d4` and `6c3cde8`. Worktree:
`/Users/stew/.codex/worktrees/simplify-confirmations/zero`. No push, merge,
installation, release, external publication or account changes.

Commit & push proceeds from its message input, with repository and branch shown.
Naming a branch creates it directly. First/new-destination Publish has one short
public-visibility warning and continues through setup/upload without a second
confirmation; repeat publishing revalidates the same site. Merge remains a short
confirmation; deletion and origin replacement retain their prompts.
Setup requires a successful upload receipt and the exact uploaded SHA. Pending
runs retain their approved account across restart. Legacy pending receipts still
restore and conservatively warn once on the next publish.

Verification: initial complete root suite at42140d4:471pass/1expected PowerShell
skip,0fail; final48focused UI/auth tests pass.34publisher/upload-auth boundary
regressions passed with unchanged final production source. Syntax and whitespace
checks pass. `npm run check` stops on an unchanged archived relative link:
`docs/design/archive/design-qa-before-compact-sidebar-2026-10-16.md:17` references
`design/playground/VERIFICATION.md` from the wrong directory. This is present in
the base; no archive repair was included. No native/editor, physical Windows or
live GitHub acceptance was performed for this change.

Independent review requested GPT-6.1 Sol/high:2complete initial reviews,1targeted
review,1fix batch. One P2 source-binding finding fixed and reverified; resumed
account retention also fixed. Final code review clean; full initial plus targeted
interaction coverage reused without another integration wave. Effective model,
tokens and exact reviewer times unknown. Weekly55%remaining/cached331GBhealthy;
one coordinator writer, no conflicts; source owner's worktree/profile untouched.
Detailed logs and review ledger: ignored `.verification/confirmations-20261016/`.

## Selected compact sidebar and fresh native student trial — 2026-10-16

Reviewed source `e4e9629`, local immutable candidate
`dist/candidates/zero-0.5.16-sidebar-e4e9629`, is installed only in the owned nested
Mac preview. All authored extension files match the VSIX; the authored manifest
matches after excluding VS Code’s added installation metadata. Host reload verified.
One supported view now contains controls and accessible files. Start tutorial is
welcome/empty or native overflow; Clone stays visible. Git actions use Commit &
push and Merge to main, with truthful review text. Publish remains separate.

Actual native trial created private `armorup/zero-sidebar-flow-trial-20261016` from
the Study template, copied its HTTPS URL and used visible Clone → separate local
destination → Open in New Window. Account/origin/Main were detected. Ordinary App
code produced the intended syntax error at15:53; Show Problems and Show Output
worked. After correction, Run rendered the quiz and3→Try again/4→Correct passed.
An unchanged Run reported Validated browser build ready and reset state; both Stop
URLs refused connections. Native Up/Down/Right/Return, readable helper opening,
nested focus across watcher create/delete, sidebar hide/show expansion and empty
Start tutorial passed. New branch and Commit & push reviews were cancelled; the
initial073908c/main remain and only local Main.java is modified. All7helpers are
canonical. Prior Study/Game Main hashes exactly match their earlier receipts.
VS Code reused an already-open clone when its URL was entered; that was expected
native repository-cache behavior, not a failed clone. Fresh trial tested new cloning.

Final root459tests458pass/1PowerShellskip;45focused checks, website108/types/build,
package/extracted kit pass. Real candidate website has0/3/8 correct template links,
continuation9, two platform download choices and matching instructions. Combined
source/native design QA passed. One Sol/high writer and Sol/medium website writer
were coordinated; independent Sol/high initial/selected/correction review found
2P2focus/queue blockers, fixed in1batch, final clean. Four launch equivalents count
one reproduction-source handoff; no redundant integration review. Tokens/effective
configuration/exact reviewer execution time unknown; observed dispatch intervals
recorded without inferring cost. Fresh storage329.5GBhealthy; weekly59%remaining
shared reading reused; DeepSeek pause honored.

Receipts/screenshots/review ledger: `.verification/sidebar-onboarding-20261016/`;
visual report: [design QA](../design-qa.md). No new public game, feature source push,
website/student release, credentials or access grant. One authorized private test
repository was created. Native fresh signup/consent, live push/merge/Pages and
physical Windows/clean installer/school/novice remain separate acceptance. Public
template README Git wording and hosted website need the aligned release update.
The separately coordinated stable0.5.17/native17/core0.2.0 is now public. This
coordinator independently verified public3asset metadata/target3a43f4c and merged
[PR70/e8e25cc](https://github.com/codepetca/zero/pull/70); no new native binary/signature
verification here. That release excludes these features; this preview must advance
to a later version and integrate the new baseline before release.

## Installed Study/Game Clone → Run → Stop — 2026-10-16

The previously locked native acceptance is now complete for candidate
`dist/candidates/zero-0.5.16-app-gameapp-6258daf` in the owned nested managed profile.
Reload verified; armorup reused without a new grant. Native Git:Clone/Open in New
Window opened the private Study and Game repositories, detected origin/account,
opened Main and requested ordinary external-lesson Open. Existing Greeting trial
and other applications were preserved.

Study Main extends App: incorrect/correct answer controls passed. Game Main
extends GameApp: unsupported DODGERBLUE produced a source30:14 compatibility error;
recovery using Color.web compiled, canvas/Right/Left worked, and unchanged rerun
reused the validated build with fresh game state. Stop closed all3preview servers,
confirmed by connection refused. All7helpers match canonical source; both initial
Git commits/origins retained, only local Main modified. No uploads/publication.
Command+A replacement of the outer preview text field did not work in one
observed automation attempt; Backspace editing did. Cause remains unisolated.

Actual live lesson3 was rechecked in Chrome and still links the ZIP scaffold.
Published website and new desktop flow remain unaligned. Native receipts, stopped
URLs, source hashes, strict-error AX and running-app screenshots are in
`.verification/gameapp-web-integration/`. Fresh signup/consent and physical Windows
were not tested; these trials do not establish final release/publishing acceptance.

## Renamed browser profile and follow-up trials — 2026-10-15

Source `6258daf`, kit/extension0.5.16/core0.1.3, uses App/GameApp with seven exact
reviewed helpers and profilev2. Five real GWT builds and53browser checks passed,
including input, ordinary controls, drawing, image startup, audio and persisted-page
restoration. Native smoke/game-helper/57audio checks,16progression variants and
three scaffold builds passed. The initial446root tests passed445with1PowerShell
skip; updated8kit tests and check cover the guard correction. Website108tests,
types/build and package/extracted-kit checks pass. All26native maintained examples
pass using20unchanged initial cases plus media and five remaining focused cases;
five stale reflective harness names were corrected after preserved failures.
Initial+targeted Sol/high review is clean after two preservation fixes.

All three published tutorial downloads match the renamed canonical sources and
verified commit/tree pins. Five older example template revisions are synchronized
but strict browser acceptance remains a separate gate. No physical Windows,
new GitHub consent, classroom latency or audible-output acceptance is claimed.

Installed immutable local candidate:
`dist/candidates/zero-0.5.16-app-gameapp-6258daf`. Actual GitHub UI created private
`armorup/zero-study-setup-trial-20261015` and
`armorup/zero-game-setup-trial-20261015` from the current templates. Their native
clone/run trials and extension-host reload await Mac unlock. The earlier Greeting
trial below used the preceding preview and retains its source/API names as history.
Receipts/screenshots/logs: `.verification/gameapp-web-integration/`.

## Armorup real tutorial setup — preview and public templates, 2026-10-15

Owner explicitly authorized public publication of the three prepared empty templates
and private armorup trials. Published [Greeting](https://github.com/codepetca/zero-tutorial-greeting),
[Study](https://github.com/codepetca/zero-tutorial-study) and
[Coin game](https://github.com/codepetca/zero-tutorial-game). Each is a public GitHub
template with20files, identical to previously reviewed/tested scaffolds. Anonymous
API/download verification checked IDs/public/template flags and all file hashes.
Exact commit/tree/ID pins are in teaching/tutorial-templates.json.

Reviewed corrected sourcecbf2832, packagefbd0c33; local immutable candidate
`dist/candidates/zero-0.5.16-templates-fbd0c33`. Installed its VSIX into the owned
nested managed test profile, preserving ordinary installations and other worktrees.
Actual native0.5.16 reused armorup's session; no new grant or signup was performed.
Get Started → Start tutorial → Greeting → Open template opened the GitHub form.
Actual UI created private armorup/zero-greeting-setup-trial-20261015 (ID1421549554),
then native Git:Clone used its HTTPS URL and opened the standalone folder. Main
and hosted lesson0 opened; account and origin were detected without reconnecting.
Ordinary Label/show code displayed Hello armorup; editing/running showed Hello Java;
cached unchanged rerun worked. Three Stop checks closed all3runtime URLs. A native
attempt to replace tutorial origin was rejected; original origin and remote initial
commit9ff5904 remained unchanged. Only local Main is modified. No Upload, branch,
Finish, Pages, source push, website deployment or release action was performed.
Trial window is left stopped for inspection.

Root444tests:443pass/1PowerShellskip;7scaffold tests;26focused setup tests;
website108tests/build; configuration/syntax/link checks; package/extracted Maven/
source/license/mode checks and four saved hashes pass. Existing2updater tracing
warnings remain. Sol/medium independent publication review found one consolidated
P2: script/website tests assumed permanently unpublished templates. One fix batch
and targeted review accepted canonical availability checks while explicit null/
invalid recovery fixtures remain.2review turns/starts,1initial/1targeted wave,
0remaining findings; effective model/tokens/elapsed unavailable. Assertion-only
remediation changes no runtime metadata, so prior complete review is retained.
Source helper mapping was useful; coordinator corrected an obsolete installed-path
inference through actual process arguments. Shared allowance63%remaining is not
attributable task cost; storage337GBhealthy; no writer conflicts.

Compiler Maven phases were14.015s and33.242s with other checks running. These exclude
other Run stages and are not cold-machine/classroom benchmarks. Cached unchanged
rerun returned in the first AX observation, entire toolcall<1.5s. This supports
functional acceptance, not a universal responsiveness guarantee.

Usability findings from actual screens: grouping Run/Stop, GitHub and ZeroHub is
coherent; Start tutorial disappears from visible sidebar/menu after welcome; manual
Git:Clone/folder choice adds a browser/editor handoff; Connect another repository
is offered for a tutorial then rejected. The actual hosted lesson still gives old
ZIP instructions; candidate lessons0/3/8 show the correct verified template links.
The public website/installer must align with this flow before student release.
GameApp rename from the other chat is separate; current published browser templates
still use the reviewed SketchApp profile and need coordinated refresh after API/
WebFX integration. No source fingerprint rule was bypassed.

Screenshots, AX text, publication/draft/review logs, audit.json and trial-receipt.json
are retained under `.verification/armorup-student-flow/`. Final accepted screenshots
include native armorup welcome, private GitHub repository, working app/source,
hosted-vs-candidate lesson setup and the redundant connection error. Native labels
and keyboard Command Palette worked; no complete screenreader/keyboard-only or
accessibility-compliance claim. Fresh account/signup/new grant, physical Windows,
school hardware/network, real branch/upload/Publish on this candidate and repeated
private Study/Coin native walkthroughs remain untested. Public source parity and
all3candidate template entry links are verified; earlier scaffold builds retained.

## Restore direct platform downloads — local, 2026-10-15

Source364944b restores Mac Silicon and Windows ZIP buttons directly on Home using
the existing Downloads component and verified release availability rules. Desktop
GitHub welcome is unchanged. Types,5focused download tests, root configuration/
syntax/link checks and production build pass (2existing tracing warnings).
Actual Chrome verifies both exact published destinations and320pxlight/dark reflow
without overflow. Screenshot `.verification/desktop-welcome/platform-home.jpg`.
One independent Luna/medium full-diff review passed:1launch/0findings/0fixes;
effective model/tokens unavailable. No downloads were clicked, public manifests
changed or website deployed. Archive
links from the preceding evidence commit were corrected after the link check
caught their old relative paths. Browser viewport reset and owned tab/server closed.

## Download-first desktop onboarding — local, 2026-10-15

Reviewed/package source47cc071 replaces website setup with Download Zero and a
native desktop welcome using VS Code's existing GitHub session/consent. Later,
manual Get Started, cancel/retry and existing-session username have focused tests.
No website OAuth, new scopes, automatic uploads or account grant.

Root444tests:443pass/1PowerShellskip before the final modal adjustment; final20
welcome/onboarding tests and configuration/syntax/link check pass. Website108tests,
types and production build pass;2known updater tracing warnings remain. Actual
Chrome verifies Home→Downloads, legacy redirect,320pxlight/dark nooverflow. Actual
isolated Mac source host verifies fresh automatic modal, Later, manual reopening,
provider consent prompt, cancellation/retry and no repeat after reload. Existing
connected success is mocked; no real grant/upload or physical Windows trial.
The persistent dialog corrects a native QA finding where a toast disappeared while
its promise stayed pending. Long profile paths exceeded macOS socket limits;
short disposable profiles resolved the harness issue. Vendor app bytes unchanged.

One Sol/medium implementation worker; one independent Sol/high full-diff reviewer,
1launch/1wave/0findings/0review fix batches,128reviewer seconds. Effective model and
tokens unknown; account-wide65%remaining is not task cost. Package and extracted
Maven/source/license/mode checks pass; four candidate hashes verify. Candidate
`dist/candidates/zero-0.5.16-welcome-47cc071` is uninstalled/unpublished and excludes
a refreshed native installer. Source-host testing does not prove installer behavior.
Evidence `.verification/desktop-welcome/` contains logs, review ledger/report,
acceptance and desktop/browser images. Owned QA apps/tabs/server closed and viewport
reset. Template publication, successful fresh-account/clone/upload/Publish trial,
ZeroHub policy alignment and final installer/platform/release gates remain held.

## Concise single-page setup — local, 2026-10-15

Sourcec77f358 supersedes the wizard with four visible sections: GitHub sign-in/
account creation, download/launch Zero, own template/clone and lesson0. GitHub
stays separate; client wizard/hash/focus state and automatic advance are removed.
Native anchors and optional help preserve public downloads, template availability,
ordinary Java and source upload/Publish/Pika boundaries. No package input changed.

112website tests, types/configuration/build pass; final template wording has4
focused checks and a fresh build. Existing2updater tracing warnings remain.
Actual Chrome confirms all4sections, separate GitHub tab with unchanged setup URL,
download-return#project, native skip-to-main,50pxactions/3pxfocus,320pxlight/dark
and expanded-help reflow.4delayed message-channel errors remain unattributed.
One Luna/medium independent review is complete/clean,1launch/1turn/0fixes; effective
model/tokens unknown, reviewer-reported~5min approximate. No broad rerun for prose.
Evidence `.verification/setup-steps/` includes review, acceptance and desktop image.
No WebKit/textzoom/native/student auth/clone/upload trial or live publication.
Owned tabs/server stopped and viewport reset. Existing release gates remain.

## Compact setup wizard — local, 2026-10-15

Reviewed source1a9f9f6 replaces the long guide with GitHub/install/project/lesson
screens, one main action per screen and Help disclosures. Continue with GitHub
opens the official login/account-creation entry and advances navigation; no OAuth,
account check or successful-sign-in claim. Step URLs/history/refresh remain usable.
Public downloads, verified-template availability and ordinary Java are unchanged.

Initial113website tests pass; after the bounded correction,6focused tests, root
configuration/link checks, types and production build pass. Known2updater tracing
warnings remain. One Sol/medium reviewer,1launch/2turns/1targeted wave/1fix batch;
complete clean. Initial review found the shared skip link reset stages. Coordinator
reproduced it, preserved stage/canonical URL/main focus, then verified project and
lesson skip, refresh and footer Back in actual Chrome. Other Chrome checks cover
GitHub new-tab/installation, Next/browser history, downloads return, legacy sharing
bookmark,320px light/dark/expanded help and desktop. Screenshots/raw receipts:
`.verification/setup-wizard/`. First test-fixture TDZ failure retained and fixed.

Two delayed message-channel errors remain unattributed. No native/fresh student
account/clone/upload, WebKit or text-enlargement trial; no release/production claim.
Effective model/time/tokens unknown; weekly66%remaining is shared usage. No package
input changed, account action submitted, template published or deployment made.
Owned tabs/server stopped and viewport reset. Existing release gates remain.

## First-visit Get started flow — local website, 2026-10-15

Reviewed sourceacf874e implements the approved Home Get started/returning-student
entry and public five-step guide: GitHub preparation, install, owned tutorial
repository/clone, lesson0 browser Run, then reviewed Upload/optional public Publish.
Downloads links back to project creation; starting lessons link to the guide.
Official GitHub account pages open separately; no website session/authentication
gate was added. Current unpublished templates stay unavailable; no guessed URL
or tutorial ZIP bypass. Release selectors, account services and kit inputs are
unchanged. No new package, template publication or deployment was performed.

114 website tests,13 design tests, configuration/link checks, TypeScript and
production build pass. Six new production-component fixtures exercise published/
unpublished guide states, public access links and own-repository workflow. An
unrelated static Home button-count assertion was removed from a download-selector
test; Home navigation is covered by the actual browser flow. Two existing Mac
updater tracing build warnings remain. No unaffected runtime/GWT suite was rerun.

Actual Chrome interaction passed Home→guide→Downloads→project hash→lesson0→guide,
returning-student /learn and download recovery paths. Desktop,320/390px, light/dark,
mobile menu,44px-or-larger guide actions and visible3px keyboard focus pass.
Two delayed listener/message-channel errors at guide URL are retained/unattributed;
no clean-console claim. WebKit,200%text/400%nativezoom, account creation, template
create/clone, native install and authenticated upload/publish were not tested.
Owned tab/listener closed and viewport reset. Screenshots/raw evidence are ignored
under `.verification/first-visit/` with the browser acceptance receipt.

One bounded Sol/medium implementation worker and one independent Sol/medium reviewer;
complete clean18-file review,1launch/1turn/0fix batches. Reviewer separately verified
authored deep-link targets and current Greeting publication metadata; reused valid
checks. Effective models, tokens and per-worker time unavailable; no writer
conflicts. Starting weekly66%remaining is account-wide, not attributable task cost.
Ledger/report/acceptance `.verification/first-visit/`. Fresh novice onboarding is
still gated on authorized template publication and installed-student trials; all
[release gates](RELEASE-0.5.16.md) remain. No external account/source/registry writes.

## Account and privacy setup — local candidate, 2026-10-15

Reviewed source92953e2 adds verified personal GitHub account, school access and
privacy preparation before tutorial lesson0. Student, teacher, kit, website and
generated scaffold guides agree; tutorial Setup Help includes Git2.31+ readiness.
Ordinary local apps remain Git-free. Commit identity is configured per repository
after clone and before upload. Cached tutorial Run needs no active GitHub session;
public app publishing stays optional. No credentials or account settings changed.

54 setup/onboarding/tutorial tests,7 scaffold tests and18 website focused tests
pass. Independent reviewer ran39 overlapping setup tests. Configuration/link
checks, production website build and package/verify:kit pass, including extracted
Maven compilation and exact source/license/mode parity. Website retains two known
updater tracing warnings. Earlier full runtime/GWT coverage below is reused;
no broad suite rerun solely for these guide/readiness changes.

Actual Chrome interaction follows tutorial0's setup link to the prerequisite
anchor. Desktop and320px visual/nooverflow checks pass. Two asynchronous listener
message-channel errors at that setup URL are retained/unattributed; no clean-console
claim. Owned tab/server closed and viewport reset. Native Setup Help and fresh
student account flows were not interactively tested in this phase.

Independent review is complete/clean: initial Luna/medium, targeted Sol/medium;
two launches/four turns, one initial/three targeted waves and three fix batches.
Corrections covered setup consistency and identity sequencing. Effective model,
tokens and per-turn elapsed telemetry are unknown; no writer conflicts. Evidence
`.verification/account-setup/` includes ledger, reports, checks and receipts.

Local candidate `dist/candidates/zero-0.5.16-account-ca89325` saves kit/starter/VSIX
and three maintainer-only empty tutorial drafts (20files each). All six hashes
pass. Package sourceca89325 differs from reviewed92953e2 only in docs/SETUP.md,
which is not a package input. Candidate is uninstalled/unpublished and not ready
for production. Templates remain unpublished; fresh installed account/clone/
Upload/Publish, public ZeroHub policy/Play, classroom/platform, native focus, final
CI/signing/distribution gates in [release preparation](RELEASE-0.5.16.md) remain.
No push, deployment, registry write, new game publication or external account action.

## Tutorial GitHub workflow — local candidate, 2026-10-15

Reviewed source05daa6c requires initial tutorial template creation in the student's
own GitHub account and cloning that repository. Native Start and website lessons
0/3/8 expose verified published template links only; all three new records remain
null. New schema2 scaffolds have empty Main, seven readable helpers, enabled Git,
normal ignores and exact wrapper notices. No student tutorial project ZIP path.
Legacy local-only markers retain restrictions; original local apps require no Git.
Tutorial GitHub actions use the existing live review flow. Original-only ZeroHub
Share is hidden and guarded; optional explicit Pages publishing remains available.

Final root432tests:431pass/1PowerShellskip/0fail/cancel (146.6s); website108pass.
Typecheck and production build pass, with two existing updater tracing warnings.
Package and verify:kit pass, including extracted Maven build/source/license/mode
parity. Three Maven scaffold builds pass. All six saved kit/starter/VSIX/template
archive checksums match. Local candidate/drafts:
`dist/candidates/zero-0.5.16-tutorial-6784a88`; uninstalled/unpublished.

Real disposable local Git clones verify repository readiness without GitHub
traffic. Current GWT builds of cloned Greeting and Game pass unchanged profilee95…;
Chrome shows Hello tutorial and a640x400CSScanvas (2x backing pixels). First smoke
used macOS /var alias: compilation succeeded but strict snapshot validation rejected
the alias. Canonicalized only the ignored fixture and reran successfully; first log
retained. Three empty publication drafts contain20allowlisted files each, no solutions.

Actual CUA website0/1/3/8/12 tests show pending-template guidance, no guessed live
link/project ZIP, same-repository progression, optional media ZIP, light/dark and
320px nooverflow. No immediate website warnings/errors; two delayed asynchronous
message-channel errors on the prior tutorial12URL after navigation are retained
unattributed. Neither app URL logged an error. Owned test tab/three listeners closed,
viewport reset. Mac app inspection reported locked; no native fresh-flow claim.

Independent security and compatibility reviews are complete/clean. The first full
root run caught a missing originalWork binding in the isolated playground adapter
(430pass/1fail/1skip); one correction fixed it and a stale Product sentence. Three
playground tests and targeted independent review pass; final full suite above passes.
Two reviewer launches/three turns, one initial/one targeted wave, one fix batch.
Requested GPT-6.1 Sol/high; effective model/tokens unknown. No further review gap.

Receipts/logs/reports `.verification/tutorial-github/`. No new template/game/source
publication, account grant, ZeroHub registry write, deployment or distribution.
Before release, publish/verify the three templates with authorization; verify the
five existing example templates against the new profile; complete fresh installed
student-account create/clone/Upload/branch/Publish/Open/Copy, policy/publicPlay,
native focus/platform/classroom and final CI/signing/distribution gates. Existing
Sky Hop proof and all public download/feed metadata remain unchanged.

## Live GitHub default — local candidate, 2026-10-15

Source44e50e4 changes the manifest/runtime/setup fallback to live. Explicit testing
simulation remains honored; tutorial practice still blocks GitHub actions. No
activation-triggered upload/publication was introduced. Upload and branch changes
retain their reviews. First/new-destination Publish confirms its target; later
explicit Publish updates the same approved site without another destination modal.
Current student, generated-project and contributor guides describe this precisely.

Full regression atd93dd56:427tests,426pass/1PowerShellskip/0fail/cancel in158.7s.
The final wording-only correction passes24focused and16website example checks,
configuration/link checks and diff check. Initial independent security reviewer
also passed99focused checks; these overlap and are not additive totals. No broad
suite repeated after prose corrections. Final package/verify:kit passes, including
extracted Maven build/source/license/mode parity. All three saved assets match
checksums; packaged manifest and runtime use live. Local candidate retained in
`dist/candidates/zero-0.5.16-live-44e50e4`, uninstalled/unpublished. The earlier
Mac development DMG does not contain this default change and requires rebuilding.

Two independent Sol/high initial scopes found two distinct P2 docs issues. One
batch fixed stale default instructions and the false repeat-Publish confirmation
promise; one targeted review is complete/clean. Two launches/three turns, one
initial/one targeted wave, one fix batch. Effective model/tokens unknown. No new
integration review gap. Logs/reports/receipt `.verification/live-default/`.
No external account/transport actions. Prior public Sky Hop proof is unchanged;
full fresh installed-candidate, ZeroHub policy/public Play, native focus/platform,
final CI/signing/distribution acceptance remain open. Old-project migration was
waived by the owner because there are no real users. Existing work preserved.

## Pre-release scope decision — 2026-10-15

The owner confirmed there are no real users yet and existing development projects
may be discarded. Old-project compatibility/migration is no longer a release
gate. The full installed-candidate workflow must instead pass from a fresh current
starter. This supersedes the migration requirement recorded in the local-preparation
entry below; the old-helper incompatibility remains a technical fact. No projects
were deleted, compiler checks changed, or new end-to-end test performed for this
scope clarification. Other policy/platform/distribution gates remain. See
[updated release scope](RELEASE-0.5.16.md#pre-release-fresh-start).

## Student release 0.5.16 — local preparation, 2026-10-15

Prepared reviewed local source `515c064`: kit/extension0.5.16, readable core 0.1.3,
next native Mac build 3. The complete kit, starter and VSIX are retained with exact
checksums in `dist/candidates/zero-0.5.16-local-515c064`; unsigned development DMG
and build receipt in `dist/candidates/zero-0.5.16-macos-development-8badf36`.
All four checksums pass. No Zero source push, distribution release, account grant,
new game publication or ZeroHub activation. Installed managed preview remains 0.5.15.
Public download/installer/feed/sharing metadata is unchanged.

Root 425 tests: 424 pass, 1 PowerShell platform skip, 0 fail/cancel; website 104 pass,
typecheck and production build pass. Configuration, packaging and verify:kit pass,
including exact source/license/mode parity and extracted Maven compilation.
A fresh starter and engine extracted from the candidate archives compiled via real
GWT using the managed compiler cache with spaces. Chrome showed Hello World with
zero captured warnings/errors. Profile `e95aef93…` matches the live-tested runtime.
Development Mac DMG built and selected payload/permission verification passed;
it is not Developer ID signed or notarized, and was not installed.

Local ZeroHub receipt fixtures exercise request validation, trusted verification
using recorded/injected offline metadata, immutable source release, enriched
catalog and backward-compatible legacy projection. Actual current Hub UI rendered
Sky Hop 0.1.1 with separate Play latest/source download; Chrome Play opened the
existing public game and ready canvas. No public registry writes or fresh trusted
public verification are claimed. Actual prior Sky Hop native Publish/Copy/Open and
68-file/8,208,661-byte live identity evidence remain applicable to unchanged runtime.

Native verify:framework is **incomplete**, with retained phase 2 focus timeouts on
three attempts including ARM JDK17; no assertion was weakened. Broad rollout also
requires an accepted old 0.5.15 project upgrade path: preserved old helper bodies
fail the strict browser fingerprints. New scaffold success is not migration proof.
ZeroHub's retained public policy pin rejects new web receipts; coordinate the
reviewed policy/kit/website rollout and real linked public acceptance before shipping
Play support. Fresh workflow consent, Windows school setup, classroom/network and
physical sound remain untested. Final source CI, production signing/notarization/
stapling and sealed authorized publication remain outstanding.

Independent complete preparation and proportional upgrade-note reviews are clean;
no runtime change in this preparation. See [release gates](RELEASE-0.5.16.md) and
`.verification/student-release-0.5.16/{acceptance.json,candidate.json,review.md,review-upgrade-note.md}`.
Test servers/tabs closed; original checkouts/student files preserved. Requested
GPT-6.1 Sol/high, effective model/tokens unknown. Weekly remaining 73%→71% is
account-wide; storage 340.6 GB healthy; DeepSeek paused. One README package-link fix,
one local pinned DMG-helper setup and retained native-focus attempts; no source conflicts.

## Managed audio helpers — 2026-10-15 local source

Root263pass/1PowerShellskip; website98pass/type/build;41focusedAPI/project tests;
configuration/syntax/local links pass. Source assembly now ships seven classes.
Framework package (noinstall),10starter/lesson checks and extracted Maven compile
pass. Final extracted native sequence passed AudioCheck53, SmokeLauncher and
GameHelpersCheck. Two earlier aggregate smoke watchdog timeouts are retained in
[delivery evidence](EVIDENCE.md); no focus/resize assertion was relaxed. Asyncerror
callback cleanup is injected coverage, not a naturally observed async decodererror.

Audio tests cover canonical cache aliases, shared settings, independent Music,
pre-ready requests, native effects, volume/mute, stop/rewind/full repeated loops,
one-shot replay, useful errors/closed state, window/startup/frame failure and
throwing-shutdown cleanup. Native SimpleApp audio playground passed button/mute
and automatic close checks. Sky Hop194rules,4WAVchecks,19native fullsong/event/
pause/reset/mute/dispose and GUIactual-frameSpace/P/R/M checks pass with final
helpers. Normal Zero Run App rebuilt and launched under managedJDK21; compiled
Main calls Zero loadSound/loadMusic. Browser verifies new audio API search/anchor,
screenshot and no captured warnings/errors. Published release bytes unchanged.
No physicalWindows/novice/human audio-quality claims. Full review found twoP2 lifecycle/fallback regressions; one batch fixed both.
Core AudioCheck now57 and SmokeLauncher pass;21affectedAPI/kit/lesson checks and
native corrupt-WAV silent fallback/missing-resource error checks pass. Final19audio
and GUIinput checks pass. Targeted review verified58sourcehashes and resolved both
findings with no further issue. Final website build refreshes lifecycle prose.
See EVIDENCE and ignored remediation receipts. Source ZIP refreshed after acceptance.


## Sky Hop generated audio — 2026-10-15

Four generated WAV asset checks and exact regeneration pass. Game194assertions,
native audio19assertions (including an entire17.14s loop), GUI animation/layout
and actual-frame Space/P/R/M checks pass. Pinned JavaFX media21.0.12 loads through
the normal Zero Run App with managed JDK21. Independent Sol/medium audio review
completed with no actionable findings;16source/asset hashes unchanged. ZIP rebuilt
and every entry compared to source; executable Maven wrapper preserved.
No core change, publication or new human listening/Windows/classroom claim.
See [delivery evidence](EVIDENCE.md) and standalone docs/evidence audio logs.


## Student game helpers — 2026-10-15 local source

Configuration/syntax/local links pass. Root suite263pass/1PowerShellskip;
97website tests, typecheck and production build pass. Existing public release
artifacts were not rebuilt or replaced. Source assembly includes all five core
classes in starter, three practice projects and all26Hub example projects.

`npm run verify:framework` passes the old native smoke and new GameHelpersCheck:
real AnimationTimer update/draw press visibility, quick tap and autorepeat,
canvas/control/window focus, held releases, cache identity/alias/failure/shutdown,
explicit independent animation clocks/validation, shared regions, geometry,
pixel drawing and graphics-state restoration. `python3 scripts/verify-examples.py
--only sprite-playground` passes shared-memory/two-clock/pause/collision feedback.
Sky Hop passes194rules and native scene/input checks. Local browser API search,
new anchors and screenshot checked; no captured warnings/errors. Zero Run App
rebuilt the migrated standalone game and its new helpers under managed JDK21.

Independent review is recorded in [delivery evidence](EVIDENCE.md). Physical
Windows, audible output, novice students and a new human playtest are not claimed.

## Restored lesson titles and encouraging endings — 2026-10-16

[PR75](https://github.com/codepetca/zero/pull/75) merged
`f6da11eaecbb36befe812840e45eb3b5084b05bb`. Large lesson title restored directly
below project heading; tinted card says Summary, still containing actions/Done/image.
Each lesson has a short encouraging note inside its final explanation;lesson0 says
“You wrote your first Zero program!”. One Luna/medium independent complete review
ofb34e74b found no issues;one launch/wave,zero fixes/rework/conflicts. Effective
configuration,review elapsed and tokens unknown;allowance not attributable task cost.

96website tests,typecheck/build/diff check and all13 local/public HTTP checks pass:
outside title,unique old source anchor,Summary label,image containment and one note
at final explanation end. Docs components unaffected.1280px dark desktop and320px
light phone title/reflow pass;note collapses with keyboard-controlled details.
Live1280x720 lesson0 title and ending screenshots verify note visible/inside final
explanation/last in section. Safari/physical/enlarged-text/forced-color not newly
exercised;existing updater tracing warnings remain. [CI38918414124](https://github.com/codepetca/zero/actions/runs/38918414124)
passed6m57s;production7122282435 succeeded for merge SHA. Source lessons,Java/release
inputs unchanged;public signed feed matches canonical bytes. Owner defaults saved
in design.md/PRODUCT. Receipts:.verification/tutorial-summary-encouragement/.
Owned worktree fast-forwarded to main;original dirty funding checkout untouched.
This post-publication documentation receipt is local.

## Tutorial project headings published — 2026-10-16

[PR74](https://github.com/codepetca/zero/pull/74) merged
`91169fc0b87f04cbf20a0986736a519fd7328b65`. Shared renderer uses existing project
membership for Greeting App0–2,Study Quiz3–7,Coin Game8–12; Docs remains Docs.
Owner default saved in design.md/PRODUCT. One Luna/medium independent full-diff
review of227d599 found no issues;one launch/wave,zero fixes/rework/conflicts.
Effective config,review elapsed and tokens unknown;account allowance not task cost.
96 website tests,typecheck/build and all13 local/public rendered headings pass.
1280px desktop live heading and320px local reflow/nooverflow verified. No new
label-only tests;Safari/physical/enlarged-text/forced-color not newly run. Existing
updater tracing warnings remain. [CI38916786229](https://github.com/codepetca/zero/actions/runs/38916786229)
passed6m53s;production deployment7121817477 succeeded for merge SHA. Lesson/release
inputs unchanged. Detailed receipts/screenshots:.verification/tutorial-project-heading/.
Owned worktree fast-forwarded to main;original dirty funding checkout untouched.
This post-publication documentation receipt is local.

## Lesson title card refinement — 2026-10-16

Published [PR73](https://github.com/codepetca/zero/pull/73), merge
`cea6028f7679a13b64745d3b41f304060ea0fcce`. One independent Luna/medium review of
`806c543` covered the complete diff/callers with no findings; one launch/wave,
zero fixes, no rework/conflicts. Effective model/timing/tokens unknown; coordinator
usage not attributable. [CI38915351023](https://github.com/codepetca/zero/actions/runs/38915351023)
passed6m35s; production deployment7121572308 succeeded for the merge SHA.

Lesson title replaces Summary and duplicate outside heading; actions, Done and
image share a subtly purple-tinted card. All96 website tests,typecheck/build/diff
checks and all13 local/public HTTP checks pass. Live1280px dark desktop confirms
image containment/columns/no duplicate title/nooverflow. Local320/390px light
stacking,1280px light tint and keyboard Enter disclosure verified. Safari/physical/
enlarged-text/forced-color UI not newly run. Prior updater tracing warnings remain.
Source lessons/Java/release inputs unchanged; public signed feed equals canonical
bytes (SHA256775853aa186d3098bc2845e2ad1fa57e58f7bbf02ec6dff35b9dabf9ab2c5ad2).
Detailed receipts/screenshots:`.verification/tutorial-lesson-card/`. Owned worktree
fast-forwarded to mergedmain; original dirty funding checkout untouched. This
post-publication receipt is local. Owner defaults saved in design.md/PRODUCT.

## Tutorial Summary and removal of generic help cards — 2026-10-16

PR72 merged713040a after complete resumed independent review and successful
exact-headCI38911105634 attempt2. First attempt hit an unchanged Maven sample
timeout; retry passed without changing source/checks. Production deployment7120970704
is successful; all13 public tutorial pages verify Summary/three actions/Done/image,
removed generic cards/labels and preserved buttons/notes. Live1280px card/image
layout is side-by-side without overflow. Existing signed feed bytes unchanged.
Evidence:.verification/tutorial-card-removal/ and docs/EVIDENCE.md.

96website tests,typecheck/build and whitespace checks pass after Summary refinement.
All13 lesson render tests verify Summary/actions/Done grouping with image outside
the card; desktop browser confirms side-by-side layout and no redundant subtitle.
All13 local tutorial
HTTP renders have no generic help card or First time/not-started copy; only0/3/8
have a Start button; lesson10/12 notes/assets remain. Browser8/9 phone layout has
no empty card/section or overflow. Existing updater tracing warnings remain.
No new Safari/physical-platform coverage. Review/CI/live publication verdict is
recorded at the follow-up PR and .verification/tutorial-card-removal/ receipts.

## Website publication acceptance — 2026-10-16

[PR71](https://github.com/codepetca/zero/pull/71) merged e268b93 after complete
independent integration review and successful exact-headCI38906665641.96website
and10design tests/typecheck/build pass; CI also covers native input, examples,
lesson progression, extension, sharing and Maven consumers. Production READY and
anonymous200 checks cover tutorials8/9,docs/docs-api/downloads; live desktop browser
confirms highlighted tutorial headings, muted help,no Previous/dividers, method-
bound sticky names and matching light/dark scrollbar tracks.0.5.17 kit destination
and signed feed bytes unchanged. Safari/physical/enlarged-text/forced-color UI
remain untested. Evidence: [publication receipt](EVIDENCE.md#website-reading-cleanup-published--2026-10-16)
and ignored .verification/tutorial-cleanup/publication/.

## Subtle scrollbar tracks — 2026-10-16

10 shared design tests, website typecheck/build and whitespace checks pass.
Browser verifies themed root background/color-scheme, transparent page/sidebar/
code scrollbar tracks, thin thumbs, both themes and normal scrolling. Independent
complete implementation review is clean; prior96website tests reused. Safari,
physical platforms and forced-color UI were not exercised. Two unrelated updater
tracing warnings remain. See [delivery evidence](EVIDENCE.md#subtle-scrollbar-tracks--2026-10-16).

## Sticky API method names — 2026-10-16

CSS follow-up passes website typecheck, production build,96tests and whitespace
checks. Browser confirms method-bound sticky titles, static category titles,
measured desktop-header offset, phone top0,320/384/1280px reflow, direct links,
active method and light/dark. One complete independent source review is clean;
browser evidence reused. Two unrelated updater tracing warnings remain.
Safari/physical devices, enlarged text and keyboard were not separately tested.
See [delivery evidence](EVIDENCE.md#sticky-api-method-names--2026-10-16).

## Tutorial reading cleanup — 2026-10-16

96 website tests, typecheck, production build and diff whitespace checks pass.
The new renderer regression covers introductory Previous navigation, thematic
rules, code-fence preservation, anchors and the unchanged non-lesson path; all13
lesson renders reject Previous paragraphs. In-app browser checks cover lessons8/9,
light/dark,320px through1280px reflow, keyboard disclosure/focus, a direct step
anchor and mobile selection. No tutorial section/footer divider remains.
Two unrelated mac-updater tracing warnings remain in the successful build.
Safari, physical devices and enlarged text were not separately tested.
Independent complete implementation review: no actionable findings.
See [delivery evidence](EVIDENCE.md#tutorial-reading-cleanup--2026-10-16).

## Mac updater0.5.15 release acceptance — 2026-10-14

[Delivery evidence](EVIDENCE.md) records merged sourcePR62, successful exact-head
CI38670662418,7independent source/artifact review launches and2batched fixes.
Signed/notarized automatic and manual isolated A→B upgrades passed without
relaunch; sentinels/dummy editor survived. Fresh1920629-byte production DMG
SHA0e8c29d37926a6fae98c1651cd621edc6d358024d1840acf0089c31aea2302e9
passed exact source/kit/framework/signature/notary/staple/Gatekeeper/Ed checks.
Published one immutable setup-v0.5.15 DMG; draft/public downloads matched sealed
bytes.95website tests/type/build passed; native293/root263+1skip and currentCI
checks apply. Metadata/feed promotion and production verification follow next.
Actual unsaved buffers/Java, managed/fresh classroom/Intel/macOS12 remain untested.

## Mac automatic-update candidate — 2026-10-14

Reviewed source284ec1a and sealed preparation6809d99; [delivery evidence](EVIDENCE.md)
records the two initial source reviews, one corrective batch/targeted pass and two
independent artifact scopes. Source [PR62](https://github.com/codepetca/zero/pull/62)
is draft; CI38668181115 and preview succeeded. No new release/feed is public.

Passed:293 native assertions, arm64 fixture/x86_64 production compile targeting12,
production fixture-mode rejection64, root263/1platformskip, website tests/type/
Webpack build, updater/feed/receipt/source-equivalence tests, authenticated
dependency extraction and tamper rejection, kit packaging and extracted Maven
compile. Actual isolated Developer ID signed/notarized A→B replacement and bad
feed/archive/unavailable/no-update/runtime checks passed; only sentinels and a
dummy editor process were used. See `.verification/updater-live-e5UzgR/receipt.json`.

Production DMG1920510bytes SHA256
`1c022be4629544a9796ddd6a8b3d08caf70d89aced4f55523250cea8a96c91ac`:
strict parent/nested/DMG signatures, exact five universal components and157 kit
files/modes, accepted Apple93089fbb-ca86-4e37-b62e-1322a5f8ca88, DMG staple,
app+DMG Gatekeeper and independent final-archive/feed Ed25519 verification passed.
Only the DMG staple is claimed; the app lacks an embedded staple.

Manual Install UI remains pending because native UI access reports Mac locked;
owner was asked to unlock. Local framework GUI smoke failed CVDisplayLink(-6661)
and timed out while locked; CI finite JavaFX checks passed. Actual unsaved editor
buffers/Java processes, authorization/managed/read-only/translocated installation,
slow/interrupted transfer, Intel and macOS12 execution remain unverified. Do not
infer these from fixture or signature checks. No owner installed Zero/student data
was used as a test, and no private key/credential value was exposed.

## Five flow audit fixes — source published, 2026-10-14

Isolated worktree `fix-five-flow-issues/zero` starts at published `437ae7c`.
Downloads and initial lessons link to setup; platform/version notes derive from
available release metadata. Current repository/account/branch instructions match
the sidebar, bundled README includes per-repository identity commands and a direct
online guide, tutorial9 controls link targets its current heading, and sharing
uses the shared light/dark wrapper with readable notice/form/code surfaces.

Configuration/syntax/local-link check,94website tests, typecheck and production
build pass. Browser verifies both setup links, the repaired heading target,
Hub→Share dark-theme continuity and light switching,320px download/share reflow,
mobile navigation and zero captured errors/warnings. Screenshots are ignored in
`.verification/flow-fixes/`. Browser QA corrected one inherited light notice
background before review. Unchanged editor259pass/1skip results from the audit
are reused; no extension/runtime code changed and no new unit tests mirror prose.

Published kit/DMG bytes remain immutable; bundled-guide improvements enter a
future versioned release. No push, publication, deployment or credentials change.
Native installation/editor interaction, physical Windows, real upload/Pika and
screen-reader checks remain unverified. Independent GPT6Luna/medium review
`flow_fix_review/1` covered the complete `437ae7c..b059fef` diff and immediate
callers: clean,0findings. One initial wave/launch,0review corrections; reviewer
time/tokens unavailable. Later commit updates completion receipts only, inspected
by coordinator; implementation/reviewed source is unchanged.

## Kit artifact correction — 2026-10-14

SourcePR61 merged4780582 after CI38666028280; affected live website navigation,
setup copy, tutorial section target and sharing theme verified, including320px.
Kit manual preparation38666802185 at4780582 passed all checks. Coordinator
checksums,verifyReviewAssets and verify:kit passed; extracted Maven build included.
Sol/medium artifact review independently checked all145starter members across
ZIPs, embeddedVSIX/source/license/mode parity and excluded state. It found the
starter README’s first-setup paragraph still named the old Mac command launcher.
Corrected to reopening Zero.app from Applications/Dock, retaining explicit
older-kit guidance. Candidate not published; its original sealed bytes retained.
Ledger:1artifact initial wave/launch,1accepted finding,1correction batch;
reviewer time/tokens unknown. Targeted review and new reviewed candidate next.

## Calm Windows setup — local 0.5.6, 2026-10-11

Final runtime source `889e76690b2cc10835d16b12c0b4c8fa1bd311c3` is independently
reviewed: two complete initial scopes and two targeted corrections, no remaining
findings. One-line fixed-window controller and guided profile flow preserve actual
checks, explicit extension approval and existing tool choices. Read-only child
environment refresh fixes Java installation retries and preserves custom JDK order.

247npm tests,8installer tests,134coordinator net48/Mono assertions,28portable PS7
mocked checks, configuration/links, ZIP parity and extracted Maven compile pass.
Clean AnyCPU EXE and exact embedded ZIP/hash verify; final Downloads copy matches.
Signed Mac0.5.5 unchanged. Reused unaffected regression results after native-only
corrections. Artifact hashes and review receipts are in [EVIDENCE.md](EVIDENCE.md).

This cross-build/fake-backend verification does not test physical WinForms,
Windows registry, PowerShell5.1/policy, vendor installations, SmartScreen or novice
usability. Physical Windows remains deferred; candidate unsigned and unpublished.
No host tool/profile/account changes, signing, publication, push or merge.

## Lesson 12 full game — source PR, 2026-10-10

Baseline published f8f7829; isolated codex/lesson-12-game. All five stages remain
inside Lesson12: media-demo, scrolling-game, platform-game, level-game, full-game.
Core framework, shared ScoreDisplay, dependencies and published metadata unchanged.

Affected acceptance checks pass: configuration/source-link check; website26tests,
typecheck and production build; in-memory ZIP2tests including new example Java and
README bytes and extracted standalone compilation. No immutable release was rebuilt.
Native macOS JavaFX21.0.12 checks pass for media-demo(3.96s), scrolling-game(2.42s),
platform-game(2.68s), level-game(2.29s), full-game(2.40s). They cover cached media,
camera clamping including small worlds, fixed HUD and drawing transform restoration,
solid floor/wall/head response, frame cap and jump edges, once-only collection,
level score/retry rules, danger, locked exits, win/loss freezes and repeated restart.
The final game also completes both levels twice using synthetic held keys and
1/120second updates without teleporting the player. Other state checks intentionally
place objects to isolate transitions. No physical keyboard/novice play claim.

Coordinator caught and worker corrected two harness defects (early scrolling
contact assertion and JavaFX Platform import shadowing) plus a real physics bug:
floating residual steps cleared grounded on a floor. Integer bounded step counts
fix that bug in all three gravity stages; final native checks above pass.
An earlier platform at80px was reduced to70px to fit the actual discrete jump.

Local production browser checks pass:11→12 navigation, five collapsed stages,
stage→example links, complete8Java/2resource copy lists, current Player source,
actual PNG/WAV downloads with byte parity, no horizontal overflow or error logs.
The example guide links now open runnable pages instead of raw README text.
Ignored evidence: .verification/lesson12-game/lesson12.jpg and game-playing.png,
game-won.png. Game images are native JavaFX scene snapshots from a disposable
renderer running the same complete game check; they are not OS screenshots.
Physical Windows/Linux, audible output, physical editor/keyboard/setup flow and
novice classroom trials remain unverified. Source PR21 is owner-authorized;
no new immutable release or direct deployment is included.
Independent standard-risk lesson12_review/turn1 GPT-6.1-Sol/high accepted
f8f78290e3fd6cc3cae9ddfde9d79534778b9c87..8c9896d53bc3ea2674b640c907a3184555383142:
all46files covered, no blocking findings. Independent focused learning7tests and
full-diff whitespace check pass. Coordinator UTC observations indicate~150seconds (approximate); effective model
and attributable tokens unknown. Ledger:1launch/1initialwave/0fixbatches; no redundant
integration wave. Subsequent receipt/pilot wording changes are coordinator-checked;
reviewed implementation is unchanged. Native Restart only sees canvas-held state:
focusing its button clears that state, so OS repeat after refocus needs a physical
pilot. Synthetic jump-reset coverage does not establish that physical guarantee.

Original-head [PR21](https://github.com/codepetca/zero/pull/21) Actions
[38101600157](https://github.com/codepetca/zero/actions/runs/38101600157) passed:
full extension/kit tests, release guards, all finite Linux JavaFX examples under
Xvfb/virtual audio, website tests/types/build. Main PR20 changed only policy and
documentation; integration preserves the exact reviewed game/site/runtime source.

## Current published delivery — 2026-10-10

Zero0.5.3 and Community0.1.3 are published. The complete source/review/CI/PR/release
index is [EVIDENCE.md](EVIDENCE.md); [release/kit.json](../release/kit.json) and
`release/community.json` (retired during consolidation) preserve actual asset metadata.
Historical local-only status below the old handoff is superseded by this delivery.

144extension/kit tests,24site tests,types/build, configuration/link checks and
finite native examples passed for publication. Linux CI used Xvfb plus virtual
PulseAudio/ALSA for real AudioClip playback/finish state; this did not test speakers.
Community had two reproducible builds,6JavaFX checks and4actual consumer apps.

All3Zero and9Community public downloads matched exact sealed/source-bound bytes.
The real live-page Download Zero click matched the canonical ZIP. New-cache,
empty-settings public Maven gateway consumption passed native segmented-health-bar
checks. Historical0.5.2/0.1.2 artifacts remained byte-identical.

Independent reviews covered the source release delta, two CI/media corrections,
public catalog/provenance/legacy compatibility and final two-file kit metadata.
The evidence index records exact revisions; AI reviews are not GitHub human approvals.

## Limits

Synthetic macOS actions and virtual Linux CI do not establish physical editor
setup/input, Windows/Linux classroom machines, native chooser interaction,
audible device output, school restrictions or novice usability. No live AI
provider, public student acceptance or automatic Community approval is claimed.

## AI workflow audit/remediation

Audit:43Zero release tests plus48Community admission/acceptance tests passed.
Reproductions exposed CI-policy identity and two AI interface boundary gaps.
Remediation:39admission and25acceptance/release tests pass, including no-op
workflow, policy changes/modes, main/head drift, exact outbound-byte boundary and
invalid schema cases. Zero43release tests,24website tests, types/build and
configuration/link checks pass. Two initial independent scopes and the targeted correction review are complete.
Both accepted P2 authority-snapshot/publisher-doc findings are resolved; no new
blockers. Five reviewer race checks passed in2.173seconds. Runtime source matches
the reviewed Community6be28609; Zero1d37a702 is documentation only. Final receipt
edits are coordinator-checked. GitHub main protection was independently read back
after review, then removed at the owner's explicit request. Source changes and
CODEOWNERS are in owner-approved PR20/PR5; recover actual merge status from GitHub.
No kit/library/extension version changes or new immutable releases are included.

## Historical verification

[Earlier checks and phase receipts](history/verification-through-2026-10-10.md)
retain prior trial evidence and limits. They describe their recorded revisions,
not current published state or new authorization. Full logs, screenshots and
archives remain ignored under `.verification/`; the tracked index is sufficient
for a fresh agent to locate durable public evidence.

## Guided setup — local 0.5.4

`8032789`: full npm test passed178tests in127.901seconds. Launcher12tests use
macOS Bash3.2 fake tools/disposable kits (8.594seconds); Windows script execution
was not performed. Release publisher/review43tests and kit3tests pass.
`61025bf`: 46 affected setup/editor/onboarding/workflow tests passed in0.171seconds;
unchanged full-suite coverage reused. Both accepted independent-review P2 findings
are resolved. A reviewer independently confirmed task-env drift blocks Run handoff.

Final configuration/syntax/command/documentation-link and whitespace checks pass.
Regenerated complete ZIP/starter/VSIX pass exact source/license/metadata/permissions
checks and a standalone extracted Maven compile. The complete kit includes the
pre-existing merged Lesson12 game stages. The website's published0.5.3 download
was not changed. Artifact sizes/hashes and logs are in the ignored guided-setup
receipt and local dist/release.json. No further runtime change after61025bf;
final README wording/receipt edits are coordinator-checked.

Read-only checks use fixed bounded version probes. Tests cover missing/old/mismatched
JDKs, invalid JAVA_HOME, quoted paths, optional Git, profile-specific extensions,
cancellation/blocked repair, missing files and POSIX wrapper permissions. Relevant
terminal environment overrides (including null/interpolation/Windows mixed case)
leave readiness unverified rather than changing settings or assuming the task JDK.

No real installer, host extension/profile/account mutation or system-policy change
was executed. Native Windows PowerShell/cmd, physical Linux, fresh-machine macOS
installs, actual permission prompts, school proxies/policies, native picker use and
novice setup remain unverified. Version checks do not establish a working app window;
Run first app and visual confirmation remain explicit student steps. No publication.

## Setup reliability follow-up

At e2fad4b,27launcher tests passed in20.367seconds; at corrected a6078be,
34passed in28.067seconds. Fake-machine tests cover old/minimum/new/unknown VS Code,
known app fallback, path selection, invalid metadata, managed install/upgrade,
cancellation, current package/configuration guidance and selected JAVA_HOME.
Correction cases model Homebrew's named-outdated status1 and explicit auto-update
cask filtering; unnamed inventory filters exact names. Real inventory failure,
unrelated/prefix names, failed installation/update with recheck, Git formula
handling and read-only checks are covered. No real package-manager mutation.

4kit tests passed in4.019seconds, including metadata/engine policy agreement,
unsupported range rejection and standalone extracted Maven compile. Configuration,
syntax, documentation links and whitespace pass. Regenerated ZIP verification
passes exact bytes, licenses, canonical sources, executable permissions and
standalone build. Metadata/extension policy is not duplicated in script constants.
Unchanged editor/framework source retains prior checks; the full suite was not
repeated for this shell-only correction. Independent initial and targeted source
reviews are accepted; final receipt-only changes leave runtime unchanged.

macOS Bash3.2 fake-tool execution is verified. PowerShell/native Windows, actual
Homebrew/winget installers, clean-machine profile/editor interaction, school
network/policies and novice usability remain unverified. Known-location discovery
is bounded, not an exhaustive machine inventory. No native EXE/app/DMG is claimed.


## Native setup wrappers — local development builds

Native feature base d0311ea1827769110adbe86b5a66db83b85ed113, implementation
d9c79ba8d8b0939be1df2c3256853423d7512db2, accepted corrected runtime
b3551bec3b0cb856b386876d0aebf9553d5035f0. Existing kit/editor/framework source
coverage remains valid; native wrappers do not change Java APIs or sharing.

- Mac harness:56 assertions passed, including complete/executable copy, existing
  and raced destination preservation, detached pipe timeout, copied-file failure,
  real delegate window/quit guards and paused fake check/launch. ARM64 and x86_64
  compile with warnings treated as errors. AppKit preview uses fake check results.
- Windows harness:52 checks passed under Mono, including ZIP validation before
  writing, fresh copy/cancellation, paused work close gate, literal argv quoting,
  nonzero/timeout/cancel/incomplete-output capture, and real kit extraction.
  Final net48 AnyCPU publish emits EXE only, with no extra runtime DLLs.
- Packaging:3 tests pass; configuration/syntax/command/document links pass.
  Rebuilt kit verifies source/licenses/metadata/modes and extracted Maven compile.
  Final installer verifier measures DMG/EXE hashes, Windows PE/CLR header and
  exact embedded ZIP; mounts DMG read-only, compares every payload byte/mode,
  checks executable launcher and both architectures, then detaches.
- Local complete kit236725bytes, SHA256
  `1dc0d486a9bd07f5dd8ab75896e599771435025e23b8ce792cd26d3b63d90bed`.
  DMG389837bytes, SHA256
  `2df1cf3fd2fd5f5ddb2a35ee643590656cf4b8d53804230caf988700814de14d`.
  EXE270336bytes, SHA256
  `49fc51d838da5b2e1a0d12c9f33b6bd39ec3ff6116110e6fdf9a1e2017e24ac4`.
  Measured source-clean receipt at dist/installers/build-all.json binds b3551be.

Two complete initial independent reviews plus one correction pass accepted the
runtime. Normal close now waits for asynchronous cleanup; detached/incomplete
output cannot imply readiness; Mac rechecks its copied kit. Forced termination
may leave an owned staging folder but cannot authorize overwriting an existing
project. Physical Windows UI, ACL creation, Explorer/native PowerShell/policy,
physical Intel execution, clean-machine tool installs, security/signing prompts,
restricted networks and novice usability remain unverified. macOS checks use
disposable files/fake commands; the preview is not a real setup completion.
No host installations, profiles/accounts/credentials, policy changes or remote
writes occurred. Artifacts remain unsigned development builds and unpublished.


## Mac-first real setup and editor check — 2026-10-10

Owner explicitly deferred Windows testing. Base9917502b5c349863a3ad12b1bdabdf3667f536a2;
reviewed Mac runtime4b7058c46a0c2f633329c8f5222a25f5376e7623.
On Apple Silicon macOS26.6.2, native Check laptop exposed inherited blocked child
signals: Bash could survive TERM and normal probe timer cleanup waited20seconds.
The correction resets only spawned child signal masks/dispositions, retaining
owned process groups and bounded output/timeout cleanup. Before/after self-TERM
proof and timer-trap regression pass;62 native harness assertions pass.

Real AppKit app startup, Check laptop and native parent/name picker succeeded.
The existing VS Code1.141.0/JDK17.0.14 were detected; missing/old Zero profile
support remained visible instead of implying readiness. Native copy produced126
files with exact ZIP bytes/modes in a disposable fresh folder. Continue setup
started its copied Setup.command/setup.sh. The computer-control tool denied
Terminal GUI access; only those test-owned launcher processes were stopped.
The copied guided menu subsequently ran in an isolated PTY and exited with0;
no install/repair action was selected. A read-only check using an isolated Code
CLI shim reported ready (real Code plus disposable profile/extensions).

Real marketplace installation in separate test directories installed Red Hat
Java1.56.0, debugger0.59.0 and the packaged local Zero0.5.4 VSIX. Existing user
profiles/tools/accounts were preserved. The VS Code test host passed6 flow
assertions: packaged extension activation/fixture settings, Run App with a visible
Hello, world! JavaFX stage, Stop, actual editor autosave, default build command
with changed Hello, Mac! stage, and second Stop. A disposable Main.ready stage
probe recorded isShowing/label; it was removed and the original Main restored.
This is actual editor/task/JavaFX execution, not a screenshot or manual button
click trial. The first test attempt stopped at the trust guard; the final test
used an ephemeral trusted-fixture flag. Quiet-profile settings were deserialized
into disposable test data; actual profile import and trust prompts remain
untested. VS Code UI automation could not select the separate instance safely.

Rebuilt only the Mac artifact from clean reviewed4b7058c; macOS-only verification
checks checksum, both ARM64/x86_64 architectures and every read-only mounted
payload byte/mode. Current DMG645322bytes, SHA256
`54bd45768aeeaf8fbbb3a884cd99fa4b97390d5ad966e71b686dc8dc65ca10ed`.
Current receipt: dist/installers/build-macos.json. The prior build-all.json was
archived to .verification/native-installer/build-all-b3551be.json because its
Mac hash is superseded; its Windows record is historical. Kit ZIP/VSIX unchanged.
Logs, real editor receipt, proof binaries and test fixtures: .verification/mac-first-run
and .verification/native-installer/macos-signals.

One complete independent GPT-6.1-Sol/high review accepted the two-file delta and
immediate process/controller/probe callers, with no actionable findings. No extra
integration review added coverage after that clean pass. Whitespace checks pass.
Intel execution, fresh-machine installs, native Terminal/profile/trust interactions,
Gatekeeper/notarization, restricted networks and novice usability remain pending.
Windows testing stays deferred. No publication or existing tool/profile/account/
security-policy change; the Mac package is unsigned local development only.


## Mac Developer ID signed candidate — 2026-10-11

Owner authorized signing/notarization after certificate issuance. Local clean source
1cc84617c401f162f6dce0b85081fcfc87c8d648 produced
`dist/installers/Zero-Setup-0.5.4-macos.dmg` (682382 bytes, SHA256
`c9644040203edde4eed4f303b14a4320c65d4fb2f99be352887352aff6fb9631`).
Separate `build-macos-signed.json` records actual Developer ID Application signer
ACE8EE40F3615C5062CBBD5F085E299E049BAE08/team88FT6QZJP8, both universal
architecture signatures and secure app/DMG timestamps. App has hardened runtime,
no entitlements, production bundle ID and no unsigned labels. Original unsigned
DMG/receipt and exact236725-byte kit ZIP are preserved. No publication occurred.

Passed:8 focused packaging/signature tests;67 native harness assertions; Intel
Swift typecheck; JS syntax/configuration/diff checks; old unsigned-artifact verifier;
real signed build and signed verifier (strict Apple Developer ID chain, extracted
leaf SHA1/team, both architectures, timestamps/runtime, all126kit files/permissions).
Signed AppKit UI opened and real read-only Check laptop completed, correctly
reporting available tools and old/missing Zero support. No repairs or profile/tool
installation were attempted. Previous run/copy/editor evidence is reused only for
unchanged behavior; full signed clean-machine setup has not been exercised.

GPT-6.1-Sol/high implementation worker; independent GPT-6.1-Sol/high review of
4d4f872..18b6527 plus18b6527..6711290 and6711290..1cc8461: complete, no
unresolved findings. Reviewer caught literal requirement missing '='; actual first
build caught optional certificate-prefix argument syntax after successfully signing
the app. Both corrected and rechecked against the installed codesign manual;
second actual build passes. Ledger:3review launches,1initial/2targeted waves,
2fix batches, unchanged initial coverage reused, no added integration wave.
Requested configuration known; effective model/tokens/attributable elapsed unknown.
Weekly99% remaining at start is account-wide allowance, not task cost.

Notarization remains pending human authentication: no profile named
“Zero Notarization” exists in login Keychain. A private no-secret `.command`
launcher opens Apple's secure notarytool password prompt; Apple Account sign-in
page is retained for human credential creation. No password entered/read by Codex,
no Keychain access relaxation, API key creation, Apple submission, staple or
Gatekeeper acceptance is claimed. Finish authentication, submit exact DMG, wait
for Accepted, staple/validate and remeasure before changing notarized:false.
Physical Intel execution, fresh-machine installs/security prompts, profile import/
trust, restricted networks and novice use remain unverified; Windows explicitly held.
Primary funding branch and Community preserved. Separate requested business-account
conversation is projectless; no membership or certificate change from that task.


## Apple notarization completed — 2026-10-11

User personally created/entered the app-specific password; the local login-Keychain
profile “Zero Notarization” authenticated with Apple. Codex did not read its value.
Apple accepted submission `4e9cb092-c188-4066-add4-726928ee0d16` with no issues.
Downloaded Apple log binds submitted SHA256
`c9644040203edde4eed4f303b14a4320c65d4fb2f99be352887352aff6fb9631`
to that job. No repeat submission or new certificate was needed.

`xcrun stapler staple` and `stapler validate` succeeded. Gatekeeper DMG assessment
reported accepted/source=Notarized Developer ID. The signed artifact verifier
passed after stapling: actual app/DMG signatures, both architectures, exact kit
bytes/modes, ticket validation, DMG and mounted-app Gatekeeper assessment.
`build-macos-signed.json` now records notarized:true, source1cc8461, submitted
hash/size, submission ID/status/staple and Gatekeeper outcomes. Final684093-byte
DMG SHA256: `f211ae3963e9ff6bab20413e2a53601ada4d7eb215741d9e496dd1b656424c60`.
Identical copy verified in `/Users/stew/Downloads/Zero-Setup-0.5.4-macos.dmg`.
Ignored Apple submission/log/completion receipts and pre-staple DMG are retained
under `.verification/mac-signing/`. No runtime source changed; completed independent
review coverage reused. This phase handled directly by coordinator.

No push, PR, merge, public release/deployment, account conversion, Keychain policy
change, new certificate or Windows testing. Existing signed Mac UI check evidence
applies; a fresh Mac's downloaded/quarantine/install/profile/permission flow and
physical Intel remain untested. Gatekeeper CLI acceptance on this owner Mac does
not prove those interactive flows. Previous unsigned-phase limits are historical.

## Signed Mac installer local smoke test — 2026-10-11

Tested the final notarized 0.5.4 DMG copied to Downloads, on this existing ARM64
Mac running macOS 26.6.2. Its SHA256 remained
`f211ae3963e9ff6bab20413e2a53601ada4d7eb215741d9e496dd1b656424c60`.
Finder mounted the DMG and launched its actual signed app. The native laptop check
found VS Code 1.141.0, Java/javac 21.0.1 and Git 2.54.0, and correctly flagged
missing/outdated Zero/Java support in the existing Zero profile. No tools,
extensions, profiles or existing projects were installed, repaired or changed.

Native picker cancellation and existing-folder protection passed. Copying to a
fresh folder with spaces preserved all 126 bundled files and executable modes;
the protected existing Main.java was unchanged, with no partial-copy residue.
Continue setup launched the exact copied Setup.command in Terminal (process
verified); the owned test launch was stopped without choosing repairs. Open folder
revealed the copied folder in Finder. Separately, its actual guided menu ran in an
exec PTY with only Check again and Exit; exit 1 correctly reflected incomplete
profile readiness, not a launcher crash. Native Terminal GUI control remains
restricted, so this is launch plus separate CLI-menu evidence.

The copied starter compiled using JDK 21, the pinned Maven 3.9.11 wrapper and
JavaFX 21.0.12, with fresh test-owned dependency caches. Main started; its owned
process was deliberately stopped. A temporary subclass of unchanged Main used
ready(Stage) to verify a showing stage and visible “Hello, world!” label, then
exited cleanly: BUILD SUCCESS, passed:true, stageShowing:true, javaVersion:21.0.1.
The JavaFX window was not exposed to native UI automation; this is application
runtime evidence, not a visual UI observation. Removed the probe and clean-compiled
the original four sources successfully; all 126 original files/modes still match.

Ignored receipts and native copy screenshot:
`.verification/signed-mac-test-gu79ylnd/{result.json,javafx-probe.json,placed-kit.png}`;
active receipt `.verification/mac-signing/active-install-test.json`.
Coordinator handled this bounded test directly; no worker/review wave or runtime
source changes. Weekly 98% remaining was account-wide allowance, not task cost.

A local-only browser download attempt failed (origin discovery, then navigation
timeout); its server was stopped. The verified Downloads copy had no quarantine
attribute. Browser-download/first-open security prompts, full profile-import/trust,
missing-tool installations, a fresh Mac, physical Intel, restricted networks and
novice usability remain untested. Prior Gatekeeper CLI acceptance and earlier
isolated VS Code Run/autosave/default-build/Stop evidence remain applicable, but
those editor flows were not rerun here. Windows stays deferred. No publication.

## Calm Mac setup 0.5.5 — 2026-10-11

Reviewed source `ceaff5f201fd4e04ed56dc6d80ea4743c292ef3b`, clean build;
feature base28e39a8, initial9625801. Main AppKit window is fixed440×180 content
(440×212 including titlebar), with one replacing short message, spinner,
primary action and optional separate Details. Required first-time profile
instructions appear in the main window, with explicit Copy profile path and
actual Check profile. Missing VS Code/Java use deliberate official-download
handoffs; only editor extensions install in the background after approval.
Manual shell flow retained; native Homebrew execution removed. Existing compatible
profiles/tools, fresh-folder protection, useful errors and readiness rechecks kept.

One GPT-6.1-Sol/high implementation worker and two independent initial reviewers;
manual-fallback exit, possible native Homebrew elevation and hidden essential
profile directions were corrected in one batch. One targeted GPT-6.1-Sol/high
review accepted all three corrections with no new findings. Complete initial
coverage plus affected correction callers retained:3review launches,1initialwave,
1targetedwave,1fixbatch; no redundant integration wave. Targeted review approximately
3min; effective model/tokens/attributable cost unknown. Weekly96% remaining at
start was account allowance. Source verification:62shelltests,108nativeassertions,
48focused Node checks, configuration/syntax/contracts/links, Intel Swift typecheck,
Bash syntax, ZIP/source/license/mode parity and extracted Maven compilation passed.

Actual CUA fake-runner UI checks cover spinner/disabled action, status replacement,
ready, separate Details, failure/retry, five visible profile steps, deliberate
copy and Check profile before extension approval. Inputs/commands are disposable;
this is not real installation or profile-import evidence. Actual final signed
app ran on ARM64/macOS26.6.2, passed read-only auto-check and copied a fresh folder
with spaces:all126bytes/modes match ZIP. Main status correctly requested editor
support approval; that action was not selected. No host installs/profile/account
changes or actual editor handoff. Native apps/processes/volume used for this test
closed/stopped/ejected. UI captures remain440×212.

Developer ID Application signing identityACE8EE40F3615C5062CBBD5F085E299E049BAE08,
team88FT6QZJP8; universalARM64+x86_64 app targetsMac12, hardened runtime,
secure timestamps, no entitlements. Existing credential/profile reused privately.
Apple accepted job `139fb1a8-c095-46a1-a238-3ec5b33919a8`, no issues; submitted
SHA256 `64e04046c0513200cec15b6686f38fdf1ff942cf86904f98afa7f38d79a04c3e`.
Staple validation, actual Developer ID app/DMG signatures, Gatekeeper acceptance
of both and full signed artifact verifier passed. Final690095-byte
`Zero-Setup-0.5.5-macos.dmg` SHA256
`bc98b496ff2077c8aee68b927411a1fee10011a52d2437a6cf57044a54204205`.
Identical copy in `/Users/stew/Downloads/Zero-Setup-0.5.5-macos.dmg`.
Regenerated237754-byte `dist/zero-bootstrap.zip` SHA256
`f506e415711ef1041fc8ca368755b1c9575fb592b8f94112b0332facfada6d5b`.
Previous0.5.4 signed/notarized DMG and receipt preserved, Downloads hash unchanged.

Ignored receipts: `.verification/calm-mac-setup/` contains review-ledger.json,
source-checks.json, ui-result.json, profile-step.jpg, signed-screen.jpg,
signed-ui-result.json, notarization-{input,submit,log}.json and submitted-0.5.5.dmg;
`dist/installers/build-macos-signed.json` binds source, kit, signer and final bytes.
Shell result `.verification/native-installer/macos/shell-remediation-final.txt`.
Source-bound isolated VS Code1.141 CLI evidence confirms absent profile cannot be
quietly created/imported by extension-management commands; supported editor UI
import stays manual. No internal profile storage manipulation.

Untested: fresh-Mac/vendor tool installs, actual first-time profile import/trust,
quarantined browser first-open, physical Intel/macOS12 runtime, restricted school
networks and novice usability. Windows explicitly deferred. New starter runtime/
editor Run was not rerun; unchanged earlier recorded evidence remains historical.
No push, PR, merge, public release/deployment, host repairs, new certificate,
account/Keychain policy changes or credential disclosure. Local candidate only.

## Signed Mac 0.5.6 student-flow verification — 2026-10-11

Source `7d8db9bead9bc61ed556810df5373cb2e14dde45`, unchanged reviewed Mac/runtime.
Apple accepted submission `4ba0305b-a1de-4fc5-b4b1-4b7732e50a95`; signing,
stapling, Gatekeeper app/DMG and `verify-installers.mjs --platform macos --signed`
passed. Final 691970-byte DMG and Downloads copy SHA256
`4aba28b32da54fbd5fc8aa756dce4f33fbdc2fc02f6ad1c6089aff0bb088709d`.
Same exact 0.5.6 kit as unsigned Windows candidate; no publication.

On existing ARM64/macOS 26.6.2, actual signed setup copied all 126 files/modes,
guided supported first-time Zero profile import in disposable editor data,
installed Zero/Java extensions after explicit selection, rechecked readiness and
opened the minimal sidebar/first lesson. Actual sidebar Run launched unchanged
Main; Stop ended its processes and reported App stopped. Separate finite JavaFX
probe verified a showing Stage and Hello, world! label with JDK 17.0.14 and JavaFX
21.0.12. CUA does not expose JavaFX windows, so visual greeting remains unconfirmed.
Temporary source removed, original four-source clean compile and byte/mode parity
passed. Owner editor preserved; owned test apps/mount/server cleaned up.

Local website home/Learn and all three 0.5.6 download hashes passed HTTP checks.
Independent audit confirmed public 0.5.3 ZIP/starter/VSIX hashes; native DMG/EXE
links are not implemented. `npm run check` and `git diff --check` passed.
Receipts and complete source/artifact/delegation details: [EVIDENCE.md](EVIDENCE.md),
`.verification/mac-056/` and `dist/installers/build-macos-signed.json`.

Not tested: missing-tool vendor installs on a fresh Mac, browser quarantine,
physical Intel/macOS 12, restricted networks, novice usability or Windows. No
GitHub connection/upload in this trial; test folder inside the worktree correctly
blocked connection. Existing standard-build/autosave coverage remains historical.

## Mac download and local release candidate — 2026-10-11

Implementation `779d856f24c37f303842b1a14a8bdc30dd5fb415` independently reviewed
against1ef5ceb: complete scope, no findings. Configuration/diff, website30tests/
typecheck/build, new candidate/source2tests and existing publisher43tests passed.
Actual browser landing/header navigation and Mac/ZIP/manual choices verified.
Production HTTP verified exact DMG and3kit bytes; local-disabled and VERCEL=1
redirected303, unknown Windows download404. Published URL promotion remains
unperformed; no public native URL is authored.

`npm run release:prepare:mac` completed on clean reviewed source, reusing existing
artifacts. Kit/source/archive/Maven and signed DMG payload/Developer ID/staple/
Gatekeeper verification passed. Sealed `dist/candidates/mac-0.5.6-779d856f24c3/`;
all10SHA256SUMS entries and baseline artifact parity passed. Original built source
7d8db9b and preparation source779d856 are separately recorded, with protected-source
equivalence. Existing output refusal tested. No rebuild/signing/notarization upload.

Receipts/screenshots and full artifact/review details: [EVIDENCE.md](EVIDENCE.md),
`.verification/native-download/`. Owned preview tab/servers closed. Public website
and0.5.3 downloads unchanged; PR/merge/publication/deployment not authorized here.
Windows deferred; fresh-machine, browser quarantine and physical Intel/macOS12
runtime gaps from the prior Mac trial remain. No new installer execution in this
phase. Subsequent maintainer evidence edits preserve reviewed runtime/prep behavior.

## Owner visual greeting confirmation — 2026-10-11

After a delayed reply to the earlier window check, the owner noted they may have
closed the app. Relaunched unchanged four-source Main through the copied starter's
Maven wrapper (`clean compile javafx:run`), then verified its owned process running.
Owner confirmed: “yes i see the hello world window”. This establishes a fresh
manual visual observation; it does not retroactively claim CUA saw the earlier
sidebar Run window. Greeting left open for the owner to close. Receipt:
`.verification/mac-056/manual-greeting-run.json`. No source, candidate artifact,
profile, credential or publication changes. Other platform/setup limits remain.

## Publication integration checks — 2026-10-11

Owner authorized source PR/merge, exact signed Mac0.5.6 publication and website
update. Preserved `release/published-kit.json` from canonical main
`cbd12ad1b67252f6c4c33fbbe22aa40052eb0791`: all three public0.5.3 assets freshly
verified without authentication against exact size/SHA256. Website selects a
published current kit, explicit local preview, or this verified fallback; download
labels distinguish kit0.5.3 and Mac0.5.6. Existing three-asset publisher now accepts
only a direct kit link or the same-site Learn chooser with one actual kit anchor
inside the downloads section before measuring its bytes. Native metadata tests
validate the authored state and use explicit local/published fixtures.

One bounded GPT-6.1-Sol/high implementation worker, no recursive delegation. Final
checks: website34tests/typecheck/build, release53guards, Maccandidate2tests, root
and diff checks. Coordinator reused full247extension/setup tests and8installer
tests completed in this publication phase. All10sealed candidate checksum entries
passed; signed installer bytes remain unchanged. Public fallback receipt:
`.verification/native-download/published-kit-fallback.json`; delivery receipt:
`.verification/mac-publication/delivery.json`. Final independent integration review
and GitHub source CI precede merge/publication. Physical Windows remains held;
primary funding checkout and Community untouched. Effective model/task tokens and
attributable cost unknown; weekly91% at start is account allowance.

Final integration review `mac_publication_integration_review/turn1`, requested
GPT-6.1-Sol/high, completed cumulative basecbd12ad→headc36bad4 and new delta98242ea:
reused documented unchanged phase security/runtime coverage; one accepted P2
blocker in hosted setup/starter guidance naming unavailable VSIX/launcher versions.
Correction is hosted/docs-only: both routes share download-aware setup guidance,
use the downloaded kit’s VSIX and explain optional launcher availability. Sealed
packaged sources and installer bytes preserved. Targeted review follows corrected
head;1initial launch/1fixbatch so far. No additional code findings or coverage gaps.
Local browser confirmed fallback home/Learn/Other downloads0.5.3 labels/links;
receipt `.verification/mac-publication/fallback-ui.jpg`.

Targeted review turn2 at5245af2 completed: original version guidance resolved;
one accepted P2 mapping regression removed legacy packaged starter links from
hosted navigation. Corrected with explicit hosted source/anchor aliases for setup
and Pika, preserving protected source. Related nonblocking P3 profile wording
corrected: separate extension download, optional profile from complete ZIP.
Ledger2review turns/1targetedwave before this second fixbatch.

## Authorized source merge and Mac publication — 2026-10-11

[Source PR22](https://github.com/codepetca/zero/pull/22) merged with a merge commit
`34415b9d5c52d348936df82f9dfd202ceae627a7`, preserving preparation source history.
Final reviewed head9eee284731d06f5a4ce42c58021b80f17483fd88;
[CI38164762983](https://github.com/codepetca/zero/actions/runs/38164762983) passed
including finite JavaFX examples, website and kit preparation. Independent
mac_publication_integration_review/turn3 completed correction5245af2→9eee284 with
no new findings; complete original coverage plus targeted deltas retained.
Review ledger3turns/1initialwave/2targetedwaves/2fixbatches, no failed launches.
Requested GPT-6.1-Sol/high; effective model/task tokens/attributable cost unknown.
Browser verified legacy lesson setup link opens the expanded correct hosted
section. Website36tests/typecheck/build and configuration/diff checks pass.

[Zero Setup0.5.6](https://github.com/codepetca/zero/releases/tag/setup-v0.5.6)
publishes exactly one DMG,691970bytes/SHA256
`4aba28b32da54fbd5fc8aa756dce4f33fbdc2fc02f6ad1c6089aff0bb088709d`.
Immediately preceding creation, release/tag absence checked; all10sealed candidate
checksums passed. Draft target779d856f24c37f303842b1a14a8bdc30dd5fb415, singleasset
name/size/GitHubdigest and authenticated downloaded bytes verified. After deliberate
publication, actual asset URL downloaded without authentication: HTTP200, exact
size/hash and tag commit verified. Source build7d8db9b recorded separately.
Installer unchanged from sealed signed/notarized/stapled candidate; no rebuild or
new signing/notarization. Publication notes explain current distribution/testing
limits; original sealed candidate notes remain unchanged.

Only native URL/status promotion follows in a separate reviewed metadata PR.
Standalone0.5.3ZIP/starter/VSIX preserved; local0.5.6kit not independently published.
No Windows release, account/credential/security changes, Community edits or primary
funding checkout changes. Physical Windows and fresh-machine/quarantine/Intel/
macOS12/novice-use limits retained. Exact release/draft/tag/public receipts at
`.verification/mac-publication/`; live deployment verification remains pending.

## Completed production download rollout — 2026-10-11

[Metadata PR23](https://github.com/codepetca/zero/pull/23) reviewed at
a19e6133d175edb5e12ef957645ad33c8842ed45, merged7b0320e5eb3f84e695c305d8ac2b77b19c9d7745
after [CI38165240574](https://github.com/codepetca/zero/actions/runs/38165240574).
Independent mac_public_metadata_review/turn1 requested GPT-6-Luna/medium: complete
six-file diff/receipt/caller review,0blockers; independently validated sealed
manifest equality except status/URL and9targeted website tests. Existing product
distribution labels were sufficient; optional repeated maintainer-state wording
was not needed. Full36website tests/typecheck/build and root/diff checks passed.
Metadata review1launch/1initialwave/0fixbatches; effective model/tokens unknown.

Vercel production succeeded for exact7b0320e merge. Live
[Download Zero](https://zero.codepet.ca/) opens `/learn#downloads`; Mac0.5.6 is
primary and separately labelled0.5.3ZIP/starter/VSIX remain under Other downloads.
All four real anchors retrieved without authentication: HTTP200, exact pinned
sizes/SHA256. Actual CUA browser home→Download Zero→Download for Mac saved the
691970-byte DMG with matching
`4aba28b32da54fbd5fc8aa756dce4f33fbdc2fc02f6ad1c6089aff0bb088709d`.
Download saved as `Zero-Setup-0.5.6-macos (1).dmg` beside the existing Downloads
candidate; not launched again. Local preview tabs/servers cleaned up.
Receipts/screenshot: `.verification/mac-publication/live-verification.json`,
`browser-verification.json`, `production-deployment.json`, `live-downloads.jpg`
and completed `delivery.json`. Coordinator checkout synchronized to remote main
before this local completion-note commit; primary funding branch untouched.

Authorized task complete. Existing candidate/public assets immutable; no extra
kit/Windows publication, signing/notarization, credentials/account/security changes.
Windows physical testing remains held; fresh-Mac vendor/quarantine, Intel/macOS12
and novice classroom trials remain unverified. Greeting window remains owner-owned.

## Default native setup location — local source, 2026-10-11

Owner requested default location instead of a mandatory folder picker. Next native
build offers Set up Zero at user-home/Zero plus optional Change location, with
Zero-2 through Zero-1000 for any occupied entry. Selection is read-only, copying
requires the primary action and retains exclusive placement/close/cancellation
guards. Lookup/permission/exhaustion errors preserve manual location choice;
collision races preserve the existing project and allow explicit fresh retry.
Published Mac0.5.6 and its sealed candidate are unchanged; new release required.

Two bounded GPT-6.1-Sol/high workers, one writer per platform; no recursive
delegation. Mac145harness assertions and ARM64/x86_64 source compiles passed.
Windows153Mono backend/controller checks,3portable PowerShell parser/mock tests
and net48 harness/WinForms cross-build passed with0warnings/errors. Coordinator
root/diff,8installer and2Macsealing tests passed. No dist/candidate replacement,
installation, signing/notarization, GitHub publication or account changes. Actual
Windows/WinForms remains untested/held; Intel/macOS12 execution not established by
compilation. CUA AppKit fake-only preview verified the one-line default screen,
optional picker cancellation retaining the default and primary→ready without a
mandatory picker. All copy/command actions used disposable fixtures/fakes; no host
installation. Screenshot `.verification/default-folder/mac-default.jpg`.

Independent default_folder_review/turn1 requested GPT-6.1-Sol/high completely
reviewed all13changed files and immediate native placement/lifecycle/UI callers at
0adb412b537ed0edd6d83e820192d033339f536a against
fc25c39cab143a13709977a959909727c289f756:0actionable findings/blockers, exact-range
diff check passed.1launch/1initialwave/0fixbatches; approximately90reviewer seconds.
Existing harness/build checks reused; no extra integration wave needed because
reviewed source is unchanged. Final delta records this evidence only. Local source
accepted; no source push/PR or new installer release performed.
Receipts `.verification/default-folder/`; weekly89% at start is account allowance,
effective models/task tokens/attributable cost and coordination time unknown.
Primary funding checkout and Community untouched.


## Fixed native location and confirmed setup updates — local source, 2026-10-11

Owner removed location/name choices and numbered alternatives, then requested
existing-folder updates with a warning while preserving saves. Local native setup
uses only user-home/Zero. Existing recognizable kits get Update Zero/Cancel:
“Setup files will be replaced. Your code, assets and saved projects will be kept.”
Cancel writes nothing. Files/links/unrelated Zero folders are refused. Fresh
placement retains exclusive publication and never upgrades a raced target silently.

Only allowlisted setup runtime, guide/license, metadata and the current VSIX change.
Entire starter (source/framework edits/POM/wrappers/settings/Git/assets/saves),
optional files, extras and old VSIXs remain unchanged. Replaced files are backed up
with a Details path. Transaction guards serialize updates, verify target identities,
commit metadata last and attempt rollback without discarding recovery data.
Student project/API upgrades remain separate from updating setup.

Two bounded GPT-6.1-Sol/high platform workers completed; one writer per platform,
no recursive delegation. Mac179disposable/fake assertions and ARM64/x86_64 macOS12
production compiles passed. Windows228net48/Mono assertions, including an update of
the existing packaged kit and concurrent-edit regressions, passed; WinForms
cross-build0warnings/errors. Coordinator root check,8installer tests,2Macsealing
checks and diff checks passed. CUA fake-only Mac preview verified the minimal
screen, native warning, Cancel→unchanged and Update Zero→ready. Screenshot
`.verification/upgrade-default/mac-confirmation.jpg`; owned test process terminated.

Complete independent GPT-6.1-Sol/high preservation and workflow reviews inspected
886953f4d92049dbb8224ec47caa17d836635e58→6d4fced89a0b73c781790ff1284a7da6bcc709f8.
One accepted P2: Windows could lose runtime edits made during commit/rollback.
Correction6abdac87cf358fd9ba0f7c7cf198cc04d0158ed3 atomically retains actual replaced
entries and rollback targets, detects drift and keeps ambiguous recovery backups.
Complete targeted preservation review of the two-file correction: resolved,
0newblockers.3review turns/1initialwave/1targetedwave/1fixbatch. Unchanged Mac and
workflow coverage reused; no additional integration wave needed because the
correction stayed inside the reviewed filesystem boundary and targeted review
covered retry/metadata interactions. Windows/Mac recognition criteria differ,
but both refuse unsafe targets and preserve student files; no demonstrated
workflow blocker. Requested models/efforts recorded; effective configuration,
per-turn tokens/elapsed/cost and coordinator active time unknown. Overall session
timestamps are in `.verification/upgrade-default/review.json`; weekly89% remaining
at start is account allowance, not task cost. DeepSeek remains paused.

Local source accepted only. No source push/PR, signing/notarization, dist rebuild,
release replacement, deployment, account/credential changes or actual tool installs.
Public signed Mac0.5.6 still uses its old picker; a new versioned verified release
is needed to deliver this flow. Primary funding checkout and Community untouched.
Windows physical/native handle/WinForms testing remains held. Physical Intel,
macOS12 execution, fresh-machine vendor/trust flows and novice use remain untested.
Receipts `.verification/upgrade-default/`; prior optional-folder behavior above
is historical and superseded by this phase.


## Automatic Mac onboarding — local 0.5.7, 2026-10-11

Native Mac setup now prepares a pinned private Temurin JDK21 and isolated editor
configuration with one Set up Zero action. It reuses compatible installed VS Code
or downloads a pinned Microsoft build, verifies archives/signatures, installs Zero
and Java support, and offers Open Zero. No profile import, global JAVA_HOME editing,
Homebrew, Python or Node is needed by students. Open Zero.command returns to the
prepared editor. Fixed ~/Zero, the update warning and student-file preservation
remain. Progress uses one changing line; GitHub sign-in remains separate.

Implementation3dcc851 passed247root tests,14packaging/sealing tests, check/diff,
kit extraction verification,173native disposable assertions,62manual shell tests
and both Mac architecture production compiles. Official ARM64 JDK/editor archives
were downloaded, size/SHA256 checked and passed actual vendor signature checks;
VS Code passed Gatekeeper assessment. Real archive extraction and configuration
in a disposable home installed the actual packaged Zero0.5.7 and Red Hat Java.
The real editor test passed Run→visible JavaFX Hello, world!→Stop,500msautosave,
standard build→Hello, Mac!→Stop. Both child apps used Zero's private Java.
CUA fake-only native preview verified the fixed one-line status and Open Zero.

Two fresh GPT-6.1-Sol/high complete-diff reviews of1d5fa05→3dcc851 found twoP2s:
a concurrent student launcher could be replaced, and a failed settings write could
leave partial JSON that retries preserved. Correctione10cce79 passed189native
assertions and both Mac architecture production compiles. A fresh Sol/high targeted
review inspected the complete six-file correction, reused hash-matching checks
and passed eight independently compiled focused assertions. BothP2s resolved;
0newfindings or unresolved blockers.3review turns/1initialwave/1targetedwave/1fixbatch;
unchanged initial download/controller coverage reused, no additional integration
wave needed. Final real-vendor configure rerun passed ready=1.

Clean e10cce79 produced the universal unsigned development DMG
Zero-Setup-0.5.7-macos-development.dmg,883970bytes,SHA256
4fb8cdbec02315f14b51272cc32db1a34917432fa811bdbad2d9baa2c6766bfe.
DMG checksum, both architectures, bundled payload bytes and permissions passed
verify-installers. Kit ZIP regenerated/verified: zero-bootstrap.zip,240292bytes,
SHA256a7247dcbe6841c103c943a1fbd7d421790e10f3093e54cee4646de9e0e32db0b.
Final root check/diff and14packaging/sealing/kit tests passed. Development artifacts
are local only; no Developer ID signing or notarization.

Receipts .verification/easy-onboarding/: actual/runtime-result.json,
actual/vscode-smoke-result.json, actual/proof-limitations.json, vendor hashes,
macos/worker-receipt.json, tests.log, packaging-tests.log,
preview/{progress,ready}.png, macos/fix-batch-1-receipt.json,
review-fix/targeted-e10cce79/result.log, build-macos.log, verify-macos.log,
dist/installers/build-macos.json and independent reproduction harnesses.
Real editor proof used a short /tmp alias to its disposable user-data directory
because the long evidence path exceeds upstream VS Code's103-character IPC socket
limit. The extension test host required trust, granted through CUA only to the
verified disposable starter. No security protection was disabled. This is not a
clean physical Mac or exact default-home first-run proof. Intel/macOS12 execution,
quarantine/vendor prompts, restricted networks, novice use and Windows physical
testing remain unverified. Windows behavior unchanged in this phase.

No push, PR, publication, signing/notarization, website update or credentials change.
Public signed Mac0.5.6 and its sealed candidate remain unchanged. Local version0.5.7
is unpublished. Primary funding checkout and Community remain untouched.
Weekly87% remaining at start is account allowance, not task cost; effective model,
attributable tokens/cost and coordinator active time are unknown. DeepSeek paused.


## Signed Mac0.5.7 publication and website promotion — 2026-10-11

Owner's “Do it” authorized signing/notarization, native publication and website
update. Existing identity ACE8EE40F3615C5062CBBD5F085E299E049BAE08/team88FT6QZJP8
and private “Zero Notarization” profile reused; no certificate/credential changes.
Clean a9fb1ed built the universal macOS12+ signed app/DMG. Apple accepted job
3f1e1013-a4a3-4109-b6ae-999cb6881945, binding submitted SHA256
1475fa2591a1172402f8ec0f7fbd7829be4cded4702aa8d841feea6909df4ca1.
Staple validation, app/DMG signatures, actual Gatekeeper assessments and exact
payload/permissions passed. Final899924-byte DMG SHA256
 d639fc080670eb11fc03e63c56356c8da1603bf956e44d5b135511f52aa9ba1b.

Initial Vercel preview caught oldnative0.5.6/currentkit0.5.7 schema mismatch.
Correction aligned local native metadata to actual0.5.7 receipts, fixed version
negative/assertion fixtures and changed download/sealed-note copy to the automatic
Mac flow. No validator/trust guard relaxed. Fresh GPT-6.1-Sol/medium reviewed all
six files a9fb1ed→f9a5ef2;0findings/blockers;9independent focused tests passed.
Local36website tests/typecheck/build/root/2sealing checks passed. Prior accepted
native/default-folder source coverage reused; no native/runtime changes in this
release phase. Source PR24 merged at05951b2852039055891977b42ff9464736ab4a29 after
CI38178772418 and Vercel preview succeeded. Primary funding checkout preserved.

Candidate dist/candidates/mac-0.5.7-f9a5ef2bfcd3 sealed existing bytes without
rebuilding; all10checksums/source-equivalence passed. Draft had one DMG and exact
preparation source. Downloaded draft bytes matched before publication. Public
https://github.com/codepetca/zero/releases/tag/setup-v0.5.7 now targetsf9a5ef2;
unauthenticated publicHTTP200/exactsize/hash and tag source verified. Mac0.5.6
and its candidate remain intact. Standalone ZIP/starter/VSIX stay0.5.3, Community
0.1.3 unchanged. New native kit0.5.7 is not separately published.

Actual local browser Download for Mac action targeted verified native route; an
unauthenticated local retrieval matched the candidate bytes. Screenshot
.verification/mac-057-release/local-downloads.png. Public metadata and hosted
Mac/manual guidance PR25 merged atb9d0188e47ae0686890b4236f65ff1474fff4f9f after
reviewed e81091b and successfulCI38179369934/Vercel preview. Fresh Luna/medium
eight-file review05951b2→0e72a96 found1nonblockingP2 stale installer paragraph;
correction0e72a96→e81091b and targeted review resolved it with0newissues. One
reviewer launch/2turns/1initialwave/1targetedwave/1fixbatch for promotion; unchanged
metadata/source coverage reused. Preparation used oneSol/medium launch/turn,
1initialwave/0fixbatches. No repeated full integration review needed for the
single documentation paragraph.

Production deployment7002564608 succeeded for exact mergeb9d0188e. Live home,
Learn chooser and setup guide returnedHTTP200. Actual browser Mac button points
to the verified public0.5.7URL; unauthenticated retrieval of that live anchor
matched899924bytes and sealedSHA256. All three alternative0.5.3anchors unchanged.
Screenshot .verification/mac-057-release/live-downloads.png; live-verification.json
binds deployment, pages and downloaded bytes. Previous public0.5.6asset and
sealed candidate hash rechecked unchanged. Outcome complete; no native/runtime
changes in final local receipt-only documentation. Temporary local server stopped.
Remaining limits: clean Mac/vendor/quarantine/trust/novice flows, physical
Intel/macOS12 and Windows, restricted networks. Windows physical testing held.
Receipts .verification/mac-057-release/ and immutable candidate directory.
Requested worker GPT-6-Luna/medium inventory and Sol/medium preparation review;
effective model, per-turn tokens/cost and coordinator active time unknown.
Weekly86% remaining at start is account allowance. DeepSeek paused; no new goal,
task, automation, account changes or branch-protection changes.


## Local app/game tutorial pass — 2026-10-11

Owner deferred installer trials and selected study quiz + coin game. Local branch
codex/app-game-tutorials, baseline618fad209d9329815c7395660b31c1be967d6631,
accepted source f2753a081d20c77ceb3b26c1e7b8e14707c497b6 (20files).
Lessons7/9/10 now keep Restart visible, teach one-coin native controls before
arrays/win and reuse unchanged ScoreDisplay across SimpleApp and SketchApp.
Exact-copy switching backs up work outside src and removes unlisted helpers,
preserving zero/build files. UI.md explains one app, native controls around the
canvas, explicit updates, view ownership and focus; no nested SimpleApp. Beginner
default and Workshop0.1.3/two-healthbar limits corrected. Proposed welcome/result,
pause and Countdown helpers are distinguished from implemented APIs.

Eight finite actual JavaFX checks passed in disposable projects: study, coin-game,
coin-game-controls, coin-game-component, hello-world, hello-button, hello-name and
movement. They verify score-once, reset, retained controls, independent views and
canvas focus. Exact new source sets also compiled with Java17 target and pinned
JavaFX21.0.12. Reproduced old full-game→coin-game failure from stale Enemy/touches;
backup/remove-unlisted/exact-copy flow compiled. No student files touched.
Website36tests/typecheck/production build and root/diff checks passed. Actual local
browser verified UI guide navigation and final controls example backup/copy lists;
screenshot .verification/tutorial-pass/local-ui-guide.png is local docs proof,
not a game runtime screenshot or public deployment.

Fresh GPT-6.1-Sol/medium reviewer inspected all20changed files and immediate
framework/example/Workshop/source-routing contracts:0findings/blockers. Reused
coordinator test receipts; independently checked frozen HEAD/clean tree, whitespace,
generated source equality and example routes. No independent GUI rerun. One
review launch/initial wave,0fix batches/targeted waves/integration waves; default
7launch/4fix/60min caps retained. One Sol/medium audit/implementation worker;
coordinator owned shared guides, website and verification. No recursive delegation.
One unsupported example-name invocation rejected before tests; corrected once.
Weekly82% remaining at start is account allowance. Effective models, attributable
tokens/cost and active time unknown; DeepSeek remains paused.

Local source complete and unpublished. No core/library/API, dependency, version,
installer, ZIP, Community, account or remote changes. Existing Mac0.5.7 DMG hash
rechecked unchanged: d639fc080670eb11fc03e63c56356c8da1603bf956e44d5b135511f52aa9ba1b.
No push/PR/deploy. No novice trial, physical Windows/Linux/Intel proof or fresh
installer test; those remain deferred. Current Workshop checks only its two declared
health bars; general custom-component authoring/contribution needs a future pass.
Evidence .verification/tutorial-pass/; design docs/TUTORIAL-PLAN.md.


## Visual quick lessons, composition and local sharing trial — 2026-10-11

Owner requested visual/minimal-reading lessons and an actual component-building/
sharing trial, including composable HUD/start-screen parts. Local source
6e32ecccb4f317e6b605fcbe9d23258229c3027d, baseline3f4a36792b52e229725f63125653900dee955128,
47files. All13lessons now begin with standalone accessible target SVG illustrations,
three actions and an observable checkpoint. Existing code/explanation retained;
later lessons start with one runnable milestone. Illustrations are not screenshots
and no novice completion time is claimed. Hosted intro appears before folded
detail, with code anchors and fixed asset mapping. Desktop picture/actions share
one grid;390px viewport stacks with no horizontal overflow. Local Markdown retains
the assets. Actual browser code-link reveal, lesson10 and six-file composed-game
copy page verified; screenshots .verification/visual-composition/lesson-1.png and
lesson-1-mobile.png are local website proof, not public deployment.

New composed-study/game reuse unchanged StartScreen/Hud source plus canonical
ScoreDisplay and original Question/Player/Coin helpers. Hud contains ScoreDisplay;
Main supplies actions and owns state/rules. Study switches native views. Game keeps
canvas mounted, explicitly gates updates, reserves Hud room during setup, resets
existing views and returns Scene keyboard focus ownership to canvas. Exact source
sets compile. Fourteen finite actual JavaFX cases,38website tests, typecheck,
production build, root and whitespace checks passed. New cases exercise menu/
activity/completion/restart, duplicate score prevention, independent Hud actions,
view identity, layout bounds and deterministic held-key movement. Physical input
not demonstrated. Initial synthetic key-event movement failed twice because the
native window was unfocused; harness now follows MovementCheck's deterministic
held-input method, retains focus-owner checks, and explicitly labels this limit.
One coordinator layout correction handled parsed whitespace before Done; regression
check proves every lesson produces the visible quick-path wrapper.

Separate Sol/medium worker copied trusted Community into ignored disposable
fixtures: two reproducible builds,6JavaFX checks,4Maven consumers, native Workshop,
baseline export and independent admission passed. Editing HealthBar caption
rejected stale evidence; fresh CandidateBuild/export/independent admission passed.
Packets report checked, communityReviewed=false/publishAllowed=false. Arbitrary
StartScreen metadata is rejected by the current healthbar-only contract. Receipt
.verification/component-flow-trial/receipt.json; commands/limits NOTES.md there.
One fixture rerun created an omitted export parent; not a product defect. Real
Community remains clean at31febf2f22228553e40e96abe92bcbbf83032815. Its contribution
guide's eight-owned-file count and enforced-protection paragraph are stale;
follow-up recorded rather than silently changing that repository. Generic component
workbench remains planned in docs/TUTORIAL-PLAN.md, not claimed as built.

Fresh GPT-6.1-Sol/medium independent reviewer inspected the complete47-file diff
and immediate renderer/build/framework/shared-class contracts:0findings/blockers.
Reused tied check/trial evidence, inspected both screenshots, independently checked
fixed HEAD/clean tree and whitespace. One launch/initial wave,0fix batches,0targeted
or integration waves; default7launch/4fix/60min caps retained. Three Sol/medium
workers owned visual lessons, composition examples and disposable trial; coordinator
owned web/harness/integration. No recursive delegation. Effective configurations,
attributable tokens/cost and active time unknown; weekly81% remaining at start is
account allowance. DeepSeek stays paused. No new goal/task/automation.

Local source accepted and unpublished. No push/PR/deploy, core/dependency/version/
installer/ZIP/Community/account changes. Physical input/DirectoryChooser, Windows/
Linux/Intel, novice timing, public submission/maintainer acceptance/install remain
unverified; installer trial held. Existing published releases retained.


## Local Starter UI package proof — 2026-10-11

Owner approved the recommended local package before generic Workshop/catalog work.
Accepted Zero e7b03d8ab37c9c3323e04462b705b993d2f2ba1b (base862c081), Community
19e3544da52691c1d39492fb78ee9dd962898536 (base31febf2),23changed files total.
Community packages/starter-ui owns three ordinary classes, namespace
zero.community.starterui, coordinate ca.codepet.zero.community:starter-ui:0.1.0-prototype.1.
Java17/JavaFX21.0.12, MIT; no core/Application/game classes or core dependency.
Packaged-study/game preserve composed rules and differ only by imports, with exact
ordinary helper lists. Default-package teaching sources remain untouched.
No default POM/catalog/healthbar/admission/workflow/installer changes.

Final proof .verification/starter ui accepted source/receipt.json passed in33.97s:
two byte-identical clean binary/source builds; exact entries and current Java/POM/
MIT bytes; installed-artifact equality; finite native JavaFX component/callback/
independence/error checks and origin binding; both packaged consumers. Components
loaded from the exact isolated-cache JAR, not copied source. Empty explicit user/
global Maven settings apply to every package and consumer step; output paths with
spaces work and existing outputs refuse replacement. Library artifact6539bytes
SHA256 e0d1c551071c1ce2ab920a34f9932e1070536161d71a2ae053960c24fe5444a8;
source JAR4661bytes SHA2563dfeab1bd0304c5040551ab433adf2753f5fed76d236ab6937ab7af379e4ac1f.
POM2314bytes SHA25647e1b4fffc8710dfd1bddeacf9073f7c8d3cc5f0a2d3d75f1a43ce8a1557a5cd.
Root rechecked all9module input hashes against final receipt. Baseline composed
study/game/Hello-world finite checks,38website tests and root/diff checks pass.
Public example shelf remains unchanged; packaged consumers are local maintainer
proofs, not a downloadable student catalog option.

One Sol/medium worker delivered module/check/tool; coordinator owned consumers,
harness/integration/docs/Git. Initial wrapper-location mistake corrected before
Maven; coordinator tightened child empty-settings propagation and removed local
branch GitHub links before final proof. These were pre-review corrections. Final
fresh Sol/medium reviewer inspected both full diffs and immediate dependencies,
independently verified9module hashes/digest, archive/POM/license/source/artifact
bytes/origins and namespace/import-only differences:0findings/blockers. Reused
applicable native/build/test receipts; no repeated suite. One launch/initialwave,
0review fixbatches/targeted/integration waves; default7launch/4fix/60min caps retained.
Effective models/tokens/cost/active time unknown; account weekly80%remaining at start
is not task cost. No recursive delegation, DeepSeek (paused), new goal/task/automation.

Local source and JAR/source/POM accepted; no push/PR/publication/deploy/account or
protection changes. Separate Community worktree/branch preserves canonical main;
primary Zero funding checkout untouched. Current Workshop only supports health
bars; general descriptor/check/preview and multiple-library discovery remain next
planned contracts. No Community admission/recommendation or public artifact install.
Physical input, Windows/Linux/Intel, novice and restricted-network behavior untested;
installer/physical Windows trial still held. Earlier published artifacts retained.

## ZeroHub consolidation — 2026-10-12

Owner approved one Zero repository, ZeroHub branding and `/hub`, removal of the old Community workflow without legacy compatibility, and retirement after verification. Source commit19eaad79835ee0f7c4a6f0e4499c6053bff60d1a; two tutorial sentence corrections3d21d0bf4d5c9ea1b2ea468670a61083ca8f91b6.

Moved maintained Starter UI and health-bar bundles into libraries/ with MIT notices and source provenance. Single-repo namespaces zero.starterui/zero.healthbars remain separate from assigned ZeroHub namespaces zero.uiN. Removed Workshop, old catalog/static Maven routes, legacy editor actions and component ZIP dependencies. Extracted surviving POM/scanner/process helpers unchanged. Website route /hub; auth returns /hub/prepare; backend /api/hub preserved.

Passing evidence: configuration/syntax/command/doclink checks;175 root tests;61 focused editor/process/release checks; website38pass2opt-in skips/types/build; actual productionHTTP2/2 (canonical wrapper bytes, /hub navigation and retired route404s);18 actual PostgreSQL cases; rebuilt ZIP/VSIX/extracted Maven compile. Retired tests covered only deleted behavior; scanner/version/edit and process checks remain.

Ignored native receipts: .verification/zerohub-starter-internal/receipt.json (18.37s; two reproducible builds, source/notices, checks, both real JAR consumers); zerohub-health-bars-final/receipt.json (6retained tests,2expected mutant failures,4native consumers/JAR origins); zerohub-internal-full/receipt.json (47.064s; failed/corrected same version, immutable0.1.0/0.1.1, actual extension Add/Update/Revert, both apps0.1.0→0.1.1→0.1.0 and artifact hashes). Existing pinned checker image/policy reused, unchanged.

Browser receipt .verification/zerohub-consolidation-browser/receipt.json records actual sign-in at /hub/prepare, reservationui2, ZIP download, edited-folder upload, automatic local listing, credit/profile, import/pin/check details and logout. Listed UI/screenshots overview.jpg and listed.jpg visually inspected. The downloaded edited preview ran on macOS (ZEROHUB_DOWNLOADED_PREVIEW_OK). Production Next Maven gateway proof zerohub-consolidation-proxy/receipt.json began without hub coordinates, resolved exact published JAR hash and ran native packaged-study/game. This is local fake publication with demo identity101/zero-local-demo, not hosted OAuth or public release.

Independent GPT-6.1 Sol/high consolidation review turn1 completed the full142path19eaad7diff with0P0/P1/P2 blockers. It confirmed nine helper functions byte-identical, exact packaged source, removed dependencies/routes, source/license/proof consistency and unchanged Origin/cookie/session/CSRF bounds. TwoP3 wording nits fixed together; turn2 reviewed19eaad7→3d21d0b and closed both with no new findings. Prior unchanged coverage retained; no redundant review wave. Cumulative hub/contributor/consolidation reviewer turns11 (including3earlier provider-filter failures); consolidation2turns,1small docs correction, no implementation rework or writer conflict. Two new bounded source workers Sol/high (libraries, website), coordinator integration/browser/Git. Effective runtime configuration, tokens/cost and coordinator active time unknown. Weekly remaining70% at phase start is account-wide, not task cost.

Remote retirement: gh repo delete codepetca/zero-community --yes succeeded; authenticated subsequent repository lookup returnedHTTP404. Complete21ref history verified in /Users/stew/.codex/archives/zero-community-20261012.bundle. Original local source checkouts retained solely as recovery material; no product dependency remains. Zero was not pushed, PR'd, merged or deployed. Primary funding changes untouched. Owned test browser/server/PostgreSQL resources stopped; all23existing Pika/Supabase containers remain running/healthy where configured. Storage guard301GBcached then322GBfresh healthy; no cleanup/restart/pruning.

Limits: generic checker-security source review still incomplete after earlier provider rejection; this consolidation review does not substitute or bypass it. Hosted OAuth/database/storage/worker provisioning and rollout remain separate. Physical Windows/Linux/Intel, novice/manual installed-editor flows untested. No installer rebuild/signing/publication in this phase.

## Public read-only ZeroHub — 2026-10-12

Reviewed source b0e7177686d68b9b4ce7ba039e0c062a0b3d2c74 is deployed on Vercel (dpl_5ZCSuaG1w3XZWL4D2PjrigEBSATJ) and promoted to https://zero.codepet.ca/hub. Draft PR26 remains unmerged because the excluded generic checker review is incomplete. Neon was provisioned through Vercel, then reviewed schema/storage and distinct minimal SQL logins were installed. Production has only its restricted API URL and closed embedded-runtime settings; admin/bootstrap credentials stay private and out of deployment inputs.

Passing checks:21actual PostgreSQL authority/integrity/selection cases;5bootstrap unit cases/1optional skipped by default plus separately executed real maintained-source Docker proof;43website cases/2optional HTTPskips; types/build/root checks. Hosting5independent review turns resolved2blocking findings (runtime role escalation, github.com identity binding) with no remaining assigned hosting findings. Earlier checker-source gate is unchanged.

Actual production maintained Starter UI ui1:0.1.0 published with authenticated contributor4050555/armorup, three components and all6checks passed on LinuxARM64. Exact repeat reused immutable bytes. Anonymous catalog/credit, all4artifact byte hashes and HEAD, anonymous session, closed authoring503 and current/retired page statuses passed. Browser search, imports/pin/API/check details/profile/previews passed. Actual public Maven JAR hash matched cache; both study/game finite native checks passed on this Mac. Proof paths and exact review/deployment receipts are in [EVIDENCE.md](EVIDENCE.md).

Public uploads, OAuth and hosted generic execution remain closed; operational quotas/backups/monitoring/removal and permitted independent checker acceptance are unfinished. No new installer/kit release or main merge. Mac synthetic UI actions and LinuxARM64 virtual-display checks do not prove physical/novice/Windows/Linuxdesktop/Intel use. Primary funding work and existing Pika services were preserved; owned local test server/databases stopped.

Docs-only follow-up28f6e58 completed independent Luna/medium9-file review0blockers and GitHub CI. Promoted deployment dpl_EYggD2cbHDqFXpt1Jhto9uY3eMox includes the current-kit manual import guidance and closed-sharing lesson11 note. Coordinator verified their actual anonymous public responses and unchanged closed catalog; public-docs-receipt.json retained. Application code is unchanged from reviewed b0e7177; no extra native consumer run or checker acceptance was inferred from this docs deployment.


## Public contribution prerequisites: admission and expired authentication (2026-10-12)

- `npm run test:postgres --prefix hub`:31 passes,0 skips against disposable PostgreSQL (21 existing service,10 new admission). Covers races across connections/API instances, restricted API-role grants, rolling windows, ownership, exact retries, immutable conflicts, HTTP429/413 and retained failed-source caps. No candidate Java execution.
- `node --test hub/service/session-cleanup.test.mjs`:3 passes against a separate restricted-login fixture. Covers bounded removal, concurrent batches, live records and owner/mixed-credential refusal. No hosted cleanup.
- `node --test website/tests/hub-runtime.test.mjs hub/service/staging.test.mjs`:7 passes; authoring stays closed before database/auth/body operations.
- Root/diff checks passed. Reviewed source7ced199 passed GitHub CI38296142064.

Only local prerequisites are established. Public contribution activation, raw request/authentication admission, result/artifact budgets, pagination, backups/restore, alerts and withdrawal controls remain rollout work. Generic checker acceptance is missing. No new native/novice/platform proof or installer publication occurred.

## Local GitHub OAuth hardening (2026-10-12)

- `npm run test:postgres --prefix hub`:37 passes, including actual PostgreSQL state, exact PKCE pairing, cancellation/replay, provider failures, clear/session cookies and numeric identity/account changes. Provider responses simulated; no GitHub request.
- `node --test hub/service/oauth-client.test.mjs hub/service/staging.test.mjs`:7 provider plus3 staging passes. Covers declared/chunked bounds, malformed/error responses, cancellation and header/body deadlines.
- `node --test website/tests/hub-runtime.test.mjs`:4 passes; embedded authoring remains closed. Compatibility review additionally ran26 provider/website cases and pure cookie-forwarding probes.
- Root/diff checks passed. Separate correctness/compatibility reviews accepted ef03b13. Release CI includes these prerequisites and bounded cleanup; CI38297309531 passed for reviewed ef03b13, including backend, virtual-display JavaFX examples, website and packaging checks.

No schema/grant change, real browser HTTPS/GitHub sign-in or hosted activation. Existing proxy timeout interaction remains untested in hosting. This does not satisfy the excluded generic checker review or complete the public contribution goal.


## Embedded authoring adapter and authentication limits (2026-10-12)

- `npm run test:postgres --prefix hub`:43 passes. New cases enforce concurrent state/session caps, bounded expired-row pruning, successful same-browser/account session rotation, failed-sign-in preservation and actual restricted-role grants. No new schema/grants or candidate execution.
- `node --test hub/service/session-cleanup.test.mjs`:3 passes with state/session admission lock coordination.
- `node --test hub/service/vercel-integration.test.mjs`:3 passes on dedicated disposable PostgreSQL15447, restricted API login, actual createHub/storage/Web bridge and fake GitHub provider. Signs in, prepares/queues/retries exact source, verifies numeric ownership, account/CSRF/origin boundaries, cancellation, logout and closed capability. Does not execute/publish queued source.
- Website suite58 passes/2 optional skips, including15 adapter cases; types/build passed. Covers bounded request/response bytes, canonical routes/origin, header privacy, paired cookies, cancellation, redirected destinations, corrupt stored bytes and64KiB streamed Maven length/hash/cancellation up to16MiB.
- Root/diff checks passed. CI invocation includes the new actual-role bridge test; newer-source hosted CI still pending.

Real GitHub/HTTPS browser, Vercel streaming/payload behavior, hosted timing under load and full student execution/publication remain unproven. Public upload activation and the excluded generic checker acceptance are still held.


Embedded adapter correction11d7c5e:15 focused cases and4 actual restricted-role bridge cases passed. GitHub cancellation with error_uri consumes state, clears only the temporary cookie, keeps the current session, neither follows nor reflects the URI, makes no provider exchange and rejects replay. Correctness/full compatibility plus targeted closure cover the final application source. CI38300981955 passed for11d7c5e. This does not establish real OAuth/HTTPS/streaming or the excluded checker gate.


Closed-download correction fcd5f63:59 website passes/2 optional HTTP skips,20 focused runtime cases, types/build/diff passed. Independent reviewer ran35 focused cases and6 actual-service/storage fake-SQL probes; exact16MiB bytes/hash/HEAD, bounded chunks, cookie stripping, cancellation and invalid stored/declared bytes passed with uploads closed. Separate streaming/helper review covers the5-file delta; CI38302470684 passed forfcd5f63, including backend, JavaFX, website and packaging checks. No new hosted streaming/OAuth/Java execution evidence and no checker acceptance inferred.


Operating controls atabb529f:44 actual PostgreSQL cases pass, including exact old-release artifact/checksum/preview downloads through the closed service, HEAD/cache, malformed routes beforeSQL and missing-coordinate bounded lookup. Seventeen parser/adapter and9poll scheduler cases passed. Independent complete9-file review found0actionable defects and ran11isolated route/poll tests. Worker typecheck passed before the discovery writer; combined website build and local browser lifecycle proof subsequently passed as recorded below; CI38303525610 passed forabb529f. No Java candidate execution, real GitHub/OAuth/production activation or excluded checker acceptance.


## Bounded operating controls and discovery — 2026-10-12

Sources089da50/abb529f implement exact artifact lookup and bounded status polling; complete9-file Sol/high review found0defects and independently passed11 isolated parser/poll tests. CI38303525610 passed. Discovery writer Sol/high based089da50 delivered14 owned files, coordinator addedCI and one maintained-proof history assertion. Self-corrections: SQL quotes/parameter typing andTypeScript cursor/null inference. No writer conflict, production operation or candidate execution.44 existing PostgreSQL plus5 new restricted PostgreSQL cases passed, with27libraries/54releases;15 focused catalog/discovery/editor cases and72 website cases/2optional skips/types/build/root passed. Full16-file Sol/high review acceptedfa15c92 with0findings and15 independent focused passes; CI38304468383 passed.

Coordinator reproduced20 allowed64KiB API/changelog-note records producing2,622,823bytes against the old1MiB editor-page bound. Correction3b16089 byte-limits pages to2MiB with actual-returned-row cursors, permits nonempty shorter pages, and bounds editor traversal to500releases/16MiB/30seconds.17 focused cases and5 actual restricted PostgreSQL cases passed; website72pass/2optional skips/types/build/root checks passed. Root177 tests passed forfa15; focused delta tests cover byte changes without repeating unchanged native work. Complete4-file targeted Sol/high review accepted3b16089 with0blocking findings and17 independent focused passes. Newer review turn7, cumulative29 preserves3 older provider failures. Requested model/effort known; effective config/tokens/cost/review time unknown. Source pushed; CI38305503824 passed for3b16089. Default newer7-turn review ledger retained; the owner's earlier task-scoped workflow-budget waiver authorizes a further bounded receipt-doc pass, not bypassing source/execution/hosting gates.

Playwright local browser proof atfa15:23 inert administrator-seeded library manifests, real disposable PostgreSQL and loopback demo identity, checker/publisher disabled. Verified first20/Show more, search of library24 beyond the first page, oldui2:0.1.0 exact POM/import versus latest0.1.1, missing9.9.9 refusal and client navigation. Queued-only upload showed offline pause and five-minute stop:21 automatic requests from2.019to291.087seconds after submit, one later manual Refresh, no new request during the observed12.268seconds before logout; longer non-restart covered by fake-clock cases. Screenshots visually inspected: search.png, exact-old.png, poll-paused.png, poll-stopped.png under ignored .verification/hub-controls/output/playwright, receipt.json and counts retained. Initial today's-date seed exhausted the demo's daily quota; fixture recreated with dated historical inserts, with a SQL quote correction before restart. Initial receipt's15second assumption replaced by the actual12.3second observation. Product source unchanged by fixture corrections. Expected favicon/missing-version HTTP404s only; no runtime UI exception observed.

Owned Next3107, fixture15455/HTTP4117, catalog15457 and isolated browser stopped. Existing Pika services, public deliverable browser and primary funding work untouched. No real GitHub, hosted timing/streaming, candidate checks/publication, new installer/kit, schema/credentials/paid host/main merge or deployment. Goal remains active; missing checker acceptance and full operating/hosted journey gates persist.


Receipt checkpointffe0502 completed an independent Luna/medium4-file review with0actionable factual inconsistencies. Reviewer read only the allowed local UI receipt/counts, confirmed history and limits, and did not review unchanged code or execute tools against hosts. Actual newerturn8/cumulative30 includes historical provider failures; prior owner task-scoped budget waiver applied to this bounded docs pass only. Effective model/tokens/cost/time unknown. Source CI38305503824 passed for3b16089. Coordinator added this factual completion record; application code and public production remain unchanged. Latest receipt-only branch-head CI may run after push; full goal remains active.


## Public caching follow-up — 2026-10-12

Source8dec22b: worker53focused,77website passes/2existing optionalHTTPskips/types/build; coordinator18focused, correction5cache cases and final production build passed. Hub○static/APIƒdynamic. Astra/high privacy and Sol/high compatibility reviewed complete11-file initial source plus2-file Keep-Alive correction;0remaining findings. Four newreviewturns/cumulative34 preserves prior failures and checker hold.

Actual local production-build browser proof uses current read-only handler with fake SQL and known maintained public metadata/PNG; no auth/database/Java. Verified exactui1:0.1.0 details/POM, client navigation to latest and no-match search. Seven GET/HEAD probes verify public metadata60-second and immutableobject3600-second Vercel policy, private/session/missing-release no-store; screenshot inspected. First attempt against older public deployment lacked new exact-query support and returned400; proof switched to current fixture. Ignored cache-static-receipt.json/output/playwright/cache-static-exact.png under .verification/hub-controls. Owned Next3108/HTTP4118/browser stopped. These headers are not hosted CDN HIT/expiry or measured savings. Nothing deployed, credentials/billing unchanged, no size-cap proposal implemented; full public contribution goal/old review hold remains unfinished.


## Finite worker lifecycle — 2026-10-12

Cache checkpoint CI38309382997 passed for6198f73; public deployment unchanged. New source72576da makes Node workers default to finite batches, exiting empty or after10 processed jobs; explicit continuous mode retains old polling. Configurable1–100 is a per-invocation technical cap, not a global submission quota or clock guarantee. No role/activation/checker engine changes. Nine initial staging/unit cases and7 final lifecycle cases passed; actual restricted PostgreSQL17 accounts proved empty checker/publisher exit with0 retained connections and inert invalid-source retry stopping at2 attempts, no Java execution. Owned fixture15463 stopped. Source adds serialized lifecycle suite to existing PostgreSQL CI harness. Independent Sol/high complete4-file review found0findings,6 purecases passed/1 actual-PG case deliberately skipped while reusing root actual proof. One newreviewturn/cumulative35 including earlier3 provider failures,0fixes; effective model/tokens/cost/time unknown. Physical signals/180second shutdown, hosted trigger/concurrency and Neon18 lifecycle timing untested. No worker/deployment/credentials/host changes; generic checker acceptance remains held. Backup writer is independent/new-file-only and its moving code is not yet accepted. Fresh318GB healthy storage/weekly62%remaining are shared readings, not task cost.


## Private backup/restore prerequisites — 2026-10-12

Lifecycle CI38310573906 passed fordfc61f6; cache CI38309382997 passed earlier. Sol/high writer from6198 delivered4newbackupfiles,15PG17 cases including11actualsubtests, fixed fixture-only Mac /var path, trigger enablement/function ownership fingerprint and pre-transfer row-width bound. No source conflict. Coordinator found end sequence outside digest; worker correction includes trailer payload, BigInt ID floor and bad/rehashed unsafe sequence regressions. Root integrated package/CI/docs and pinned official PostgreSQL18.6 indexsha74935e72241653ca55e0414067e6d8763aceb8a810eb51b452253ec3dcfc4336 afterregistry inspection. Initial18 proof failed exactschema hash; actual17/18 metadata comparison showed only38 namedNOTNULLconstraints added by18. Separate known fingerprints preserve closed drift/cross-major behavior. Root15cases passed onEACH17.11/18.6 before source review; rootconfiguration/doclinks passed. No installer/website/native/candidate execution reruns needed for operator-only data code.

Full9-file Astra/high privacy andSol/high compatibility at74f7d7a found one deduplicated date-format issue (P2/P1): ::text timestamps inherit DateStyle/TimeZone. Root added differing SQL/DMY Toronto versus ISO/MDY Auckland regression, which failed import before correction. Transaction-local ISO/YMD+UTC correction018e3ab then passed16cases onEACHPostgreSQL17.11/18.6, preserving full row digests/microseconds, private modes, exact JSON bigint/bytes/source/credit/history, unused/called sequence, rollback/trailer/binary failures, snapshots, locked/occupied targets and role/schema refusal. Sol/high complete3-file targeted closure accepted fix with0newfindings;3isolatedunitpasses/1PGsuite intentionally skipped, root actualproof reused. Backup review3turns/2initial+1targeted/1fixbatch; cumulative38 includes3earlier provider filter failures. Earlier task-scoped workflowbudget waiver does not bypass generic checker/hosting gates. Requestedconfigs known; effective models/tokens/cost/reviewer seconds unknown. RootREADME patch with assumed header failed harmlessly, then appended atverified file; no content lost. All ownedtestfixtures stopped; nohosted backup/cutover/encryption/retention/schedule, credentials/paidhost/publicworker/deployment/merge or new student-size cap. Current plan and operating gaps remain explicit. Starting weekly62%remaining, healthy321GBcached then318GBfresh/2GBrequired fordatabaseimage are account/system readings, not attributable cost. Primary funding/Pika/private materials preserved; no cleanup/restart/prune.


## Release availability and event-preserving backups — 2026-10-12

Previous backup receipt ae64c6e passed CI38312319015. Sol/high withdrawal writer delivered against that base, then stopped: trusted004 append-only events with private reason/session-user actor; exact origin metadata, preview, JAR, sources, POM/checksum GET/HEAD410 before byte reads; latest/search/history filtering and identical-hash restoration. Runtime API has only four event-column reads; checker/publisher no event access. No new credentials, public moderation endpoint, candidate execution or pin substitution. Writer13availability cases and51inherited PostgreSQL cases passed with inert/mock checks. Coordinator inspected source and added private reason-file mode600/ownership/no-follow/nonregular/byte/UTF8 refusal plus regression, major-selectable fixtures, package/CI and docs. Final14availability cases passed on EACH17.11/18.6 (9actual PostgreSQL role/route/concurrency/CLI cases+5unit/CLI).

Coordinator updated backup format2/000–004 to include seven persistent tables, preserving private reason/actor/microsecond timestamps/revisions1,2,10. Derived schema hashes from actual trusted004 fixtures:17 has114schema records/3d424b82c905b3efe76fb9f00c5619d42ad346d04d10355a72b1eb52df1972d8;18 has159records/97bf1d64ee8d802bd2ca60102a614f8e93939b2c10749adfc430296cbab622d4. Closed schema/version checks retained.16backup cases passed on EACH17/18, including full row digests, private events and existing date/sequence/rollback checks. Format1 rejected deliberately; trusted prior018e3ab/000–003 recovery then004 documented. No real legacy archive was generated or migrated.

Coordinator14editor/catalog cases, configuration/doclinks,77website passes/2existing optional HTTP skips, types/build passed. Earlier unchanged DOM/browser/native checks reused; new real410 paths proved through read-only/enabled/proxy adapters, and editor fake withdrawal leaves POM intact. No new VSIX/kit/installer, interactive installed-editor or physical Windows/Linux proof. Owned15469/15471/15461fixtures stopped; Pika/primary funding/private materials preserved. Public deployment/schema000–003 unchanged; no hosted operator/backup/purge. Edge metadata60s/object3600s, browser1year and indefinite local Maven caches mean origin410 is not global revocation. Public authoring stays closed; old provider-rejected checker review remains unresolved. New source awaits bounded two-reviewer independent phase against ae64c6e; prior cumulative38 includes3historical failures. Weekly60%remaining/317.7GBhealthy are shared readings; effective config/tokens/cost/time unknown. New numeric student quotas remain unapproved.

Withdrawal acceptance: complete22-file ae64c6e31385b1125bb2e558c2ca160c87220bf7..70264f7c6aab8bc9c08cc5d2cd8853dd1bb4f1ff independently reviewed by Astra/high privacy/authority and Sol/high compatibility/recovery, zero actionable findings. Reviewer8 and19 isolated tests passed respectively; supplied root PostgreSQL17/18/website proof reused without services/DB/Java/credential actions. Phase2actualturns/oneinitialwave/zerofixbatches; cumulative40 retains3historical failures. Effective model/tokens/cost/reviewer seconds unknown. Hosted migration/operator/purge/recovery timing, genuine legacyformat1→004 recovery and installed-editor/physical OS remain unverified. Source pushed to draftPR26; CI38314558779 pending at this record. Only factual acceptance/next-action docs changed after source review. No public activation or old checker acceptance. New1MB/version,10MB/contributor,128MBtotal policy question remains unanswered/unimplemented.


## Hosted-data recovery and aggregate health — 2026-10-12

Withdrawal sourceCI38314558779 at70264f7 and receiptCI38314902391 at2018c6a both passed. Root completed read-only actual Neon18 export with trusted independently accepted018e3ab format1/000003 backup code/current unchanged runtime role setup, solely existing private operator credential. Snapshot78023bytes, persistentcounts[1,1,1,1,1,4], SHA3f30961c352eba3b2006b5404c2063da30af0bf8884b46faa1b03e1a53790241. Restored into disposable local pinned PostgreSQL18 and re-exported byte-for-byte; locally migrated004 and exported format2, counts[1,1,1,1,1,4,0], SHA24d80523a1a0a358d8c6bb60b43259a03b6a932f54f1ef9f0e24327a26cdcaa3. Temporary authentication empty/excluded. This closes the real schema/legacy-format migration drill gap with actual maintained data, not a productionrestore/cutover or encrypted retention schedule. Private700root/600archives/receipt under ignored .verification/hub-controls/private-neon-recovery-*; no values/source/URLs logged. Generic pinned pg SSL-version warning contained no credentials. Fixture15475 stopped; no production mutation, account change or Java execution.

Sol/high operations writer delivered four new files from2018c6a and stopped. One read-only consistent aggregate SQL report, fixed16metrics/9warningcodes/exact decimal byte accounting; existing global budget pressure, submission-age/stale leases/recent infra-error counts only. Ordinary failed student verdict excluded. No schema/grant/queue/source/lease/auth mutations. CLI --alerts-only omits all counters/content, fixed failures,0/2/1 exits and30s watchdog. Writer13tests passed on EACH17/18 (4actual-role+9unit), plus9unit after final mixed-env/cleanup hardening. One fixture-only correction replaced sorting full205MiBsource JSON with sorted in-database row digests after tmpfs exhaustion; compressible inert data only, no Java. Root9unit, configuration/doclinks and actionlint passed; full source review pending at this record. Prepared main-only/canonical-repo/explicit-flag daily health-test workflow has pinned actions, contentsread, no checkout credential, no install scripts, no PR trigger, final-step-only API secret, codes-only logs/no artifacts, one concurrency group and5min timeout. No GitHub environment/secret/variable or hosted alert activation. Actual schedule/notification/hosted latency remains unverified; current size-limit question unanswered.

Operations acceptance: complete13-file2018c6a8716228f96fb891bfc8c577c5f718bae6..1cda139325102a78cd809dd206274e3d5a9155ca passed independent Astra/high privacy/credential and Sol/high compatibility reviews with zero actionable findings. Each reviewer9unit/actionlint/diffcheck passed, reused actualPG17/18 proof, and read only the allowed private recovery receipt to confirm hashes/counts/oldschema/localupgrade. Phase2actualturns/oneinitialwave/zerofixbatches; cumulative42 includes3olderfilter failures. Measurement caveat clarified in docs: current errored submissions created within24h, not24herror-event count; application source unchanged. Root then ran accepted monitor once locally against existing hosted Neon/API credentials: ok/no alerts,1463ms; private700directory/600receipt under ignored .verification/hub-controls/private-hosted-health-*, no metric/source/URL/credential log or production mutation. Only Mac-to-Neon connectivity is proved; GitHub-runner/environment/secret/notification/schedule remain unconfigured/unverified. No hosted worker, account/billing changes, main merge or public activation. Source1cda139 pushed to draftPR26; CI38316464144 running at record. Only factual acceptance/measurement/proof docs follow source review. Requested configs known; effective config/review seconds/tokens/cost unknown. Fresh317.55GB healthy storage/1GBroom check, no cleanup/prune/restart. Prior goal turn was progress (withdrawal source accepted/pushed); this turn completes operations source acceptance and actual hosted read-only export/recovery/health evidence.


## Targeted public cache-removal prerequisite — 2026-10-12

Prior health sourceCI38316464144 and receiptCI38317306712 passed. Root coherent change adds only bounded public cache tags: library ID groups metadata/allversions/artifacts/checksums/previews, separate catalog tag groups alllisting queries. Regeneration only after existing public/status/header/type checks; matching own-upstream tag allowed, unrelated/private/wildcard tags fail no-store and are never forwarded. Private/error output tags erased. Existing TTL/browser/exact-byte/pin/API authority policy unchanged. Root7cache cases,14availability cases onactualPG17 (including alladapter410untagged and restored200samehash/librarytag),79websitepasses/2existing optionalHTTPskips/types/build passed. No SQL/schema/role changes; earlier17/18SQL/native/DOM evidence reused; fixture15469stopped. Source not reviewed/deployed at this record.

Read official Vercel purge/CLI contract and local54.17.2help; cache deletion avoids stale-once softinvalidation. Verified .vercel projectprj_b8dDCbuiF8uzVcXYMLghpWTAr4aA/team_jKbtHZ7k3VeEdJKdqf2GOToE. Native targeted deletion of zero-hub-library-ui1,zero-hub-catalog accepted under existing scoped operator session. Maintained ui1:0.1.0 JAR unchanged6802bytes/SHA776310da0cd8dcff09a6374b61d906d2b34fa633bc603b15770e24963b9c433a; MISSbefore/HITafter. Current publicb0e7177 source predates tags: this testspermissions/control acceptance only, not removal of a cached tagged response, propagation/expiry or hosted withdrawal. Private receipt under ignored cache-removal-*; no wildcard/globalpurge, upload/auth/worker activation, credential/data/schema/deployment or version mutation. Runbook future event→tagdelete→exact410/catalogchecks, restore→samehash and browser/Maven localcopies limits. Full objective unfinished; new quotas remain unapproved and old rejectedcheckerreview still held. Single Sol/high standard complete review planned; cumulative42 until actuallaunch.


Targeted-cache acceptance: complete eight-file34c45eb5dbfc1f32fcede6f9aa30cf108735de6f..4077dd8ee4510cefb8ded9c88fd32c619097324b passed independent GPT-6.1-Sol/high review with zero actionable findings. Reviewer inspected repository guidance, all changed files and immediate callers; seven isolated cache tests passed. Supplied actual PostgreSQL/website evidence reused. Public tag bounds/grouping/regeneration and private/error exclusions preserve TTLs, exact pins and byte integrity. Runbook project binding, event/deletion ordering, operator credential separation and client-copy caveats accepted. Phase one actual review turn/one initial wave/zero fix batches; cumulative43 includes three historical provider-filter failures. Requested model/effort known; effective configuration/reviewer seconds/tokens unknown. Source CI38318782410 passed. Only factual acceptance notes follow review. Native deletion receipt still establishes permissions only: deployed source lacks new tags, MISS→HIT did not prove tagged-hit removal. No deployment, schema004 migration, public authoring activation, main merge or generic checker acceptance. Storage policy remains unanswered; hosted cache withdrawal, backup policy, isolated execution and real OAuth remain incomplete.


Contribution-policy docs atb9c29e01f3e4285a35763769c639d2e8becff105:
root npm run check (configuration/syntax/contracts/local doclinks) and
git diff --check passed. Complete seven-file7c1b7d4..b9c29e0 independent
GPT-6-Luna/medium review: no actionable findings; reviewer range diffcheck
passed and root checks reused. No functional surfaces changed, so Java,
PostgreSQL, browser and installer tests were not repeated. This verifies
policy/plan consistency only, not removal of runtime lifetime guards or
deployed archive/removal controls. Previous CI38320302912 passed at7c1b7d4;
new documentation CI is not yet verified. Full public-contribution goal
remains blocked; source-checker/hosting gates are unchanged.


## Lifetime-cap removal and student-flow proof — 2026-10-12

Current local delta from192d700 removes lifetime account-source/library-count
guards only; temporary daily/active and shared source budgets remain. Root actual
PG17 service/admission/worker suite51passes and PG18 admission10passes include
concurrent requests, ownership, exact retries and actual restricted API access
beyond100libraries/16MiB. First PG17 run50/51: a test attempted to update immutable
reservation timestamps; fixture corrected without changing runtime authority.
91websitepasses/2optionalHTTPskips, actualNextHTTP2passes, types/build/configuration/
doclinks/diffcheck passed. UI helper tests cover terminal hydration, invalid URLs,
15s timeout, stale/aborted requests, file re-selection, one-use UUID-only sign-in
return and unavailable storage. No schema/role/credential/capability change.

Actual Playwright browser against owned Next3112/HTTP4122/disposablePG15482 with
simulated results: local sign-in, prepare HealthBar/ui1, download real ZIP, native
directory selection, failed upload, identical failed repeat with report, edit
API notes/reselect same folder, simulated publication, identical published repeat
with exact link, reload recovery, signout/anonymous bookmark/no private result,
signin/automatic result return/empty sessionStorage marker, new0.1.1 version and
exact component card. Three simulated checks; no candidate Java executed by this
fixture. Closed-sharing banner was verified before cards using an intercepted
local catalog capability. Expanded card initially widened390px page to437px;
final320pxpage320/390pxpage375, code scroll remains within card. Screenshots in
ignored output/playwright/zero-journey-*. All owned fixtures/browser stopped.

Browser ZIP's fixed generated source compiled via its wrapper on Mac/JDK17. A
coordinator-owned finite harness called the generated Main, verified greeting
Label/stage, rendered480x240 PNG and closed. Harness initially used nonexistent
Scene.lookupAll; corrected to root.lookupAll. JavaFX classpath/CGDisplayLink
warnings occurred, but render/assertions/exit succeeded and PNG was inspected.
No arbitrary source or checker was executed. This is local trusted preview proof,
not isolated checking or actual VS Code button/clean-machine verification.
Known maintained StarterUI exact public Maven/native consumer evidence remains
separate and unchanged. Public OAuth→studentchecking→publication→fresh shipped
kit Add/Update/Revert remains unproved; launch/old-checker gates remain. Archive
work is explicitly deferred. New policy caps were not silently selected.


## Integrated MVP and live native catalog compatibility — 2026-10-12

Root integration185tests passed; website94passes/2optionalHTTPskips and actual
NextHTTP2passes, typecheck/build/configuration, finite drawing native check passed.
Actual Chromium integratedHub expanded StartScreen/manual instructions at320px:
pagewidth320, codewidth234 with contained scrolling. Screenshot inspected at
ignored output/playwright/zero-mvp-mobile.png. Owned browser/Next3108/HTTP4118
stopped. One favicon404; no product JS exception observed. No WebKit/physical
Windows/fresh-installed-editor or complete accessibility claim.

Native client14focused tests passed, including full legacy history Add/Update/
Revert, complete-shape refusal, later-page/status/byte/total-deadline protection.
Real production history query400 reproduced; corrected client loaded the plain
complete public history, verified maintained ui1:0.1.0 metadata and exact
JAR/sources/POM bytes/coordinates/dependencies. No Java ran in this check.
Current shipped kits still lack new native integration; updated local candidate
and installed-editor trial remain next. Public contributions remain closed.


Root real public dependency plan applied to a disposable consumer, revalidated
fingerprint/POM and exact bytes. Maven actually fetched ui1:0.1.0 POM/JAR and
compiled ordinary imports of StartScreen/Hud. Finite maintained native app
asserted Start→message→Restart and closed. First temporary harness launch lacked
JavaFX modules; explicit pinned module path corrected it. CGDisplayLink warnings
remained, assertions/exit passed. Other dependencies used existing Maven cache;
this does not prove a fresh machine or actual installed VS Code UI. No arbitrary
Java candidate/checker ran. Integration review accepted13fa3d2; public gates remain.


Local0.5.8 sourceed5242c accepted independent candidate review. Package/extracted
starter/allVSIX-source proof and candidate website94+2optional/skips/build,
root188+1PowerShellskip/release53/installer8/Macrelease2 passed. Root7installer/
config checks and four frozen artifact hashes independently passed. ActualZIP
WindowsMono228checks pass extraction/versionmetadata/savepreservation; PE/CLR/
exactembeddedZIP check passes on unsigned developmentEXE. This is cross-platform
backend proof, not actualWindows/WinForms/PowerShell5.1 or signing.

ActualMacCLI install0.5.8 and workspaceContains activation proved using copied
kitsettings and isolated profile/extensions. Initial longprofilepath IPC failure
corrected to short private/tmp; no productcodechange. Native app-control couldn't
select the separate test process, so installed Browse/Add/Apply/Run buttons remain
unverified. Ownedprocess77146 stopped; existingCodeprofiles/studentwork untouched.
Frozenkit/VSIX/unsignedWindowsEXE stay local; publicdownloads/capabilities unchanged.
Rootbaseline CI38327689796 passedfa802d8; post-version/docs GitHub CI has not run: candidate stays local.

## GitHub sharing candidate — 2026-10-12/13

Local replacement removes database/OAuth runtime and uses GitHub frozen requests,
Git CAS metadata and immutable public Blob artifacts. Generic library execution
stays closed; game structural packaging never runs candidate source.

210root checks passed, one portable PowerShell runtime check skipped. Registry23,
website38, types/build and affected editor/configuration18 checks passed. Local
HTTPS consumption proves two real Maven projects at1.0.0→1.0.1→1.0.0, loaded JAR
hash/version and source archive hashes. VSIX harness/configuration and extracted
kit verify. See [receipts and limits](EVIDENCE.md).

Independent source review and hosted rollout remain pending. Fakes and local HTTPS
prove neither real provider permissions/ETag behavior nor arbitrary candidate
isolation. Interactive VS Code source attachment, physical Windows and novice
classroom trials remain untested. Public release bytes and deployment unchanged.

### Remediation candidate

Two completed independent Sol/high reviews requested7unique blocking corrections
and one sample-doc correction at c3b9465. All are fixed in one batch. New public
request lookup is read-only and links only matching accepted/catalog releases.
Root215pass/1portablePSskip, registry31pass, GitHub8pass and localCheck11pass;
website46pass/types/build plus9focused result checks. Actual POSIX process-group
cancellation passed; Windows tree termination remains mocked. Targeted review and
final packaged-source verification are pending at this entry. No live rollout.


### Targeted review and remediation batch 2 — 2026-10-13

Astra/high `sharing_remediation_review/turn1` completed the 31-file
c3b9465..8f00bca delta and immediate interaction boundaries. Three accepted
blockers: unbounded recursive POM property expansion, rename-induced duplicate
request fingerprints, and vague public source-failure results. Prior seven
initial findings appear resolved; held generic Java acceptance was excluded.

Batch 2 implements bounded memoized property resolution (128 properties,
depth32,4096 UTF8 bytes/value,262144 total work), numeric-identity recovery that
preserves frozen metadata, and shared typed source corrections with fixed
messages and validated file paths. Raw provider/candidate messages are omitted
from new ledger attempts, public results and CLI reports. Source failure and
infrastructure retry statuses stay distinct.

Coordinator registry38pass (~36.2s), source-diagnostic1pass, website50pass,
typecheck/production build and configuration/syntax/link checks pass. Worker
independently ran the affected39checks (~34.3s). Existing222rootpass/1portable
PowerShellskip and real two-project HTTPS Maven proof remain valid for unchanged
consumption/cancellation code. Browser/mobile inert fixture confirms specific
missing-license correction and file rendering; screenshot inspected at ignored
output/playwright/sharing-source-correction-mobile.png. Browser and Next server
stopped. Baseline favicon404/preload warnings, no new runtime exception observed.

Review ledger before next targeted pass:3launches/1initialwave/1targetedwave/
2fixbatches. Scope/model requested Astra/high; effective model and attributable
worker tokens/elapsed time unavailable. Accountweekly46%remaining is shared;
storage cached healthy341GB. No paid resources, resets, external writes, or
retries around the held provider rejection. Fixed-head review and final packaged
source verification remain next. Full hosted/pilot objective is incomplete.


### Fixed-head acceptance and final local packaging — 2026-10-13

`sharing_remediation_review/turn2`, requested Astra/high, completed exact
79edd1ff4f9758c98726d8625f394f9e91668cc7 and its entire17-file delta from8f00bca,
plus immediate interactions. Clean verdict, no actionable findings; all three
previous blockers resolved. Independently ran19focused inert regressions, all
passed. Reused unchanged initial scope and coordinator suite evidence. Effective
model, turn token deltas and elapsed seconds unavailable. Ledger4reviewerturns,
1initialwave/2targetedwaves/2fixbatches; no equivalent held-executor review.

Final npm run package and npm run verify:kit passed at that unchanged source:
all extension source bytes equal the VSIX, canonical Check harness and disabled
operator configuration match, measured assets/license/flatZIP/executable wrapper
checks and extracted Maven build pass. Local kit0.5.8 complete ZIP hash
 e7888dcd89bf23efb002660dbf39aee0ab7148d65befd3f83da0605075e32140;
VSIX hash153d15851e7a675c743145aceedd0f97bab3118b7e763115ae537b6a364c0d3d.
Ignored logs .verification/sharing-batch2-{package,kit}.log and dist/release.json.
Subsequent handoff-only documentation does not change reviewed source bytes.

Local phases2/3 and fixture-backed consumption integration have evidence. Phase4
real provider/execution acceptance, phase6novice pilot and phase7hosted release/
backup restoration have not passed. No source push, PR publication, deployment,
store provisioning, credential mutation, live publication or Neon deletion was
performed. Full tool-backed goal remains incomplete; budget waiver grants no
provider-rejection bypass or missing external-action permission.


### PR27 corrected-head CI acceptance — 2026-10-13

PR https://github.com/codepetca/zero/pull/27 remains draft, source6851aa7.
Sol/medium sharing_ci_fix_review completed all3files of555e7d5..6851aa7 plus
script cleanup/failure paths and callers; clean, no findings. Syntax/whitespace
checks independently passed; readonly-JDK21.898s proof receipt inspected/reused.
Effective model/worker token deltas and elapsed time unknown. Ledger5reviewturns,
1initialwave/3targetedpasses/3fixbatches; existing task budget waiver persists.

Corrected CI https://github.com/codepetca/zero/actions/runs/38380415688 succeeded
at exact6851aa7a84fd5fc6a4d1ac684baf14a3dee9f057,10:00:48–10:05:55UTC.
Ubuntu24.04/Temurin17: root223pass/1PowerShellskip, release53pass, registry38pass,
real HTTPS two-consumer Add/Update/Revert, finite JavaFX examples, website50pass/
types/build, final kit/VSIX source parity/extracted Maven build and artifact
receipts upload passed. Vercel source-head preview checks also passed.
Ignored logs sharing-pr27-corrected-ci.log/watch.log and goal audit retain details.
Subsequent tracked handoff is documentation only and preserves reviewed source.

Action runtime Node20/setup-java-v4 deprecation warnings are nonblocking; current
job succeeded. No broad support/interactive classroom or managed execution claim.
Full goal still lacks live GitHub/Blob semantics, hosted immutable publication/
backup restoration, approved generic library execution, physical Windows,
installed-editor and novice pilot. No merge, production deployment, provisioning,
credentials mutation, public release or database deletion was performed.

## 2026-10-13 — isolated shared-design review kit

Base639da3173d6eed71869bdb1365f6ef67a6fafdbd in attached zero-design-review worktree.
Delivered design.md, instruction routing, shared proposed light/dark tokens,
native VSCode adapters and dependency-free local Learn/downloads+Ready/Error
playground on3256. Production/release/Hub unchanged; owner visual approval pending.
11design tests/diffcheckpass. In-app desktop/mobile320/390,narrow200/240sidebar,
200%text,keyboard/focus/reflow/fixture/contrast evidence retained locally.
Independent Sol/medium review fallback accepted one accessible Windowsmanual-setup
label fix and final formatting/label delta; first Sol6.1 attempt at capacity.
Actualhost/WebKit/Windows/400%zoom/assistive-tech limits remain. Details and effort:
[review-kit verification](../design/playground/VERIFICATION.md).

## 2026-10-13 — approved Learn/sidebar themes applied locally

Owner accepted the shared design and explicitly authorized Learn/downloads and
sidebar application. Source stays in zero-design-review frombase639da317.
Learn System/Light/Dark is scoped through its own wrapper, including conditional
body reflow; no shared tokens/chooser leak to Hub or landing. Platform links and
13lessons retain real behavior. Sidebar now reads generated shared/native CSS
inside its unchanged nonce-CSP; localRun/auth/state behavior remains unchanged.
Build/test/F5/VSCE hooks regenerate CSS; driftcheck and vsce file-list pass.
Release files/05.8version, Hubimplementation/globalstyles remain unchanged; no
05.8artifact was rebuilt, pushed, merged, published or deployed.

12design checks pass. Rootfullrepeat191pass/1optionalPWshskip, website94pass/
2optionalHTTPskips, typecheck/build/configuration/diffcheck pass. Initial root run
reported4failures without retained details; repeatcompleted with nofailures and
full retained log. Cause is unknown; no claimed baselinefailure diagnosis.
Actualin-appbrowser:light/dark1024/390/320, keyboarddisclosure/focus, lesson0link,
choicepersistence,SystemOSdark, mobilemenu, Hub/landingisolation. FixedLearn-only
320px minbodyoverflow:client305/scroll305. No browserconsoleerrors/warnings.
Noactualrelease download, JavaRun, liveauth orupload was triggered.

OfficialVSCode isolateduserdata/extensions/project activatedzero.zero;
zero.sidebarShown=true in its disposable state. UItoolbound an ownerwindow rather
than this host, so noactionswere taken in that window. Nativevisualthemes,
WebKit,OSforcedcolors,real400%zoom andphysicalWindows remain unverified.
Evidence/index/sourcehashes stay ignored under .verification/design-applied/;
priorreview screenshots remain under .verification/design-review/.

Onewebworker requestedGPT6Sol/medium delivered scopedUI; rootownedsidebar and
buildintegration. One independentGPT6Sol/medium reviewer completedfullcode/docs
scope, no blockingcodefinding; acceptedP2staleapprovaldoc corrected and targeted
rechecked. Effectiveconfigs/tokensunknown. Reviewledger1launch,1initialwave,
1targeteddocwave,1fixbatch; elapsedabout5minutes(manualestimate). Webdelegation
roughly3minutes; coordinatorverification/integration roughly5minutes active
(manualestimate), with longer broadtestwaits. Initialweekly94%remaining and
healthy339GBfree are shared readings, not isolated taskcost. DeepSeekstayedpaused.

## 2026-10-13 — separate Download page and regular navigation item

Owner correction moved platform choices from Tutorials to `/downloads` and made
Download a regular menu item. Approved light/dark themes and exact published
Mac/Windows links remain. Landing/fallback destinations now open the page; legacy
`/learn#downloads` links redirect, retaining Hub's existing Get Zero link. The
playground has separate screen selection and synchronized fixture navigation.
No release metadata, frozen0.5.8 artifacts or Hub feature source changed.

17focused download tests and12design/playground checks pass; website94passes/
2optionalHTTPskips, typecheck/build/diffcheck pass. Actual browser verified normal
menu styling (no divider/margin, inactiveDownload weight400), noDownloads onLearn,
legacyredirect, light/dark dedicated page, mobile menu and measured320px reflow.
No actual release download occurred. Screenshots/logs stay ignored under
.verification/download-page/. In-app viewport overrides/captures changed effective
width during checks; files were named/renamed from measured CSS widths rather than
requested sizes. Native/Windows/WebKit limits from the preceding phase remain.

One GPT6Luna/medium read-only reviewer completed the bounded route/navigation/
playground delta with no actionable findings;1launch1wave0fixbatches, about2minutes
elapsed(manualestimate), effectiveconfig/tokensunknown. Coordinator handled the
small implementation directly; preserved earlierreview coverage of unchanged code.

## Direct tutorial reader — 2026-10-13

Owner removed the Tutorials overview. `/learn` renders lesson 0 directly;
`/tutorials/0`–`/tutorials/12` retain stable lesson URLs. The desktop lesson list
is always visible, selecting an item updates the reading pane through Next links,
and narrow screens retain the native lesson selector. Redundant All tutorials
back links and first-lesson pagination loop were removed. Shared Learn themes
now cover the lesson reader, including code and active navigation. Downloads,
Hub source/contracts, extension source and frozen release assets were preserved.

Current-delta checks: website94pass/2optionalHTTPskip, playground2pass, typecheck,
production build, root configuration, design generation drift and diffcheck pass.
Actual Next browser: desktop1536px light/dark, sidebar selection0→3, Back to0,
keyboard Enter to12, mobile320/390px selector and contained code, disclosures,
folded-section hash reveal, old `/learn#downloads` redirect and Docs wrapper isolation.
No page horizontal overflow in measured narrow states. Playground lesson switching
and320px/200%fixture text passed. Production200%text/400%zoom, WebKit and physical
Windows remain unverified; no claim of comprehensive accessibility.

Independent GPT-6.1Sol/medium reviewed all eight before/current file deltas,
new SVG allowlist and direct callers: complete scope, no actionable findings.
One initial review launch/wave, zero remediation batches. Requested model/effort
recorded; effective model, worker elapsed/tokens and coordinator cost unknown.
Weekly usage reading7%used; storage healthy338.8GBfree(cached). Coordinator
implemented directly; one review worker, no editing conflicts/rework.
Before snapshots and logs/screenshots are ignored in .verification/tutorial-reader*;
preview http://127.0.0.1:3257/learn, review fixture3256 retained. All changes local.

## Circular header theme toggle — 2026-10-13

Owner replaced the Appearance selector with one circular header sun/moon button
on Tutorials and Downloads. Accessible labels/tooltips name the next mode;
OS preference is followed until a choice is saved. Existing storage key and old
System preference remain compatible. Mobile header wraps for enlarged content.
Native VSCode adaptation, Hub sources/contracts and frozen0.5.8 unchanged.

Checks:94websitepasses2optionalHTTPskips,2fixturepasses,typecheck/build,root
configuration,design drift/diffcheck pass. InitialJS inferred-null prop type failed
typecheck/build; explicitJSDoc corrected it before review, final checks passed.
Browser:1024px both modes,320px both controls/mobile menu, keyboardSpace, reload
and lesson/Downloads persistence verified. Fixture320px200%text after wrapping
measures305pxscroll/client width(no horizontal overflow). Production200%text,
400%zoom,OS preference change,WebKit andphysicalWindows remain unverified.

One GPT6.1Sol/medium reviewer: complete10filedelta + callers, no confirmed issue
except enlarged-header verification concern. Coordinator accepted source width
concern and applied oneCSSfixbatch; same reviewer completed targetedCSS review,
no actionable findings. One launch, two review turns, no furtherwave; actualmodel
telemetry,elapsed/tokens unknown. No worker edits/conflicts. All local/uncommitted;
ignored snapshots/logs/screenshots .verification/theme-toggle*. Preview3257 retained.

## Viewport-filling responsive shell — 2026-10-13

Owner reported width/height did not expand. Removed the1200px centered caps
from Learn/Downloads header and main; flex shell uses100dvh minimum height
with100svh fallback, remaining main area grows, long lessons scroll naturally.
Only authoredLearnCSS and fixturepreviewCSS changed. Build/design drift/diffcheck
passed; existingJS/test results remain applicable and were not repeated.
Actualbrowser:1600×1000Downloads header1600px/main908px ending at1000;
1920×1080Tutorials main1920px/988px, rightpane1584px. Expandedlesson grows
pageheight1568px; at320px content grows to2157px with client/scroll305px.
390×844darkDownloads main760px ending at844. Mobile menu/toggle work.
Fixture320px200%text client/scroll305px and ordinaryverticalscroll checked.

Independent GPT6Luna/medium complete2filedelta and callers review: no actionable
findings; one launch/initialwave,0fixbatches. Effective model, elapsed/token cost
unknown; no conflicts/rework. Logs/screenshots/measurements ignored under
.verification/responsive*. Hub,Docs,nativeextension and frozenrelease unchanged.
Production200%text/400%zoom,WebKit,OS preference changes/physicalWindows remain
unverified. Local preview3257/downloads retained; no publication or release work.

## Centered Downloads and Chrome dev preview — 2026-10-13

Owner requested centered, vertically stacked Downloads, then Chrome devserver.
ScopedCSS centers heading/platform actions in the remaining viewport and stacks
equal340px(max) buttons; narrow pages retain fluid width. Tutorial/header unchanged.
Productionbuild/diffcheck passed; independentGPT6Luna/medium read-only2CSSdelta
review complete, no actionable findings. One turn/initialwave,0fixbatches; effective
model,elapsed/tokens unknown. Chrome1440×816 main fills remaining724px, buttons
share550–890px x bounds, stacked with16px gap. Screenshot/logs ignored under
.verification/centered-downloads*. Prior responsive/mobile coverage retained;
latestcenteredmobile/200%text not separately repeated. No release/Hub changes.
Devserver3257 running (npm run dev --prefix website -- --port3257); Chrome opened
at/downloads and retained, replacing the prior production preview on the sameport.

## Replacement learning home — 2026-10-13

Owner superseded originallanding: `/` now sharedappheader + LearnJava + Starting
fromzero. + DownloadZero→/downloads + StartLearning→/learn. Centeredstack shares
light/dark and fullviewport; Hub/nativeextension/frozen0.5.8 untouched. Fixture
adds Home selector/brandnavigation and allowlisted Home screen messaging.
Typecheck/buildpass;94websitepass2optionalHTTPskip and2fixturepass. Initialsource
CTAcount test assumedoldclasssuffix; adjustedexistingregex and rerunpassed.
Design drift/diffcheck pass. Chromebothlinks/Back,keyboardEnter,light/dark and
320×568mobilemenu/reflow checked; scroll/client320, buttons272pxwide/48pxhigh.
One independentGPT6.1Sol/medium complete7filedelta/callers review: no actionable
findings. One initialwave/launch,0remediationbatches; effective model/time/tokens
unknown. Documentationnowmatchesownerreplacement. Screenshot/logs ignored
.verification/home*. Devserver3257 andChromehome retained; no publication.
Production200%text/400%zoom,WebKit/physicalWindows remain unverified.

## PR integration of shared design — 2026-10-13

Owner authorized PR/main merge. The design patch was transplanted from isolated
639da317 onto origin/main fee74a3; four unrelated local ancestry commits are
excluded. Conflicts preserve upstream GitHub-sharing scripts/docs and published
0.5.8 metadata/bytes. No Hub/sharing/release source delta; no release repackaging.
Dependencies refreshed from pinned current lockfiles. Website54/typecheck/build,
release64 tests passed; native/full sharing tests continue before final acceptance.
Design tests are included in rootCI; fixture release expectation follows current
verified publication. VSCE file listing includes generatedCSS/sidebarstyle without
building a VSIX. Prior Chrome evidence is retained; integrated browser check and
one cumulative independentSol/high review complete the merge gate. Runtime
telemetry/attributable costs unknown; storage healthy334GB and weekly9%used.

### Integrated source acceptance — PR34

Independent GPT6.1Sol/high complete58file review of60e629e→b787743: no
actionable findings, no fixes. GeneratedCSS drift and diffcheck verified directly;
release/sharing/Hub source have no delta. Root243pass/1optionalPowerShellskip,
website54,sharing45,release64,design12,typecheck/build/configuration passed.
Integrated Chrome verified Home→Downloads/currentpublished0.5.8 URLs and
Home→lesson0/all13lessonnavigation. No artifact download or release rebuilding.
Final metadata updates only these receipt/current files; functional code unchanged.
[PR34](https://github.com/codepetca/zero/pull/34) records finalCI/merge state;
inspect it before repeating publication. One initial review launch/turn; effective
model/time/token telemetry unknown. Nativevisual/WebKit/physicalWindows/production
200%text400%zoom remain unverified. No automatic claim of accessibility conformity.

### Main heading-hierarchy integration after merge race

MainPR35 landed between final checks and the merge API call, causing a genuine
conflict; PR34 was not merged. Reconciliation preserves current main section
headings/subtitles and removal of back controls, while `/learn` stays the direct
lesson reader with shared themes/client navigation. Fixture reflects the new
Tutorials heading. Hub/release/sharing source remains identical to currentmain.
Affected website checks and targeted integration review run on the new head;
unchanged native/build-source coverage is retained, finalGitHubCI remains required.

### ZeroHub GitHub account buttons — 2026-10-13

ZeroHub replaces its explanatory paragraphs with Sign in to GitHub and Create
GitHub account links styled as buttons, opening the official login/signup pages
in a new tab. Website54 tests, typecheck, production build and diffcheck passed.
Actual browser checks covered desktop,320px,390px, visible keyboard focus and
Enter navigation to login; the signup action also opened GitHub's official page.
No credentials or account forms were submitted. Native Zero sign-in remains in
the sharing instructions; the public Hub does not detect browser account state.
WebKit,200%text and400%zoom remain unverified. Release0.5.8 bytes, sharing admission
holds and deferred physicalWindows/student trials are unaffected. The draft PR
and its exact-head checks/source review record final publication status; the
ignored `.verification/hub-account-buttons-delivery.json` retains delivery evidence.


### Fresh local lesson projects — 2026-10-13

One generator supplies18 matching projects to web ZIPs and the editor's Start
lesson picker. Normal lesson flow has no source-switching housekeeping; Run App
already saves and restarts. Practice markers, all-files Git ignore, disabled
workspace Git and native command/service guards keep Zero from publishing these
samples. Native creation refuses existing paths, Git ancestors and nesting inside
the current project. Rollback, cancellation and portable paths have focused tests.
Lesson11 keeps practice local; actual sharing uses the student's own game.

All18 generated source sets compiled. Generator5/root254pass1optionalPowerShell
skip/website56/sharing45 tests, website typecheck/build, configuration and diff
checks passed. One integrated renderer fixture needed its new practice state;
the complete final suite passed after that correction. The unpublished VSIX
contains all18 starters; published0.5.8 manifests and bytes are unchanged.
Actual browser1280/320/390px, dark/light, lesson selection, keyboard download and
stage disclosure/download passed. Download bytes matched generated ZIPs; marker
and wrapper0755 verified. Native materialization and commands use real temporary
folders and a mocked editor. The Mac connector selected an unrelated window, so
native Start lesson/Run interactions are unverified; that window was unchanged.
WebKit,200%text/400%zoom and physicalWindows/student trials remain unverified.
Final independent review, exact-head CI and publication are recorded by the
feature PR and ignored `.verification/local-lessons-delivery.json` receipt.


The local-guide follow-up uses full Zero HTTPS addresses for stage ZIP links;
the website resolver keeps those downloads on its own origin. This corrects
local Markdown links without changing Java starters, editor behavior or release
assets. The follow-up PR records its focused tests, independent review and CI.

## Three continuing projects — 2026-10-13

Supersedes the 18 fresh lesson/stage scaffolds in the previous feature. Greeting
0–2, Study3–7 and Game8–12 each start with empty Main + pinned build/framework
setup. Three ZIPs are about14KB each; optional game assets are about10KB and contain
only PNG/WAV. Maintainer checkpoint solutions remain outside practice downloads.

Checks: root256pass +1optionalPowerShellskip (152.7s); website56pass, typecheck and
production build; sharing45pass; generator6pass and playground2pass; configuration,
syntax, documentation links and diff checks. Actual three generated starters
compiled. Sixteen trusted maintainer fixture variants passed finite JavaFX behavior
checks (~58s, worker result verified against harness/source): greeting mutation,
quiz retries/attempts/reset, independent Counter/display instances, once scoring,
Next/completion/Restart, movement clamps, coin once/win/Restart, setColor, camera
and media absent/present. All16 also compiled independently. Optional advanced
platform/level/endings remain guided reference exercises without new progressive
checkpoint fixtures; unchanged maintained examples keep their existing coverage.

Local production-server HTTP verification covered all13 tutorial pages, exact
start-versus-continuation links, optional checkpoint sources, all three ZIP byte
matches/13-file inventories/markers/wrapper0755, and the media ZIP's two exact
canonical assets. Receipt: ignored `.verification/progressive-preview-proof.json`.
This is HTTP/source verification, not a new browser interaction/screenshot proof.
The Mac remains locked for native automation; click-through was not retried.
Native command tests use a mocked VS Code host and real temporary folders.
Physical Windows, WebKit/accessibility interaction and novice trials remain pending.
Frozen0.5.8 release assets were not rebuilt or published. General contribution
executor hold is unchanged; the new harness executes only finite maintainer fixtures.

Final delivery: [PR39](https://github.com/codepetca/zero/pull/39), merged
57abf85d0bd42c4649a5a0e55117498f16e5005b. Exact reviewed-headc5c553f
[CI38480021493](https://github.com/codepetca/zero/actions/runs/38480021493)
passed394s, including the finite progression harness on CI's Linux display/audio
environment. The production deployment is READY and reports exact57abf85 source.
Live zero.codepet.ca checks match local bytes for3minimal project ZIPs (13files
each) and2-file optional assets; all13pages have correct start/continue guidance
and all4lesson-linked advanced reference pages use separate-copy guidance. Receipt
is ignored `.verification/progressive-production-proof.json`; final integrated
receipt is `.verification/progressive-delivery.json`. No new interactive browser
or native Mac click-through claim. Physical Windows/novice trials remain deferred.

## Mac0.5.9 candidate preparation — 2026-10-13

Source PR40 mergedb206eb3 with exactf7c7335 CI38484256871 passed394s, including
packaging/kit source parity and finite progression. Local checks root256pass1skip,
release86 (publisher82), website56/typecheck/build, Mac seal2/installer8 passed.
Real read-only verification of public0.5.8 assets/current Downloads path passed
after hidden/template/origin corrections; old frozen files were preserved.

New signed universal9DMG is clean-sourcef7c7335. Apple accepted submission
1d3eeebf-c779-45b4-8aa2-2de5745eaeab; inputSHA matches Apple log. Stapled
artifact passed actual signature chains/both architectures, exact kit payload
bytes/modes and Gatekeeper app/DMG CLI assessments. All receipts in ignored
.verification/release-0.5.9/. Native local9manifest is not public/main metadata.
No9release, native editor click-through or fresh-machine result claimed. Mac
unlock reply is pending; physical Windows and student trials remain deferred.

Candidate review30 independently passed metadata/source/hash and actualsigned
verification. Sealedcandidate mac-0.5.9-3c0ed2e24ae4 and allchecksums pass.
Nativecandidate draftPR41 is local/unmerged; public8downloads preserved on READY
b206 production. No9release orphysicalMaceditorwalkthrough claimed. Manualunlock
confirmation pending; Windows/studenttrials deferred.


## Mac 0.5.9 editor and publication — 2026-10-13

After the owner confirmed manual unlock, native Mac setup code configured a fresh
owned test home using the exact sealed kit and a previously verified private JDK.
The supported editor CLI installed the versioned VSIX and official Java extensions;
native readiness checks passed. This does not establish a fresh-machine JDK download.
An official signed VS Code copy at a unique private path allowed precise UI targeting.
Normal projects/profiles were preserved.

Actual Start project created Greeting, Study and Game separately, with empty Main
boilerplate, localOnly/project markers, all-files Git ignore and Git disabled. An
automation Save As path mistake created the owned Greeting folder with a colon name;
it was relocated into the private home and opened normally. The subsequent native
Study/Game dialogs used Go to Folder correctly. Run App compiled and started all
three JavaFX processes. Greeting Run again terminated its first PID and recompiled
the edited Main in the same project. Study/Game used maintainer checkpoint10 test
inputs in owned folders and the byte-identical ScoreDisplay (SHA256943b5904fb97d33e4486619a803f2c9d26a86dc280ee509c7eee9025490a2b86).
Those completed inputs are not scaffold downloads. JavaFX windows are unavailable
to the connector; human visual confirmation is pending, and scoring/input interaction
is not claimed from this walkthrough. Existing finite progression tests cover behavior.
Native Stop terminated Greeting/Study. Physical Windows and student trials deferred.

The initial candidate metadata CI38485579583 failed one stale playground assertion
requiring a published Mac link for local metadata. Test-only correction c08d9cd
retains explicit published/local renderer cases; focused20checks pass. Independent
review31 (Luna/medium, complete delta and callers) found no issues. No production
selector or release guard changed. Prior measured native review30 remains applicable.

The two authorized releases publish exact sealed bytes without rebuilding:
setup-v0.5.9 targets preparation3c0ed2e24ae4b0f2d7046872f695f8db58d0c00d and
contains only the signed/notarized DMG; v0.5.9 targets reviewed/CI-passed build
f7c733509f547059155f23453cb5c54f20c0adbd and contains the three kit assets.
Separate draft download and anonymous public download checks matched all four
measured sizes/hashes. Metadata promotion copies only these verified public URLs;
old releases and published-kit0.5.8 fallback remain intact. Integration/live-site
verification are pending separately; published assets do not establish that rollout.
Ignored receipt directory: `.verification/release-0.5.9/`, including draft/public
metadata, anonymous bytes, process records and native sidebar screenshot.


## Mac 0.5.9 rollout and arrow-focus follow-up — 2026-10-13

The owner confirmed the three JavaFX app windows appeared. Review32 (Sol/medium)
completed the promoted metadata diff/callers and independently rechecked all four
anonymous public hashes and both exact source tags, with no findings. Exact head
c2fe164 passed CI38487839153; PR41 merged4d5526785b0458f36fe30005bba2742413b73b25.
Production deployment7053217808 succeeded at that merge source. Real0.5.9 publisher
verify-only passed public assets and live landing/Downloads kit bytes; the live
Mac download separately matched its signed/notarized hash. All owned runs stopped.

The owner then reported Down traversing from the coin canvas to Restart. New
JavaFX regression reproduced that actual focus transfer before the fix. SketchApp
now consumes arrow presses while its canvas is focused; Tab and focused native
text-field caret input remain ordinary JavaFX behavior. Smoke reruns after the fix
could not acquire foreground native-window focus (window=false with focus ownerCanvas);
this is recorded as an incomplete local harness result. A bounded activation wait,
virtual-display CI regression and owner fixed-game check are pending. The fixed
source is running only in an owned test project; frozen published9bytes are unchanged.
Kit/extension0.5.10 and core0.1.2 are new local versions, with verified9fallback.

## SimpleApp edge padding and Study follow-up — 2026-10-13

Owner requested space around the Study app and a simple framework helper. New
`padding(double pixels)` inside settings applies ordinary JavaFX root Insets,
with default0 and validation for negative/non-finite values and lifecycle misuse.
Study checkpoints3–7/10study/11study and the Study example use20px; lesson3 introduces
that single line and subsequent Study lessons retain it. API/beginner/style guides
document edge space versus layout gaps. Native harness checks geometry, available
width, replacing a screen and invalid settings; checkpoint checks inspect edge bounds.
Local configuration check, finite JavaFX checkpoints3/7/10study and Study example
passed. Source review/exact-head CI remain pending. Native editor access hit locked
Mac; no visible padding inspection claimed. Logs: `.verification/simple-app-padding/`.
Earlier sealed10candidate remains intact but predates this source change and must
not publish as the updated candidate. Public0.5.9 stays immutable; Mac physical input
check and Windows/student trials remain pending/deferred respectively.

Source review39 (Sol/medium) completed the actual20file diff from upstream7c328667
to598706e without findings; six lesson-project tests passed independently. Complete
CI38494195492 passed exact598706e, including padding geometry/screen replacement,
invalid values/lifecycle, arrow focus and all lesson/website/packaging checks. The
initial briefing base4c was corrected to7c; upstream CODEOWNERS was outside this PR.
New signed Mac10from clean598706e passed actual signatures/payload/staple/Gatekeeper
and Apple Acceptedf469b2bf-5a39-424e-b29e-a0743b0061ea with retained input hash.
Candidate review40/seal and physical Mac checks remain pending. Owned Study source
was updated only after confirming it matched the original test files. PR44 remains
draft for coupling new lesson API instructions with the compatible published kit.

Candidate review40 (Sol/medium) completed without blockers, independently verifying
new actual universal signatures/payload bytes/modes, source equivalence, retained
notary input hash, staple/Gatekeeper and preserved9/superseded10 hashes. Installer
tests7/7passed. New candidate `dist/candidates/mac-0.5.10-4c125da3b3cc/` sealed exact
598706e-built artifacts at preparation4c125da; every SHA256SUMS entry passed. Mac
unlock/physical checks, exact public release bytes, promotion review/CI/merge/live
proof remain. PR44 source is reviewed/CI-passed, but stays draft for coupled rollout.

## Mac walkthrough resumed after owner unlock — 2026-10-13

Native UI reopened only the isolated Study/Game projects, dismissed the optional
lesson-browser prompt and clicked Zero Run App in separate private editor windows.
Study and Game both compiled/started with byte-identical current canonical framework
sources. Study rerun stopped oldPID39412 and started46141; Game started43532.
JavaFX windows are outside the connector's inspectable surfaces; owner visual
padding and arrow-before/after-Restart answer remains pending. No physical pass is
inferred from unlock or process launch. Receipt: `.verification/simple-app-padding/mac-runs.json`.
No student repositories, accounts, public releases or sealed bytes changed.

## Mac0.5.10 public-byte verification — 2026-10-13

Owner confirmed padded Study appearance and coin arrow movement before/after Restart.
Authenticated draft downloads matched all four sealed artifacts before publication.
Public native setup-v0.5.10 targets exact preparation4c125da; kitv0.5.10 targets exact
reviewed build598706e. Exact source tags/asset sets and all four unauthenticated public
sizes/hashes passed. Promoted manifests/README copy actual verified URLs; no source,
signer, notarization or measured bytes changed. Published9fallback/releases stay.
Coupled PR44 metadata review/final CI/merge and Vercel/live proof remain pending.

## Grouped lessons and click-to-copy — 2026-10-14

All thirteen tutorial links are grouped by canonical Greeting app, Study quiz and
Coin game projects without disclosure controls; mobile uses matching optgroups.
Shared code blocks in Tutorials/Docs, readable source and ZeroHub copy exact text
and offer native keyboard Copy/status/error feedback. Selection remains available.
Website typecheck,79 tests and production build passed. Real local browser paste
verified exact single-line/multiline/source snippets (including indentation and
trailing newline), Enter/Space controls and success feedback. Desktop routing and
aria-current, grouped390px selector navigation to lesson10, page width, light/dark
layout checked. Clipboard rejection fallback was inspected, not forced in browser.
Pinned npm ci resolved stale checkout dependencies; no dependency manifest changed.
No kit/framework/extension source or immutable0.5.10 artifacts changed.
Independent review42, exact-head CI and production proof pending. Logs/screenshots:
`.verification/lesson-groups-copy/`. Windows/student pilots remain deferred.

Review42 (requested GPT-6.1 Sol/medium; effective configuration, elapsed and tokens
unknown) completed the14-file diff356ddf4..e56e30d and immediate callers. Accepted
one P2 layout blocker: existing reader/ZeroHub padding could override the Copy
row. One CSS correction strengthens the shared selector; targeted review43 and
a rebuilt browser spacing check follow. No other findings; one initial wave and
one remediation batch. Prior41 reviewer turns remain historical, not new launches.

Targeted review43 (requested GPT-6.1 Sol/medium; effective model/time/tokens unknown)
completed e56e30d..95f65c0 and emitted CSS without findings. Existing initial review
coverage reused; one reviewer launch/two turns, one initial/one targeted wave, one
fix batch. Rebuilt browser geometry confirms Copy above first code line in reading
and clone callers, including320px with no page overflow. Manual drag selection
keeps selected text and leaves clipboard intact.

PR47 merged e7c32a2d6edf09366bedcf6ba3c49b654955d5b1 after exact reviewed95f65c0
passed full CI38577467605 and all GitHub gates. Production deployment7067809561
succeeded from exact merge; Vercel URL zero-d1nevwrz4-stewarts-projects-cc2722c4.vercel.app.
Live zero.codepet.ca/learn shows groups/controls, and genuine native paste matches
its multiline code exactly. Screenshot: `.verification/lesson-groups-copy/live-tutorials.png`.
Owned local servers/test tab closed; primary checkout and immutable artifacts preserved.
This final factual delivery receipt changes no code after review. The owner
authorized publishing it with the other tracked documentation; private logs and
screenshots remain local.


## Optional browser export — local implementation

The work is isolated on `codex/web-export` from base `8caba8b`; no game source,
canonical framework helper, installed Zero, public artifact or account was changed.
See [WEB-EXPORT.md](WEB-EXPORT.md) for supported behavior and commands. Local
receipts live in `.verification/web-export-*`, `.verification/web-adapters/` and
`.verification/web-publish-*`. Native editor UI/auth, actual GitHub Pages hosting,
physical tab focus, Windows and non-Chrome engines still require explicit trials.
Configuration checks pass; full319tests318pass/1skip/0fail, affected66/66 and
final readiness-boundary19/19 pass. Real helper/quiz/drawing builds and18browser
checks plus frozen game/audio smoke pass. Independent review covers corrected
code `c5db993` with no remaining findings; details and limits are in EVIDENCE.

## Browser-first local integration — 2026-10-15

Local implementation, unreleased; no GitHub writes, authentication grants, push,
deployment, installed Zero update or ZeroHub activation. Worktree branch
codex/web-export from cdf30b3; implementation77bf2f9, remediationef98253 and4141f0b.
Three focused GPT6.1Sol/high workers delivered strict original-source attribution,
owned browser Run and deployment of local compiled output. Coordinator integrated
snapshot/provenance contracts and example repairs. Effective configuration/token
attribution unavailable; account weekly83% remaining and healthy342GB free at start
are shared measurements, not task costs. DeepSeek automatic pilot remains paused.

Actual isolated macOS VS Code Run built current Sky Hop with the strict gate;
focused input/animation, actual HTML media progress, pause/reset/mute, restart/Stop/
cancel and source Problems checks passed. Duplicate Problems/verbose sidebar errors
were fixed and rechecked in native UI. Fixture restored exactly; original game,
root checkout and installed Zero preserved. Receipt:
`.verification/browser-run/native-acceptance.{json,md}`. Owned isolated editor host
closed after acceptance. Physical speaker output/Windows/remote tunnels untested.

Freshd88e085 real-game proof binds all27 build inputs to standalone local fixture
commit ab0a20bafee295b2834c1f5d09dd07f12948c44f. Build
142d3bb2-ba59-41c9-a014-ac2ef910723e; profile
44456edc83503915abd7e0ea224181d71d22dbc76575a87f3511bfb700eb163f.
All68files remain byte-identical through deployment pack/extract:8,208,660 appbytes,
7,280,673 transferbytes. Exact ZIP SHA
 db8064185e67541d4f453908dd6d6d292ea6fa6fd2a3da236ca1640f248c28f0.
Actual final Chrome smoke validates this same snapshot before/after:480x680canvas,
Space/click/start,114drawcalls, actual music progress, Ppause/resume,Mmute/unmute,
Rreset, synthetic restoration/blur/pagehide cleanup,0runtime errors. Screenshot
inspected correct ready art. Browser/server/session closed. Evidence:
`.verification/browser-first-final/game-{proof,browser-proof}.json` and
`game-browser-{smoke.log,ready.png}`. Physical sound, real BFcache navigation and
other platforms remain unmeasured. No remote writes; provenance is owner-supplied,
not an unforgeable compilation attestation.

Verification: focused final ZIP13, semantic27positive/originalCSSnegative +var
positive/negative2, adapter+engine23 and configuration checks pass. A full run was
interrupted by actual Mac sleep17:33:05–17:43:55UTC (sysctl kernel timestamps),
expiring two timers; both cases pass unchanged on retry27.4s. The final
uninterrupted root run passes414/415tests with1PowerShell platform skip,
0failures and0cancellations in318.3s. A process-scoped idle-sleep guard ended with
the checks; no permanent power-setting change. Earlier inferredvar failure is
corrected;27source examples
pass and original external-CSS greeting explicitly fails before GWT. Sharing48/48
and website104/104/typecheck/production build pass (production sources unchanged).
All five fresh GWT builds pass;53Chrome checks pass after a test-only selector
correction105877b (native input rather than duplicate textbox wrapper). Source/ZIP
snapshots for all five fixtures revalidate against the current profile. Receipt:
`.verification/browser-first-final/{browser-receipt,fixture-snapshots}.json`.

Review: high-risk initial two-reviewer wave (Astra/high compatibility/architecture,
Sol/high security/publishing) accepted1P1/5P2. Batch1 adds independently pinned
Maven distribution96-file verification, resolved resource type spans, destination
revalidation, immutable ZIP bytes, linear base64 and final abort checking. Targeted
Astra/high closed four findings; batch2 removes generated import shadowing student
ResourceURL and rejects the exact live ZIP destination. Sol/medium targeted review
confirms URL fix but reproduces directory/case aliases still overwriting a newer
live archive. Four launches,1initial/2targeted waves,2fixbatches. Detailed reports,
counts and unknown effective telemetry in `.verification/browser-first/`.

Owner answered "Continue with the fix and review" at pr-review's recurrent-ZIP
checkpoint. Batch3d88e085 canonicalizes destination paths and file identities,
adds directory/case/hardlink regressions, preserves inferredvar semantic checking,
and rejects the unsupported stylesheet API. Final Sol/high targeted review is
clean; independently UI13 and semantic1 pass. Final test-selector correction
received a clean proportional review. Total5launches,
6review turns,1initial/4targeted waves,4fixbatches. Review covers current runtime
code using initial unchanged
coverage plus all four targeted deltas; no extra integration-review gap identified. Last
review completed before17:55:51UTC within the original60min window; effective telemetry and
per-turn tokens unavailable. No further source change is planned.

Preview VSIX352,618bytes/82entries includes72source files matchingd88e085 exactly;
SHA6529165c52ebd31511957157800efc541ad42a831395c2836ea0e9dc91195b42.
No JAR/classes/build output/node_modules included. Local/uninstalled/unpublished;
package receipt `.verification/browser-first-final/package-receipt.json`. Local
integration is accepted at105877b (runtime unchanged from reviewedd88e085);
root/GWT/browser/game/immutable deployment checks pass. Detailed local receipt:
`.verification/browser-first-final/acceptance.json`. Separate live
publication and ZeroHub checker acceptance/activation holds remain in force.


## Installed preview student workflow — 2026-10-15

Runtime c7f7bba fixes GWT output paths in the normal installed macOS cache containing
spaces. The pinned plugin incorrectly quoted absolute paths even though Maven
reported success; final relative output/work/deploy arguments correct the result.
15 focused tests, npm check, a real spaced-project/cache GWT regression and clean
independent Sol/high review pass. Review/session receipt:
`.verification/student-workflow/{review-ledger.json,review-path-fix.md}`. Previous
full414-pass/1-platform-skip and browser/deployment acceptance remains evidence
for unaffected code; those full suites were not repeated for this two-file fix.

Corrected preview0.5.15 is installed into the actual managed Zero profile. The
352835-byte VSIX has SHA256
`0b0c38552e2243d7028029e89505ecd229149c3358407212fe5b9c712135b562`;
all72 installed/current source files match its payload. Original0.5.14 retained
for rollback. Use `.verification/student-workflow/zero-browser-first-preview-fixed.vsix`;
the earlier `.verification/browser-first-final` VSIX is superseded.

Native macOS tests used the installed extension (no development-extension override)
and managed profile in the owned Code QA host; final observed editor release
notes1.142.0. Greeting project creation/ordinary Java edits/download cancel-resume/
Run/input/button/reset/Stop pass. Unsupported Runtime code reports exact Problems
before GWT; restored source clears Problems and reuses output. Export and native
Save ZIP cancellation/success pass. Saved ZIP SHA256
`4b5d3180e1ede91e2d0d28316b56c062f8e038ee6d94410a964b77f3ab08e54d`
exactly matches validated build1472c3fe-ca82-468f-a12c-bdd49b43b938.

Installed Sky Hop compiles and displays ready art; click/Space start, P pause,
R restart and Stop/server shutdown pass. Current snapshot
95dc6665-5860-4674-a5cd-50fcd04a7c7c validates68files/8208661 appbytes/
7009264 ZIPbytes against profile
`e95aef9311ffb292eb2f64807dfe03fa64af47ab21c1eab6863dd6ca59f3b0b6`.
Fixture clone initially omitted untracked zero.json; native Run reported that
correctly, and copying original config into the owned fixture enabled Run.
Physical audio/mute state was not independently measured in this phase.

Existing VS Code GitHub session armorup reached real account/repository/main
preflight and publishing setup review. Five setup files were prepared locally.
Upload Changes reached its final review listing the correct account, repository,
branch and five paths; **Commit & Upload canceled**. No index entries or local
commit were created. Local/remote main remain
c2525affd138cac991e4483ed6a8b7bdee161767. Setup files remain untracked. The external
workspace was restored to simulation and sidebar visibly confirms that mode.
The older remote source has different helper bodies; it was only the setup/review
fixture, not a claimed current strict-profile compilation success.

Full receipts: `.verification/student-workflow/{acceptance.json,install-receipt.json,fixed-package-receipt.json}`.
Owned fixtures remain in `~/Zero Preview Testing`; original game, root checkout
and default user Code window preserved. Actual upload/Pages/release asset/workflow
/deployment/public-link testing, first-time OAuth, Windows/Linux/classroom hardware
and physical sound remain untested. No live publication or agent account grant;
separate ZeroHub checker activation hold persists. Local installed phase accepted;
overall live goal remains incomplete.


## Authorized Sky Hop Pages publication — 2026-10-15

Owner explicitly authorized publishing Sky Hop to the test repository. Live game:
<https://armorup.github.io/zero-sharing-proof/>. Source commit
`b3b6591fb838296d1ff99e4fa53a8dca31ad3303`; successful workflow
<https://github.com/armorup/zero-sharing-proof/actions/runs/38789445991>.

The exact installed-preview-tested build
`95dc6665-5860-4674-a5cd-50fcd04a7c7c` was preserved. Its snapshot was copied into
the owned publishing checkout, changing only absolute manifest location paths;
Java/resources/POM/wrappers, all output bytes and ZIP remain identical. All27
build inputs match uploaded Git blobs exactly. Native Publish reports “Validated
browser build ready”; no local or hosted recompilation occurred. Source hash
`52393d196a66dd9702445d99bdc8cbd8f5c4eebbef673085226642fe83b9c799`
and profile
`e95aef9311ffb292eb2f64807dfe03fa64af47ab21c1eab6863dd6ca59f3b0b6`
remain unchanged and validate after publication.

Independent public HTTP reads compared every68file against the local manifest:
68/68match SHA256 and length,8208661appbytes,0missing/mismatched files. The public
source/run marker matches the uploaded commit and deployment38789445991. The
7280686-byte staged bundle digest
`ad5d02f5047d69552dd501d5de420b2dcc2b824d8d0e530b7b66f17216564691`
matched independent local packing and GitHub's asset digest. Stage and deploy jobs
succeeded; temporary draft release removed; no stage releases remain. Generated
app bytes remain ignored by source Git. Pages artifact retention is one day.

Real installed native Upload initially saved the source commit but failed using
the default repo-only session for its new workflow. Runtime7ea63ee adds canonical
five-file kit recognition and native repo+workflow session selection for ordinary
Upload retries, including clean committed-but-unpushed state after restart.
Same-account/project/live-mode checks and scoped disposal remain enforced;
ordinary projects keep repo-only sessions and simulation exits before new auth,
saves or preparation. Existing stored armorup workflow session was reused; no new
grant, credentials export or alternative credential fallback. Retry uploaded the
original commit; native Publish deployed its exact local build.

18coordinator focused tests,32independent lifecycle tests, npm check/diff check pass.
Two independent GPT6.1Sol/high security +lifecycle reviews ofda8766b→7ea63ee are
complete/clean:2launches,1initial wave,0remediation batches. Game/engine profile
unchanged; prior full local checks reused. Latest local installed preview0.5.15
is `.verification/live-sky-hop/zero-publishing-preview.vsix`,354137bytes,
SHA256`bc0e423f5ea1fee218ebbc1319fd2361b3e39e1f14e5ce8ac083c4d26118e771`;
all73installed/current source files match. Earlier preview packages are historical.
No Zero implementation/distribution release was published.

Actual public Chrome interaction passes ready artwork, click/start, pause and
restart;0captured console warnings/errors. Zero's Copy playable link was verified
by native clipboard paste. Saved Open Published App reverified the site, presented
the normal external-domain dialog, then opened the correct URL. Trusted domains
unchanged; one public game tab left open. Publishing checkout clean, main and
origin/main atb3b6591. Workspace remains live for the explicitly authorized test
site; no automatic repeat publication scheduled.

Receipts `.verification/live-sky-hop/{acceptance.json,public-files.json,source-bound.json,postpublish.json,expected-bundle.json,staged-release.json,run.json,jobs.json,remaining-staging.json,review-ledger.json}`;
`native-publish.log`, `run.log`, `review-security.md`, `review-lifecycle.md` retain
supporting evidence. The first independent verifier expected no trailing newline
in the marker; all68files already matched. Corrected only the ignored verifier
to require the runner's exact newline-terminated marker, reran successfully, and
preserved the original receipt. No app correction was involved.

Windows/Linux/classroom hardware, physical speakers and first-time workflow OAuth
grant remain untested. Separate ZeroHub checker acceptance/activation and broader
Zero release holds persist; this scoped live test milestone is accepted.


## 2026-10-16 native audio investigation

On merged1b63ae6, unchanged audio-playground passed12LinuxARM and12emulated
Linuxx86 runs with Java17/JavaFX21.0.12/PulseAudio and the original15sdeadline.
Three instrumented x86 runs completed both READY and newly created UNKNOWN
player disposal. Isolated probes completed60earlyclosures and60ready-player
loop/pause/play/stop sequences. Original tests/assertions remain unchanged;
no production helper correction or root-cause fix is claimed. Same-source hosted
Linux diagnostic [run38979041632](https://github.com/codepetca/zero/actions/runs/38979041632)
passed all gates, including the audio example. The historical timeout remains
unexplained; no automatic repeats or speculative helper fixes are planned. Physical Windows,
physical speakers and current-candidate live game publication were not tested.
See `.verification/audio-investigation-20261016/evidence.json` and the current
EVIDENCE entry for setup, architecture limits and source-analysis provenance.


## Mac0.5.18 publisher and exact-build acceptance — 2026-10-16

Local release source3836224 aligns bundled policy to public reviewed1b63ae6.
Sol/high independent security/rollout initial review complete;173security and63
compatibility fixture checks passed. P2 rollback-plan gap corrected and independently
closed;3launches/1fixbatch/1targetedwave. Old frozen records remain immutable; keep
compatible reader and disable gates rather than reverting oldbea after web admission.

Five exact prepared template inventories and fixed candidate PRs passed independent
Sol/medium full-batch review,1launch/0fixes; public main refs remain old. Retained
WebFX/Chrome compile-input proof reused after exact hashes. Draft PRs are /pull/1
in codepetca/zero-starter,zero-hello-java,zero-study-session,zero-coin-game and
zero-drawing-pad. Promote with0.5.18, then record actual main SHAs; not yet published.

Fresh Sky Hop trial /Users/stew/Zero Preview Testing/sky-hop-0.5.18-50q8o_aa only
renames retired base types and installs7canonical helpers. Sol/medium source review
clean. Native Zero Commit & push produced907782a; Publish preserved stale guide and
refused overwrite. Maintainer migrated exact generated README/owner hash (no workflow/
runner changes), targeted review clean, committedb69879a477666f64328c4193759d7264c64baf80.
Game review2launches/1fixbatch. Strict WebFX build0293f88e-2b3b-47c2-8dad-545ebca6cfcf
sourceHash041eea1de0a31054b37de369e8e671ebc1f75a8c3521052247fdedc414cf86e4
passed. New383VSIX/kit packaging and extracted Maven passed.

Actual installed preview Run App/Open in browser/Chrome start,pause,resume,restart,
click andStop passed. Publish app confirmed the existing public test destination.
[Pages run38983460841](https://github.com/armorup/zero-sharing-proof/actions/runs/38983460841)
succeeded; all68publicfiles/8208615bytes exactly match local manifest, source/run
marker matchesb69879a and38983460841. Open app renders/plays in actual Chrome.
Temporary draft-release staging list is empty. Copy result visible; fresh native
paste proof inconclusive. No claim of physical audible output or clean browser
console: two Chrome extension listener-channel errors observed, gameplay unaffected.

Native Share project automatically attached that exact verified receipt. Submitted
[issue79](https://github.com/codepetca/zero/issues/79) asarmorup. Fresh queue preflight
confirmed only maintained issues28/29/79 and unchanged sequence15, no pending queue.
[Managed publisher38983652894](https://github.com/codepetca/zero/actions/runs/38983652894)
selected exact1b63ae6, accepted game-r1417021749-sky-hop/0.1.1 and completed ready
registrysequence22. Both admission gates restoredfalse and read back; compatible
source1b63ae6 retained. Generic library execution stayed closed; no candidate Java
executed in publisher. Chrome ZeroHub card/Play target passed. Legacy catalog is
exact3release projection minusweb; enriched catalog retains correctsource/run/url.
Downloaded sourceZIP5399567bytes has32files exactly matching accepted Git blobs.
Old2acceptedrecords and2finalZIPs/3snapshots unchanged; fresh registrybundle+Blob
backup and isolated exact restore passed. Public Pages/ZeroHub are tests, not student
app distribution. Receipts .verification/mac-release-20261016/.

Same383source unsigned universal Mac build/payload passed; Developer ID identity
ACE8EE40F3615C5062CBBD5F085E299E049BAE08/team88FT6QZJP8 signed candidate.
AppleAcceptedcc9b6541-1b5a-4350-95ac-e1e6a6f58db8, stapled DMG4514655bytes
SHA256db08da032b99e8d0e9ed36ff06af2b75f250a81761b1f11995986c4f88e114fa;
signature,payload,staple and Gatekeeper DMG/app verification passed. Local manifest
records0.5.18; published0.5.17fallback unchanged. Fresh signed launcher interaction
blocked by locked Mac; unlock request pending. Final updater seal/source PR and
student-distribution approval remain. Physical Windows/fresh-machine/novice trials
and physical audible output not claimed. No student release or template promotion.


### Final delivery review and public-download fallback correction — 2026-10-16

Sol/high complete3836224..97061db final delivery review initially clean,1launch/0fixes;
independently verified actualkit/DMG/source-equivalence and sourceZIP/registry proofs.
Actual local Chrome GetZero then caught a missing integration boundary: registering
local0.5.18 removed the public0.5.17Mac button despite retained published snapshot.
Root corrected selection to validate/preserve the published native snapshot until
current publication or explicit local preview. Button label and platform-version
help use the same selected manifest; native local download route remains bound to
current installer. Hosted local flag remains disabled. Published-only snapshot validation remains strict; native verifier/update-feed
validation files retain the exact signed-build source bytes. Meaningful tests cover current/local/published/
missing precedence, malformed/newer/local snapshot rejection, hostedflagboundary and
rendered exactMac+Windowsbuttons.17focused/117website tests,typecheck,productionbuild
pass. Actual Chrome home/downloads show both exact0.5.17publicURLs and correctversion,
no localpreview labels. Sourcefix targeted review pending in existing session;
1acceptedfixbatch. DraftPR80 tracks exactsourceCI; original97061browser/Windowschecks
passed while Linux continued. Existing106installedVSIXfiles match383candidate.

Current registrysequence22 and all3sourceZIPs/4catalogsnapshots backed up; Gitbundle
and7final/snapshot objects restored exactly in new isolated directory. Both operator
gates remainfalse. Maclauncher blockedbylockedMac; sign_update timedout through
existingKeychain, no signedfeed/candidate seal created. Unlock requested; do not
bypass Keychain with anothercredential or privatekeypath. Final cleanseal and student
release remain held. Receipts .verification/mac-release-20261016/plan.json and
backup-after-acceptance.json; requested/effectiveusage distinctions retained.


### Final Mac launcher and sealed updater acceptance — 2026-10-17

User unlocked Mac and explicitly requested launcher/updater/remaining checks.
Exact signed/notarized DMG app ran from own read-only mount: Preparing Zero →
Opening Zero → restored isolated CodeQA workspace. Warm second launch went directly
Opening Zero; handoff closed launcher without retry. Native read-only readiness
reported ready1 and allcode/java/kit/profile/redhat/zerochecks1. Installed ~/Zero VSIX
matches sealed bytes; all106installedextensionfiles exact except host__metadata.
Existing /Applications/Zero.app0.5.14 and ~/Applications/Zero.app0.7.0 were preserved;
no Applications/Dock replacement or fresh-machine installation is claimed.

Sky Hop Run/Stop passed after launcher. Existing Study project opened through
Open local project, preserving its saved Explorer preference. Show Sidebar and
Tutorials restored Mainleft/Tutorialsright/bookmarkedlesson4. Open in browser opened
hosted/tutorials/4 in actualChrome with matchinglesson. Study Run/Openbrowser:
answer5→Tryagain,answer4→Correct,Stop→Appstopped passed. Trial code/history unchanged;
no newOAuthgrant/account/Gitpublication in this repeat. Nativeclipboardpaste and
physicalaudibleoutput remain unverified; school/novice/Windows trials deferred.

ExistingKeychain updater signing succeeded. InitialMacseal resourcebusy due the
owned GUItest mount; detached only that mount after launcher quit, then succeeded
without source/artifact change. Immutablecandidate dist/candidates/mac-0.5.18-
1e9ac6d93ca6 built3836224/prepared1e9ac6d contains13checksumverifiedfiles, signed
DMG4514655bytes/db08da032b99e8d0e9ed36ff06af2b75f250a81761b1f11995986c4f88e114fa,
updaterbuild18 and signedfeed1178bytes/f249c5be2cfac3e4bbe36318e9d4afc79ebfad086421e44807aaadac5d20507e.
Actualkit/Maven/license/payload/signature/staple/Gatekeeper/source-equivalence checks
passed. Independent Sol/high artifact integration verified all13actualfiles, exactset,
Nodecrypto Ed25519DMG/feed signatures and update ordering17→18; no blockers/findings.
Final delivery ledger4launches/2fixbatches/1integrationwave; no reset of prior budgets.

PR80 exact1e9head is draft/mergeable and allchecksSUCCESS: Linux38984962492,
browser38984962513,Windows38984962486,Vercelpreview/comment. Bothrelease/tag slots
v0.5.18/setup-v0.5.18 absent; all5templatePRfixedheads/bases unchanged/open/draft.
Publicdownloads/feed remain0.5.17; bothgameadmissiongatesfalse; genericlibrarygate
closed. No studentrelease or defaulttemplatepromotion. Finalowner approval remains
for coordinated publication/integration, exactpublicassetverification, metadata/feed
promotion, templateactualmainSHA snapshots and deliberategameadmissionactivation.
Receipts .verification/mac-release-20261016/launcher-acceptance-20261017.json,
launcher-installed-parity-20261017.json,promotion-preflight-20261017.json,
final-delivery-review.md and plan.json. This final tracked change is receipt/status
only; native/runtime/package source and sealed bytes remain unchanged.


## 2026-10-17 — Approved Mac preview promotion

The owner explicitly approved publishing the prepared Mac preview and verifying
downloads, updater, templates and ZeroHub Play live. PR #80 merged as
8aec173119bf9d24f44307933ca876ac615d8788 after final c1b5123 passed all five checks.
Native public preview release setup-v0.5.18 (release 415802237) targets candidate
preparation 1e9ac6d and contains exactly one DMG. Separate draft download and anonymous
public download both match the tested 4,514,655-byte sealed artifact, SHA256
db08da032b99e8d0e9ed36ff06af2b75f250a81761b1f11995986c4f88e114fa. No rebuild or asset
overwrite occurred; kit v0.5.18 remains local and published Windows manual kit 0.5.17
retains its existing URLs. The unchanged signed appcast is promoted with build 18.

All five template PR #1s merged at actual heads b5dad6d/85c3fa5/ae65349/29f0bbe/595065a.
Independent Sol/medium anonymous verification matched public identities/settings,
main refs, all reviewed Git paths/modes/blobs, all 109 archive file hashes/sizes,
Main.java and executable mvnw. Retained exact WebFX/Chrome evidence reused.
Both game-only admission gates enabled under this approval, retaining policy
1b63ae6 and closed generic library execution. Reconciliation 39034386434 succeeded.
Fresh preflight matched sequence 22 and all seven immutable objects; only three
already-accepted maintainer issues were open. No library rejection was retried.

Local metadata checks passed: npm run check; updater tests; installer metadata tests;
website typecheck, all 117 website tests and production build. This metadata change
uses only the actual public URL, sealed feed, actual merged template pins and truthful
sharing availability copy. Its independent review, GitHub CI/merge and final live
acceptance are retained in .verification/mac-release-20261016/plan.json and linked
rollout receipts: native-public-download-receipt.json, templates-promoted-20261017.json,
live-template-verification.md, game-admission-rollout-preflight.json,
game-admission-reconciliation.json and publication metadata review/live receipts.
Physical Windows, fresh-machine/new-account OAuth, school/novice and physical audible
output remain unverified; the latest native clipboard paste was inconclusive.

## ZeroHub latest-only cards and screenshots — 2026-10-17

Local implementation123dc2d: root592pass/3platform skips at77a5d9c, website119
tests/typecheck/production build, sharing50tests, final native/PNG/diagnostic35
tests. Focused final adapters cover screenshot rejection before writes, accepted
legacy replay/restore and successful packaging. Independent full+targeted review
clean. Browser: latest-only catalog, preserved exact links, search, light/dark,
320px no overflow and mocked preview/library disclosure layouts. See EVIDENCE.md
and website/design-qa.md. Native dialogs/physicalWindows and new policy deployment
remain untested/unpublished; no public registry change.

ZeroHub navigation follow-up063f8e7: website119tests, typecheck/build, check and
independent11file review pass. Browser verifies Projects default, two catalog links,
separate sharing action,320px dark reflow, legacy example redirects/namedDrawing
and unqualified exact library selection. Still local; no publication.

Docs sidebar07bd442: website119tests/typecheck/build pass; independent review
clean. Browser confirms alphabetized categories, Advanced anchor/expansion and
circle search Enter/focus. No source/deployment or public content changes.

Drawing Pad/retirement2de2339: website120tests/type/build/check and independent
full+targeted review pass. Unchanged verified Codepetca Drawing source browser
build, click paint/right clear, square screenshot pass. Real website checks cover
maintained search/outage and exact/library isolation, oldURL redirects, ZIP404,
320px dark reflow. No public Pages/Play, registry admission or deployment claim.

## ZeroHub publication follow-through — 2026-10-17

Owner authorized source/site publication and Drawing Pad hosting. Drawing repo
PR #2 merged at7e84f9b68d9444c976adb7c2b13eea3c4406fdf4; actual Pages
run39071731666 succeeded at https://codepetca.github.io/zero-drawing-pad/.
All59 public files/2161473bytes match local hashes; source marker matches SHA/run.
Public browser click paints dark blue and secondary click clears white. Five exact
Zero deployment-kit files added; original21 files and14 build inputs unchanged.
Two independent Sol/high kit reviews clean; temporary staging draft deleted.

Websitea4507e9 links that verified deployment with commit-bound receipt validation;
website120tests/typecheck/build pass. Publisher7154b31 preserves exact released
1b63 game requests while applying squarePNG checks to all unaccepted games.
Full sharing53/53 pass; accepted delivery-pending recovery preserves ZIP hashes.
Two independent Sol/high consequential reviews cover policy, evidence and recovery;
no native release, policy rewrite or generic library execution added.

Source PR #88 is draft pending final checks/merge and live site acceptance.
Fresh backup: registry526a8a5f0a580a9fd7aac5d5a8064005baf9cedc/seq131,
133commits,6accepted readygames,0pending;13objects/7098152bytes verified and
locally restored in isolation. Both operator gates remain enabled on old1b63 pin
until the controlled promotion. This is local recovery evidence, not a new
provider-write drill. Full publication receipts remain ignored under
.verification/zerohub-simplify/{drawing-pad/deployment,publisher-cutover}.
Effective model/tokens unknown; no conflicts,0compatibilityfixbatches. DeepSeek
pause honored. Native older optional screenshot wording and physical Windows
remain outside this publication; website instructions explain Preview image.

## Shared GitHub App source — 2026-10-18

Codehead1548a0e: extension598tests,597passed,0failed,1existing skip; website148
tests, typecheck, final production build and root configuration/syntax/command/
link checks passed. Independent security/correctness and compatibility reviews,
one batched remediation, targeted and cumulative integration reviews report no
unresolved source blockers. See [evidence](EVIDENCE.md) and [identity plan](ZERO-IDENTITY-PLAN.md).

App configuration is unconfigured and source is unpushed. Live registration,
consent/installation, creation/private clone/upload, refresh/revocation, Pages
and stars remain unverified. Mac native UI was blocked by the locked computer;
physical Windows and Safari remain untested. No new credentials or publication.

Registration acceptance continuation: public Codepet Zero registration and exact
permission binding verified against the real GitHub API. Approved selected-only
installation completed on one private test repository without a private key.
Registered configuration suite:598extension tests (597pass, one existing skip),
148website tests and root checks pass. Public App IDs are pinned; user authorization
and real clone/upload/refresh remain pending. Website secrets/production activation
and a native release have not occurred.

## Browser tab branding — 2026-10-20

Local source bbeb9c8:157 website tests, typecheck/build and whitespace pass.
Final root-link fix build/TypeScript passes. IAB verified lowercase home title,
transparent palette-matched assets, both toggles, saved reload and client navigation
with page theme opposite OS. Sharp confirms transparent corners in both variants.
Independent Luna/medium initial+targeted review accepted one corrected lifecycle
finding. No publication or physical Chrome/Safari/other-OS tab-rendering claim.
See EVIDENCE.md and ignored `.verification/tab-branding/`.

## Uniform website tab title — 2026-10-20

157website tests/build/TypeScript and whitespace pass.39successful page URLs
render exactly one lowercase zero title; Chrome Tutorials verified. Regular
site pages use one shared title template;41public URL cases including404each
have exactly one zero title. Custom fallback UI compiles. Logs .verification/uniform-tab-title/.

## Mac0.5.48 installed acceptance — 2026-10-24

See [the candidate acceptance record](MAC-CANDIDATE-0.5.48.md) for exact source,
artifact hash, independent reviews and Mac UI checks. Candidate signing/sealing,
manual47→48upgrade, clean-folder setup, browser sign-in, native compiler recovery
and fresh WebFX preview pass. Two early Run stops remain an unresolved QA
observation; no student-rollout approval or production update-delivery claim.
Publishing remains held.

## Local branch / explicit Sync acceptance — 2026-10-25

Reviewed local implementation41837be7, base3bab71a0: root1236pass/3existing skips
at pre-remediation a90be934; isolated session-guard remediation39UI/upload tests
and root checks pass. Workflow22, tracking25 and broader UI/onboarding96tests pass.
Two initial full-diff reviewers and one targeted reviewer resolved oneP2; no
remaining source blockers. All3tutorial template readiness checks remain valid.
See [evidence](EVIDENCE.md#local-branches-and-explicit-github-sync--2026-10-25).

Actual Mac existing-session guarded-transport pilot passes Sync, local New branch,
Zero-only edit, native UI-ready/Stop, Commit & push, Merge, local branch cleanup,
SCM tracking and persistent Zero return. Disposable repository final main is
`e37d39dfda0c59ea49a1ca87066551680d246483`. Single local branch sample599ms versus
prior13815ms; merge6007ms versus19778ms. Original my-greeting restored unchanged.
No publishing/releases or new source PR/CI. School network, fresh Mac, physical
Windows/minimum host and successful real native-auth transfer remain separate.

## Git recovery source / incomplete native matrix — 2026-10-26

Code645504c:1277root tests pass,3existing skips;55focused UI/auth/gallery tests and
root configuration/syntax/command/link checks pass. Independent initial and
targeted reviews report no remaining source blockers after two correction batches.
All30non-PR scenarios have actual disposable-Git backend evidence (29passes; busy
partial supplemented by actual Mac verification). Service faults are injected.
Native Mac:12passes,1partial,17pending because host locked. Four PR-only cases
remain deferred. This is no release/publishing or full live-GitHub acceptance.
See [the scenario-by-scenario record](GIT-RECOVERY-ACCEPTANCE.md) before continuing.

## Git recovery native matrix complete — 2026-10-26

Owner unlocked Mac and authorized remaining interface tests, with PR integration,
publishing and releases separate. Actual Mac CUA completed the remaining17rows
and interrupted-confirmation row: all30non-PR functional scenarios exercised.
Signed-out/no-origin Run and local commits/branches work; dirty branch guidance
and initial account-change wording have nonblocking UX observations. Exact prior
upload confirmation remained available after a newer native local commit, with
no repeat push or local work loss. Compiler failure/correction and rejected-merge
Update/Run/retry passed through real controls.

Separate live GitHub happy path on existing disposable armorup/zero-git-flow-pilot-20261025
passed Update, local branch, Mac edit, native App UI ready/Stop, Commit & push,
Merge and local feature cleanup. Local/remote main and retained remote feature
pilot-recovery-20261026 confirm ba318d05203466744f0366a37bb7bc89735a975a.
Original my-greeting reopened unchanged at clean main2909872c. Source645504c is
unchanged; root1277pass/3skip and completed independent review remain applicable.
No source push/PR/CI, publication or release. Service-failure injections are not
live provider-failure proof; four PR states and physical/fresh-Mac/school-network
limits remain separate. Full matrix: [Git recovery acceptance](GIT-RECOVERY-ACCEPTANCE.md).
Resumed evidence lives under ignored .verification/git-recovery-flow/.

## Git recovery wording follow-up — 2026-10-26

Owner authorized the two wording fixes after the completed Mac matrix. Code
`c74d406d`, base `b8a6031f`, changes only clean-work guidance and shared changed-upload
copy plus existing test assertions. Initial/dirty/missing-main messages now explain
local Source Control commits without requiring a push; upload recovery names a
changed project or GitHub sign-in and retains Check GitHub status. Guards,
authentication boundaries, Git operations and recovery actions are unchanged.

Focused workflow/panel/UI suite passes 27/27; npm run check and diff checks pass.
Actual Mac controls confirmed dirty signed-out/no-origin guidance and account-change
recovery with exact local/remote preservation. Original my-greeting and live pilot
remain clean at their recorded heads; original Zero Dev reloaded. One ignored QA
fixture-preparation failure followed the previous live pilot greeting edit; pinning
the seed to its original e37d39df commit fixed test setup, then Mac smoke passed.

One fresh independent GPT-6 Luna/medium review covered the complete four-file
`b8a6031f..c74d406d` delta and immediate recovery semantics; clean, no findings.
One launch/one initial wave, zero corrective batches. Effective model, reviewer
elapsed time and tokens unavailable. Existing reviewed recovery coverage remains
valid beneath the copy-only delta. Ignored wording-tests.log, wording-check.log,
wording-native.ndjson and wording-review.json contain scoped receipts. No source
push/PR/CI, PR integration, publishing or release; native Git auth stays OFF.


## Function payload reduction — 2026-10-27

Separated release/feed metadata from learner content and trimmed five route traces.
Current-main local trace union is about41% smaller; metadata/feed bytes and learner
content match the pre-change baseline. Existing website tests/typecheck/build and
traced-only runtime checks pass. CI runs the bundle audits after building. Production
ZeroJams stays unconditionally hidden; pilot work is excluded from this publication.
Hosted savings require the publication PR's Linux deployment/resource comparison;
see [website plan](WEBSITE-PLAN.md#function-bundle-reduction--2026-10-27).

## ZeroJams small pilot — 2026-11-05

The owner authorized a ten-participant production pilot and waived the
30-person Neon load test; classroom capacity remains unproven. Independent
security and integration reviews covered the Neon authority, owner-only
approval, atomic admission, cross-gallery holds, preview denial and rollback
boundary. A disposable PostgreSQL 18 fixture exercised the runtime identity
query and adversarial role changes; a local synthetic run completed 30 joins
and 30 submissions. A restricted Vercel runtime connected to the production
Neon registry and verified the empty seed. These checks do not constitute an
authenticated real jam or gallery-reveal acceptance.

The source and website suites, production build, bundle audit and traced
runtime checks must pass for the release commit. Production Hub visibility
depends on the Neon authority even when the pilot is disabled; previews deny
visibility-dependent Hub paths. Preserve this authority during rollback, and
do not route held projects through older deployments that omit those checks.

## Zero Dev live student flow — 2026-11-09

Local worktree `codex/simple-branch-sync` at `3246f9a85` plus the working
diff. The default launcher opens the source extension on the live Start Page
and watches extension assets. `dev:sample` retains the simulated Coin Game.
Dev and the VSIX share generated extension assets. Dev profile state remains
separate and its setup project path cannot fall back to the installed starter.
The independent Terra medium reviewer found the installed-starter fallback.
The correction passed targeted re-review. Effective model and usage were not
available.

Mac VS Code 1.145.2 activated `zero.zero` and showed Zero Start Page from the
live Dev profile. Its extension host received the managed Java, bundled Node,
and checkout kit markers, and dropped injected Git and JVM overrides. The
preview returned HTTP 200. `test:dev` passed 10 checks and related Start Page,
runtime, kit, release and CI tests passed 133 with one Windows-only skip.
`npm run check`, local packaging and `npm run verify:kit` passed. Authenticated
GitHub actions, interactive Java and browser runs in this profile, and
Windows/Linux editor launches remain untested for this change.

## Live GitHub branch creation and signed-out feedback — 2026-11-09

In the live Mac Zero Dev profile, the owner created `sync-proof-20261109` and
committed `d9434b3c47ed765c9d8c3c327aeb5a75111a0cea` in the private test project.
Sync stayed disabled while signed out. After sign-in, the owner clicked Sync.
Zero reported confirmation, and an independent GitHub ref read returned the
same commit on the previously absent branch.

Current source on `codex/simple-branch-sync` at `3246f9a85` plus the working
diff keeps the local commit confirmation and sign-in instruction together in
one sidebar status. Independent Terra medium review found no blockers in this
delta. The focused signed-out regression and `npm run check` passed. The
branch status suite passed eight tests. After updating two Git mocks for the
local branch dropdown, the commit and Sync suites passed 233 tests with 11 skips.

## Sync arrow refresh — 2026-11-09

The sidebar keeps a fresh comparison visible during remote rechecks. A verified
local commit advances the displayed outgoing count when the last comparison had
no incoming commits. When sidebar Sync verifies that local and remote heads
match, both arrows show zero. An earlier in-flight check cannot overwrite that
result. A new branch with no matching GitHub ref still has an unknown outgoing
count.

Independent Terra medium review of the count and check ordering changes found
no blockers. The branch status, commit and Sync UI suites passed 248 tests with
11 skips. The local Git integration suite passed 21 tests, including the count
after a fast-forward. `npm run check` and `git diff --check` passed. This delta has
not been retested in the interactive GitHub window.

## Plain Sync label before counts are available — 2026-11-09

The sidebar renders plain Sync when either branch count is unknown and shows
both arrows when it has both counts, including zero. Focused UI checks verified
plain Sync on a new local branch, the transition after confirmation, and plain
Sync while the remote comparison is incomplete. The design playground tests
passed. Independent Terra medium review found no blockers. Native GitHub UI
was not exercised for this label change.

## Sync availability when counts are zero — 2026-11-09

In the live GitHub test project, the saved edit on `temp1` initially remained
outside Git history. The next local Commit created `83d7de2`. A GitHub ref read
showed one outgoing and zero incoming commits before Sync, and the same exact
commit on both sides afterward.

Current source disables the sidebar Sync button while a recent comparison
confirms matching commits and the branch has no pending sync reminder. An empty
Commit message uses the existing sidebar validation feedback. Focused tests
verified re-enabling Sync after Commit and disabling it after confirmation.
Independent Terra medium review found no blockers.
The focused UI and playground suites passed 254 tests with 11 skips.
`npm run check` and `git diff --check` passed. The Mac Zero Dev window reopened
on `temp1` with the new source.

## Clean branch switch speed — 2026-11-09

A clean sidebar switch reuses its first reviewed plan and refreshes native
Source Control after the confirmed checkout without waiting on it. The guarded
checkout still rechecks the plan and rejects newly introduced worktree edits.
Switching with edits retains the existing review and save flow.

In an isolated local clone of the GitHub test project, two runs each of the
old three-preparation and new one-preparation paths took about 10.2 and 5.4
seconds respectively at the median. The measured preparation and checkout
portion went from 286 to 184 Git commands. This measurement excludes the VS
Code window and Source Control refresh.

The sidebar workflow test and 11 focused Git tests passed. `npm run check`
and `git diff --check` passed. Independent Terra medium review found no
blockers. Mac Zero Dev reopened on the clean test copy with `main` and
`temp1` available for the owner's interactive test.

## Open new files from Files — 2026-11-09

An ordinary untracked file now opens in the editor from the Files tree. The
real Git regression exercises a new text file in java and preserves the Source
Control handoff after staging it. The same test covers the native diff for a
modified tracked file. The focused regression passed with network access
denied on Mac. Independent Terra medium review found no blockers. Native
dragging and dropping in VS Code was not exercised.
The Files, project model and file creation suites passed 56 tests with network
access denied. `npm run check` and `git diff --check` passed.

## Move files from Files — 2026-11-09

Drag an ordinary project file onto a folder in Files to move it through the
native workspace edit. The fixture exercises moving a text file into an absent
resources folder, preserving both files on a name collision, and rejecting a
drop after the tree refreshes. The Files, rename, authoring and project model
suites passed 65 tests with network access denied on Mac. `npm run check` and
`git diff --check` passed. Independent Terra medium review found no blockers.
The native mouse gesture in Zero Dev was not exercised.

## Commit and local switch latency — 2026-11-09

Clean sidebar switches use a final worktree and ref check under the local
operation lock, followed by the existing post-checkout validation. Switch Git
commands disable transports. Commit and Switch refresh Files and publish the
local Git state before the optional Source Control refresh. GitHub status
checks run separately. Commit overlaps independent Git metadata reads and
reuses the verified Git directory during inspection.

In a disposable local clone with network access denied, two runs per version
cut the median clean preparation and checkout time from 8.1 to 4.0 seconds
and reduced Git calls from 184 to 90. The measured local commit phase went
from 5.1 to 4.2 seconds at the median. These timings exclude VS Code
rendering and were recorded while focused checks ran on the same Mac.

The final UI suites passed 237 tests with 12 skips. The focused real Git
switch cases passed 10 tests with network access denied, including late editor
and worktree changes. The Commit UI test holds Source Control open and checks
that Files refreshes and Sync stays disabled until the new local status is
ready. Independent Sol high review found no blockers after the status gating
fix. The broader Git run passed 77 tests with one skip and failed only an
outdated Sync button expectation in the main and feature cases. The test now
checks that uncommitted edits leave Sync disabled after matching commits are
confirmed. All three checks passed on the targeted rerun.
`npm run check` and `git diff --check` passed. Native Zero Dev click timing was
not measured.

## Concurrent local Git reads — 2026-11-09

Independent Git metadata and attribute inventory reads overlap, with the
worktree filter check still immediately before status. The sidebar loads its
independent local status reads together and publishes after they finish.

Three clean switches per version in a disposable clone on this Mac used
Apple Git. The network-denied preparation and locked checkout median fell
from 2.34 to 1.74 seconds with 107 Git calls in both versions. In an isolated
VS Code profile, the actual sidebar command through local status publication
went from a 3.13 to a 2.39 second median. The final editor runs ranged from
2.35 to 2.75 seconds. The test checked the exact new HEAD and clean working
tree on every switch. It invoked the command directly, without a mouse click.

Independent Sol high review found no blockers after retaining the filter
check order. The late filter regression verifies that a filter introduced
during an origin read is rejected before status can run. All 12 focused
branch cases passed after the final ordering change. The external-branch,
pinned-commit and sidebar suites passed 74 tests with one skip during the
follow-up. `npm run check` and `git diff --check` passed.

## Files refresh while editing — 2026-11-09

Files keeps its existing tree while an editor is dirty. It refreshes the file
row when its badge changes and reconciles save and index notifications against
Git status. Ordinary additions under java and resources refresh the nearest
displayed folder. Project metadata and structural changes can rebuild the tree.

An isolated Mac VS Code run applied six editor changes, saved Main.java and
added a text file. The instrumented tree emitted one Main.java row update and
one java folder update. VS Code requested the folder children and showed the
new entry. No root refresh was emitted in that interval. The Files, authoring,
rename and model suites passed 66 tests with network access denied. Independent
Terra medium review found no actionable findings. `npm run check` and
`git diff --check` passed.

## Commit controls during autosave — 2026-11-09

Typing leaves the draft field available and does not trigger Commit status
checks. A routine disk check keeps the last confirmed state. The save reminder
appears only if a Commit attempt encounters unsaved edits.

In an isolated Mac VS Code profile, the native autosave test typed in two
batches and reverted the file. The draft field stayed editable. The Commit
button enabled after the first saved change, stayed enabled through the next
batch and save, and disabled after the revert was saved. No passive save
reminder appeared. The focused UI suites passed 243 tests with 12 skips,
including the unsaved Commit guard. Independent Terra medium review found
no blockers. `npm run check` and `git diff --check` passed.

## History for the current branch — 2026-11-09

The History button names the branch. The tab and its pages use that branch's
first-parent history at the time it opens, including shared starting commits
and one entry per merge. Real Git fixtures verified divergent branch histories
and a fresh clone, including that a main-only merge is hidden from a branch
that does not contain it. All 20 history tests passed with network access
denied. The sidebar workflow passed on its standalone rerun. Independent
Terra medium review found no blockers. `npm run check` and
`git diff --check` passed.

## Student Git workflow PR — 2026-11-09

PR #299 reviewed the cumulative sidebar, Files, Git, and Zero Dev changes from
base `3246f9a85` through `30dfbdd47`. The initial high-risk wave used Sol/high
for Git safety (pr_git_review, three accepted findings) and Terra/high for
compatibility and packaging (pr_compat_review, no findings). Both completed
their assigned scope. The first CI run found 13 stale fixtures.

One correction batch uses branch-only Git switching, checks editor and session
authority at mutation dispatch, and guards Sync status reads against Git filters
and fsmonitor. Disposable Git tests cover disappearing branch names, incoming
authority changes, and clean filter suppression. The batch also updates the
Files and Commit fixtures and the starter’s branch deletion instructions. The
PR records the corrected head, targeted review and final CI results.


## Audit remediation — 2026-11-17

[Plan, review and complete results](FULL-AUDIT-2026-11-17.md#remediation-execution-plan)
cover eleven locally implemented fixes, preserving the initial dirty checkout.
Independent fixed-delta Sol/high and Terra/high reviews plus one targeted Sol/high
correction review are complete; three launches and one fix batch. Effective model
and token telemetry are unknown.

The full candidate-v1 suite passed 2,462, skipped 154 and failed two published
scaffold assertions. The preserved baseline passes the 22 tutorial tests. New
project-owned builder bytes require all four tutorial templates to be republished
and their actual commit/tree/digest records refreshed under separate owner
approval; expected hashes were not changed to bypass this gate. Four local drafts
pass exact source inventory checks. Packaging/release remains blocked.

The integrated four-file reviewed correction passes 106 tests with one
case-sensitive-filesystem skip. Final configuration/syntax/contracts/documentation
checks and diff whitespace pass. Website tests pass 828 with three skips;
typecheck, Next.js 16.4.6 production build, runtime/bundle checks and online
production audit pass. Zero Dev smoke passes. Fresh reviewed native receipts
validate against current source for all 194 declarations; the qualified/inherited
zero-ui fixture passes pinned WebFX/GWT plus actual Chrome, with 37 browser
declarations covered. Full browser coverage is not claimed. Production Home,
Tutorials, Docs and ZeroHub pass measured 320 CSS-pixel reflow; API overload search,
keyboard deep links and Account Escape/focus checks pass.

Full-suite repetition after the bounded correction was not performed; affected
unit tests and fresh native/browser proof were used. Physical Windows, actual
VS Code host, authenticated hosted recovery, Postgres concurrency, case-sensitive
filesystem, other browser engines, zoom, assistive technology and novice
acceptance remain unverified. No source publication, release or account change
was performed. Detailed ignored receipts are under
`.verification/audit-remediation-2026-11-17/`.


## Tutorial publication gates cleared — 2026-11-18

Owner-authorized template PRs Greeting9, Study9, Game9 and Pet8 merged. Their
[canonical records](../teaching/tutorial-templates.json) now identify the actual
public fixed commits, Git trees and scaffold digests. The coordinator and an
independent reviewer each fetched anonymous repository metadata and archives;
all 97 files and executable modes per archive matched the reviewed candidate
and current generator. Readiness gates were preserved; no local-only digest
was stamped as publication proof.

Validation: 55 builder tests, 39 tutorial/generator tests and 71 editor/kit tests
passed, with no failures or skips. `npm run check:tutorial-templates` passes four.
An actual isolated VSIX was built and its tutorial bundle passes
`checkPackagedTutorialTemplates`, the same gate called by `verify:kit`.
The two original full-suite publication failures pass in the affected suite;
the whole full suite was not rerun after these record/inventory-only updates.

Two initial frozen-diff reviews (Sol/high source safety and Terra/high
compatibility) and one final Terra/high records/public-provenance review passed
with no actionable findings. Three launches, zero fix batches; effective model,
per-turn token and precise attributable elapsed telemetry are unknown. Source
patches are identical across the four repos and no source changed after review.
Detailed receipts are ignored under `.verification/tutorial-publication-2026-11-18/`;
the [execution tracker](FULL-AUDIT-2026-11-17.md#authorized-tutorial-publication--2026-11-18)
links PRs and preserves the original failures as historical evidence.

These gates establish current tutorial-source publication and packaged payload
parity. Native editor, physical Windows, authenticated hosted, other-engine,
zoom/assistive-technology and novice acceptance remain scoped to earlier evidence.
No new Zero kit/installer or website release was performed; the local Zero
publication-record edits were not pushed.


## Cloud failure remediation and exact local integration — 2026-11-18

The [cloud receipt](FULL-AUDIT-2026-11-17.md#cloud-validation-and-remediation--2026-11-18)
records source import proof, the one product correction, environment diagnoses,
review and final check results. The elapsed-deadline correction in
`website/lib/jam-pages-binding.mjs` preserves caller cancellation precedence and
source authorization. A deterministic regression and independent fixed-delta
review pass. The coordinator imported the reviewed production/test patch only
after matching before hashes, then matched both final hashes to the tested cloud
candidate. Local related tests pass 42/42, with no skips; the publication gate
passes all four templates. Other source and preexisting owner changes are preserved.

Final cloud: 2,458 root tests passed/163 skipped, 828 website tests passed/4
skipped, zero failures. Website typecheck/build/bundle/runtime checks pass. Seven
native and ten pinned WebFX fixtures pass; actual Chrome main/mobile checks pass
136 assertions each. Combined source-current evidence covers 388/388 targets with
zero gaps and was independently rechecked. Publication and actual VSIX tutorial
payload gates pass four templates; website 16-layout and interaction checks pass.

The initial process/native/compiler/probe issues were resolved in task-local
runtime setup or external probes without changing source assertions or compatibility
contracts. Local exact-byte integration reuses the cloud full-suite proof; a second
complete local run was not performed. Actual physical installations/devices, VS Code
hosting, authenticated hosted recovery, Postgres concurrency, other browser engines,
zoom/assistive technology and novice acceptance remain unverified. No new push,
merge, deployment, release, account/access or saved Default configuration change.


## Scoped audit PR integration — 2026-11-18

Owner authorized commit, PR, CI and merge of the reviewed changes while preserving
unrelated work. Integration uses a separate `codex/zero-audit-remediation` checkout
at main `8192a7ab7208346d9dbce6746b231fb499b1a48e`. The saved pre-remediation
baseline defines the reviewed hunk boundary; 55 files include the original audit
report/receipt and preserved latest-main release-state archive. Original checkout
file hashes, staging and working status were verified unchanged before commit.

Latest-main Git/publishing changes were retained. The Start Page outcome boundary
keeps the Get Git recovery action, with an actual-registration regression. Selected
project saves apply to fresh publishing, while saved-dispatch/recheck/resume flows
preserve current dirty buffers and the final source-open guard. One bounded
Sol/high worker integrated the publishing pair; a Terra/high read-only scope
check identified shared-file and original-audit receipt boundaries. No unrelated
owner hunk or release record was copied from the dirty checkout.

Pre-review checks passed: 72 onboarding/Start Page, 83 builder/evidence and 67
website-focused tests; the publishing worker passed 92 with one filesystem skip.
Website typecheck, all four template publication gates and configuration/syntax/
command/documentation checks pass. Historical cloud suites remain scoped to their
recorded candidate; GitHub CI must validate this new integrated head before merge.
Independent fixed-diff review and CI state are recorded with the PR. No installer,
kit, website or service release is authorized by source-merge authority.


## PR380 review and local candidate correction — 2026-11-18

[PR380](https://github.com/codepetca/zero/pull/380) integrates the scoped audit
changes onto main `8192a7ab7`. Independent Sol/high correctness and Terra/high
compatibility reviews covered head `44a4b401b` with no actionable findings. The
cloud production build of that exact head passed 16 Chrome layouts (Home,
Tutorials, Docs and Hub; light/dark; 320/1280px), distinct setImage overload
labels, keyboard destination focus, Account Escape/focus return and navigation.
Nineteen screenshots were captured; no page errors or horizontal overflow. Hub
discovery exercised the local 503 retry state, not authenticated hosted success.

Initial Windows CI compared changed builder source against immutable published
0.5.79 assets and correctly failed kit parity. Following RELEASING, the source
candidate now uses local/unpublished kit and extension 0.5.80, with the new tag
and VSIX filename and cleared public URLs, sizes and hashes. Core remains 0.3.0.
The exact previously published 0.5.79 kit manifest is retained in published-kit.json
so local-candidate fallback preserves current public downloads and Portable parity.
The installer and Portable publication records and README download remain unchanged. Getting Started and starter README use
version-independent VSIX instructions already. This correction builds source
candidates; it does not publish a kit, installer or website.

The PR records final targeted review, check runs and merge state. Initial browser
compatibility CI passed. Prior cloud full-suite results retain their original
source scope. Current source integration, package parity, release contracts and
publication gates are checked separately. The original checkout remains untouched;
all commits and generated outputs belong to the isolated PR worktree.


## Full0.5.80 release — 2026-11-18

The [release ledger](RELEASE-LEDGER.md#zero-0580--2026-11-18) records the exact
source, manual preparation44339762972, starterPR6, kitPR382, native notarization,
artifact measurements, independent reviews and acceptance limits. [PR383](https://github.com/codepetca/zero/pull/383)
promotes the independently verified native/feed/Portable records and current
starter/public-kit fallback. Only the fallback fixture's exact immutable values
change; no production implementation or key changes. The signed appcast is copied
byte for byte from the sealed candidate.868 local website tests pass with3 skips;
typecheck, production build and11 focused published-download tests pass.

The kit, native and small Portable public downloads match their measured bytes. Complete Portable draft downloads are checked against all five sealed files. Final acceptance on the promotion PR additionally requires all five anonymous downloads, the exact-ZIP Windows cold/warm trial and live download/feed read-back.

The PR is authoritative for its final head, CI, hosted Windows cold/warm trial and
merge. Source-only checks do not establish physical school-device acceptance,
interactive Sparkle upgrade, authenticated student publication or Store delivery.
Original owner checkout files/staging remain preserved. Bulky evidence remains
ignored under `.verification/release-080/`.

## Browser tools update — 2026-11-18

Explicit browser export/publish can now confirm a `.zero-build`-only update rather
than failing at the installed-builder hash gate. Full project update/recovery stays
disabled. Source checks cover cancellation, trust loss, incomplete recovery,
customized core/source/assets preservation, exact old-builder backup, missing
tooling and prompt-free reuse after updating. Browser actions no longer require
a full core update plan.

`node --test extension/test/mandatory-browser-update.test.js
extension/test/project-builder-upgrade.test.js extension/test/project-builder.test.js
extension/test/web-publish-ui.test.js extension/test/project-update.test.js`:
151 passed, 14 intentionally skipped full-update tests, zero failures.
`git diff --check` passed. A subsequent actual Mac Zero Dev walkthrough used the
published 0.5.79 starter: confirmation, old-tool backup, real WebFX/GWT build,
**Export ready**, and **Hello, world!** in the embedded preview all passed.
The 65 backed-up builder files and 158 untouched project files were compared with
the published ZIP. Focused update/diagnostic tests passed 25; publish/export tests
passed 105 with one skip. `npm run check` passed. Physical Windows acceptance and
authenticated student publication remain untested. No release of this fix was
performed.

## Windows Portable Java prompt — 2026-11-26

The public 0.5.89 Complete ZIP pairs Java 21 with Red Hat's universal Java
extension 1.57.0, which requires Java 25 to start its language server.
Portable now pins universal extension 1.56.0 and sets its experimental
Java 25 compiler option to off in the isolated editor profile.

The .NET Framework harnesses passed under Mono, including fresh and returning
Portable profiles and preservation of an unrelated editor preference. Nine
Portable release and download tests passed. The downloaded universal VSIX
matched its pinned size and SHA-256. An isolated VS Code 1.148.0 profile on
macOS replaced the real 1.57.0 VSIX with 1.56.0 using the launcher's CLI
arguments. The actual 1.56.0 language server returned LSP initialization
capabilities on Java 21 on macOS. The local Complete ZIP candidate was built
from the verified public kit with the corrected launcher and VSIX. Its
archive integrity and SHA-256 checks passed.

Independent GPT-6.1 Terra review found no definite launcher issue and noted
that the added Windows cold/warm probe observes the bundled JDK starting the
language server. PowerShell parsed the probe locally. The actual Windows
editor prompt and existing Windows profile migration still need Windows
verification before publication.

## Browse Projects verified directory — 2026-12-08

Source revision `2b4056180` renders the first Browse Projects page from recent
verified records behind `ZERO_HUB_PROJECT_DIRECTORY_ENABLED`. The response reads
current Jam holds and listing membership. Cold pages wait for background
verification. Repository and report links confirm the current destination on use.
The [website rollout procedure](../website/README.md#browse-projects-directory)
records the database migration, grants, expiry and rollback flag.

Local Chrome exercised cold loading, warm server-rendered cards with the live
request held open, navigation from Libraries, search beyond the first page,
Next page, and a guarded GitHub source redirect. Three warm requests with 24
cards from a disposable Postgres database and fixture providers took 10.9–13.2 ms.
These timings cover only the local endpoint. A separate Postgres test verified
late-success fencing and detection of an overlapping listing owner.

Website checks passed with 1,001 tests passed and six opt-in tests skipped.
Production build, function runtime verification and bundle audit passed. GPT-6.1
Sol at high effort passed the compatibility review. GPT-6.2 Astra at high effort
found visibility and refresh issues. Corrections covered stored denials,
repository reassignment, overlapping owners, browser expiry, separate admission,
and preserving denials during pending checks. The targeted delta review passed
at `2b4056180`. Production migration and activation are pending.
