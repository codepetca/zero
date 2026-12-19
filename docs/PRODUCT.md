# Zero

## Positioning

**Learn to Build**

**Starting from zero**

Build Java apps and games, practice GitHub workflows, learn to read documentation, and publish your work to the web.

Owner direction, 2026-11-10. Use this message for editor onboarding, repository
introductions and distribution copy. The website combines the headline and
tagline as **Learn to build from zero**. Zero is the product name and
Zero Studio is its Microsoft Store name. The headline describes what students
learn through making and sharing a project.

The shared website header shows a Beta label. It opens a notice that Zero and
ZeroHub are in beta, features may change or be unavailable, and data may not be
saved or retained. Users should keep their own backups and are responsible for
repositories created in their GitHub accounts, including contents, visibility,
access, maintenance and published apps.

Pre-release direction, 2026-11-03: Zero has not rolled out to students and may
change rapidly. Warn students that updates can permanently break existing
projects; recommend committing and pushing or keeping an independent backup
before updating. Preserving files is not a promise that older projects will
build again. Maintain one current browser builder without an old-version
compatibility commitment.

Permanent Privacy and Terms footer links open separate plain pages at `/privacy`
and `/terms`, independently of beta status. There is no boxed overview, policy
tab navigation or extra table of contents; `/legal` redirects to Privacy. The beta
notice also links directly to the pages. Landing downloads have no duplicate
policy links. The footer copyright keeps2026 as the initial year and adds the
current year as a range on later visits, without changing source-license years.
The privacy notice follows the [source inventory](PRIVACY-DATA.md), including
GitHub credentials, cookies/local storage, public sharing, aggregate Play counts,
providers and retention/deletion limits. Owner-authorized Terms version2026-10-25
takes effect on publication. The Terms state prospective
use-based agreement for Zero/ZeroHub and related Codepet-operated services that
expressly link to them, after notice is brought to the user’s attention. This
is not a claim that past visitors, unrelated products or guardians have accepted,
and does not replace privacy consent required by law or separately licensed
software rights. Owner refinement2026-10-27 removes the shared footer agreement
sentence while retaining its direct Privacy and Terms links. No explicit
acceptance registry is implemented. See
[rollout status and sources](LEGAL-TERMS.md).

The website header shows the zerohub wordmark, Beta, Tutorials, Docs, Downloads
and the Account menu. On small screens the navigation links use icons with
tooltips and accessible names. Home opens the Projects gallery. The headline's
purple **zero** link opens the unified Downloads page.

## Outcome

Maintainers iterate locally through [Zero Dev](ZERO-DEV.md): a separate source
extension host, a playable Coin Game using current framework sources, a live
component preview and finite smoke checks. This development loop does not require
an installer rebuild or change installed student Zero; distribution and native
installation/update acceptance remain separate release steps.

Zero gives beginning Java students a local workspace and a guided path from
their first edit to a playable app. They build interfaces, games, drawings,
simulations and quizzes in ordinary Java. They learn to read documentation by
finding examples and API details. They work in branches, commit and push changes, and merge
finished work into main. Students own their GitHub repositories and submit links
separately in Pika. They can share understandable examples and helpers for
later cohorts.

Success means a student can start their own tutorial repository, make and explain
a small Java change, look up an unfamiliar API, run the app, use a compiler error
to repair a mistake, and save their work to GitHub. The default teaching path must also produce working games and apps
through the pinned JavaFX/WebFX toolchain, playable on GitHub Pages. An individual
early lesson need not publish, but browser delivery is a core product capability.
Keep ordinary Java and explicit ownership of updates central as the kit grows.

Owner clarification,2026-10-23: normal student games/apps should use Zero packages
almost entirely. Zero provides the common controls, layouts, drawing, input,
assets and app/game lifecycle, using JavaFX underneath. Direct JavaFX remains an
advanced supported-subset escape hatch. The target
[class model](FRAMEWORK-MODEL.md) keeps App as the common UI host and GameApp
extending App as the single gameplay owner. Optional UI Screens provide menus/
results; optional Worlds organize actors. There is no public GameScreen. Main
keeps update/draw, can swap level controllers, and can add live HUD/controls
without navigating away; showing a replacement UI Screen suspends gameplay.
The starter and Greeting, Study and Coin lessons now use Zero packages locally.
Released templates remain separately pinned.
Earlier Start tutorial rejected missing/stale recorded template source evidence
before creating a repository. The three public templates were updated through
reviewed PRs and verified from anonymous public archives on2026-10-24. Their
recorded commits/trees/digests match the current helpers and project-owned builder.
Existing projects can Open/Clone/Run without upgrading.
The gate does not verify mutable remote contents or change direct GitHub links.

Catch framework/platform failures automatically: per-signature native/WebFX/browser
evidence, early compatibility diagnostics, actual compiler/behavior gates and
truthful runtime error state. The [reliability plan](FRAMEWORK-RELIABILITY.md)
evaluates PostHog for optional structured operational signals and Clarity for
supplementary website usability. Neither replaces compiler/tests or automatically
instruments student-owned sites. The [problem-reporting implementation](PROBLEM-REPORTING.md)
adds optional bounded editor reports and a public structured-only GitHub issue service. The first Start Page shows a checked
reporting checkbox that students can clear before saving their choice with
**Start building**. With the saved choice enabled, eligible errors are submitted
silently and manual reporting needs no additional confirmation. Opted-out manual reports retain a
public-submission confirmation. Service activation and a published editor release
are separate from source implementation; no PostHog integration is activated.

Maintainer [AI triage](AI-TRIAGE.md) can investigate published structured reports
and prepare bounded draft fixes after real reproduction and independent review.
It has no automatic merge/release authority and does not alter student projects.
Its initial local scheduled rollout, safe change scope and operating limits are
separate from the editor collector and hourly delivery reconciliation.

Project direction, updated 2026-12-19: new projects use the current framework and browser tooling; opening a project never updates its files. Full project update and recovery remain unavailable. On an explicit trusted browser build, run or publish, Zero automatically updates exact known older official browser tool profiles to the installed tools. It replaces only `.zero-build`, keeps the previous tools in a local backup, and continues the requested action. Customized, unknown or newer profiles retain the explicit **Update Browser Tools** choice; opening a project never updates it. Java, assets and framework files stay unchanged. Trust, saved-file, recovery and Git mutation checks still apply; the changed tools join the ordinary commit/upload review. Damaged tooling may still require restoring saved files or copying source/assets into a new project. Keep original projects and recovery copies. Student repositories own their source and build files.

Implementation execution, owner-authorized 2026-10-23: follow the single
[phased delivery roadmap](FRAMEWORK-ARCHITECTURE.md#phased-delivery-and-acceptance).
The first accepted local slice moves Greeting lessons0–2 and the starter to Zero
UI, adding only the TextField needed by that teaching path. Study lessons3–7 are also accepted locally, with inherited control availability
verified in the pinned browser runtime. Coin lessons8–9 are accepted locally with Zero Key and Row; shared ScoreDisplay
lessons10–11 are accepted locally. Lesson12 Zero image/sound and scrolling are accepted locally; a live-control
simulation is accepted locally. Phase1 is complete. Phase2A–C are accepted locally: interchangeable student-owned
views, actual core-dependent managed component reuse and replaceable actor
animation/steering. Core now has18 helpers/183 declarations. Optional container
replacement is also accepted locally, completing Phase2. Project-owned browser
tooling and trusted editor selection are accepted locally through05390785; the
full old/new preservation proof also passes locally. Local prototypes and
verification are separate from released kits and published tutorial repositories.

Local reliability gates pass through eef9960c: all183 declarations have current
executed native and browser evidence,366/366 targets with no gaps. Seven actual
native suites, four pinned WebFX exports and the scoped browser behavior/failure
checks pass. UI callback and startup failures preserve their causes and stop the
browser game. The refreshed local kit candidate passes archive/source/license
and extracted Maven checks. The later actual isolated Mac editor walkthrough
exercises class/asset editing, compiler correction, native readiness, browser play,
component replacement and local Git/ZIP saving. The host runtime scan accepts
bounded macOS hard-linked Java launchers. The saved checker and library workflows
recognize exact core source without relaxing student/library namespace protection.
The actual editor now passes compatible → unsaved stale → unsupported source-linked
Problems → corrected compatible, and native Run remains usable. Current local
Check Library builds an independent ScoreView JAR and runs its checks and both
examples; full WebFX export with that component and its bar HUD also pass.
151 focused tests and targeted independent review pass through eef9960c.
Native physical play, installation, physical Windows, novice use, authenticated
GitHub/hosted sharing and publication remain separately unproven. Local completion
is distinct from release and live-service acceptance.

## Basic game completeness pass

The local [three-game pass](BASIC-GAMES.md) adds Zero/standard-Java-only Pong,
a collector/shooter and a fixed-screen platformer. Movement/action key constants
and primary pointer overloads remove the demonstrated input enum gaps. The core
now declares 193 public/protected entries; prior 183/366 evidence above belongs to
its earlier exact revision. Current scoped input and game behavior proof is
recorded separately in EVIDENCE. This does not publish or release the framework.

The tutorial remains three small continuing projects: Greeting (0–2), Study
(3–7), Coin (8–12). Local Study lessons6–7 explicitly refactor controls/actions
into an ordinary student-owned StudyQuiz with a Column-returning view() method.
Main keeps App startup/padding and creates/shows that quiz; Counter counts and
Question stores/checks one prompt. The same quiz behavior is retained. Later
Study score-component lessons edit StudyQuiz while keeping Main small. These
student classes add no framework API, inheritance requirement or new project. Intermediate lesson 10 explicitly refactors Main into a
student-owned PlayerInput helper and the existing reusable ScoreDisplay. Lesson
11 checks a compatible improvement, optionally adds WASD, and practises sharing a
small CreditsBadge in a separate Tutorial practice area. An original community/core
contribution proposal remains an optional extension. Lesson 12 keeps optional media/scrolling;
larger reference games remain maintainer completeness checks. No new core Input
class or required fourth tutorial project is introduced. Submitting practice work
is explicit and remains gated by hosted library acceptance.

## Publishing apps to ZeroHub

When app listings are enabled, Zero adds an app to ZeroHub after GitHub Pages
serves the verified publishing run. Free has one app slot. The manual pilot
can grant ten. When the slots are full, a new app replaces the first unprotected
app in the queue. An update keeps its place. In **My Projects**, use **Change
name** to set the displayed title for a listed or unlisted app. The name stays
with its listing through republishing. Protect one app with **Do not replace**
or use **Move to back** to keep an app in the Hub longer.
If the only slot is protected, the new app still publishes to GitHub Pages. Clear
protection and choose **Add to ZeroHub** to give it that slot. Public cards show
**Play** when Zero can verify the current run at a direct GitHub Pages address.
Other cards link to the repository. **Remove from ZeroHub** takes the card out of
discovery while the app stays on GitHub Pages. App listings operate separately
from the library catalog and ZeroJams.

The **Publish details** screen in Zero Desktop is shared by project publishing
and Game Jam submissions. New projects start with a readable display name
from the repository name, for example `sky-hop` becomes **Sky Hop**. The
default cover is ZeroHub's mirrored block pattern, seeded by the GitHub username
and repository name. Students can choose a square PNG from 128 to 2048 pixels,
up to 1 MB, or choose **Use default image** to return to the generated cover.

When students confirm a change, Zero commits and syncs the changed name or
screenshot to their repository before publishing. The files are
`zerohub/project.json` and `zerohub/thumbnail.png`.
Students finish and sync their other work first. The published app and its
discovery card use the verified publication. Existing ZeroHub names remain
available until the student adopts a repository name through publishing.

## ZeroJams

The ZeroHub sidebar opens **Jams** when discovery is enabled. The directory
shows Game Jams and App Jams, with search and a type filter. **How jams work**
opens in the content pane for everyone. Signed-in accounts with hosting access
also see **Create a jam**. The Game Jam page pairs the current entry action
with one countdown. It counts down to kickoff, then to the regular submission
deadline. The card then shows the closing date in the jam's timezone, with
**Regular submissions closed** during a late window and **Jam concluded** at the
final cutoff. On desktop, the card sits above a separate calendar card to the
right of the jam details. The calendar uses Sunday-first weeks in the jam's
timezone. It shows only weeks
with milestones. Two visible months share one weekday header, with the year
in the upper-left corner, month names on the left and a different fill for
the second month. A single month keeps
its heading above the grid. Each milestone date uses one icon and other
visible dates have subdued numbers.
Hovering, focusing or tapping a square reveals its date and milestones. Today
is outlined when its date is visible. Theme and rules starts expanded and
shows any configured late cutoff. When the gallery opens, everyone can use
**Play Jams** centered below the description to reach the gallery, whose playable
cards match Projects.

Free personal use includes joining jams and submitting work. A Pro license is
required to create a jam for up to 100 participants. Licenses are enabled
manually; contact `info@codepet.ca` to request access. Creation access is bound to
the verified GitHub account's immutable numeric ID. This source implements manual
grants, with no automated checkout, payment or subscription-status verification.
An existing event, participant action or accepted request is not removed when a
creator's grant is revoked; new proposals are denied and prior requests can still
be recovered or settled. Grant changes require deployment and do not cancel
already-dispatched writes. This source change does not itself activate a license
or change the deployed service.

Local source includes a Zero-hosted Game Jam and App Jam creation flow.
A Pro creator supplies the public event details without creating a website. New
Pro jams are automatically approved, and each organizer can have up to five active jams
at a time. Game Jam hosts and maintainers open **Organizer tools** with the
centered pencil **Edit** action below the description and **Play Jams**, when
available. Below the buttons, organizers see the participant count and, when
progress data is available, the published count and optional Test publish count.
The counts sit directly on the jam background and remain visible after the timer ends.
**Edit schedule** changes upcoming dates in the jam's timezone, on the hour.
Regular schedule dates lock when they pass. Schedule changes preserve the jam link,
registrations, and submitted entries. The optional **Test publish** deadline
appears on the calendar and lets the host track checkpoint completion.
The host can see each registered entrant's first and latest accepted publish.
The optional **Late submissions due** date lets registered entrants publish from
their linked projects after the regular deadline, even after the gallery opens.
The regular deadline and gallery time remain displayed. The host can clear the
late date to close that window and keep already accepted entries.
The creator can cancel their own automatically approved jam using a
public reason, even after Pro access ends; cancellation preserves existing
project holds until the scheduled reveal. Maintainers retain moderation controls;
historical proposals retain their review records; creators cannot self-cancel historical manually approved
jams. The official Zero page presents the accepted details and
participation link. The creator of a Zero-hosted jam can also choose
**Delete this jam** in Game Jam organizer tools or on the App Jam page, including
after cancellation or the end of Pro access. After confirmation, the jam
disappears from Your jams and discovery, and links to the jam and its gallery
become unavailable. Deletion closes participation, frees its active hosting
slot and removes any associated winner badge. Participants keep their GitHub
repositories and published sites. A deleted Game Jam also removes the Projects
listings it created and lifts its own discovery holds. Other jams keep their
holds. Deleted App Jam holds still expire at the scheduled gallery opening.
Zero keeps the internal Jam record and accepted request receipts. The earlier creator-hosted website preparation and submission
path is retained in source but temporarily unavailable for new proposals; existing
records remain readable. The website shows **Register now**, **Rejoin in Zero**,
or a project action according to the signed-in entrant's state. Students join,
manage projects, leave, and submit in Zero.
If the app link does not open Zero, use **Open
Game Jams** on the Start Page. The app link opens the selected jam's rules
and deadlines. Students sign in to Zero, choose **Continue joining**, and
create a public GitHub project or choose an existing standalone public Zero
repository. Zero opens the project or offers **Clone & open**.

Returning students can choose **Manage projects** in Zero through the regular
submission deadline, including after registration closes. Older entries can
still use their jam-specific name. Students can add and remove their projects
while staying registered. Removing a deleted project
uses its recorded identity and works without access to the old repository.
Removing the project that is currently submitted also withdraws its entry.
**Leave Game Jam** removes the student from the participant list and withdraws
their active entry. Their GitHub repositories remain available. A student can
rejoin during registration with their original repo, or choose a replacement
when GitHub can no longer find the original. A previously withdrawn entry
requires a new submission.
Each student has one current entry. Publishing a different linked project
replaces that entry. Entrants can publish updated builds through the final
submission window even if they missed Test publish. Discovery holds for previously linked projects last
until the gallery reveal. After submissions close, membership and entries
retain the final competition state.

A linked project shows **Publish to Jam** in Run options. In **Publish details**,
students set their game name and cover, review where the game will be public,
and confirm the named Jam and any entry replacement. Zero publishes or finds the current
GitHub Pages build, verifies it and submits it before the deadline. The
accepted gallery title and screenshot come from the verified submission.
The editor confirms when ZeroJams accepts the entry, then offers **View
submission** and **Open game**. Opening either page is optional.
If a repository is linked to multiple
available jams, the student chooses the destination before confirming
publication. **Retry submission** checks an unconfirmed submission using the
same operation and build. The signed-in jam page gives students a private receipt
for their accepted submission. App Jam registration and
participation are available on the website. Verified custom domains qualify.
Coursework links still go separately to Pika.

After submissions close in a Zero-hosted Game Jam, the host can choose one
eligible submission as the winner and correct their choice later. The winner
badge appears on the eligible gallery entry at reveal. A matching published
ZeroHub app also shows a Game Jam winner badge.
Once the gallery opens, the host can remove an entry from their own jam with a
reason visible to the participant. Removing the winner also removes the award
from the jam gallery and the matching ZeroHub app.
The gallery reveal lifts the jam's discovery hold on existing ZeroHub listings.
When automatic Game Jam listings are enabled, ZeroHub lists the current
verified desktop submission under its owner's account after both the gallery
opening and final submission deadline have passed.
The game takes the sole slot on a one-game account, including when the previous
listing was protected. On accounts with more slots, the regular listing queue
and protection rules apply. The owner can publish another game or remove the
Jam game from Projects. A background pass checks for eligible entries, so
appearance in Projects can follow the Jam action by a scheduled interval.
Deleting a Game Jam removes its directory page, gallery, awards and listings it
created, and lifts its own discovery holds. Separately published Projects and
the participants' GitHub repositories and Pages sites remain available.

The owner authorized a 100-participant limit per jam, including departed
registrations. New Pro jams are automatically approved; maintainers can moderate them. This source limit changes
the live service only through publication. The 100-person hosted Neon/Pages flow
remains untested; the limit is not a provider-capacity acceptance result.
Production availability is controlled by a pilot flag. The pilot is shared by
direct link until ZeroHub discovery is separately enabled. A reveal date is not a
promise that public GitHub repositories or Pages sites are secret. See [the plan](ZEROJAMS-PLAN.md) and
[operator guide](ZEROJAMS-OPERATIONS.md).

## Core goal: students grow the framework

Owner direction,2026-10-23: students should learn to build, extend and improve
software together, rather than only consume a fixed game API. The learning loop
is **build → extract → share → reuse → improve → propose for core**. A student
can implement a missing steering method, replace animation playback, or share a
HUD, camera behaviour or larger structure as understandable Java through ZeroHub.
The architecture must provide public seams for those contributions without
editing canonical framework source or relying on private runtime internals.

Students keep their own GitHub repositories and exact-version library choices.
Alternatives can coexist; popularity does not automatically promote an API into
Zero. Demonstrated reuse, clear teaching value, native and WebFX/browser evidence,
attribution and deliberate maintainer review make an idea a core candidate.
Accepted artifacts and existing pins remain immutable; adoption into core does
not silently replace installed libraries. Contributing is a core learning goal,
not a requirement to publish every beginner exercise or activate unaccepted
hosted checking. The [framework architecture plan](FRAMEWORK-ARCHITECTURE.md)
defines the proposed ownership, replacement contracts and acceptance examples;
[ZeroHub components](COMPONENTS.md) defines the existing sharing flow and limits.

## Current delivery

Mac 0.5.43 includes a split Run control: the main button runs locally and its
arrow opens **Publish app** for connected, ready projects. Stop the app before
publishing; the arrow is unavailable while running or stopping.

Current unreleased source replaces that menu item with **Publish & open app**.
The name, cover and public publishing decision share a single review. The
review explains when Zero will commit and sync generated publishing files.
It saves editor buffers and checks the clean uploaded main version, exact retained
browser inputs/tooling, account/destination and verified public version marker.
A current publication opens without compiling or uploading. Otherwise the existing
publish flow runs first and opens only the latest verified version. Pending older
runs finish before a newer version can be published. Continued editing stops an
outdated page from opening and asks for another explicit action. Normal local Run
is unchanged. Current local source keeps **Publish & open app** in Run options,
without a separate link below Run. After a successful publication, **View published
app** appears in that dropdown. It immediately opens the saved HTTPS Pages URL
for this connected project without saving edits, authenticating, checking local
source or checking GitHub/the public page. The browser shows whatever version is
currently live; this action does not claim that version matches local code or is
still available. Local dirty edits and GitHub API failures do not prevent viewing.
Missing, disconnected or malformed receipts cannot supply the menu destination.
An unchanged project takes a read-only fast
path: compare the clean main commit and exact Java/assets/library/build inputs,
verify account/repository/installation access once for this command, read Pages
and the recorded run concurrently, then confirm the public commit/run marker and
GitHub main. Final source, project, session, mode and cancellation checks precede
browser opening. No access proof survives the command. Missing or changed source
receipts return to the existing guarded publish flow; unavailable or unverified
public pages stop without starting another deployment. Pending runs and temporary
staging recovery still run first. No compiler or saved project code executes on
the unchanged path, and it needs no retained local web output. Saved publication
receipts survive editor restart and failed updates. Historical Open/Copy commands
remain in the command palette. Checking and browser opening retain the existing
progress bar until completion; the browser address is shareable.

Current delivery: Zero for Mac and Zero Studio on Microsoft Store are available.
Source availability, released versions and observed student acceptance are separate;
see the [release ledger](RELEASE-LEDGER.md) for verified versions and outstanding checks.
GitHub setup verifies project access before tutorial choices and repository details.

The shared Zero brand uses the softened, thicker slashed-circle mark from
`design/brand`. Website title images use purple in light mode and light purple on a transparent
background in dark mode, with lowercase outlined lettering. The Home browser tab
reads **Learn to Build | Zero**. Other tabs retain their current titles. The
transparent favicon matches the page's light/dark icon color. Apple touch icons and share previews keep the white-on-purple inverse.
Editor icons follow native theme colors; future Mac and Windows
installer builds derive their icons from the same geometry. Existing published
installers remain unchanged.

The download website is a separately built part of this repository. Its landing
page has the shared app header, **Learn to Build**, **Starting from zero**, the
short product description and two platform buttons, **Get Zero for Mac Silicon**
and **Get Zero for Windows**.
The Windows action opens Zero Studio’s Store listing. Store installation and updates
still need physical Windows acceptance.
Home and Downloads keep both primary buttons centered
at the same width regardless of warning length.
It uses the shared light/dark toggle and
centered full-viewport layout. The old `/get-started` address redirects to Downloads.
Browsing, learning and playing require no GitHub sign-in. Current desktop
source uses one public Codepet-owned GitHub App for development and optional
ZeroHub stars. Codepet Zero is registered under `codepetca`, and its public App
IDs are pinned in source. Mac 0.5.43 includes this source; remaining live-provider
acceptance is listed below. Each published download keeps its bundled behavior.
See [the identity plan](ZERO-IDENTITY-PLAN.md) for the rollout and permissions.

Current local source opens a native **Zero Start Page** for onboarding and project
selection. Connect GitHub to enable **Zero Web** and **Project ▾ → New / Clone /
Open**. Students start
a tutorial project with **Project → New** and follow the lesson’s starting code;
there is no tutorial scaffold button. Published downloads retain their bundled
controls. An empty Zero window
opens the Start Page automatically; existing editors stay untouched. **Zero: Start
Page** and **⋯ → Start Page** reopen it.
The approved November 7 milestone governs the current local student Git workflow.
Descriptions below of custom conflict choices, file removal and restoration, and
finished-change correction record earlier source states. The current gates and
acceptance status are in the [version control milestone](VERSION-CONTROL-PLAN.md#approved-simplified-milestone--2026-11-07).

The local student sidebar has a **Project** controls pane and a **Files** tree.
The Project header offers New project, Clone and Open; Files retains its file
creation menu. Project holds native Run/Stop, teaching helpers and contextual
repository/branch/push actions. Click the current branch to see **New branch…**
and the other local branches. Choose a branch name to switch to it on this
computer. The separate refresh of Sync counts can check GitHub. **New branch…**
opens a name field. Submitting
the name creates a local branch and carries current edits with it. You can
draft a commit message while editing. **Commit** becomes available when Zero
sees saved file changes and checks for unsaved edits when clicked. It saves
to the selected branch on this computer. While signed out, the sidebar
confirms the save and prompts the student to sign in for Sync. **Sync** checks
the matching GitHub branch, including main. It sends saved commits, creates the remote
branch when absent, or gets incoming commits when it can fast-forward safely.
If both sides have separate commits, Zero directs the student to Source Control.
The arrows show outgoing and incoming commits against the last checked GitHub
branch. Zero keeps fresh counts visible during a recheck and updates them when
Sync confirms a match. The button reads **Sync** when either count is
unavailable. When Zero has recently confirmed a match and the branch has no
sync reminders, Sync is disabled until there is work to do or the comparison
is unavailable. The sidebar shows at most one routine status message. **Sync** also
checks whether an interrupted push reached GitHub before trying again.
On a connected feature branch, the dropdown offers **Update from main** when signed in. The
Project chevron groups repository and recovery actions.
Merge keeps the feature branch locally and on GitHub. On clean main, choose
**Delete merged local branch…** from the branch menu to remove a local branch
whose commits are already in main. History names the current branch and
shows its commit line, including shared starting commits. A merge appears as
one entry. Files shows change indicators and opens the current file in the
regular editor. Right-click a modified file and choose **Compare with Last
Commit** to review supported changes in the native diff. On macOS and Linux,
**Discard All Changes…** in Files clears saved edits,
staged changes, and new untracked files after confirmation. Right-click a file
with an unstaged modification to choose **Discard File Changes…**. Both actions
require a trusted standalone repository with a first commit. Zero retains exact
working copies and a local Git stash. Open Source Control from the Files menu
for other cases.
Troubleshooting and repository/account
recovery remain in the native overflow. Local Run, Files and opening a local
project remain available without signing in. Current source opens tutorial, new,
cloned, local and recent projects in the current VS Code window, with the editor
owning unsaved-work handling. Mac0.5.43 includes this window-opening behavior.
Mac0.5.43 also keeps an open Zero Start Page tab available when switching
projects, alongside the destination's code and tutorial tabs.

The Start Page provides separate **Sign in to Zero** and **Zero Web** actions.
GitHub setup may also require **Install Zero for GitHub** before project creation.
The student uses a GitHub account to sign in to Zero. **Sign in to Zero** opens
WorkOS in the default browser. The local managed editor uses the GitHub grant
from that browser trip. If Zero has a saved sign-in without a GitHub session,
the Start Page shows **Connect to GitHub**. After connecting, it shows a
profile icon and GitHub handle directly below the title. The **Zero Web** icon
sits beside the title. The public
documentation remains available in a browser without signing in.
GitHub may still require account selection, passkey or two-factor authentication.
Expiring GitHub credentials are kept in VS Code SecretStorage. Zero has no
separate password. Published downloads retain their bundled flow, and existing
GitHub sessions keep their renewal path.
Signing in runs a read-only check for repository creation and contents writing
and stops at the next Start Page step. If access is missing, **Install Zero for
GitHub** opens the pinned App page after a read-only recheck; **Check again** is
the fallback. The student approves selected repositories on GitHub; Zero never
requests all-repository access, and repositories Zero creates are accessible
automatically. Returning to Zero rechecks access for project actions when ready. Escape or a failed check leaves the current step available to retry.
A saved session receives a read-only check on launch without opening a browser or
starting sign-in. Local Run and Files remain usable while signed out or offline;
cloud repository, push and sharing controls stay hidden until access is ready.
Publication and uploads remain explicit.
`/learn` opens the recovery guide, lesson 1. The visible sequence continues
through Greeting, Coin, Pet and an original project, with optional component and
media lessons numbered 9–11. Prior quiz addresses remain readable for existing
links but the quiz is not offered in the current tutorial chooser. Stable internal
lesson IDs and project markers are unchanged; display numbers are separate.
Code blocks in tutorials, docs, source views and ZeroHub copy their exact text when
clicked, with a keyboard-accessible Copy button and success/failure feedback.
Dragging to select text keeps manual copying available.
The `/downloads` page lists the regular platform downloads and the portable
Windows school pilot. Offer both the complete ZIP, with VSCodium and the
tools already included, and the small setup ZIP, which downloads tools during
staging. Show each version and measured download size. The complete ZIP's
student path is **Extract All → Zero Portable → Zero.exe**. School application
policy and the first Java dependency download still apply.
The top menu contains Tutorials, Docs and ZeroHub. The Zero logo returns to Home,
where platform download options are available; platform buttons do not appear below tutorials.
Docs opens the complete searchable Zero API directly; method names stay visible
while their details scroll, and category headings scroll normally. Tutorials are
the single learning path: startup, appearance, objects and screen flow are taught
in the relevant lessons. Setup/troubleshooting lives under `/help`, and teacher
notes and the classroom pilot live under `/teachers`. Product, development and
verification records stay in repository documentation. Legacy `/docs/...` guide
bookmarks lead to the corresponding tutorial, help, teacher or repository page.
ZeroHub opens Projects by default, with Projects and Libraries in the catalog
navigation. Lesson 11 links directly to the separate practice badge catalog.
The Zero editor also offers **Browse tutorial practice** in **Libraries and
games**. The ZeroHub sidebar shows the section buttons and expands options
under the selected section. Search, results, forms and guides appear in the
content pane. On narrow screens the navigation sits above the pane.
**Projects** includes **Publish an app**; Share a game is no longer offered.
**Libraries** includes **Share a library** and **Requests and results**.
**My Projects** sits under **Projects** and shows the signed-in user's app
listings. **My Libraries** sits under **Libraries** and shows the libraries
available in the main catalog under that GitHub account.
The sidebar shows a small ZeroHub link and the current section title; the
selected tab is filled. Account actions stay in the header.
Drawing Pad is a
maintained Codepet project backed by `codepetca/zero-drawing-pad`, shown alongside
community projects with a tiny description, square screenshot and GitHub source.
It has no Play action until public hosting is verified. Maintained projects do
not claim a community admission record and stay visible if that catalog is down.
Tutorial starters, practice projects and checkpoints are not a separate public
collection. Legacy example routes send readers to Tutorials; their generated
project downloads are retired. Supporting guides link to the lessons instead
of finished-project pages. Lesson/reference source files remain readable.
Students build one feature at a time in their own repository; GitHub/project
workflow is part of the learning outcome. Tutorial setup and the minimal original
project template remain available through their setup instructions. See
[the course project guide](COURSE-PROJECT.md).
The shared website header opens an account dropdown. Signed-out users see a
profile icon; connected users see their GitHub profile image cropped to the
same circle. The purple initial circle stays visible while the image loads
or if it fails. The accessible name retains the full
GitHub username. Images load directly from GitHub’s avatar CDN using the already
verified account ID, without another API lookup, credentials or referrer.
The managed account action is **Sign in to Zero** and identifies GitHub as the
provider. Connected users see their username and **Sign out**. Connection
failures retain a retry action.
The dropdown also switches light/dark mode. The OS preference is the initial
default; a chosen mode persists.
These pages fill the viewport width and at least its height; longer lessons scroll.
Downloads centers its heading and equal-width platform buttons in a vertical stack.
A setup-help link appears below the buttons; current platform/version requirements
appear inside that linked setup guide, keeping Downloads uncluttered;
initial tutorial entries include starting instructions and a concise Setup link.
Longer guidance in Docs explains creating and cloning the student-owned repository.
The ZeroHub sharing guides preserve the shared theme and account dropdown.
Website tutorial steps and reference sections are expanded by default; full guides remain
available. Tutorial step headings use subtle highlights instead of horizontal
dividers. Generic setup/continuation cards are omitted; specific component or
media notes stay muted and unboxed. Previous lesson prose is omitted in favor of the sidebar and Next lesson action. `/hub` is ZeroHub: discover student-hosted games and reusable libraries.
Show only the latest available release of each project. Each project occupies one
square screenshot: the title overlays its top on a dark background and fades at
the edge when too long. A small filled play triangle and open count stay at the bottom-left, with
borderless stars on the same row at the right. The visible metric is icon plus
number; its tooltip and screen-reader text name opens and explain that the
count measures Play-link activations, including repeats.
The single info icon beside the title replaces the old About question mark.
It is green when the site is reachable and yellow otherwise. Tapping
it opens project details: description, green check or yellow warning with the
last check, GitHub author and available version, with the report flag at the
right of that same author row. The native popover
closes with its close button, an outside tap or Escape; keyboard focus stays
visible. Full titles remain available in the details and to assistive technology.
Unconfirmed or unreachable
previews are muted until the existing page-reachability check succeeds; this does
not verify gameplay. In Browse Projects and the Jam gallery, Play opens the
hosted game in the same tab. Browser Back returns to the gallery. Older
playable releases without screenshots use a Play tile. Withdrawn images remain static.
Projects display public card information while availability checks are pending.
Each card updates as its own check finishes. For Browse Projects and the Jam
gallery, guarded Play checks run before the browser receives a redirect to the
game. If the check fails, ZeroHub shows a retry and a link back to the gallery.
Library cards retain their text layout and usage disclosure.
The version opens the GitHub repository;
unversioned maintained projects link through the author instead. There is no
separate GitHub action. Game cards omit controls,
source downloads and release internals; a single top note explains author hosting.
Existing exact-version links remain valid, including withdrawn-release status.
Library usage stays inside a disclosure. New game submissions require a committed
square PNG screenshot; existing accepted releases remain available. Maintainers
can supplement legacy cards with real gameplay screenshots matched to the exact
project/source commit. Accepted uploaded previews take precedence. A screenshot
does not change a release's availability or create a new accepted artifact.
`/hub/share` explains native Zero Share commands and official GitHub forms.
Tutorials show the current project name (Greeting App, Study Quiz or Coin Game)
as the main heading and the lesson title below it. Docs and ZeroHub retain their
section heading and muted topic subtitle.
Purple eyebrow labels and back controls are removed; top navigation, reader
sidebars and Next lesson remain available. Hub browsing/downloads remain public.
An optional GitHub connection lets users star and unstar library repositories
directly on ZeroHub, with one star per GitHub account per repository. The browser uses the
same App with a separate credential family and an eight-hour reconnect policy.
Its ordinary user token can carry the App/user intersection of installed
repository permissions; the current star routes do not make that token star-only.
Desktop and browser sessions do not pair or transfer credentials automatically.
Short-lived browser sessions require reconnection after expiry. Public counts may lag; no separate vote store
is created. Site checks show cached page reachability, not verified gameplay.
Browse Projects can render cards from recently verified database records. ZeroHub
checks current Jam holds and listing membership before showing the cards. It
refreshes repository and catalog checks in the background. Play availability and
play counts arrive separately. A card can disappear once a refresh finds that
it is no longer eligible or its verification expires. A cold directory shows
loading while ZeroHub checks the requested page.
On desktop, Projects uses a compact grid of square cards. The grid uses
roomier cards when the sidebar stacks above the content pane.
Projects shows up to 24 cards at a time across maintained games, shared games
and published app listings. The gallery and search results are sorted newest
first across all three sources. Published apps use the latest verified Pages run
date. Maintained and shared games use recorded publication dates, with undated
entries last. Search covers the full catalog. **Next page** and
**Previous page** load the requested page and its current public results.
Report a problem opens a prefilled GitHub issue for the user to review and submit.
Select a project title to open its details. A confirmed unreachable game has a
muted preview and its Play link is disabled. Details show a green circled check
for reachable sites and a yellow warning for unavailable or unknown checks,
followed by a local check time such
as **Oct 20 · 12:56 PM** when known. Reporting uses a flag icon inside the details.
Library stars show a borderless star icon and count, filled when starred. Accessible
labels describe each control and status; unavailable star counts use an em dash.
See [ZeroHub feedback](ZEROHUB-FEEDBACK.md) for setup and limits.
ZeroHub displays aggregate Play-link activations as opens, including for
auto-published listings, and library adoption
from declared dependencies in shared game snapshots. Opens include
repeat activations; adoption counts repositories, with incomplete older coverage
explicitly labelled. Neither measures unique people or runtime usefulness.
See [metrics and activation](ZEROHUB-METRICS.md).
Contribution instructions require GitHub sign-in in Zero and the same personal
account for the browser publication form. The replacement has no reservation or
folder-upload service. Existing kit/installer downloads have separate release records.
See [repository boundaries](ARCHITECTURE.md) and [website plan](WEBSITE-PLAN.md).

## App and learning contract

The following describes the current local API and lessons. Existing published
kits keep their original source and build files until explicitly upgraded.

`zero.App` is event-driven: `settings()` sets `title(...)` and initial
`size(...)` and optional `padding(...)` around the content; `setup()` creates
Zero controls and calls `show(...)`. The tutorial uses Zero buttons, labels,
text fields and layouts without direct JavaFX imports.
The installed kit's default app shows Hello, world!; the learning projects start
with empty runnable boilerplate. The current path begins with navigation
recovery (lesson 0), then Greeting (1–3), Coin (4–5) and Pet (6–9), including
its welcome screen. Coin game revisited (10–12) refactors the game, practises
sharing a clearly labelled CreditsBadge and challenges students to add media.
Existing quiz routes and project markers remain available for older links.
[Lesson 10](../student-template/lessons/10-components.md#screens-and-app-flow) explains controls and components;
[the teaching plan](TUTORIAL-PLAN.md) distinguishes current conventions from proposed
welcome/result/countdown helpers. Existing published kits keep their original bytes.
Tutorial pages use the current project name as their main heading: Greeting App,
Study Quiz or Coin Game. The large lesson title appears directly below that
heading, followed by the target illustration and full numbered editing/running
instructions with copyable code. There is no short three-step Summary, Done
checkpoint, or Code and explanation heading/disclosure. Main instructions stay
visible; completed comparison references remain optional disclosures in the editor.
Each lesson ends with a short encouraging message. Optional
composed-study/composed-game examples now demonstrate the same ordinary StartScreen
and Hud classes in both app types. These are source examples, not core APIs or
ZeroHub releases. Pause remains planned. Maintained bundles now live in `libraries/`, with real JAR consumers; see [the local package proof](STARTER-UI-PACKAGE.md).

`zero.GameApp` adds a fixed-size canvas and `update(seconds)` followed by
`draw()` each frame. Main explicitly updates and draws ordinary objects such as
Player or Mover. Canvas input belongs to the focused canvas; controls can receive
normal typing. The framework does not discover or automatically update objects.
While the canvas is focused, arrow presses stay with game input instead of moving
focus to a nearby control. Tab still moves focus to ordinary JavaFX controls;
arrows in a focused text field keep their normal caret behavior.
Useful startup errors explain invalid sizes and lifecycle misuse.
Browser games shrink to fit smaller screens while keeping their Java canvas
coordinates and aspect ratio. A canvas touch maps to the primary mouse input;
students still choose readable text, touch targets and any keyboard alternatives.
Ordinary App forms and native JavaFX window sizing keep their existing behavior.

`Sound` and `Music` helpers are available to both App and
GameApp. Load once with `loadSound` or `loadMusic`; short clips share a per-app
canonical-resource cache, while each music object has an independent buffered
player. Ordinary Java event handlers decide when to play/pause/stop/mute. App
shutdown, startup/frame failure and window closing release owned audio, including
when custom shutdown fails. Sky Hop and the separate audio playground demonstrate
reuse. Published core0.1.2 and released kit bytes remain unchanged.


Game helpers add `SpriteAnimation`, shared-pixel `ImageRegion`
views, one-frame press input, window focus, centered/rotated and vertically flipped
image drawing, centered text and `Collisions` geometry predicates. Animations
advance only through explicit `update(seconds)` calls. Images are cached per app;
independent animations share pixels. Physics, game states, scoring and obstacle
rules stay in ordinary student classes. Sky Hop and the optional sprite playground
exercise this contract; see [game systems](GAME-SYSTEMS.md). Published core0.1.2
and kit bytes are unchanged.

The local source also adds optional `Actor` objects. Students can write
`Player extends Actor` or `Enemy extends Actor`, inheriting a centre position,
size, clockwise rotation, sprite drawing and explicit `move`, `moveForward`,
`rotate`, `face` and `moveToward` helpers. Main calls each actor's update and draw;
subclasses add their own game rules. Actors do not register themselves or supply
physics or collision responses. This source addition is not an installer release.


The scored quiz and practice tracker reuse the canonical
`examples/shared/ScoreDisplay.java` unchanged. Each app creates its own instance;
a JavaFX node has one parent. The optional caption extends this ordinary class
while preserving the quiz's no-argument constructor. This compatible caption
contribution now ships in the shared component and the tracker uses “Completed”.
A separate study app grows the quiz with an array of ordinary Question objects,
answer feedback, score, next/restart and a final summary. It reuses the same
ScoreDisplay source. No component/screen base
class, registration system or new engine is required. Packages, interfaces,
JavaFX properties and other JavaFX features remain available as later lessons.

Students use **Project → New** for a tutorial or original project, then follow
the lesson to add its starting code. Before creating a project, students complete
account/privacy setup: their own verified GitHub account, Git 2.31+, school access
and a configured Git commit identity. Repositories created through Zero are public;
keep secrets and private material out. Existing repositories may retain their
visibility, with collaborator access where needed. Public game publishing remains
optional. The creation flow collects a repository name and parent folder, creates
a public repository, verifies access, clones and opens it. The location picker starts
at `~/Zero Projects` and can choose another parent.
Existing repositories use **Clone from GitHub…** with explicit selected-repository
access. Zero owns these guarded clone commands and their transient credentials.
If creation or cloning is interrupted, preserve the repository and partial folder
and offer explicit recovery instead of blindly creating another repository.
Students own the created repository and clone; there is no local-folder or
project-ZIP tutorial alternative. **Open local project** and Setup help remain
available from the empty sidebar. Reopen **Tutorials** to continue reading; lesson,
scroll position and disclosure state persist locally per project. This is reading
state only, not completion or grading. Choose the first lesson through **All
tutorials** to restart the reading sequence without changing student code.
**Project → New** creates a new repository and is not a reset for existing work. Completed reference
checkpoints and optional references stay outside the empty template scaffolds. Lesson 12 optionally downloads only two
media resources; students may use their own assets or drawing fallback.
Click Run App again after editing: Zero saves, stops the previous process and
rebuilds. No normal lesson switching, source replacement or helper removal is needed.
After initial setup and compiler caching, Run works offline without an active GitHub session. Upload, branch changes and Publish use the ordinary live GitHub flow. Ordinary ZeroHub contributions still require
separate original work. Lesson11 allows only the reserved CreditsBadge library
from the Coin tutorial into separate Tutorial practice discovery. Legacy local-only
projects retain their old protection. No student project is silently rewritten.

Canonical example sources live outside the starter's compiled source. ZeroHub
assembles each into a complete standalone project from an explicit file/resource
manifest. Tutorial exercises can still introduce source deliberately one lesson
at a time. See the [starter](../student-template/README.md) for those exercises.
Canonical framework source lives in `framework/src/main/java/zero/`; maintainer
preparation assembles editable copies into the standalone starter. Review shared improvements
in more than one app before cohort adoption. The extraction examples remain useful
lessons; shared components now use the local ZeroHub versioned-library flow.

ZeroHub uses one existing public game repository owned by the student's personal
GitHub account. Optional libraries live in `libraries/<name>/` in that same
repository. Share game freezes the root project; Share library freezes its
committed folder and exact version. Native Zero controls reuse authored
`zero-game.json`/`zero-library.json` settings, derive identity, preview source and
open the official GitHub form. Normal Git upload and separate Pika submission
remain unchanged. Local changes after the selected commit are not part of a request.

Games are complete editable projects opened separately into new destinations,
never library dependencies. Downloaded Java is not automatically run; ordinary
VS Code workspace trust and Run App remain student choices. Game packaging checks
do not promise safe execution, gameplay quality or native installers.

Libraries use exact Maven pins with deliberate Add, Update and Revert. Widgets
and ordinary helpers retain ordinary Java APIs; Main explicitly owns state and
updates. Develop local library and Use published version are distinct modes.
Check library supplies local compilation/API/behavior/two-consumer feedback;
local feedback is not public acceptance. Trusted checking and a separate publisher
are the intended automatic publication path, without routine maintainer approval,
and current-format library publication requires the reviewed hosted policy rollout.

The replacement uses a Git CAS registry ledger and immutable public Blob artifacts
with generated catalog snapshots. Optional website star sessions are separate from publication and cannot change the registry. Accepted versions
never change source. ZeroHub keeps contributions open without lifetime contributor
storage or library-count allowances; technical bounds and shared capacity controls
remain. Owners and designated maintainers retain curation/withdrawal authority.
See [component architecture](COMPONENTS.md), [the adoption plan](GITHUB-SHARING-PLAN.md)
and [the contribution policy](ZEROHUB-POLICY.md).

The first dogfooding pass deliberately uses the existing framework. App-specific
navigation and question rules stay in Main; Question stores question data and
ScoreDisplay presents the app-owned total. Add framework API only when another
app demonstrates a shared need. See [the dogfooding record](DOGFOODING.md).

## Editor workflow

Run App saves and builds ordinary Java through the project’s Maven wrapper, then
opens the app in its own native JavaFX desktop window. Local Run does not run the
browser compatibility checker or WebFX compiler. Publish app and the advanced
Export for web action perform the browser checks and production WebFX compilation
locally; native success does not establish browser compatibility. Publish app
deploys the validated browser build through GitHub; ZeroHub links to the
student-hosted app. Cloud development and hosted compilation are out of scope.
See [browser builds](WEB-EXPORT.md) for the strict resolved-API gate and limits.
Local checks and a released installer do not replace the remaining student/provider acceptance.

Browser sharing adds **Publish app** in the repository dropdown and **Export for
web** in the title menu. Students keep ordinary Java. A reviewed GitHub Pages
setup leads to an exact-version verified playable link. Recognized unchanged
older publishing kits get an explicit **Update publishing files** review, followed
by ordinary Commit & push and exact-version verification. Student edits and
unknown setups are preserved; the old files remain in project history. Live is
the student default; simulation is an explicit testing setting. Share game can attach the
exact verified publication automatically;
ZeroHub offers Play latest on student hosting alongside exact source downloads.
See [browser export](WEB-EXPORT.md) for the tested profile and limits.

- Preserve the current panel height, with the shared Zero mark in the existing
  activity-bar/view icon. VS Code owns the native title; no content heading is added.
- The native Files tree handles file browsing, selection, editor tracking and file operations.
  The Project controls pane holds Run/Stop, repository actions and teaching helpers,
  without extra GitHub/ZeroHub headings. Current local source keeps a native
  **Zero** action at the bottom left in Zero windows. It restores Explorer and
  focuses/expands Project when Source Control or another panel replaces the sidebar;
  no file or Git action runs. Published downloads retain their bundled navigation.
  Supported VS Code view controls govern arrangement; no private layout commands or state edits are used.
  Idle status is empty; app progress/errors
  appear when there is a message. Signed-out GitHub controls lead to the Start Page browser sign-in;
  the project dropdown and branch are hidden, and local Run/files remain usable.
  Signed in shows the project menu as the current folder or connected owner/repository,
  without a duplicate username, with a right chevron indicating its menu.
  Its label wraps to two lines;
  the full name stays accessible and in its tooltip. GitHub account… in that menu
  opens the existing account actions. Text-only ZeroHub opens Projects, Libraries and Share
  project for eligible signed-in original projects. Clone from GitHub starts its location picker at
  `~/Zero Projects`, with another location selectable. Open local project opens
  an existing Zero folder without cloning/moving it. New project collects its
  name and location before creating and cloning a public repository. An eligible
  unconnected original local project can Create a repository to create and
  connect an empty remote, or Connect to GitHub using an existing repository.
  Connected projects keep publishing and branch
  actions and a visible compact current-branch selector. Commit & push remains
  a direct action; Merge and History are available in Project. Simulation
  remains visibly labeled. ZeroHub offers Browse (Projects on
  the website, or native library browsing). Games reach ZeroHub through Publish
  app; the editor no longer offers Share project. Tutorial repositories use GitHub normally; copied tutorial work is not an original
  community contribution. The reserved CreditsBadge has a separate practice-sharing
  path from the Coin repository. Tutorials and Setup help live in the native view
  overflow; Copy repository link lives in the repository menu. **New ▾** in Files opens a dropdown with **New class…**, **New file…**,
  **New folder…**, **New asset…** and **Copy asset paths** after import. New class
  creates an ordinary public class beside Main; files/folders choose Java source,
  Resources or Project files using native prompts. Routine text inputs show one short
  label with no explanatory or confirm/cancel footer; validation errors appear as needed. Relative names can create
  subfolders. Existing entries are preserved, cancellation makes no changes, and
  the native Explorer notices created files. Clicking an existing file in
  Files opens it in the regular editor. Put files the app reads under **resources** and
  project notes under **Other project files**. Drag an ordinary project file onto
  a folder in Files to move it. Java source moves within **java**. In the Files
  three-dot menu, choose **Show All Project Files** for folder moves in the
  full Explorer. **Compare with Last Commit** opens the native diff for
  supported changes. Source Control handles
  other comparisons and deleted files. Files offers
  **Discard All Changes…** and **Discard File Changes…** where supported.
  There is no separate tools row. Supported VS Code
  user controls can still move/hide views. There is no team/PR mode.
- The primary button says Run when idle, Stop while queued/building/running,
  and disabled Stopping… while owned work settles. Failures or closing the native
  app window return it to Run. Explicit palette commands keep separate run/restart
  and stop behavior. Run saves files and runs the project’s Maven wrapper to build
  and open an ordinary JavaFX window. Re-running stops the previous process
  before rebuilding; Stop cancels the owned build or running process. There is
  no hot reload or browser compilation on local Run. The existing native command
  ID remains a compatibility alias. Browser preview remains available explicitly
  through Export for web; local Run has no Open in browser action.
- A tutorial repository opens the current online lesson beside Main.java once
  when the editor is empty. Tutorial docs in the menu or Command Palette opens
  the website in VS Code's integrated browser when available; older hosts or
  failed browser commands fall back to the regular browser. Internet access is
  required for the current lessons. Older-kit Markdown guides remain supported
  for automatic first-open. **Zero Web** is available on the Start Page and Clone from GitHub is in the project menu. Neither lesson navigation nor opening
  a browser writes student Java, signs in, pushes or publishes anything.
- A run that exits with an error offers Show Problems for source navigation;
  successful exits and explicit Stop do not show an error. Missing local tools
  have setup help; GitHub sign-in does not block local running.
- Guided setup checks existing tools on personal and school laptops. Kit launchers
  offer explicit installation/help actions; the in-editor native Setup Help picker
  checks the process JDK/compiler, student files and current-profile Java
  extensions; relevant terminal environment overrides leave Run readiness unverified. Git is optional for original local apps; tutorial repositories require Git for their clone and local repository checks. Checks are read-only; repair/install
  and the first app run are student choices. No silent elevation, package-manager
  installation, credential configuration or policy bypass. See [setup](SETUP.md).
- Native setup wrappers embed the complete kit: a universal macOS app/DMG
  and a Windows EXE. They check tools, place a fresh writable folder and explicitly
  guide setup while preserving existing projects. Both flows use a small fixed
  window with one replacing status line and progress indicator, expose technical
  logs under Details only if setup fails, and
  prepare approved editor support in the background. Windows missing tools use
  vendor handoffs and profile import gets one instruction at a time. The ZIP
  launchers retain their manual menus.
  The published Mac0.5.14 native flow automatically prepares a private verified
  JDK21 and isolated Zero editor settings/extensions; compatible installed VS Code
  is reused or a verified private copy is downloaded. Manual profile import is
  removed from this Mac flow. Later editor choices and all student projects stay
  intact. Zero.app returns to this configured editor; ordinary VS Code
  profiles and Windows/ZIP setup remain separate.
  New Mac source from0.5.15 includes a signed automatic updater. After editor
  handoff, Zero checks when due and replaces only its app on quit; it does not
  terminate VS Code. Kit support prepares on the next launch, preserving the
  last project. Manual checks/settings are available in the Mac app menu and
  Command Palette. Existing0.5.14 needs one manual replacement to gain updating;
  school policies may still require administrator approval. A loaded extension
  may require a student-chosen editor reload in earlier downloads. Mac0.5.43
  lets **Install and Relaunch** reopen Zero and verify the updated extension.
  Its isolated Zero editor windows reload when idle through VS Code's native
  Reload Window command, retaining normal unsaved-buffer safeguards. Running apps
  and Zero operations defer reload; ordinary Code profiles are untouched.
  Upgrading from0.5.33 or earlier still needs one manual Zero reopen/editor reload
  because those installed updaters contain the previous handoff.
  Earlier releases included signed/notarized Mac0.5.43 and an unsigned Windows
  preview. Native setup uses a `Zero` folder
  in the user’s home with no location/name picker. Current native source starts
  with Preparing Zero and automatically places or updates installer files while
  preserving the entire student project; an unrelated folder named Zero is
  refused. Mac0.5.12 automatically opens the editor once after
  final readiness verification, with an explicit retry if opening fails and no
  repeated launch on later checks. The first student app run remains a choice.
  Published Mac0.5.11 still offers Open Zero at completion.
  Previous Mac0.5.10 downloads retain their original Set up Zero and Update Zero
  confirmations.
  Published Mac0.5.14 ships a persistent Zero.app with an Applications shortcut
  on the DMG. Students drag Zero into Applications, open it for first preparation,
  and use that app to reopen the isolated editor later. Successful handoff closes
  the preparation window; healthy reopening verifies owned runtime/readiness and
  restores the saved editor session without kit copies or backups. Student work
  and later editor choices remain intact. The bundled guide is updated for13.
  See [native setup](INSTALLER.md).
- An optional settings-only profile follows the system light/dark appearance with 500 ms autosave;
  the sidebar also supports dark themes. Import the profile before installing
  the local VSIX and Java extensions in it. The standard build shortcut runs
  the app; optional F6/F7 bindings stay separate.

Routine Git, publishing, export and library results appear in the sidebar's live
status and Zero Output, without success notifications. Routine status uses short
results such as “Pushed to main”, “Merged to main” and “Export ready”; commit
hashes, sizes and longer guidance stay in Zero Output. Verified published apps
open through Run options → Publish & open app; completed exports keep
Preview export/Save ZIP/Share export actions there. Errors, warnings, required
choices and the first-publication warning remain visible through native prompts.

Local source adds a slim publishing stage bar beneath this status, mirrored on an
open Start Page. Real build, upload, deployment, verification and browser-opening
boundaries advance it; its moving current segment represents unknown duration,
with no estimated time percentage. Reusing a current app or resuming a saved run
counts only the work followed. “Checking live app” and “Opening in browser” stay
active until verification and browser launch settle. Final success, failures,
cancellation, required actions and the end of local polling clear the bar; a
remote run can still be pending for a later explicit recheck. Project switches
hide the previous project's bar. Released kits retain their bundled behavior.

## Repository and upload contract

Current local desktop source uses Zero's `zero-github` provider with browser
authorization for new connections, with no device-code option. Browser-issued
tokens renew through the first-party server; existing device sessions retain
secretless GitHub renewal. Both use the same guarded SecretStorage lifecycle.
Native ⋯ → GitHub Account… offers Change GitHub account and Sign out.
Sign out clears only Zero's local connection; it preserves
projects, Git history and other extensions' accounts. Account, token or session
changes invalidate pending remote work. There is no password/token entry form.
Native ⋯ → Repository Actions → Create a repository collects a name, explains that subsequent
pushes make source and included files public, creates an empty public repository
under that personal account, verifies access and connects the open original local
project. It does not push source. New project
creates from the current starter and clones into
the chosen location. There is no GitHub Classroom flow.

Connect accepts ordinary GitHub HTTPS repository URLs. It initializes/adds
origin only in the exact standalone student Git root, with confirmation before
replacing origin. It rejects nested projects. Connection is local: it does not
verify remote ownership, existence or access and does not upload.

`zero.uploadMode` defaults to `live`. Nothing uploads or publishes on activation,
sign-in or connection alone. Explicit Publish saves open files, commits changes
through the existing message input when needed, pushes unuploaded commits, then
deploys that exact version. Already committed work needs no new message; a clean
uploaded main skips uploading. Cancellation or upload failure stops deployment.
On a change branch, Publish asks the student to finish with Merge to main first;
it never switches or merges branches. Publish & open app opens the latest verified
deployment and Zero Output includes the actual URL. The browser address is the
playable link; saved-link commands remain available in the palette.
First/new-destination Publish shows a short warning
that the app and included assets will be public;
later explicit Publish actions revalidate and update that approved site without
another destination dialog. Publishing setup continues through its upload without
a second publish confirmation. The App requests Contents, Workflows, Actions and
Pages capabilities on permitted repositories. First-time Publish creates a missing
Pages site with GitHub Actions as its build source, using the separately approved
Administration write grant. Existing sites, domains and repository visibility are
not changed. An installation that has not approved the grant gets one GitHub
permission-approval action instead of manual Pages settings. Before committing,
Publish upgrades only allowlisted, untouched older Zero helpers to the bundled
browser-supported source; custom helpers are preserved and require review. Build
locks left by a stopped, identifiable build are recovered automatically; active
or uncertain owners remain protected. Commit & push shows **Preparing commit…** on its
button while checking the project and GitHub access, then **Committing & pushing…**
after confirmation. Progress clears on completion, cancellation or failure.
It saves files and opens an empty input labeled **Commit message**, with the small
`<Enter> to confirm · <Esc> to cancel` helper used by Zero's text-entry popups.
Repository and branch remain in the sidebar;
submitting the message proceeds directly.
It validates and stages the captured changes, commits when needed and pushes the
captured destination/SHA,
then checks the remote branch before reporting success. A failed push can leave
a local commit. After GitHub sign-in, Zero fills missing Git name and email
settings in the open trusted Zero repository using the signed-in username and
GitHub `noreply` email. Existing settings are preserved. This also applies when
a new or existing project is opened after sign-in. Optional explicit
`simulation` remains available for maintainer/teacher testing: Commit & push,
New branch, Update from main, Merge to main and Publish simulate without saving files or performing
Git/network actions.
Tutorial repositories use the same GitHub workflow; only legacy local-only markers remain blocked.

The following historical workflow describes earlier prototypes. The current simplified milestone uses native Source Control for unsupported updates and conflicts; the earlier custom conflict choices, cancellation and restore remain unavailable.

The individual flow uses main for completed work and one short-lived branch per
change. A new empty repository starts with Commit & push on main.
New branch creates a feature from committed **local main**. If work is uncommitted,
it asks before carrying that work onto the new branch without committing it. It does not
contact GitHub, download main, check remote name availability or require sign-in.
Its local validation checks root/refs/worktree/operation state and rechecks changed
file contents when work is carried. Repository actions remain visible for local Git
projects while signed out; uploading and publishing keep their connection gates.

**Update from main** is a separate repository-menu action. It gets the reviewed
GitHub main commit without uploading. On main or a feature, it fast-forwards or
combines both committed histories; ahead local commits are kept. Run the combined
app before pushing. The reviewed SHA is pinned; later remote advances require a
later update. **Update branch from GitHub** separately gets changes to the same
remote feature branch, for example from another computer.

When Update or Switch branch encounters uncommitted work, Zero offers an explicit
**Save checkpoint & update/switch**. This makes a local commit without uploading;
cancelling the prompt makes no Git change. A clean New branch and routine Commit & push/Merge
have no extra confirmation. Clean retries push saved commits without asking
for another commit message. The sidebar says **Push commits** for matching pending
commits and **Commit & push** when new file changes need saving.

Text conflicts offer local versus incoming choices for one conflicting section
at a time, keeping automatically combined edits. Main uses **Keep my changes** /
**Use GitHub’s changes**; a feature updating from main uses **Keep this branch’s
changes** / **Use main’s changes**. Binary and modify/delete conflicts use explicit
whole-file choices. Complex rename, unusual-mode, oversized or ambiguous marker
content stays in native Source Control. Full text comparisons use read-only
virtual documents. A managed merge records only local IDs/fingerprints in .git;
a window reload can resume it. **Cancel update** restores its starting committed
checkpoint only if refs, index and files still match. Later external edits stop
automatic recovery and are kept for native review. No central storage or backups
service is required. Crashed operation locks conservatively require native review.

Commit & push saves and uploads the current branch. Run and check the app before
Merge to main. The local prototype records a two-parent merge with a named change
marker, pushes its exact commit without force, confirms it, then advances local main
with a compare-and-swap and switches to main. A rejected stale-main push keeps the
feature and commits: Update from main, resolve if needed, Run and retry Merge. An
interrupted push retains a local pending record for retry. If the feature changes
while a push is uncertain, the local prototype checks GitHub and preserves the newer
branch commits. Any retry push requires an explicit Merge after showing its commit
and repository. Independent source review passed; actual editor acceptance remains outstanding.
Merge keeps the feature branch locally and on GitHub. The branch menu on clean
main offers manual deletion of local branches already included in main.

After a push failure, Zero distinguishes saved local work from remote success.
Behind-main failures offer Update from main; behind-feature failures offer Update
branch from GitHub. Offline/auth/access/protected-main failures retain the local
commit and give a retry, sign-in, access or feature-branch action. Interrupted
confirmation offers **Check GitHub status**, which reads the exact recorded branch
and SHA without pushing. Newer local work is preserved. Confirmed success followed
by a local edit remains remote success, with newer local work reported separately.
Account, destination, source, trust and live-mode guards remain in force. PR
integration is deferred; repositories requiring a PR use GitHub/native tools.

After confirmed pushes and updates, Zero refreshes only the matching origin remote-
tracking ref using guarded compare-and-swap, without fetching or changing user
upstream configuration. That corrects native SCM ahead counts for existing
upstreams. A newer/divergent/symbolic tracking ref or changed origin is preserved
and produces a metadata warning; remote success remains reported truthfully.
Native Git may still offer Publish Branch for a feature with no configured
upstream. The source and published downloads remain separate; older kits retain
their bundled flow and feedback.

Live transport uses transient credentials from the captured Zero GitHub App session.
It requires Git 2.31+ for runtime credential configuration and rejects older Git
before credential dispatch.
Capture verifies the account remotely once. Checks within that operation reread
SecretStorage under the cross-window lock using a private receipt bound to the
exact verified session, credentials and App configuration. Changes, expiry and
sign-out invalidate it; ordinary session lookups still verify remotely. The first real transfer in each explicit operation checks repository/installation
access. Commit & push also compares this with the identity captured before its
message input. Subsequent confirmation in that same operation reuses access
validation while rechecking the session and project; GitHub server refusal remains
authoritative. There is no cross-operation permission cache. Remote revocation is enforced by actual server requests, not
the local receipt. Expiring tokens are stored in VS Code SecretStorage.
Git transport injects them only into guarded credential-bearing children
temporarily; they do not appear in Git configuration files, command arguments,
URLs or logs. No client secret or App
private key ships in the extension. It has no custom password/token UI. Automated checks mock
sessions and intercept transport; they do not prove a real upload.
The same guarded transport permits only exact-destination pushes, branch-head
queries and SHA-pinned fetches needed to update main. Local Git receives no native
credentials. Zero's separate clone service also authenticates only its exact
verified destination. General Source Control and terminal network commands do
not automatically inherit Zero's credentials. An experimental, default-off
native Git bridge is available only through explicit User Settings in a trusted
window; its broader authority and acceptance limits are documented in
[Development](DEVELOPMENT.md#native-git-sign-in-prototype).
The student buttons continue to use guarded transport independently of that
prototype. Preparation queries remote main without changing local files/refs;
the reviewed executor performs updates, with drift/session checks throughout.
An exact main commit reviewed by Sync and already present locally is not fetched again;
live remote-head checks and source/ref mutation guards remain in force.

Copy Repository Link returns a page URL for separate Pika submission. A copied
link does not establish that code was uploaded or that the remote is current.
After Finish, verify completed files on main after a real upload, then submit the
link separately in Pika. A branch upload alone does not finish a change on main.

## Integration contract

`zero.json` marks a student project in the workspace root, or its
`student-template/` child for kit development. The project includes `mvnw`,
`mvnw.cmd`, `pom.xml` and `.vscode/tasks.json`. Normal Run, setup Run test and
the configured Zero run task use the project wrapper with `clean compile javafx:run`
to build and launch native JavaFX in that project;
cleaning avoids stale classes from the Java language server. Arguments are
passed separately from untrusted text.

The default build task has type `zero`, task `run` and matcher `$zero-java`.
The extension TaskProvider owns sidebar and shortcut runs. A separate wrapper
task supports running without Zero. Java language diagnostics require
`redhat.java`; `vscjava.vscode-java-debug` supplies Java debugging support.
The starter targets Java 17, uses pinned JavaFX 21.0.12 and needs a supported
JDK 17+ for the manual/developer path. The native Zero app manages a separate
verified Java 21 installation for its Run and browser-build commands. Launcher
selection overrides inherited Java settings only in Zero child processes.
Zero repairs Java-owned settings in its isolated editor, preserving other
preferences; ordinary VS Code profiles, shell files and system Java remain
unchanged. Its Zero Java terminal skips user shell startup overrides. Missing
private Java requires repairing Zero rather than silently selecting a system
JDK. Java 17 remains the source compatibility target. The Java editor extension
uses its own bundled tooling runtime, which can require a newer Java version.
This behavior ships in Mac0.5.54 and the Windows0.5.54 unsigned preview; older
immutable installers retain their original behavior.

## Verification and distribution limits

See [VERIFICATION.md](VERIFICATION.md) for actual local checks and their scope.
The earlier native-provider trial and later development-host App/device-flow
sign-in, selected private clone and guarded push are recorded separately in
[the identity plan](ZERO-IDENTITY-PLAN.md). Empty-account onboarding, App-created
repositories, renewal/revocation, account switching, Pages setup/repeat publishing
and browser identity still need observed acceptance. Registration, mocks and a
released installer do not establish those live results. The current MVP targets
Mac with Apple Silicon and Windows; Linux and Intel Macs are unsupported.
Zero Studio is available from Microsoft Store; an older standalone preview and
manual ZIP remain separate. Physical Store installation and update acceptance
remain pending; see [the release ledger](RELEASE-LEDGER.md).
Physical Windows, school
restrictions and novice classroom pilots still need verification. Retained
universal/cross-platform artifacts and historical checks do not expand support.
First-time builds need internet for Maven/JavaFX. Use the [pilot checklist](CLASSROOM-PILOT.md) before
cohort adoption. Current source uses the [Zero Source-Available License](../LICENSE).
Individual personal use is free; organizations need an approved, paid license.
Contact info@codepet.ca for pricing. Personal starter/example editing and
noncommercial app sharing are permitted. Changes to
Zero itself and commercial use require prior express written consent for material
offered solely under that license; prior MIT rights remain intact;
upstream wrapper notices apply separately to the wrapper.


## ZeroHub alternatives and core promotion

Multiple component libraries can coexist. Related classes share a library and
exact version; individual classes remain discoverable. Verified numeric GitHub
repository IDs and permanent slugs determine stable identities: repository 12345
and `health-bar` yield `lib-r12345-health-bar`, imports such as
`zero.lib.r12345.health_bar.HealthBar` for a new library and Maven coordinate
`ca.codepet.zero.contrib.r12345:health-bar:0.1.0`. Account/repository renames do not
change packages or coordinates. Contributor credit follows verified GitHub identity.
Previously published `zero.contrib` imports remain valid for their exact releases.
Libraries update only when the user chooses a version.

Preferred choices and promotion into core remain deliberate future decisions
based on usefulness, API stability and maintenance. They do not change installed
pins. See [the adoption plan](GITHUB-SHARING-PLAN.md) and
[single-repo boundaries](ARCHITECTURE.md).

## Tutorial-first installation — 2026-10-19

Mac 0.5.43 opens the Zero Start Page in an empty editor window with the sequence
Sign in to GitHub → Install Zero for GitHub → Start tutorial. A saved session is
checked read-only on launch. The clone opens Main beside Tutorials. Existing
student sessions resume normally. The completed bundled Hello World project is
only an explicit Setup help → Test installation action, opens in a separate
window labelled Installation test, and never automatically opens tutorial lesson 0.

## Searchable project picker

Current source changes **Clone from GitHub** to a native searchable picker.
**Recent projects** on this Mac appear first, ordered by last open, followed by
**Your Zero repositories** ordered by latest push. **Paste a GitHub URL…** remains
available while loading, after failure, and while filtering. Choosing a recent
entry validates and opens the existing Zero folder without cloning it again.

History records successful Zero clones, local opens and the currently opened
project, capped at20 per numeric GitHub account. It starts with this feature; it
does not infer earlier work from filesystem timestamps. Missing or unmarked
folders and the bundled setup starter are omitted. Other accounts' history is
not offered. History storage failures do not prevent opening projects.

GitHub discovery reads only repositories accessible through the same account's
Codepet App installation and recognizes bounded root/legacy zero.json markers.
Results load progressively; selection, Escape, disposal or account drift cancels
pending requests. A20-second discovery budget and bounded pagination keep the
picker usable; truncated or unavailable results retain the URL fallback. Existing
clone/account/destination guards remain. Mac0.5.43 ships this picker; earlier downloads retain their bundled clone flow.
