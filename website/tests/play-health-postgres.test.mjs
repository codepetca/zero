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
    const pool=new Pool({host,port:Number(port),user:userInfo().username,database:'postgres',max:4});
    let ownsSchema=false;
    t.after(async()=>{
      try {if(ownsSchema)await pool.query('DROP SCHEMA zero_play_health CASCADE');}
      finally {await pool.end();}
    });
    const {rows:[connection]}=await pool.query("SELECT inet_server_addr() AS address, to_regnamespace('zero_play_health') AS schema");
    assert.deepEqual(connection,{address:null,schema:null});
    await pool.query(await readFile(new URL('../sql/play-health.sql',import.meta.url),'utf8'));
    ownsSchema=true;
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
    await store.removeClaimed(second,leaseFor(second),olderResult.startedAt);
    assert.equal((await store.getMany([second])).get(second).status,'reachable');
  });
