# ZeroJams implementation contract v1

Local implementation, default off. No live setup/permissions or publication.
Coordinator owns this interface; workers coordinate changes before integration.

## Data

New Pro-created jams are Zero-hosted and automatically approved, with up to
five active jams per organizer. New results have `status:"approved"` and
`approvalMode:"pro-license-v1"`; durable automatic approvals use null reviewer
identity, not a fictional maintainer. Historical pending proposals retain their
review flow and maintainers retain moderation. HTTP input is `{operationId,manifest}`; service
input adds only the server-derived `actor`. Manifest is
`{schema:1,templateVersion:"1.0.0",type:"game"|"app",title,summary,theme,rules,
eligibility,timezone,schedule:{registrationOpensAt,registrationClosesAt,startsAt,
submissionsOpenAt,submissionsCloseAt,galleryRevealAt}}`. Dates are ISO UTC instants;
timezone is IANA. `galleryRevealAt` is required, strictly after the submission
deadline, and future at each new-write CAS attempt. Accepted operation retries
recover even after that date. Text is bounded/validated. Input has no website URL,
repository, hosting choice or identity fields. No organizer repository is fetched.

New IDs are `jam-zero-<32 lowercase hex>`, from a domain-separated SHA-256 digest
of numeric creator ID and operation ID. The namespace is distinct from legacy
`jam-<repoId>` and paths accept both. The deterministic ID preserves unknown-write
recovery without a global scan. A fresh operation creates a separate event subject to the one-active-jam rule;
this endpoint does not edit/resubmit an existing event.

Hosted durable state has `hosting:"zero"` and `repositoryId:null`; its proposal
has `hosting:"zero",repository:null,manifest`. Archived creator-hosted records
retain their original schema, source metadata, IDs and website URL. Existing
pending proposals remain readable to their creator/maintainers and reviewable;
approved events remain readable and usable. New creator-hosted intake is rejected
at both HTTP and direct service boundaries. The standalone template source and
pure generators remain available to maintainers; template ZIP/preview routes
return410 locally and retain404 under the production visibility hold.

Actor is server-derived `{id:string,login:string}`. Source verifier takes
`{repositoryUrl,commit,actor,manifest:boolean}` and returns
`{repository:{id:string,ownerId:string,fullName:string,commit:string},manifest?}`.
Exact commit must exist in the named public owner repository.

Official state uses a branch-wide atomic Git snapshot and CAS. `snapshot()`
returns `{revision,ids,settlements,read(id)}` pinned to one commit;
`compareAndSwap(id,revision,state,{settlements?})` publishes a single-parent
commit with a non-forced ref update. The registry uses `zero-jams-v2/events/`
and a settlement ledger. Migration from legacy `jams/` is explicit and requires
operator authorization; no startup or test mutates a live branch. The prior
per-file writer must be retired before cutover. Missing authority fails closed.
The one-active-jam rule and the global event cap are checked against the same
authority snapshot on each creation attempt. The slot is keyed by immutable creator
ID across hosted and legacy records and stays occupied until gallery reveal
(or submissions close for legacy records without reveal). Suspended and pending
events occupy it; cancelled events and rejected events without an accepted version
do not. A rejected later update does not release an accepted event’s slot.
Previously accepted operation recovery precedes this admission check.

## Service API (jams/service.mjs)

Export `createJamService({store,verifySource,verifyRepository,pagesBindingReader,maintainerIds,now=Date.now,limits?,canCreateJam?})`.
`canCreateJam(accountId)` is a trusted server-only constructor hook and may
return a Boolean or a promise resolving to a Boolean;
it defaults to deny and requires literal `true`. The HTTP actor is verified by
immutable numeric GitHub ID, not a claimed browser plan or mutable login. Free
personal users can join/submit; manual Pro access is required only for new
creations. New Pro jams are automatically approved; historical pending proposals
retain their review flow. Hosted/local composition uses the server-only
`ZERO_JAMS_PRO_GITHUB_IDS` and optional independent
`ZERO_JAMS_ADDITIONAL_PRO_GITHUB_IDS` allowlists; each missing or invalid list
grants nobody, and an account must appear in a valid list. No account grant list
is returned and no billing/subscription verification is implemented. See the operator guide for strict format and bounds.

Accepted/fenced proposal recovery precedes the entitlement check inside the
transaction; new-write admission checks it again immediately before CAS and on
each retry. Accepted requests and applied/not-applied settlement still recover
after grant revocation. Existing events, Free participation and approver authority
are unchanged. Provider environment changes require redeployment; old instances
and already-dispatched commits can retain prior authority. This is not a write
fence or immediate fleet-wide revocation guarantee.

Return methods:

- `list(actor?)` -> `{events:[summary],canMaintain,proposals?}` (approved only;
  no suspended/cancelled discovery). Only maintainers receive pending review
  summaries `{id,title,type,revision,status,organizerLogin,submittedAt}` in proposals.
- `listSummaries(actor?)` returns the directory without gallery entries. Signed-in
  callers also receive `hostingAccess:{accountId,canCreate}` from the same Pro
  policy used by creation. Each create request checks access again.
- `read(id,actor?)` -> `{event,registration,entry,canMaintain,proposal?}`; unauthenticated
  callers see only accepted public event, active participant/entry summaries.
  Unapproved proposal detail is creator/maintainer-only. `registration` and `entry`
  are the current actor's records or null. `proposal` is the latest reviewable
  `{revision,manifest,repository,status,reason}` for authorized actors. Gallery
  reads set `canHostRemoveEntry: true` for the host of an active jam at or after
  its gallery reveal (or submission close for legacy jams without a reveal).
  The organizer of an active, automatically approved Game Jam gets
  `canEditSchedule: true` while its gallery opening is still in the future and
  `canEditLateSubmissions: true` even after reveal when both schedule editing and
  late deadline editing are enabled.
  With deletion enabled, Zero-hosted Game and App Jam creators also get
  `canDeleteJam: true`. Deleted jams are absent from directory and gallery
  results. Detail reads return 404. The creator gets a deletion confirmation
  without the prior jam details.
- `listProjectPublications({signal})` is for the server's Projects recheck.
  It returns potential listing records from completed Zero-hosted
  Game Jams, including the accepted entry revision, exact publishing receipt,
  and eligibility time. It excludes withdrawn submissions, moderation holds
  and repositories held by other jams. The listing worker rechecks current
  ownership and Pages proof before changing a listing.
- `listDeletedGameJams({signal})` gives the Projects recheck the terminal
  Game Jam IDs whose automatic listings can be retired.
- `readWinnerSelection(id,actor)` -> `{winnerSelection:{currentRevision,entries}}`.
  Only the host of an active Zero-hosted Game Jam can read this view after the
  submission deadline. Entries expose the participant ID, exact submission
  revision, title, login and demo URL for eligible choices.
- `propose({actor,operationId,manifest})` -> `{eventId,operationId,...}`.
- `mutate({id,actor,operationId,action,revision?,reason?,participantId?,source?,title?,description?,demoUrl?,instructions?,schedule?})`
  -> `{eventId,operationId,...}`. Actions: `approve`, `request-changes`, `reject`,
  `suspend`, `resume`, `cancel`, `withdraw-entry`, `join`, `leave`, `submit`, `withdraw`, `pick-winner`, `edit-schedule`, `delete-jam`.
  Approve/request-changes/reject require exact latest proposal `revision` and
  maintainer identity; no self-approval. Event moderation requires a public reason.
  A creator may cancel their own automatically approved jam even after Pro
  revocation; suspension and resumption remain maintainer-only. Cancellation preserves
  existing project holds until scheduled reveal.
  `delete-jam` takes no fields beyond the jam ID, actor, operation ID and action.
  When enabled, only the creator of a Zero-hosted jam can delete it, including
  after cancellation or Pro revocation. The terminal `status: 'deleted'` receipt
  uses one extra safety slot with a 1,024-byte allowance. The receipt is
  independent of the ordinary moderation slots. Pending joins and submissions
  cannot commit after deletion. Exact prior receipts remain recoverable.
  Deleting a Game Jam immediately lifts its own discovery holds and hides the
  Projects listings it created. Separately published Projects and holds from
  other jams remain. Deleted App Jam holds expire at the scheduled reveal.
  `edit-schedule` requires the current accepted event revision and a nonempty
  patch of UTC schedule fields. The organizer of an active, automatically
  approved Game Jam can change a field only when its old and new times are both
  in the future. The merged schedule must remain ordered. The same event ID,
  registrations and entries survive. The edit records a new approved revision,
  while entries from earlier schedule-only revisions stay eligible.
  Its optional `lateSubmissionsCloseAt` must be a future whole local hour after
  the regular deadline, or null to clear it. This field can change after passing
  or after gallery release. It extends only submission admission for registered
  entrants with existing linked repositories. A late entry retains the deadline
  from its accepted revision when the extension is cleared or revised. The
  effective deadline gates new winner selections. Existing awards remain visible
  while their exact selected entries remain eligible.
  `join` and `submit` require accepted event `revision` as acknowledgment. For
  showcase events, Join binds a verified public repository without requiring a
  published site. Submit rechecks that repository and requires a Pages URL with
  a server-observed matching repository/owner receipt; matching configured custom domains
  qualify. Legacy submissions retain `source:{repositoryUrl,commit}`. One active entry
  per actor; replacement adds history; leave withdraws and rejoin does not restore. In a Game Jam,
  a left participant may choose another verified repository when GitHub returns
  404 for the old numeric ID. The desktop join read omits that unavailable binding.
  A replacement records the old ID in `replacedRepositoryIds` in the same registry
  update, so both repositories stay subject to the discovery hold until reveal.
  `withdraw-entry` requires a numeric participantId and a reason visible to the
  participant. The host can withdraw entries from their own active jam after the
  scheduled end, even after Pro revocation. Maintainers can withdraw entries at any time, including
  during suspension or after cancellation. Removal appends withdrawal history
  and leaves registration unchanged. Corrected ordinary submissions follow the
  accepted schedule and rules. Instructions are optional; demoUrl is required.
  Suspend/cancel/entry-removal reasons are at most256characters and use separately
  reserved bounded operation/storage capacity that ordinary writes cannot consume.
  Host withdrawals leave two slots for maintainer suspension and cancellation.
  `pick-winner` binds `participantId` to the exact submission `revision` and
  returns `status: 'winner-selected'`. The host can replace a previous choice.
  The decision is recorded in the existing history with the ordinary operation
  receipt. Public gallery entries may have `winner: true` after reveal while the
  selected submission remains eligible. An award follows the repository and
  owner IDs to its published ZeroHub app.

Hosted source admits 100 distinct registered accounts per jam, including
departed registrations. The 101st distinct account is rejected transactionally
with 429; accepted retries and existing-account rejoin remain available under
the ordinary rules. `event.participantLimit` comes from the enforcing service.
The shared physical schema maximum remains 200; it does not set hosted admission.
On 2026-11-05 the owner requested the 100-account expansion after disclosure
that the hosted 100-person flow is untested. No 100-person Neon/Pages provider
acceptance is claimed. The prior 30-person acceptance waiver remains historical.
The live limit changes only through separate publication.

Event summary: `{id,creator:{id,login},hosting:"zero"|"creator",revision,title,type,summary,theme,rules,eligibility,websiteUrl,
timezone,schedule,reviewStatus,moderation,registrationOpen,submissionsOpen,
participantCount,participantLimit,participants:[{id,login}],entries:[{participantId,login,title,
description,demoUrl,instructions,repository:{id,ownerId,fullName,commit},submittedAt}],
updatedAt}`. `websiteUrl` exists only for archived creator-hosted events.
The desktop join response can include `projectNames`, keyed by the entrant's
linked repository IDs. A repository-backed value includes `titleSource:"repository"`;
Zero edits that name through Publish Details and publishing. Each value contains the effective `title` and the saved
override as `previousTitle` (empty for a default). An authenticated entrant can
PATCH their project's name with `repositoryId`, `projectRevision`, `title`,
`previousTitle` and `operationId` on the existing desktop `projects` route
while project management is open. The mutation checks the linked repository
and rejects a stale override or link revision. A Game Jam registration can store
optional `projectTitles` keyed by its linked repository IDs. The active name
is projected into private receipts, judging, and public gallery entries when
otherwise visible. Name edits preserve the accepted build, entry revision,
submission time, and winner identity. Once an accepted entry has a repository-backed
name, the old rename route rejects changes and registration overrides cannot
replace that accepted name. Authenticated desktop destinations optionally expose
`projectTitle` for an explicit legacy name or an accepted repository name; a raw
repository-slug default is omitted.

Desktop publishing reads optional `zerohub/project.json` and `zerohub/thumbnail.png`
from the verified exact commit, independently of desktop request fields. A valid
schema-1 project manifest supplies `title` (null selects the formatted repository
default). Missing manifests retain explicit legacy registration/authored names
for that repository; an old automatic raw-slug title becomes the formatted default.
Accepted Game Jam records keep optional `publishDetails` beside the unchanged
publication receipt: `titleSource:"repository"` and/or an exact image identity
`{repositoryFullName,commitSha,path,sha}`. The image SHA is the Git blob SHA.
These entry-level fields preserve compatibility with prior manual schema-1 readers;
publication receipt keys and the global schema remain unchanged. The accepted title
and cover are fixed for that entry revision. A subsequent publication can replace
them, while retries recover the same accepted entry without metadata re-reading.
Missing artwork on a later publication removes that cover.

Gallery cards include a derived numeric `coverPattern` and, when an accepted image
exists, a same-origin `thumbnailUrl` using the opaque public entry reference.
GET `/api/jams/thumbnail?ref=...` checks current reveal, participation, withdrawal,
cross-jam holds and repository identity before and after fetching bounded PNG
bytes from the accepted GitHub commit. It validates the accepted blob identity,
never reads mutable Pages artwork, and sends no-store responses so later visibility
changes are enforced. Images load lazily; gallery enumeration does no GitHub image
requests. Missing, invalid or unavailable artwork uses the shared generated pattern.

For manifests with `galleryRevealAt`, public event projections expose
`galleryRevealed` and withhold `entries` until that instant. A participant can
still read their own `entry`. A fresh complete snapshot holds bound repository
IDs across events and Hub discovery until the last applicable reveal. Withdrawal,
leaving and moderation do not erase held history. This controls Zero discovery,
not access to public GitHub repositories or independently hosted Pages sites.
Showcase entries lacking an on-time receipt are excluded from public galleries.
The original full and eight-candidate gallery projections also require a fresh
matching Pages observation. The metadata-only Game Jam card view is described
below. Owner and maintainer access remains. GitHub
metadata is an observation, not proof of site contents or an immutable commit.
Pending creator view may have `revision:null` and proposal-derived
display fields, but never open actions. Latest proposal reviewStatus does not
disable an existing accepted revision while a replacement is under review.
`event.approvalHistory` contains approved-only `{revision,approvedAt,manifest}`
versions. A joined participant's prior acknowledgment is `registration.revision`;
the UI explicitly identifies a newer accepted rules/schedule version and makes
previous accepted facts inspectable before renewed acknowledgment.

Errors: export `JamError` with `.status` (400,401,403,404,409,413,429,503) and
safe public message. No credentials/operational payloads in errors. Same operation
key + actor/event + same payload recovers result; changed payload rejects. Clock
is rechecked before each CAS attempt. Existing accepted result recovers after
deadline, while a new attempt requires its last service admission check inside
the half-open window and Pages verification before close. Git provider publication may finish
after the cutoff; confirmation requires the durable update, and no strict
provider-commit-time guarantee is made.

Scoped ordinary mutations spread retries after an explicitly rejected ref
update using a short cancelable delay. They reload state and recheck admission
before retrying. Unknown outcomes are not automatically retried, safety actions
are not delayed, and only a literal boolean store result can establish success
or rejection. This is not a queue or fleet-capacity guarantee.

An optional local transactional-store contract is under evaluation. Its
`transact(callback)` serializes the complete registry authority and supplies a
transaction-local snapshot/CAS facade. The service obtains repository and Pages
proof before entering that callback; recovery, settlement fences, current clock,
caps and the state transition are checked inside it. The store may return the
callback result only after confirmed commit. A lost commit response remains
unknown and is recovered with the same operation ID. Transactional CAS rejection
is unavailable, not a reason to retry while holding the lock. The production
pilot uses the PostgreSQL authority for both Jam and Hub visibility; a cutover
or rollback must keep the two on the same reviewed authority.

## HTTP (coordinator)

- GET `/api/jams`: `{configured,events,canMaintain,proposals?,galleriesDeferred?}`;
  unavailable503 when unconfigured. Optional session; pending inbox only for
  maintainers. If the directory exceeds 200 distinct public destinations, it
  returns event summaries without `entries` and sets `galleriesDeferred:true`;
  individual event details remain available and enforce the same reveal hold.
  `?view=summaries` explicitly requests entry-free event summaries with
  `galleriesDeferred:true` and does not perform Pages observations; the default
  contract remains unchanged.
- GET `/api/jams/<id>`: `{configured,event,registration,entry,canMaintain,proposal?}`.
  Optional session; unapproved unknown events404 to unauthenticated callers.
  A revealed event has `galleryIncomplete:true` when one or more otherwise
  eligible Pages observations could not be verified; unverified entries and
  failure details remain hidden. An overall deadline failure remains a 503.
  `?view=gallery` selects up to eight eligible candidates per page; `nextCursor`
  is an opaque, authenticated continuation or null. Every page verifies fresh
  authority, current Pages associations and destination identity. A changed
  registry, expired cursor or crossed reveal horizon requires restart (409).
  `?view=gallery-cards` returns the Game Jam header and up to 30 eligible entries
  ordered by numeric participant ID. `galleryCards` contains saved public submission
  text and an internal action reference, `galleryPage` contains the zero-based
  offset and total eligible count, and `event.entries` is empty. The current
  registry controls reveal, cross-jam holds, active participation, moderation
  and withdrawals. A previously public submission's text can remain visible
  after an upstream change. Each outbound action requires current destination
  and repository identity checks. Availability does not change page membership.
  Archived exact-source entries have a guarded source action and, when available,
  an author-supplied demo action. App Jams retain the eight-candidate verified
  projection in this view. Cursors cannot be exchanged between views. Both views
  enforce the same revision, reveal-horizon and expiration checks.
  `?view=overview` omits public entries and Pages work while preserving the
  caller's own registration and entry. `?view=moderation` is maintainer-only and
  returns the current private moderation list, including held entries, without
  treating it as public discovery.
- POST `/api/jams/proposals`: JSON `{operationId,manifest}`.
- POST `/api/jams/<id>/actions`: JSON same service mutation fields, except actor/id
  come from session/path, never browser. Require Origin/session/CSRF and current
  GitHub identity verification. Use `x-hub-csrf` from existing session endpoint.
- POST `/api/jams/settlements`: `{operationId,scope,payload}` uses the original
  payload without its operation ID. The durable result reports `applied` or
  `not-applied`; ordinary retries of a fenced operation return a terminal 409.
- GET/POST `/api/jams/template` and `/api/jams/template/preview`: closed creator-hosted artifact routes (410 locally;404 under visibility hold).

Service responses carry `configured:true`; errors `{error,configured?}`. No-store for public and authenticated responses and mutations.
Session endpoint and sign-in unchanged at `/api/hub/github/session` and login
`/api/hub/github/login?returnTo=/hub/jams/...`.

Website UI: `/hub/jams` discovery; `/hub/jams/create` preparation/proposal;
`/hub/jams/<id>` official detail + creator/maintainer proposal review;
`/hub/jams/<id>/panel` public embeddable status/links only;
`/hub/jams/<id>/participate` trusted top-level confirmations. No write controls
inside creator frames. Top-level pages have anti-framing headers. No tokens passed
through parent messages; plain secure links/popups suffice. Preserve blocked-popup
fallback and readable unavailable state. Do not fake successful joins in previews.
