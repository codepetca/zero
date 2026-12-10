import {Pool} from 'pg';
import {createProjectDirectoryStore} from './hub-project-directory.mjs';
export {jamProjectListingsEnabled} from './jams-visibility.mjs';

const table = 'zero_hub_listings.projects';
const jamPromotions = 'zero_hub_listings.jam_promotions';
const sequence = "nextval('zero_hub_listings.position')";
// JSON projection permits legacy reads before the optional adoption migration.
const adoption = "COALESCE((to_jsonb(projects)->>'repository_title')::boolean, false)";
const authoredTitle = "COALESCE(to_jsonb(projects)->>'repository_display_title', display_title)";
const displayTitle = `COALESCE(${authoredTitle}, title)`;
const jamRelease = "to_jsonb(projects)->>'jam_release_key'";
const listingJamId = `COALESCE(split_part(${jamRelease}, ':', 1), '')`;
const ownerBindingsSql = `(SELECT string_agg(owner_row.listed_order::text, ',' ORDER BY owner_row.listed_order)
  FROM ${table} owner_row WHERE owner_row.repository_id=projects.repository_id AND owner_row.listed_order IS NOT NULL) AS owner_bindings`;
const fields = `repository_id, repository_url, ${displayTitle} AS title, author, pages_url, source_commit, run_id, run_created_at, queue_position, listed_order, protected, display_title AS legacy_title, ${adoption} AS repository_title, ${jamRelease} AS jam_release_key`;
const configuredPools = new Map();
export const listingPageSize = 8;
export const listingsEnabled = (env = process.env) => env.ZERO_HUB_LISTINGS_ENABLED === '1' && env.VERCEL_ENV !== 'preview';

export const projectDirectoryEnabled = (env = process.env) =>
  listingsEnabled(env) && env.ZERO_HUB_PROJECT_DIRECTORY_ENABLED === '1';

export function listingLimit(accountId, env = process.env) {
  const ids = (env.ZERO_HUB_LISTINGS_PRO_GITHUB_IDS || '').split(',').map(id => id.trim());
  return ids.length <= 256 && new Set(ids).size === ids.length &&
    ids.every(id => /^[1-9][0-9]{0,19}$/.test(id)) && ids.includes(accountId) ? 10 : 1;
}

function project(row) {
  return {
    repositoryId:row.repository_id, repositoryUrl:row.repository_url, title:row.title, author:row.author,
    pagesUrl:row.pages_url, commit:row.source_commit, runId:row.run_id,
    runCreatedAt:row.run_created_at, listed:row.queue_position !== null, protected:row.protected, repositoryTitle:row.repository_title === true,
    ...(row.jam_release_key ? {jamReleaseKey:row.jam_release_key} : {})
  };
}

function comparePublication(saved, incoming) {
  const delta = incoming.runCreatedAt.getTime() - saved.run_created_at.getTime();
  if (delta) return delta;
  const runDelta = BigInt(incoming.runId) - BigInt(saved.run_id);
  return runDelta === 0n ? 0 : runDelta > 0n ? 1 : -1;
}

export function createHubListingsStore(pool) {
  async function transaction(account, operation, {signal}={}) {
    signal?.throwIfAborted();
    const client = await pool.connect();
    let discard = false;
    try {
      signal?.throwIfAborted();
      await client.query('BEGIN');
      // All changes to a user's quota, protection and queue use the same lock.
      await client.query("SELECT pg_advisory_xact_lock(hashtextextended('zero-hub-listings:' || $1::text, 0))", [account]);
      signal?.throwIfAborted();
      const result = await operation(client);
      signal?.throwIfAborted();
      await client.query('COMMIT');
      return result;
    } catch (error) {
      try { await client.query('ROLLBACK'); } catch { discard = true; }
      throw error;
    } finally {
      // A connection whose transaction cannot be reset must leave the pool.
      client.release(discard);
    }
  }

  async function saveVerifiedPublication(client, account, limit, incoming, {restore=false, jam=false, deletedJamIds=[]}={}) {
    const args = [account, incoming.repositoryId];
    const {rows:[saved]} = await client.query(`SELECT ${fields} FROM ${table} WHERE account_id=$1 AND repository_id=$2`, args);
    const retiredJam = saved?.jam_release_key && deletedJamIds.includes(saved.jam_release_key.split(':')[0]);
    if (restore && (!saved || retiredJam)) return {status:'missing'};
    const order = saved ? comparePublication(saved, incoming) : 1;
    // Ordinary retries stay idempotent. Listing explicitly, or publishing
    // a retired Jam game independently, can place an existing exact run.
    const duplicate = order === 0 && !restore && !jam && !retiredJam;
    if (order < 0 || duplicate) {
      if (duplicate && saved.queue_position !== null && saved.jam_release_key) {
        await client.query(`UPDATE ${table} SET jam_release_key=NULL WHERE account_id=$1 AND repository_id=$2`, args);
      }
      return {status:saved.queue_position === null ? 'unlisted' : 'listed', alreadyRecorded:true};
    }

    const values = [...args, incoming.repositoryUrl, incoming.title, incoming.author,
      incoming.pagesUrl, incoming.commit, incoming.runId, incoming.runCreatedAt];
    const adopted = incoming.repositoryTitle === true;
    const clearJamOrigin = !jam && saved?.jam_release_key;
    // New columns are required only for explicit adoption. Legacy publishes
    // remain compatible with the previous display-title schema.
    // Jam reconciliation revalidates the current destination even when the
    // workflow run is already stored. Pages can change domains between runs.
    await client.query(`INSERT INTO ${table}
      (account_id, repository_id, repository_url, title, author, pages_url, source_commit, run_id, run_created_at${adopted ? ', repository_title, repository_display_title' : ''})
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9${adopted ? ', true, $4' : ''})
      ON CONFLICT (account_id, repository_id) DO UPDATE SET
      repository_url=EXCLUDED.repository_url, title=EXCLUDED.title, author=EXCLUDED.author,
      pages_url=EXCLUDED.pages_url, source_commit=EXCLUDED.source_commit, run_id=EXCLUDED.run_id,
      run_created_at=EXCLUDED.run_created_at${adopted ? ', repository_title=true, repository_display_title=EXCLUDED.repository_display_title, display_title=NULL' : ''}${clearJamOrigin ? ', jam_release_key=NULL' : ''}`, values);
    // A one-slot account switches to the Jam project as a single change.
    // Keep older records available in My Projects and clear their protections.
    if (jam && limit === 1) {
      await client.query(`UPDATE ${table} SET queue_position=NULL, listed_order=NULL, protected=false
        WHERE account_id=$1 AND repository_id<>$2 AND queue_position IS NOT NULL`, args);
      if (saved?.protected) {
        await client.query(`UPDATE ${table} SET protected=false WHERE account_id=$1 AND repository_id=$2`, args);
      }
    }
    if (saved?.queue_position != null) return {status:'listed'};

    const {rows:active} = await client.query(`SELECT repository_id, ${displayTitle} AS title, protected FROM ${table}
      WHERE account_id=$1 AND queue_position IS NOT NULL ORDER BY queue_position`, [account]);
    const replacement = active.length === limit ? active.find(item => !item.protected) : null;
    // An account above its current allowance can unlist cards before adding.
    if (active.length >= limit && !replacement) return {status:'unlisted', reason:active.length > limit ? 'limit' : 'protected'};
    if (replacement) {
      await client.query(`UPDATE ${table} SET queue_position=NULL, listed_order=NULL
        WHERE account_id=$1 AND repository_id=$2`, [account, replacement.repository_id]);
    }
    await client.query(`UPDATE ${table} SET queue_position=position.value, listed_order=position.value
      FROM (SELECT ${sequence} AS value) position WHERE account_id=$1 AND repository_id=$2`, args);
    return {status:'listed', ...(replacement ? {replaced:replacement.title} : {})};
  }

  async function retireAccountJamListings(client, account, deletedJamIds) {
    if (!deletedJamIds.length) return;
    // Keep the origin on the retired row so owner views can hide it. This
    // server-side removal must not register as an owner's queue change.
    await client.query("SELECT set_config('zero_hub_listings.jam_promotion','on',true)");
    await client.query(`UPDATE ${table} SET queue_position=NULL, listed_order=NULL, protected=false
      WHERE account_id=$1 AND queue_position IS NOT NULL AND ${listingJamId}=ANY($2::text[])`, [account,deletedJamIds]);
    await client.query("SELECT set_config('zero_hub_listings.jam_promotion','off',true)");
  }

  async function retireJamPublications(deletedJamIds, {signal}={}) {
    if (!deletedJamIds.length) return;
    const {rows} = await pool.query(`SELECT DISTINCT account_id FROM ${table}
      WHERE queue_position IS NOT NULL AND ${listingJamId}=ANY($1::text[])
      ORDER BY account_id LIMIT 100`, [deletedJamIds]);
    for (const {account_id} of rows) {
      await transaction(account_id, client => retireAccountJamListings(client,account_id,deletedJamIds), {signal});
    }
  }

  async function hasJamPublications(account, repositoryId = null) {
    const {rows:[row]} = await pool.query(`SELECT EXISTS(SELECT 1 FROM ${table}
      WHERE account_id=$1 AND ${jamRelease} IS NOT NULL
      AND ($2::text IS NULL OR repository_id=$2 OR queue_position IS NOT NULL)) AS has_jam`, [account,repositoryId]);
    return row.has_jam;
  }

  async function savePublication(account, limit, incoming, {restore=false, deletedJamIds=[], signal}={}) {
    return transaction(account, async client => {
      await retireAccountJamListings(client,account,deletedJamIds);
      return saveVerifiedPublication(client, account, limit, incoming, {restore,deletedJamIds});
    }, {signal});
  }

  async function pendingJamPublications(keys, limit) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error('Invalid Jam listing batch size');
    if (!keys.length) return [];
    const {rows} = await pool.query(`SELECT candidate.source_key FROM unnest($1::text[])
      WITH ORDINALITY AS candidate(source_key, position)
      LEFT JOIN ${jamPromotions} journal ON journal.source_key=candidate.source_key
      WHERE journal.source_key IS NULL OR NOT journal.done AND journal.retry_at <= clock_timestamp()
      ORDER BY (journal.source_key IS NOT NULL), journal.retry_at, candidate.position LIMIT $2`, [keys,limit]);
    return rows.map(row => row.source_key);
  }

  async function deferJamPublication(candidate) {
    await pool.query(`INSERT INTO ${jamPromotions} AS journal
      (source_key, account_id, eligible_at, retry_at)
      VALUES ($1,$2,$3,clock_timestamp() + interval '2 hours')
      ON CONFLICT (source_key) DO UPDATE SET retry_at=EXCLUDED.retry_at WHERE NOT journal.done`,
    [candidate.sourceKey,candidate.accountId,candidate.eligibleAt]);
  }

  async function promoteJamPublication(account, limit, publication, candidate, {signal,confirmCurrent,deletedJamIds=[]}={}) {
    if (candidate.accountId !== account || publication.repositoryId !== candidate.repositoryId ||
        publication.repositoryUrl !== candidate.repositoryUrl || publication.pagesUrl !== candidate.pagesUrl ||
        publication.runId !== candidate.runId || publication.commit !== candidate.commit) {
      throw new Error('Jam listing identity changed');
    }
    return transaction(account, async client => {
      const args = [candidate.sourceKey,account,candidate.eligibleAt];
      const {rows:[previous]} = await client.query(`SELECT done FROM ${jamPromotions} WHERE source_key=$1`, [candidate.sourceKey]);
      if (previous?.done) return {status:'already-processed'};
      await retireAccountJamListings(client,account,deletedJamIds);
      // Inside the account lock, preserve any owner action later than this
      // eligibility date. For pre-migration listings use the verified run date.
      const {rows:[decision]} = await client.query(`WITH active AS (
        SELECT repository_id, protected, queue_position, repository_url, pages_url, source_commit, run_id,
          ${jamRelease} AS jam_release_key FROM ${table}
        WHERE account_id=$1 AND queue_position IS NOT NULL
      ), replacement AS (
        SELECT repository_id FROM active WHERE NOT protected
          AND (SELECT count(*) FROM active) = $5
          AND NOT EXISTS (SELECT 1 FROM active WHERE repository_id=$4)
        ORDER BY queue_position LIMIT 1
      )
      SELECT EXISTS(SELECT 1 FROM ${table} AS project WHERE account_id=$1
        AND ($5=1 OR project.repository_id=$4 OR project.repository_id IN (SELECT repository_id FROM replacement))
        AND (owner_changed_at >= $2 OR (listed_order IS NOT NULL AND run_created_at >= $2
          AND NOT EXISTS(SELECT 1 FROM ${jamPromotions} AS journal
            WHERE journal.account_id=$1 AND journal.applied AND journal.repository_id=project.repository_id
              AND journal.run_id=project.run_id)))) AS owner_changed,
        EXISTS(SELECT 1 FROM ${jamPromotions} WHERE account_id=$1 AND applied
          AND split_part(source_key, ':', 1) <> ALL($10::text[])
          AND (eligible_at, source_key COLLATE "C") > ($2::timestamptz, $3::text COLLATE "C")) AS newer_jam,
        EXISTS(SELECT 1 FROM active WHERE repository_id=$4 AND (jam_release_key IS NULL OR
          (repository_url=$6 AND pages_url=$7 AND source_commit=$8 AND run_id=$9))) AS keep_origin`,
      [account,candidate.eligibleAt,candidate.sourceKey,publication.repositoryId,limit,
        publication.repositoryUrl,publication.pagesUrl,publication.commit,publication.runId,deletedJamIds]);
      // An entrant can withdraw or a maintainer can suspend while this
      // transaction is waiting for the owner's listing lock.
      if (confirmCurrent && !await confirmCurrent(signal)) return {status:'changed'};
      signal?.throwIfAborted();
      let result = {status:'superseded'};
      if (!decision.owner_changed && (limit !== 1 || !decision.newer_jam)) {
        // The migration records changes made by any version of the ordinary
        // listing writer. This transaction's placement is the automatic one.
        await client.query("SELECT set_config('zero_hub_listings.jam_promotion','on',true)");
        result = await saveVerifiedPublication(client, account, limit, publication, {jam:true});
      }
      const applied = result.status === 'listed' && !result.alreadyRecorded;
      // An existing independent listing belongs to the player. If the exact
      // publication is already listed by another Jam, that Jam still owns it.
      if (applied && !decision.keep_origin) {
        await client.query(`UPDATE ${table} SET jam_release_key=$3 WHERE account_id=$1 AND repository_id=$2`,
          [account,publication.repositoryId,candidate.sourceKey]);
      }
      await client.query(`INSERT INTO ${jamPromotions}
        (source_key, account_id, eligible_at, done, applied, repository_id, run_id)
        VALUES ($1,$2,$3,true,$4,$5,$6)
        ON CONFLICT (source_key) DO UPDATE SET done=true, applied=EXCLUDED.applied,
        eligible_at=EXCLUDED.eligible_at, repository_id=EXCLUDED.repository_id, run_id=EXCLUDED.run_id`,
      [...args,applied,publication.repositoryId,publication.runId]);
      return result;
    }, {signal});
  }

  async function rename(account, repositoryId, title, previousTitle) {
    return transaction(account, async client => {
      const {rows:[saved]} = await client.query(`SELECT ${displayTitle} AS title, ${adoption} AS repository_title FROM ${table}
        WHERE account_id=$1 AND repository_id=$2`, [account, repositoryId]);
      if (!saved) return 'missing';
      if (saved.repository_title) return 'repository';
      if (saved.title !== previousTitle) return 'stale';
      await client.query(`UPDATE ${table} SET display_title=$3 WHERE account_id=$1 AND repository_id=$2`, [account, repositoryId, title]);
      return 'updated';
    });
  }

  async function manage(account, repositoryId, action) {
    return transaction(account, async client => {
      const args = [account, repositoryId];
      const {rows:[saved]} = await client.query(`SELECT queue_position, protected FROM ${table}
        WHERE account_id=$1 AND repository_id=$2`, args);
      if (saved?.queue_position == null) return false;
      if (action === 'protect' && !saved.protected) {
        await client.query(`UPDATE ${table} SET protected=false WHERE account_id=$1 AND protected`, [account]);
        await client.query(`UPDATE ${table} SET protected=true WHERE account_id=$1 AND repository_id=$2`, args);
      } else if (action === 'unprotect') {
        await client.query(`UPDATE ${table} SET protected=false WHERE account_id=$1 AND repository_id=$2`, args);
      } else if (action === 'move') {
        await client.query(`UPDATE ${table} SET queue_position=${sequence} WHERE account_id=$1 AND repository_id=$2`, args);
      } else if (action === 'unlist') {
        await client.query(`UPDATE ${table} SET queue_position=NULL, listed_order=NULL, protected=false
          WHERE account_id=$1 AND repository_id=$2`, args);
      }
      return true;
    });
  }

  async function savedTitle(account, repositoryId) {
    const {rows:[row]} = await pool.query(`SELECT ${authoredTitle} AS title, ${jamRelease} AS jam_release_key FROM ${table}
      WHERE account_id=$1 AND repository_id=$2`, [account,repositoryId]);
    return row ? {title:row.title ?? null,...(row.jam_release_key ? {jamReleaseKey:row.jam_release_key} : {})} : null;
  }

  async function owned(account, repositoryId) {
    const {rows:[row]} = await pool.query(`SELECT ${fields} FROM ${table}
      WHERE account_id=$1 AND repository_id=$2`, [account, repositoryId]);
    return row ? project(row) : null;
  }

  async function mine(account, before = null, {deletedJamIds=[]}={}) {
    const {rows} = await pool.query(`SELECT * FROM (
      SELECT ${fields} FROM ${table} WHERE account_id=$1 AND queue_position IS NOT NULL AND ${listingJamId} <> ALL($3::text[])
      UNION ALL
      (SELECT ${fields} FROM ${table}
        WHERE account_id=$1 AND queue_position IS NULL AND ($2::text IS NULL OR repository_id < $2)
          AND ${listingJamId} <> ALL($3::text[])
        ORDER BY repository_id DESC LIMIT 21)
      ) listing ORDER BY queue_position NULLS LAST, repository_id DESC`, [account, before, deletedJamIds]);
    const firstUnlisted = rows.findIndex(row => row.queue_position === null);
    const more = firstUnlisted !== -1 && rows.length - firstUnlisted > 20;
    if (more) rows.pop();
    return {projects:rows.map(project), next:more ? rows.at(-1).repository_id : null};
  }

  async function discover(before, search, excluded, limit = listingPageSize + 1, {byPublication = false, ownerBindings = false, deletedJamIds=[]} = {}) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 25) throw new Error('Invalid discovery limit');
    const position = byPublication
      ? `($1::timestamptz IS NULL OR run_created_at < $1 OR
          (run_created_at = $1 AND ($5::bigint IS NULL OR listed_order < $5)))`
      : '($1::bigint IS NULL OR listed_order < $1)';
    const sort = byPublication ? 'run_created_at DESC, listed_order DESC' : 'listed_order DESC';
    const args = byPublication
      ? [before?.publishedAt ?? null, search, excluded, limit, before?.order ?? null]
      : [before, search, excluded, limit];
    args.push(deletedJamIds);
    const {rows} = await pool.query(`SELECT account_id, ${fields}${ownerBindings ? `, ${ownerBindingsSql}` : ''} FROM ${table} WHERE listed_order IS NOT NULL
      AND ${position}
      AND ${listingJamId} <> ALL($${args.length}::text[])
      AND ($2 = '' OR strpos(lower(COALESCE(display_title, '') || ' ' || title || ' ' || author), lower($2)) > 0)
      AND repository_id <> ALL($3::text[])
      ORDER BY ${sort} LIMIT $4`, args);
    return rows.map(row => ({...project(row), accountId:row.account_id, order:row.listed_order, ...(ownerBindings ? {ownerBindings:row.owner_bindings} : {})}));
  }

  async function stillListed(entries) {
    if (!entries.length) return [];
    const checkOwners = entries.some(entry=>entry.ownerBindings!==undefined);
    const {rows} = await pool.query(`SELECT listed_order, repository_url, pages_url, source_commit, run_id,
      ${jamRelease} AS jam_release_key${checkOwners ? `, ${ownerBindingsSql}` : ''} FROM ${table}
      WHERE listed_order=ANY($1::bigint[])`, [entries.map(entry => entry.order)]);
    const current = new Map(rows.map(row => [row.listed_order, row]));
    return entries.filter(entry => {
      const row = current.get(entry.order);
      return row?.repository_url === entry.repositoryUrl && row.pages_url === entry.pagesUrl &&
        row.source_commit === entry.commit && row.run_id === entry.runId &&
        (row.jam_release_key ?? undefined) === entry.jamReleaseKey &&
        (!checkOwners || row.owner_bindings === entry.ownerBindings);
    });
  }

  // Public thumbnail lookup: only a currently listed app at its listed commit.
  async function listedPublication(repositoryId, commit) {
    const {rows:[row]} = await pool.query(`SELECT account_id, repository_id, repository_url, pages_url, source_commit, run_id, listed_order, ${jamRelease} AS jam_release_key FROM ${table}
      WHERE repository_id=$1 AND source_commit=$2 AND listed_order IS NOT NULL LIMIT 1`, [repositoryId, commit]);
    return row ? {accountId:row.account_id, repositoryId:row.repository_id,repositoryUrl:row.repository_url,
      pagesUrl:row.pages_url,commit:row.source_commit,runId:row.run_id,order:row.listed_order,
      ...(row.jam_release_key ? {jamReleaseKey:row.jam_release_key} : {})} : null;
  }

  // Stable forward scan; the checker persists its cursor and wraps at the end.
  async function listHealthCandidates(after = null, limit = 100) {
    if (after !== null && !/^[1-9][0-9]{0,18}$/.test(after) || !Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error('Invalid scan');
    const {rows} = await pool.query(`SELECT account_id, ${fields} FROM ${table}
      WHERE listed_order IS NOT NULL AND ($1::bigint IS NULL OR listed_order > $1::bigint)
      ORDER BY listed_order LIMIT $2`, [after, limit]);
    return rows.map(row => ({...project(row), accountId:row.account_id, order:String(row.listed_order)}));
  }

  async function listedForPlay(repositoryId, runId) {
    // A repository can have older rows under a previous owner's account.
    // Compare the full publication reference and bind the live owner before use.
    const {rows} = await pool.query(`SELECT account_id, ${fields} FROM ${table}
      WHERE repository_id=$1 AND run_id=$2::bigint AND listed_order IS NOT NULL`, [repositoryId,runId]);
    return rows.map(row => ({...project(row), accountId:row.account_id, order:row.listed_order}));
  }

  return {savePublication, retireJamPublications, hasJamPublications, pendingJamPublications, deferJamPublication, promoteJamPublication, manage, rename, savedTitle, owned, mine, discover, stillListed, listedPublication, listedForPlay, listHealthCandidates, projectDirectory:createProjectDirectoryStore(pool)};
}

export function configuredListingsStore(env = process.env) {
  if (!listingsEnabled(env)) return null;
  const connectionString = env.ZERO_HUB_LISTINGS_DATABASE_URL;
  const url = new URL(connectionString);
  const local = !env.VERCEL && ['development','test'].includes(env.NODE_ENV) && url.hostname === '127.0.0.1';
  if (url.protocol !== 'postgresql:' || !url.hostname || !url.username || !url.pathname.slice(1) || url.search || url.hash)
    throw new Error('Invalid listing database configuration');
  if (!configuredPools.has(connectionString)) {
    const pool = new Pool({connectionString, ssl:local ? false : {rejectUnauthorized:true},
      max:4, connectionTimeoutMillis:2500, idleTimeoutMillis:10_000,
      statement_timeout:2500, idle_in_transaction_session_timeout:5000});
    pool.on('error', () => {});
    configuredPools.set(connectionString, createHubListingsStore(pool));
  }
  return configuredPools.get(connectionString);
}
