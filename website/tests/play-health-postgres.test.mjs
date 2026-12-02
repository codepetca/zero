import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {userInfo} from 'node:os';
import {Pool} from 'pg';
import {createPlayHealthStore} from '../lib/play-health-store.mjs';

test('Postgres commits Play observations beside worker leases and keeps the newest result',
  {skip:process.env.ZERO_TEST_PG_DISPOSABLE!=='1'},async t=>{
    const {ZERO_TEST_PG_SOCKET:host,ZERO_TEST_PG_PORT:port}=process.env;
    assert.match(host||'',/^\/tmp\/zero-jams-integration\.[a-zA-Z0-9]+$/);
    assert.match(port||'',/^[1-9][0-9]{0,4}$/);
    assert.equal((await readFile(host+'/.zero-jams-disposable','utf8')).trim(),'zero-jams-test-only');
    const admin=new Pool({host,port:Number(port),user:userInfo().username,database:'postgres',max:1});
    const database='zero_health_test_'+randomUUID().replaceAll('-','');
    await admin.query(`CREATE DATABASE ${database}`);
    const pool=new Pool({host,port:Number(port),user:userInfo().username,database,max:4});
    t.after(async()=>{await pool.end();try {await admin.query(`DROP DATABASE ${database}`);} finally {await admin.end();}});
    const {rows:[connection]}=await pool.query("SELECT inet_server_addr() AS address, to_regnamespace('zero_play_health') AS schema");
    assert.deepEqual(connection,{address:null,schema:null});
    await pool.query(await readFile(new URL('../sql/play-health.sql',import.meta.url),'utf8'));
    const store=createPlayHealthStore(pool);
    const older=Date.now()-2*86_400_000;
    const olderResult={status:'unreachable',startedAt:older,checkedAt:older+10};
    const newerResult={status:'reachable',startedAt:older+20,checkedAt:older+40};
    const first='1.jam.example.one',second='1.listing.example.two';

    await store.enqueue([first,second]);
    await store.recordObservation(first,olderResult);
    assert.equal((await store.getMany([first])).get(first).status,'unreachable');

    const ids=[randomUUID(),randomUUID()];
    const leases=await Promise.all(ids.map(lease=>store.claim(1,lease)));
    assert.deepEqual(leases.flat().sort(),[first,second]);
    const leaseFor=ref=>ids[leases.findIndex(refs=>refs.includes(ref))];

    await store.recordObservation(first,newerResult);
    await store.finish(first,leaseFor(first),olderResult);
    assert.equal((await store.getMany([first])).get(first).status,'reachable');

    await store.recordObservation(second,newerResult);
    await store.finish(second,leaseFor(second),{...olderResult,status:'unknown'},{defer:true});
    assert.equal((await store.getMany([second])).get(second).status,'reachable');
    const before=(await store.getMany([first])).get(first);
    await store.recordObservation(first,{status:'unknown',startedAt:older+50,checkedAt:older+60});
    assert.deepEqual((await store.getMany([first])).get(first),before);
    // A later-started timeout finishes first, but cannot fence an earlier
    // definitive probe that is newer than the last definitive evidence.
    await store.recordObservation(first,{status:'reachable',startedAt:older+45,checkedAt:older+65});
    assert.equal((await store.getMany([first])).get(first).checkedAt,new Date(older+65).toISOString());
    await store.recordObservation(first,{status:'unreachable',startedAt:older+30,checkedAt:older+66});
    assert.equal((await store.getMany([first])).get(first).status,'reachable');
    await store.recordObservation(first,{status:'unreachable',startedAt:older+70,checkedAt:older+80});
    assert.equal((await store.getMany([first])).get(first).status,'unreachable');
    const reordered='reordered';
    await store.recordObservation(reordered,{status:'unreachable',startedAt:older+100,checkedAt:older+101});
    await store.recordObservation(reordered,{status:'unknown',startedAt:older+300,checkedAt:older+310});
    await store.recordObservation(reordered,{status:'reachable',startedAt:older+200,checkedAt:older+320});
    assert.deepEqual((await store.getMany([reordered])).get(reordered),{status:'reachable',checkedAt:new Date(older+320).toISOString()});
    const ordering=await pool.query('SELECT started_at,evidence_started_at FROM zero_play_health.observations WHERE ref=$1',[reordered]);
    assert.equal(ordering.rows[0].started_at.getTime(),older+300);
    assert.equal(ordering.rows[0].evidence_started_at.getTime(),older+200);
    // Repeated discovery of missing entries must not put them back at the head.
    await pool.query("UPDATE zero_play_health.observations SET next_due=clock_timestamp()+interval '1 day'");
    const missing=Array.from({length:6},(_,i)=>`missing-${i}`);
    await store.enqueue(missing);
    const lease=randomUUID(), initial=await store.claim(5,lease);
    assert.equal(initial.length,5);
    for (const ref of initial) await store.finish(ref,lease,{status:'unknown',startedAt:Date.now(),checkedAt:Date.now()},{defer:true});
    await store.enqueue(missing);
    const next=await store.claim(5,randomUUID());
    assert.equal(next.length,1);assert.equal(next[0],missing.find(ref=>!initial.includes(ref)));
    const deferred=await pool.query('SELECT status, next_due > clock_timestamp() AS deferred FROM zero_play_health.observations WHERE ref=$1',[initial[0]]);
    assert.deepEqual(deferred.rows[0],{status:'unknown',deferred:true});
    await pool.query("UPDATE zero_play_health.observations SET last_seen_at=clock_timestamp()-interval '31 days' WHERE ref=$1",[second]);
    await store.prune();
    assert.equal((await store.getMany([second])).has(second),false);
  });
