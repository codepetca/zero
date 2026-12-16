# Zero entitlements and individual Pro

Free includes one ordinary ZeroHub listing. Individual Pro costs **US$36 per year**
and includes ten ordinary listings and ZeroJam hosting. This is a recurring
personal subscription. It does not license school use. Games remain on GitHub
Pages. Manual and legacy listing and hosting grants are independent of billing.
School purchasing and membership are outside this integration.

## Subscription lifecycle

In **Account and billing**, sign in with GitHub through Zero, choose Subscribe
to Pro, and pay through Stripe Checkout. Manage billing opens Stripe's customer
portal. Configure cancellation there for the end of the paid year. A scheduled
cancellation retains access until the paid boundary. An immediate cancellation
ends the Stripe grant. Complimentary access survives both.

Zero derives access from the current Stripe subscription under a per-subscription
database lock. A signed event triggers that read. A browser return or event
payload alone cannot grant access. Opening billing or selecting Refresh billing
access reconciles the account against Stripe to repair missed events. There is
no unattended reconciliation job. Stripe handles payment records, receipts,
retries and the portal. Zero stores the current access decision per subscription
and checkout recovery state, without a separate purchase ledger or Stripe
Entitlements.

| Situation | Stripe-derived access |
| --- | --- |
| First payment pending or failed | None. An active subscription needs a paid invoice for the matching Pro term. |
| Successful payment | Through the end of the paid term. |
| Failed automatic renewal | For seven days (168 hours) from the previous paid end. The same subscription, price, adjacent paid term and attempted open renewal invoice are required. |
| Duplicate, late or retried failure | Same deadline. The database clock cuts off access even without another event. |
| Recovery | A confirmed paid renewal replaces grace with the new paid term. |
| Grace expired, unpaid or canceled | No paid access. Other sources still apply. |

## Administration

The local `/admin/entitlements` page is restricted server-side to the configured
owner's verified GitHub account (`armorup`, numeric ID 4050555) and a current
WorkOS-linked Zero session. Enter a verified immutable numeric GitHub ID, inspect
its central grants and audit trail, and grant or revoke an individual capability
with a reason and optional expiry. The page distinguishes active independent
legacy grants from central grants. Each mutation has a stable operation ID: after
an uncertain result, retry that same action rather than issuing a new one.
Admin access is not inferred from jam moderation, school affiliation or a
client-provided claim.

Records contain a subject ID, capability, source, timestamps and revocation;
manual mutations write an audit entry and operation receipt in the same database
transaction. The audit is an application history, not an independently immutable
security log: an operator with owner-equivalent database privileges can change it.
No payment card, GitHub token or Stripe secret belongs in these records.

## Storage and migration

`website/sql/zero-entitlements.sql` defines a separate schema. Applying it,
provisioning its runtime identity and setting `ZERO_ENTITLEMENTS_DATABASE_URL`
are separate production operations; this source does none of them. A dedicated
least-privilege runtime connection requires TLS and the table permissions noted
in the SQL header. The configured pool rejects query options in the connection
URL and verifies TLS against the system trust store. Use an explicit supported
connection URI and check actual provider pooling/TLS behavior before activation.
Do not put connection strings in Git, browser code, logs or support requests.

When unconfigured, current environment-based grants keep their prior behavior.
When configured, a valid central grant augments independently valid legacy
listing and jam grants. The existing production environment values may be
write-only and cannot be safely imported or replaced from memory. Do not remove
or overwrite them to enable central grants; first inventory each grant with its
owner and verify any proposed migration. Revoking a central grant does not revoke
an independent legacy grant. Manual legacy grants have no central audit record.

If central storage is unavailable, accounts with a valid legacy grant retain
that legacy capability. Other accounts cannot silently downgrade and have a
listing replaced: the affected listing operation returns unavailable. New jam
creation without a valid legacy grant also returns unavailable; accepted request
recovery and existing events continue. Listing and jam registry writes do not
share the entitlement store's transaction. A grant revoked after the final
entitlement check may still race an already-dispatched write; no instantaneous
cross-store revocation guarantee is made.

Expiry or revocation of the central listing grant does not automatically unlist
existing projects. If an account is already over its new allowance, existing
listed projects may still be updated; the lower limit applies to future listing
placement under the current replacement rules. The same rule applies after
paid access ends. Existing games and GitHub repositories are unaffected.

## Activation and verification

Before any production rollout, separately authorize and review the database
installation and credentials. Verify backups, administrative identity, TLS,
pooling, privileges and recovery in an isolated environment, including retries,
concurrent grant/revoke and audit failure, before switching on the configured
URL. Confirm existing pilot grants continue, the owner sees the correct effective
access, admin writes are audited and non-admin requests fail, and that an outage
is recoverable. Verify actual browser and editor behavior and disclose any
remaining limitations. Rollback unsets the central URL only after confirming
which central grants would be affected; it is not a safe means to erase the
records or replace legacy configuration.

### Stripe activation and recovery gates

Billing stays disabled by default. Use an isolated environment first.

1. Apply the base entitlement schema and then `website/sql/zero-stripe-subscriptions.sql`
   as the owner on a fresh database. Verify the runtime grants in the SQL header.
   The earlier experimental schema lacks `paid_until`, `price_id` and `state`.
   Recreate disposable fixtures or migrate those columns separately and reconcile
   before enabling. Never backfill paid proof from an arbitrary access deadline.
2. Configure one licensed, per-unit Stripe recurring Price in USD, 3600 cents
   every year. Disable trials, plan switching and quantity edits. Enable customer
   payment method updates, end-of-period cancellation, receipts and failed
   payment notices in Stripe. Keep the subscription past due throughout the
   seven-day retry window. Early termination in Stripe ends eligibility.
3. Configure server-only `ZERO_ENTITLEMENTS_DATABASE_URL`, `ZERO_STRIPE_SECRET_KEY`,
   `ZERO_STRIPE_ACCOUNT_ID`, `ZERO_STRIPE_PRO_PRICE_ID` and
   `ZERO_STRIPE_WEBHOOK_SECRET`. Optional comma-separated
   `ZERO_STRIPE_PRO_PRICE_IDS` must include the current ID. Other accepted IDs
   must use the same annual terms. Use separate test and live values. Do not
   put test credentials on the production site.
4. Register the signed snapshot endpoint `/api/billing/webhook` for
   `customer.subscription.created`, `customer.subscription.updated`,
   `customer.subscription.deleted`, `invoice.paid` and `invoice.payment_failed`.
   The SDK uses `2026-10-28.endive`. Set `ZERO_STRIPE_ENABLED=1` only on the
   intended test deployment first. Verify the account, mode, TLS and database
   grants. Test a real Zero session, test-mode Checkout, public signed delivery,
   portal cancellation and failed renewal recovery before enabling live sales.

Use a dedicated Stripe key with custom permissions. The proposed starting
permissions are write for Customers, Checkout Sessions and Customer Portal,
and read for Accounts, Prices, Invoices and Subscriptions. Verify access against
Stripe before activation. If the setup key registers a webhook, remove its
Webhook Endpoints and Event Destinations write access after registration.
Receiving events uses the signing secret. Both restricted and standard key
prefixes use the same account and mode scope. Rotating the key within that
scope preserves customer and subscription mappings.

Existing manual and legacy grants stay independent. If only the paid-source
lookup fails, an independently known manual capability remains usable for that
capability; an unknown capability still fails closed. Database failures affecting
manual grants remain unavailable.

If activation must be rolled back, turn the Stripe flag off only after assessing
that Stripe-derived access will no longer be recognized. Do not remove manual or
legacy grants, discard billing tables, or change credentials as a rollback.
Check missed webhooks and reconcile affected Stripe subscriptions before
re-enabling. A rollback does not cancel a customer's Stripe subscription.

A checkout attempt with an unknown outcome older than 23 hours deliberately
stops: Stripe may no longer retain its idempotency key, so retrying a new create
could produce a second subscription. An operator must identify the exact Stripe
account, live/test mode, customer, attempt time and idempotency key from trusted
records; inspect the relevant Stripe request, Checkout Session and subscription
history, and consult Stripe if needed. A missing item from a list alone is not
proof that no session was created. If authoritative evidence cannot establish
whether the attempt created a session or subscription, leave the attempt blocked
and escalate; do not delete/reset the row or create another session by guesswork.
If there is a confirmed session or subscription, handle it through Stripe and
reconcile the user's access. Any correction to the local attempt record requires
a separately reviewed, guarded recovery procedure matched to that evidence; no
automatic operator reset is implemented here.

A Stripe SDK invalid-request response reporting a missing Checkout line-item
price is recorded as a definitive rejection only when its type, HTTP status,
error code and parameter match the narrow predicate in code. A corrected price
can then start a new attempt. The error shape is covered by a simulated SDK
fixture; it still needs confirmation with actual Stripe test mode. Ambiguous
errors and lost responses remain uncertain and retain their original key.
