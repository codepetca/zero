import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {userInfo} from 'node:os';
import {Pool} from 'pg';
import {createProjectDirectoryStore, projectDirectoryKey} from '../lib/hub-project-directory.mjs';

test('Postgres keeps the newest verification across a late older success',
  {skip:process.env.ZERO_TEST_PG_DISPOSABLE!=='1'},async t=>{
    const {ZERO_TEST_PG_SOCKET:host,ZERO_TEST_PG_PORT:port}=process.env;
    assert.match(host||'',/^\/tmp\/zero-jams-integration\.[A-Za-z0-9]+$/);
    assert.match(port||'',/^[1-9][0-9]{0,4}$/);
    assert.equal((await readFile(host+'/.zero-jams-disposable','utf8')).trim(),'zero-jams-test-only');
    const admin=new Pool({host,port:Number(port),user:userInfo().username,database:'postgres',max:1});
    const database='zero_directory_test_'+randomUUID().replaceAll('-','');
    await admin.query(`CREATE DATABASE ${database}`);
    const pool=new Pool({host,port:Number(port),user:userInfo().username,database,max:2});
    t.after(async()=>{await pool.end();try {await admin.query(`DROP DATABASE ${database}`);} finally {await admin.end();}});
    const {rows:[connection]}=await pool.query('SELECT inet_server_addr() AS address');
    assert.equal(connection.address,null);
    await pool.query(await readFile(new URL('../sql/zerohub-listings.sql',import.meta.url),'utf8'));
    await pool.query(await readFile(new URL('../sql/zerohub-project-directory.sql',import.meta.url),'utf8'));
    const store=createProjectDirectoryStore(pool);
    const selector=projectDirectoryKey('listing',['7','701'],['original-publication']);
    const older=await store.startCheck();
    const newer=await store.startCheck();
    await store.write([{...selector,projection:{value:null}}],newer);
    await store.write([{...selector,projection:{value:{feedback:{stars:4}}}}],older);
    const denied=(await store.read([selector.key])).get(selector.key);
    assert.equal(denied.value,null);
    assert.equal(denied.checkedAt,newer.checked_at.getTime());
    assert.equal(denied.fingerprint,selector.fingerprint);

    const replacement=projectDirectoryKey('listing',['7','701'],['new-publication']);
    await store.write([{...replacement,projection:{value:{feedback:{stars:2}}}}],await store.startCheck());
    const updated=(await store.read([selector.key])).get(selector.key);
    assert.notEqual(updated.fingerprint,selector.fingerprint);
    assert.deepEqual(updated.value,{feedback:{stars:2}});
  });
