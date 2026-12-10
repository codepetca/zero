# Zero shared design

Start here before future UI work. This file records the shared visual direction
and its approval status. [UI and UX guidelines](docs/UI-UX-GUIDELINES.md) remains
the canonical interaction, accessibility and verification standard; follow it
rather than copying its rules into individual components. Product behavior stays
in [Product](docs/PRODUCT.md), and commands in [Development](docs/DEVELOPMENT.md).

## Current interaction rules

Owner browser repair refinement, 2026-11-28. An explicit Browser Run, Export,
Publish, or Publish to Jam restores missing bundled project tools and continues
the same action. Show progress and recovery guidance in the existing feedback
area. Keep **Repair and continue** available when enabling browser checks.
A change to a complete browser toolset still requires explicit confirmation.

Owner reporting refinement, 2026-11-26. Place the Terms, Privacy Notice and
checked public-reporting checkbox on the first Start Page. **Start building**
saves the selection, which carries across updates. Closing the page saves no
choice. Keep sidebar errors concise with **Show Problems** or **Repair and
continue** when relevant. Keep **Report a problem** in the Zero sidebar menu. With reporting
enabled, eligible reports send silently and manual reports send directly.
A one-off manual report still asks before sending when automatic reporting is
off. Public reports contain structured technical data only.

Owner header refinement, 2026-11-10. Show **Beta** as plain text beside the
Zero wordmark, with a full click and tap target and visible keyboard focus.

Owner layout refinement, 2026-11-10. ZeroHub, the tutorial reader and Docs
share the sidebar and content layout. Keep section-specific navigation,
including the lesson picker, ZeroHub's section links, and the API method
search and category index.

Owner ZeroHub refinement, 2026-11-10. Expand the selected section's options
under its sidebar button and keep the selected view in the content pane.
Under **Jams**, show **How jams work** to everyone and **Create a jam** only to
accounts with hosting access. Keep the sidebar free of the discovery blurb.
Put **My Projects** under **Projects** and **My Libraries** under **Libraries**.

Owner ZeroHub refinement, 2026-11-17. Put **How app listings work** in the
**Publish an app** guide, with **My Projects** available from the sidebar.

Owner ZeroHub sidebar approval, 2026-11-10. Use the Soft highlight design.
Submenu links have no underline, and the current row has a subtle accent fill.
Put **Share a game** under **Projects** and **Share a library** and
**Requests and results** under **Libraries**.

Owner ZeroHub grid approval, 2026-11-10. Use the Compact grid when the
sidebar and Projects pane sit side by side. Keep the square previews and
existing control sizes. Keep the roomier cards on narrow screens.

Owner text overflow refinement. Fade horizontally clipped titles and labels
in Zero's own UI. Keep the full text available to assistive technology and
through existing tooltips or details.

Owner wording refinement, 2026-11-10. Call published work in ZeroHub **apps**
in listing controls. Use **app listing** where the copy needs to
distinguish the public card from the app hosted on GitHub Pages. Use
**Add to ZeroHub** and **Remove from ZeroHub** for visibility actions.

Owner sidebar refinement, 2026-11-09. The branch menu offers **New branch…**
and lists the other local branches directly. Creating a branch carries current edits
forward. **Commit** saves locally. **Sync** works on the selected branch,
including main, and creates the matching GitHub branch when needed. Show both
commit counts when available. Otherwise the button reads **Sync**. Disable Sync
when the latest comparison confirms a match and there is no sync reminder.
Use the existing sidebar status area for the latest result or next step. Routine
branch checks and retries need no extra messages, dialogs or recovery buttons.
Keep **Update from main** in the feature branch menu and exceptional Git recovery
available through Source Control.

Owner sidebar refinement, 2026-11-08: keep the branch name prominent as a dropdown for switching or creating
branches. Keep the history
icon, but omit recent commit rows, the routine matched-GitHub message, the
Check connection button and Review changes from the Project pane. Continue
automatic checks and show actionable sync and recovery states.

Owner sidebar refinement, 2026-11-07: keep the repository name on one line,
truncating long text while retaining the full text on hover.

Owner sidebar refinement, 2026-11-05 (local source): name the controls pane
**Project** and the student file tree **Files**. The Project header offers New
project, Clone and Open; the Files header retains file creation. Use a compact
branch selector and separate Merge and History actions. History opens a
read-only editor view.
Keep the existing per-file review and recovery choices. A finished change offers
Undo with a destination/file preview and explicit confirmation; stage the correction
without uploading. Existing authentication, trust and file safety guards remain.

Owner publishing progress refinement,2026-10-27 (local source only): retain the
changing publishing status and add one slim native-theme stage bar beneath it.
Completed stages fill; the current stage moves while its duration is unknown.
Reuse and resumed runs count only their applicable stages. Keep it active through
live-page verification and browser launch, then clear it before the final result.
Errors, cancellation, required actions and stopped local monitoring clear it.
Respect reduced motion and high contrast. No installer or website publication.

Owner publishing refinement,2026-10-26: the Run dropdown has one **Publish & open
app** action. Save and verify the latest app, reuse its verified current publication
without compiling/uploading, otherwise publish it before opening. Never open an
outdated page after cancellation, failure or intervening edits. Latest owner
refinement,2026-10-27: after a verified publication, show a quiet **Open published
app ↗** action immediately below Run. It opens the previously published version
after read-only verification, even with newer local edits; it never republishes.
Hide it for another project/repository/account and disable it while busy. Keep
Copy playable link in the advanced palette; the browser address is shareable.
Current source only; published
kits keep their bundled behavior until a separately authorized release.

Owner Files refinement, 2026-11-09. Use the native right-side Git badge and
theme color for file changes. Keep the filename and file type icon free of
duplicate change markers. Refresh changed rows or their containing folders
during edits and routine Git operations. Keep discard confirmations to a
short title and one sentence.

Keep **New** (+) and **Discard All Changes…** in the Files title bar. Show Discard
when there are supported saved changes. Right-click an unstaged modified file
for **Discard File Changes…**. Open Source Control, Refresh, Show All Project
Files and Collapse All belong in the three-dot menu.

Owner Files refinement, 2026-11-16. Clicking a file opens it in the regular
editor, including when it has changes. Right-click a modified file and choose
**Compare with Last Commit** to review its changes.

Owner Files refinement, 2026-11-17. Keep **Show All Project Files** in the Files
three-dot menu only.

Owner naming refinement,2026-10-26: show `java` and `resources` in the student
project tree and destination prompts, matching the real folder basenames. Keep
Libraries and its grouping unchanged.

Owner refinement,2026-10-26: in the Student Explorer, remove the ZeroHub
and file-creation controls from the controls panel. File creation belongs in the
native Files header's New menu and tree context menus; ZeroHub belongs in the Files overflow.
Keep the existing guards and supported host controls. After reviewing the working
preview and its requested refinements, the owner continued with local adoption
on2026-10-26. Student Explorer is the local source default; explicit Standard
Explorer choices are preserved. Publication and releases stay separate.

Owner decisions consolidated through 2026-10-21. These are the current rules and
supersede conflicting wording in the older dated notes below. Preserve them
when adding features; a new feature does not reset the agreed interaction style.

- Use one primary **Run**/**Stop** button. It offers Stop while queued, checking,
  compiling or running; show disabled **Stopping…** until owned work settles.
  A connected, ready project adds an adjacent **Run options** arrow with
  **Publish & open app** or **Publish to Jam** for a linked Game Jam repository.
  The main click still runs locally; disable the publishing
  dropdown while running or stopping. Mac 0.5.34 includes this split control.
  Failures and closing the native JavaFX window return to Run. Preserve explicit
  Run App/Stop App palette commands and existing cancellation/generation guards.
  Run saves and builds through the project Maven wrapper, opening a desktop
  JavaFX window; Stop cancels the build or app process. Local Run has no browser
  compilation or Open in browser action. Publish app and advanced Export for web
  retain browser compatibility checks and production compilation; explicit export
  preview remains available. Mac 0.5.34 ships native Run; earlier
  downloads retain their bundled Run behavior.
  When the Java extension offers **Run Java** for the project's app entry
  point, it uses the same Zero run action.
- Keep a native **Zero** status-bar action in Zero windows so students can
  return from Source Control or other panels to Explorer and the Zero controls.
  It is navigation only, available independently of sign-in or busy work.
- Keep the current panel height; show the Zero mark only in its existing native
  activity-bar/view icon. Do not add an in-panel heading or alter host CSS/DOM.
- Use one short title above routine text inputs, such as **Class name** or
  **Commit Message**. Omit explanatory copy; put the small
  `<Enter> to confirm · <Esc> to cancel` keyboard helper below the input and show
  validation errors when needed. Keep
  consequential destinations and public/destructive changes concise and explicit.
- Use native Explorer for files, with Zero controls and teaching helpers in the same sidebar. Use supported
  VS Code APIs, native themes, accessible keyboard behavior and the existing
  visual system. Avoid extra headings, duplicate controls and explanatory clutter.
- Reuse the sidebar's native dropdown appearance across editor screens. Shared
  controls live in `extension/media/controls.css`; extend the existing component
  instead of copying its styles. Record repeated patterns in
  [editor components](design/EDITOR-COMPONENTS.md) and compare actual renderer
  states in the local `/components` prototype before introducing a new variant.
- The **Zero Start Page** owns onboarding. **Zero Web** opens the latest
  lessons after connecting GitHub. **Sign in to Zero** and
  **Project ▾ → New / Clone / Open** support project work. Students use Project
  → New and follow the lesson’s starting code; there is no tutorial scaffold button.
  Show the page automatically in an empty Zero window; preserve existing editors
  and restore its native editor tab. Reopen it through **Zero: Start Page** or the
  sidebar’s **⋯ → Start Page**.
- The Start Page heading shows the Zero mark and **Zero**, with the **Zero Web**
  open-in-browser icon beside the title. Show the installed Zero version below
  the title. On distributions with a native updater, place **Check for updates**
  beside the version as a text button after first-time setup (owner direction,
  2026-11-27). Below the version row, show the profile icon and GitHub username
  without an `@` prefix when connected. Include the version in the native Zero
  sidebar title.
  Use the profile icon inside **Sign in to Zero** and **Connect to GitHub**.
  Show **Connect to GitHub** when Zero has saved sign-in and GitHub is
  disconnected. Disable **Zero Web** and **Project** until GitHub is connected.
  Keep **Install Zero for GitHub** and permission recovery contextual to
  repository access. Keep checking and errors visible when action is needed.
  Omit the routine Ready to start line.
- Game Jam joining starts on the website with **Open in Zero** or in
  **Open Game Jams** on the Start Page. Students can also use
  **Project → Join a Game Jam**. A shaded panel on the Start Page groups the full
  rules and eligibility, registration and submission deadlines, and the next
  action. Show **Manage projects** for a registered student, and
  **Continue joining** for a new participant. Joining opens the project picker
  with **New project** first and **Use an existing repository** second. The website directs
  students to this action. Zero saves the repository to the jam registration
  and opens the project. An existing repository opens from a matching local
  checkout or offers **Clone & open** when no checkout is known.
  The linked project’s existing Run menu action reads **Publish to Jam**.
  It publishes to GitHub Pages and submits the verified build to the jam.
  If several jams share the same project, the student chooses a destination
  before confirming. **Leave Game Jam** is a confirmed action in project
  management. The confirmation explains entry withdrawal and rejoining.
- The sidebar is for project development: Run/Stop, native Explorer, contextual repository
  and branch actions, Commit & push, Merge to main and ZeroHub. Empty controls
  offer Open Start Page alongside the Project header menu. A local project needing cloud setup offers GitHub
  setup navigation to the Start Page; local Run/Files remain available offline.
  A ready project shows owner/repository without a duplicate username row. Its
  contextual menu retains repository/account actions; New/Clone/Open project
  choices live in the Project pane header. Keep labels wrapped and fully accessible.
  ZeroHub offers Projects, Libraries and eligible Share project; tutorial/local
  practice sharing remains blocked. Troubleshooting stays in native ⋯.
- Clicking **New ▾** opens **New class…**, **New file…**, **New folder…**,
  **New asset…** and **Copy asset paths** after import in a dropdown beneath New.
  Use native name/location prompts; keep new classes
  ordinary Java beside Main and open new files in the editor. History is
  available in Project; per-file recovery remains
  available in the existing native review/discard/restore choices. No separate tools row.
- Clone defaults to **~/Zero Projects**, with a native location picker to choose
  another parent. Clone opens a searchable native picker: recent projects on this
  Mac first, then the signed-in account's accessible Zero repositories, with
  **Paste a GitHub URL…** always available. A recent entry reopens its local folder;
  it never clones another copy. Repository discovery loads in the background and
  preserves local choices when offline or cancelled. Remember at most 20 projects
  per numeric GitHub account, excluding the bundled setup project.
  Show **Game Jam** on recent repositories with a known jam link in the
  Start Page and GitHub picker. Keep the recent order and open behavior.
  Zero's explicit clone commands use its guarded GitHub App
  transport and a fresh destination. General Source Control and terminal network
  commands do not automatically share Zero's authentication.
  Clone, New project, Open local project and recent projects
  reuse the current VS Code window with native unsaved-work handling. Keep an
  open Zero Start Page available as a tab alongside the destination project.
  Sign-out
  preserves local folders, Git history and the open project.
- Use **New branch**, **Commit**, **Sync**, **Update from main**, and **Merge**
  for student Git actions. New branch and Commit work locally while signed out.
  Sync sends saved commits or applies a safe fast-forward from the same GitHub
  branch. Put progress and results in the sidebar's status area. Use native
  prompts for decisions such as saving a checkpoint before switching branches.
  Show the current repository and branch beside the commit message input.
- Merge keeps the feature branch locally and on GitHub. On main, the branch
  menu offers **Delete merged local branch…** as a separate action.
- Use one **Publish details** screen from **Publish & open app** and **Publish to
  Jam**. Show the public destination, repository and branch, one editable name
  and the cover preview. Include the public visibility warning, workflow sync
  when required, and replacement when the publication can affect an existing
  app or Jam entry. Jam review also shows the named Jam, rules and eligibility.
  Use one final **Publish publicly** or **Publish to [Jam]** action in this
  screen. Keep separate GitHub permission grants, existing publishing file
  upgrade review, and account, destination, source and conflict checks.
  Prefill a readable name from the repository slug and the same generated pixel
  art as ZeroHub for a new project. **Choose screenshot…** adds a square PNG
  and **Use default image** restores the pixel art. Commit and sync changed
  settings to the student's repository on publication.
- Show routine success in the sidebar, without success popups. Use brief results
  such as **“Pushed to main”**, **“Merged to main”**, **“App published”**,
  **“Export ready”**, **“ZIP saved”** and **“App running”**. Keep relevant branch
  or library names. Put commit hashes, sizes and longer guidance in Zero Output.
- Keep warnings, errors and required decisions visible. When attention is needed,
  include the next step: for example, **“Branch updated. Run App, then Merge to
  main.”** or **“Choose a merged local branch to delete”**. A concise
  message must still describe the actual outcome accurately.
- In publishing feedback, offer the next relevant action, such as **Check
  deployment**, **Check upload**, **Recheck GitHub permissions**, **Open GitHub run**, **Retry
  publishing**, or **Retry submission**. When an upload stops before deployment
  and Zero has cleaned up the temporary bundle, say that the project is saved
  on GitHub. Show when the public build is verified, including during browser
  handoff. After ZeroJams accepts the submission, show **View submission** and
  **Open game** in the feedback. Opening the browser is a separate action for
  Jam entries.
- Keep **Publish & open app** in Run options and **Preview export / Save ZIP /
  Share export** for completed exports. The browser address shares the app; saved-link
  palette commands remain available without duplicate sidebar or overflow controls.
  Owner refinement2026-10-27 removes the separate Open published app link below
  Run; keep the faster unchanged-app check within Publish & open app.
  Subsequent owner refinement adds **View published app** to that dropdown after
  a successful publication: open the saved site directly without publishing or
  checking local edits, account access or the live page.

These are student-product interaction decisions. They do not authorize agent
pushes, merges to the integration branch, public publication, releases or account
changes. Ordinary Java, explicit object updates, student-owned repositories and
separate Pika submission remain the product baseline.

## One Zero sign-in — owner decision, 2026-11-11

Use **Sign in to Zero** for account entry in the managed desktop and website
flows. GitHub remains the identity provider. One explicit desktop sign-in
uses the GitHub App grant from the WorkOS exchange and checks it before saving
the expiring GitHub credentials. Repository installation and repository
selection remain separate, explicit decisions. Keep signed-in status compact.
Signing out of the editor clears the account and GitHub session while
preserving established offline access to local projects. Web browsing,
downloads, lessons and Play remain public. Browser and editor sessions are
stored separately.

Owner clarification, 2026-11-12. In My Projects, show **Signed in to Zero.**
when the website confirms the Zero session and GitHub access is missing.
Put **Connect to GitHub** below the status when the connection is available.
Show the GitHub handle and the user's app listings once GitHub is connected.

The desktop browser return centers **Return to Zero** with the Zero mark
immediately before **Zero**. The page tells students to close the tab and
check the app as sign-in finishes. Cancellation and errors use the same
layout and direct students back to the app to try again. Browser pages follow
the browser’s light or dark preference.

## Shared GitHub identity — owner decision, 2026-10-18

The local, unreleased source uses one public Codepet-owned GitHub App for native
development and optional ZeroHub stars. Codepet Zero is registered under
`codepetca`, and the public App IDs are pinned in source. Live acceptance,
production activation and an authorized native release remain pending. Published
kits keep their original behavior. This section supersedes the older VS Code
GitHub-provider and browser-only repository-creation decisions below; those dated
entries remain historical design records. See [the identity plan](docs/ZERO-IDENTITY-PLAN.md).

Use GitHub browser sign-in through Zero's supported `zero-github` provider and
native editor controls. Store expiring credentials in VS Code SecretStorage;
no password or token-entry form. Show username as the account label and bind
remote actions to its numeric GitHub ID. Sign out disconnects only Zero on this
computer, preserves local work and leaves other extensions' accounts alone.
Keep local Run/files available offline after initial build setup.

Recommend selected repositories when installing the App. Repositories the App
creates gain access automatically; never silently select all repositories.
New project collects a repository name and location before creating a public
repository, verifying, cloning and opening. Lessons supply their starting code. Create a repository
for an existing original local project collects a name, explains that subsequent
pushes make source and included files public, creates an empty public remote and
connects without pushing. Existing/cloned repository visibility stays unchanged.
Preserve recovery links and partial folders
after uncertain creation or clone failure; do not silently retry creation.

The same App serves optional browser sign-in, with separate browser/editor
credential families and no automatic pairing or token transfer. An ordinary
browser user token can carry the installed repository permissions as well as
starring. Do not describe it as star-only or imply that desktop sign-in creates
a browser session. Browsing/learning/playing stay public; the browser currently
requires reconnection after eight hours.

Publish automatically sets up a missing Pages site after GitHub approves the
reviewed Administration write grant. Preserve existing sites, custom domains,
existing/cloned repository visibility and the single public-destination warning.
Untouched allowlisted older helpers update before the normal commit review;
confirmed stopped browser builds recover their stale locks automatically.

## Tutorial tab and browser actions — accepted 2026-10-16

Owner selected the second tutorial concept: ordinary Java on the left and a
native Tutorials editor tab beside it. Preserve the canonical lesson wording,
target illustration, short numbered tasks and optional full explanation/code.
Open in browser opens the current hosted lesson. The native-default Run decision
in Current interaction rules supersedes this concept’s managed Zero App tab and
its local Open in browser action. Explicit browser export preview remains
available through Export for web.
The panel supports native detach/reattach and restoration of reading position.
Actual Mac/Chrome acceptance and combined visual comparison are recorded in
[design QA](design-qa.md). Git-tab exploration remains parked. The newer account
and repository-menu rules above supersede the sidebar shown in the concept.

## Approved and proposed

### Remembered website preferences — 2026-10-16

These are the owner's continuing design defaults. Preserve them in future website
work unless the owner requests a change. Prefer a subtle appearance and keep the
current task's content visually prominent.

| Surface | Default |
| --- | --- |
| Tutorials | No Previous links or horizontal dividers, including section/footer rules. |
| Tutorial heading | Show the current project name in title case: Greeting App, Study Quiz or Coin Game. |
| Tutorial summary | Show the large lesson title below the project heading. Use “Summary” inside the clearly visible purple-tinted card (stronger in dark mode) containing actions, Done and image; columns on desktop, stacked on phones. Omit short description labels. |
| Lesson ending | Close the final code/explanation section with a short encouraging message in plain text. |
| Tutorial steps | Highlight numbered step titles with subtle theme backgrounds. |
| Secondary guidance | No generic setup or continuation cards; keep lesson-specific notes muted and unboxed. |
| API reference | Category titles scroll away; each method name sticks through its own details. |
| Learning and documentation | Tutorials are the single learning path; Docs is the API reference. Explain startup, appearance, objects and screen flow in the relevant lessons. Keep setup help and teacher material separate, and maintainer records in the repository. |
| Scrollbars | Transparent tracks matching the surrounding background, with thin muted thumbs. |
| Website title | Use the approved theme-aware Zero icon followed by lowercase **zerohub** as one word and the existing Beta control. |
| ZeroHub Projects | Square previews with a contrasting top row and a fade for long titles. Play counts sit at the top right. Select the title to open project details. Leave the bottom of the preview clear. Mute previews that cannot be played. Owner refinement, 2026-11-24. |
| ZeroHub Play overlay | Published Projects and Game Jam cards expose Play on thumbnail hover and keyboard focus, with Play visible on touch. Game Jam paging shows the entry range and up to 30 eligible games per page. |
| ZeroHub Play | Play in Browse Projects and the Jam gallery opens in the current tab. Browser Back returns to the gallery. Owner decision, 2026-12-03. |
| Game Jam organizer controls | Center **Play Jams** below the jam description when the gallery is open. Organizers see the pencil **Edit** button below it, or on its own before the gallery opens. Give **Edit** a solid fill using the jam theme. Center organizer counts beneath the buttons on the jam background. Owner refinement. |
| Website account | The header shows a GitHub avatar when signed in. Match the visible avatar to the height of the Zero mark and keep a 44 px click and tap target (2026-11-10). Its dropdown holds sign-out and appearance settings. |
| Themes | Apply the same choices in light and dark; the root page follows the selected theme too. |

Keep the sidebar, Next lesson action, search, code copying, deep links, accessible
focus and ordinary scrolling usable. See the dated corrections below for details.

| Surface | Status |
| --- | --- |
| ZeroHub home, shared headline and unified Downloads | Owner-approved 2026-12-03. Home opens Projects. The purple **zero** link opens Downloads. |
| Shared Learn/downloads design in light and dark | Owner-approved 2026-10-13; applies to the tutorial reader and Downloads. |
| Minimal editor sidebar in light and dark | Owner-approved 2026-10-13: one Run/Stop, GitHub and ZeroHub view; idle status hidden; Sign in/username; New branch; Tutorials/Setup overflow. Native VS Code adaptation remains required. |
| Docs reader | Owner-approved 2026-10-14 API mock: method/category sidebar, search and concise entries; preserve current shared navigation, themes and code copying. Setup and longer guides stay linked. |
| ZeroHub examples | Owner-requested 2026-10-13; minimal original-project starter, four practice projects and three optional advanced projects; maintained complete downloads, real previews and source links; no Examples top-menu entry. |
| Community Hub | Existing library/project contracts and publication behavior retained. |

Review the runnable [design playground](design/playground/README.md) before
accepting a proposal. The playground is an isolated visual review surface;
its controls and status examples do not establish editor, download or upload
behavior. Owner approval authorizes applying this design to Learn/downloads and the sidebar.
It does not authorize release changes, publishing, pushes, deployments or credentials. Keep release 0.5.8 frozen;
signing and physical Windows verification remain deferred.

## Shared baseline

Reusable explicit-color SVGs and PNG export instructions are in
[Zero icon assets](design/brand/README.md). Owner-selected2026-10-18: softened
slash corners and20%thicker circle/slash (2.4-unit stroke,0.6-unit slash corner
radius on the24-unit canvas). Use the purple transparent mark on light web
surfaces. The2026-10-20title correction uses a transparent light-purple icon on
dark web surfaces; browser/share icons keep the white-on-purple inverse.
Derive theme-aware editor and native raster geometry from these shared assets;
keep action icons distinct from branding.

Use the existing Zero brand assets. Preserve the restrained white/purple
identity and `#683bef` accent. [Shared tokens](design/tokens.json) describe the
approved palette, typography, spacing and control treatment; adapters translate
those roles to each surface. The approved dark companion applies to Home, Learn and Downloads; host theme roles govern the sidebar. Avoid extra decorative colors, gradients, shadows and illustrations.

- **Typography:** native system sans-serif for web prose, with a compact readable
  hierarchy. Code retains a monospace face. Use the editor's selected font and
  size in VS Code rather than forcing web typography into its shell.
- **Spacing:** use the shared spacing scale for related controls and generous
  separation between decisions. The landing keeps its centered, sparse group;
  Learn can use a bounded reading width; editor content follows sidebar density.
- **Surfaces and corners:** light web surfaces stay white with subtle neutral
  boundaries. Dark Learn surfaces use the paired semantic tokens. Keep corners
  modest (about 6px on web actions); avoid turning every paragraph into a card.
- **Icons:** small, familiar icons support action labels, never replace essential
  wording. Use Lucide icons for website actions and controls, retaining the Zero
  mark and supported native editor icon conventions.
- **Focus:** visible focus is distinct from hover and selection. Web focus uses the
  reviewed focus token; editor focus follows host theme and high-contrast colors.
- **Actions and errors:** maintain one dominant action per decision, restrained
  secondary actions and plain state text. Error examples pair the condition with
  an actionable recovery; color alone does not convey Ready or Error.

## Surface adaptations and review scope

Home uses the existing Projects gallery and shared Account menu. Show
**Learn to build from zero** above Projects, Libraries and Jams, with the purple
**zero** link opening Downloads. Keep the existing Play overlay and compact
desktop gallery. At narrow widths put the available Hub sections in one row
with icons and show the selected group's options below it. The unified
Downloads page groups Mac, Windows and Windows Portable in one list and puts
the portable setup instructions under a disclosure. Published release metadata
governs availability. GitHub connection also remains available in the desktop
welcome. Tutorials opens lesson 0 directly with its lesson sidebar.

The editor adapts shared hierarchy and roles through VS Code theme variables and
supported extension APIs. Honor user-selected light, dark and high-contrast
themes, fonts, keyboard behavior and focus; do not override the editor shell or
force the web palette onto host controls. Playground sidebar examples are only
Ready/Error review fixtures and do not prove a live extension host.

Keep the option-2 sidebar minimal. Local Run remains independent of GitHub;
ordinary Java, explicit object updates, student-owned repositories and separate
Pika submission remain unchanged. No Hub redesign or behavior/contract change is
part of this review.

Future UI proposals should name their affected surface and approval status,
reuse these token roles, link the canonical guidelines and show the relevant
states in the playground or real host. Record actual keyboard, responsive,
theme and operating-system coverage before implementation acceptance. Screenshots
and browser fixtures do not substitute for native/editor verification.

## Download page — owner update, 2026-11-14

Restore `/downloads` to give the Windows portable school pilot its own entry
alongside the regular platform downloads. Keep the existing Home download
actions and reuse their layout, buttons and theme on the separate page.
The pilot entry reflects the artifact's current availability.

### Historical download routing — 2026-11-11

Platform downloads live on Home (`/`), separate from Tutorials (`/learn`). The
separate `/downloads` page is removed because Home already offers the same
buttons; `/downloads` permanently redirects to Home. Fallback download links and
old `/learn#downloads` links also open Home. Both pages retain the approved
shared light/dark themes.
Verified platform availability and frozen release bytes remain unchanged.

## Header theme control — owner correction, 2026-10-13

Tutorials and Downloads replace the Appearance selector with a single circular
header icon. Moon switches to dark, sun switches to light; accessible labels name
the next action. Default to OS preference until a choice is saved. Narrow and
enlarged layouts allow header wrapping while preserving the44px controls.
Native VSCode adaptation, Hub and frozen0.5.8 remain outside this change.

## Viewport layout — owner correction, 2026-10-13

Tutorials and Downloads use the full available screen width and at least its
height. Remove the centered1200px shell cap; header stays at the top and main
fills remaining height. Longer content grows normally with vertical scrolling.
Keep narrow-screen wrapping, contained code and the mobile lesson/menu controls.

## Minimal extension sidebar — owner approval, 2026-10-13

Keep one continuous Zero view; use native Explorer for files. Run/Stop stays at
the top. GitHub uses visible Sign in/username and New branch/Finish change beside
the branch. ZeroHub has Browse and Share project. Tutorials and Setup help move
to native overflow, Copy repository link stays in repository actions. Idle status
is empty. Existing local-practice, native authentication, reviewed Git/sharing,
simulation and published-release boundaries remain in force.

## Collapsible controls and file viewer — owner correction, 2026-10-14

This supersedes the earlier single-view/non-collapsible arrangement. Restore the
separate Files tree below a native collapsible Zero controls view. Keep Run/Stop,
GitHub and ZeroHub together; collapsing Zero leaves Files accessible. Native
Explorer remains available. Only simulation mode shows the static upload notice.
Native themes, local-practice restrictions and existing command/review guards stay.

## Flow audit fixes — owner request, 2026-10-14

The owner requested all five audited issues fixed. Keep the centered Downloads
stack with a concise setup link and metadata-derived platform/version requirements
below it. The later tutorial-card correction removes the initial-lesson setup
card; setup remains available through Downloads and Docs. Share your work uses the existing shared theme wrapper
and controls; this is no broader Hub redesign. Release bytes stay immutable.

## Tutorial repository workflow — owner decision, 2026-10-15

Tutorials use the same GitHub flow as original projects. At lessons0/3/8 students
create their own repository from the matching empty template, then clone their
copy. Remove local-only/tutorial-ZIP entry paths; keep optional media downloads
and original example ZIP alternatives. Native Start project opens the verified
template path. Templates not yet published stay explicitly unavailable. After
cloning, Run remains offline and independent of an active GitHub session.
Upload/branch reviews, explicit Publish and separate original ZeroHub contribution
rules remain. Preserve current visual design and ordinary Java.

## First visit — owner decision, 2026-10-15

The owner approved one Get started entry and a returning-student tutorial link.
Reuse the restrained shared theme and typography for the public four-step page;
GitHub preparation comes before download, but neither browsing nor downloads
requires website authentication. GitHub handles account creation/sign-in. Link
Downloads back to project creation after installation, and starting lessons back
to this guide. Template availability still follows verified publication metadata.
No account-state detection, website OAuth, forced completion gate, release metadata
change or deployment is part of this implementation.

## Setup wizard — owner correction, 2026-10-15

Show one short step at a time with one prominent action. The first screen has a
single Continue with GitHub link to GitHub's login/account-creation page in a new
tab, then installation. No website OAuth or verified account state. Preserve
Back/Next and bookmarked step URLs; existing sharing links open the final step.
Keep privacy/setup/sharing detail available through concise disclosures and
canonical guides. No forced-height or scrolling restriction.

## Single-page setup — owner correction, 2026-10-15

Supersedes the wizard: show four concise steps together with direct links for
GitHub sign-in/account creation, download/launch, owned project/clone and lesson0.
Keep GitHub separate; no website OAuth, automatic advance, progress state or
Back/Next controls. Preserve ordinary section anchors and optional help.

## Download first, connect on desktop — owner correction, 2026-10-15

Supersedes website setup steps: Home offers Download Zero, with no website sign-in.
Desktop Zero checks its VS Code GitHub connection, offers Connect GitHub when
needed, shows the existing account and leads to tutorial creation. Use supported
native welcome/consent controls, allow Later, and keep local Run available.

### Owner correction — direct platform downloads, 2026-10-15

Restore Mac Silicon and Windows ZIP download buttons on Home. Reuse the verified
Downloads component and release availability rules. Desktop GitHub welcome remains.

## Sidebar onboarding and density exploration — owner request, 2026-10-16

Expose Start tutorial and Clone repository in the existing sidebar. Start tutorial
retains its stable command ID; Clone repository opens supported native Git controls.
Keep the existing two-view controls/Files structure for this functional update.

Three visual density concepts are proposals pending selection: compact grouped
controls, flatter controls without GitHub/ZeroHub headings, and one continuous
controls/file-list view. The last requires integrating the file list into one
supported view rather than hiding VS Code host chrome. Detailed logs belong in
Zero Output/Problems with concise recoverable feedback retained in the sidebar;
no large status/headings/collapsible overhaul is approved by generating concepts.
Actual screenshot and concept paths are recorded in the ignored
.verification/sidebar-onboarding-20261016/design-options.json receipt.

### Selected refinement — 2026-10-16

Owner selected the third displayed concept: one continuous controls/file-list
view. They requested Git/GitHub terminology. Use Commit & push for the existing
commit-if-needed/current-branch push action, and Merge to main for the existing
reviewed merge/push-main flow; preserve the stable command IDs and confirmations.
Start tutorial is available in welcome/empty state and native overflow, freeing
its permanent row when a project is open. Clone repository stays visible. Remove
GitHub/ZeroHub section headings and the separate controls/Files view split through
one supported webview view. Keep short actionable state and Problems recovery;
long compiler details stay in Zero Output. Native themes and keyboard/file safety
remain acceptance requirements. The refined generated visual is linked in the
ignored design-options receipt; it is not native implementation evidence.

### Routine confirmations — owner decision, 2026-10-16

Commit & push proceeds from the commit-message input, showing repository and
branch there. Naming a new branch creates it directly. First/new-destination
Publish uses one short public-visibility warning; setup/upload continues without
a second confirmation. Repeat Publish revalidates and updates the same site.
Keep concise merge, delete and repository-replacement confirmations and all
underlying account, destination, source-drift, conflict and transport checks.

### Merge to main — owner decision, 2026-10-16

The explicit Merge action starts the guarded merge/push-main flow. Preserve
account/project/destination/source checks, operation serialization, the pause to
run after incorporating updated main and conflict recovery.

### Branch retention after Merge — owner decision, 2026-11-09

Use a one-line confirmation for a new merge, such as **Merge new-branch into
main?**.

Merge keeps the feature branch locally and on GitHub. On clean main, use
**Delete merged local branch…** in the branch menu to choose a branch already
included in main. Confirm the branch name before deleting the local ref.
GitHub branch deletion is managed on GitHub.

### Quiet success feedback — owner decision, 2026-10-16

Show routine Git, repository-link, publishing, export and library results in the
existing accessible sidebar status and Zero Output. Remove success toasts. Keep
required choices, first-publication consent, warnings and errors. Preserve the
removed toast actions as native-theme sidebar buttons: Open app/Copy playable
link for the saved verified publication and Preview export/Save ZIP/Share export
for the current project's completed export. Reuse existing guarded commands.

### Brief result text — owner decision, 2026-10-16

Use short sidebar results: Pushed to main, Merged to main, App published, Export
ready, ZIP saved. Keep branch/library names when needed, and retain longer
technical details and guidance in Zero Output. Conditions needing attention still
include a clear next step, such as running the app after main updates or checking
Source Control when branch deletion needs attention.
## Tutorial reading hierarchy — owner correction, 2026-10-16

Remove Previous lesson prose and horizontal dividers from tutorial content,
including section and Next lesson borders. Keep numbered step titles prominent
on subtle theme surfaces, with existing disclosure controls and deep links.
The later correction below removes generic setup/continuation cards entirely;
lesson-specific optional notes stay muted and unboxed. Reuse approved light/dark
tokens. The sidebar and Next lesson action remain available.

## Docs sticky method names — owner correction, 2026-10-16

API category headings scroll with the document. Each method's name/owner row
sticks only while reading that method, below the shared desktop header or at
the top on phones. Reuse opaque theme backgrounds and preserve method links,
search, navigation and normal category styling.

## Subtle scrollbars — owner correction, 2026-10-16

Themed website scrollbar tracks blend into their scrolling surface, including
the page gutter. Use thin approved-gray thumbs and transparent tracks, retain
normal scrolling, follow light/dark/system preference and defer to system
scrollbar colors in forced-color mode.

## Remove generic tutorial help cards — owner correction, 2026-10-16

Remove the entire “First time?” card and all continuation cards containing
“If you have not started it yet”. This supersedes the earlier helper-card choice.
Keep Start project buttons on lessons0/3/8, the lesson instructions and specific
component/media notes. Those specific notes stay small, muted and unboxed.

## Tutorial Summary card — owner correction, 2026-10-16

Group the opening numbered actions and full Done checkpoint in a subtle Summary
card, with the target image beside it on desktop and below it on narrow screens.
Remove the redundant short description under the lesson title. The source's bold
opening goal need not repeat above the card; authored lesson source stays intact.
This card contains the current lesson's actions, not generic setup/continuation
hints, which remain removed.

## Lesson title card — owner correction, 2026-10-16

The target image belongs inside the same card as the numbered actions and Done
checkpoint. Use the lesson title (for example, “Lesson 1: Say hello with a button”)
instead of “Summary”, with no duplicate title above. Give the whole card a subtle
purple tint using shared theme tokens; retain desktop columns and phone stacking.
This supersedes the preceding Summary card layout.

## Lesson title and encouragement — owner correction, 2026-10-16

Restore the large lesson title directly below the project heading and label the
card “Summary”. Keep its tint and contained image. End each lesson’s final code
and explanation section with short encouragement, such as “You wrote your first
Zero program!” for lesson0. This supersedes the lesson-title-inside-card choice.

## Summary card contrast — owner correction, 2026-10-16

Summary cards must stand out from the surrounding page, especially in dark mode.
Use a14% accent tint in light mode and24% in dark mode, including system-selected
dark. This supersedes the earlier8% tint; preserve readable text and links.

## ZeroHub cards — owner correction, 2026-10-17

Show only the latest available release per project. Titles are plain text; cards
have one tiny description, author/version, Play and GitHub. Remove the repeated
Games and libraries subtitle, Controls, source-project downloads, release internals
and per-card hosting note. Put student hosting once at the top. Keep library
usage behind a disclosure and existing exact-version links working. Square
screenshots are required for new game submissions; retain existing releases.

## ZeroHub scope — owner correction, 2026-10-17

Remove Starters from the ZeroHub catalog: its Hello/Study/Coin examples overlap
with Tutorials. Show only Projects and Libraries, default to Projects, and make
Share your work a separate button. Preserve named lesson/example links (including
Drawing pad) without promoting a duplicate starter/example collection.

## Docs category navigation — owner correction, 2026-10-17

Alphabetize the API sidebar categories by their displayed category name. Keep
the reference content, method order within categories, search and direct links.

## Retire duplicate projects — owner correction, 2026-10-17

Remove the public starter/example collection and its links/downloads entirely,
including hidden legacy detail pages. Redirect old example URLs to Tutorials.
Keep lesson sources with the lessons. Drawing Pad becomes a regular Projects
entry backed by the existing codepetca/zero-drawing-pad repository, with a square
actual-app screenshot and GitHub source. Add Play only after verified public
hosting. This supersedes the earlier decision to preserve named example pages.

## Tutorial-first onboarding — owner approved, 2026-10-19

The owner’s novice smoke test found that opening the completed bundled starter
with lesson 0 made it look as if students had already done the exercise. Fresh
launches now open an empty window with Start tutorial as the primary action.
The welcome uses one Start tutorial choice, connects GitHub when needed, and
continues to repository creation. Cancel keeps the sidebar action available.
Student clones open Main beside Tutorials. Preserve existing student sessions.
Keep the completed starter under Setup help → Test installation, in a separate
window labelled Installation test with Run test. It does not auto-open a lesson.

## Guided GitHub project access — owner approval, 2026-10-20

For the next release candidate, keep the native **Start tutorial** welcome and
existing device sign-in and credential handling. Before the tutorial picker or
repository name/location fields, do a read-only check of the current personal
account's Codepet App access for repository creation and contents writing. If
missing, show the native **Install Zero for GitHub** picker; **Open
GitHub** launches the pinned App page, where the student approves selected
repositories. Never request all-repository access. App-created repositories gain
access automatically. On return, recheck and continue to the tutorial picker;
keep **Check again** as fallback. Escape cancels and leaves Start tutorial
available to retry. Network or account drift during recheck never creates a
repository. Direct palette **Sign in** also guides access and reveals Zero.
Reopening Zero reveals its sidebar while preserving editor tabs and work. Keep
the completed starter at Setup help → Test installation, separate from tutorials.
This is an interaction-flow change only; website visuals are unchanged.

Owner follow-up: keep the native App prompt short: **Install Zero for GitHub**,
with Open GitHub and Check again. Keep permission explanations in setup help.


## Stateful first-run sidebar — owner approval, 2026-10-20

Mac 0.5.25 replaces the tutorial welcome modal with a minimal sidebar
sequence: **Sign in to GitHub** → **Install Zero for GitHub** → **Start tutorial**.
Sign-in retains existing device authorization and credentials, runs a read-only
App-access check, then stops at the next visible step. The install action opens
the pinned App page after a recheck; Check again remains a fallback. Return to
Zero to unlock Start tutorial. Keep the current step visible on cancel or failure.
A saved session receives a read-only launch check without a browser or sign-in
prompt. The ready empty sidebar makes Start tutorial primary, with New project…
secondary for skipping; Open local project and Setup help remain available.
Local Run and Files remain available signed out/offline, while cloud repository,
push and sharing controls wait for readiness. Tutorial reading state persists
locally per workspace/project path (lesson, scroll and disclosures only); it does
not track completion or grading. All tutorials can return to the first lesson
without changing code. Starting a tutorial creates a separate repository.
Earlier Mac downloads and the Windows 0.5.21 preview/manual ZIP retain their
bundled behavior. Website visuals do not change.


## Direct tutorial instructions — owner correction, 2026-10-20

Remove the short three-step summary and Done checkpoint from every tutorial.
Show the full instructions directly without the Code and explanation title or
collapse control. Number editing and testing actions, with copyable code beneath
the relevant instruction. Retain setup/reopen prerequisites and expected results
in that detailed sequence. Keep completed Compare your code references optional.
Apply the same authored lessons to website and bundled editor; preserve Java,
student work, navigation and locally saved reading position.

## Project menu simplification — accepted 2026-10-20

Ready welcome shows Start tutorial plus one Project menu: New project, Clone
project, Open local project. Remove duplicate welcome links and the empty Project
repository control. Open projects keep their repository-name menu for contextual
actions. Troubleshooting replaces Setup help and lives in the native ⋯ menu;
it retains prerequisites and the bundled installation test. Account and repository
actions remain in ⋯ for empty-window account changes and creation recovery.
