import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readVerifiedProjectPublishDetails,readVerifiedProjectThumbnail} from '../lib/verified-project-publish-details.mjs';
const commitSha='a'.repeat(40),repositoryFullName='student/my_game';
const blob=bytes=>createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
function file(bytes,path='zerohub/project.json') {
  bytes=Buffer.from(bytes);
  return {type:'file',path,sha:blob(bytes),size:bytes.length,encoding:'base64',content:bytes.toString('base64')};
}
function reader(details,{thumbnailStatus=404,detailStatus=200,change=entry=>entry}={}) {
  const calls=[];
  return {calls,fetchImpl:async(url,options)=>{
    calls.push(url);
    assert.equal(options.redirect,'error');
    assert.equal(options.cache,'no-store');
    assert.match(url,new RegExp(`/contents/zerohub/(project.json|thumbnail.png)\\?ref=${commitSha}$`));
    assert.equal(url.startsWith('https://api.github.com/repos/'+repositoryFullName+'/'),true);
    if(url.includes('/thumbnail.png'))return new Response(null,{status:thumbnailStatus});
    if(detailStatus!==200)return new Response(null,{status:detailStatus});
    return Response.json(change(file(JSON.stringify(details))));
  }};
}

test('exact-commit details distinguish adoption, explicit default, missing and provider failure',async()=>{
  const options={repositoryFullName,commitSha};
  assert.deepEqual(await readVerifiedProjectPublishDetails({...options,...reader({schema:1,title:'  My Game!  '})}),{title:'My Game!'});
  assert.deepEqual(await readVerifiedProjectPublishDetails({...options,...reader({schema:1,title:null})}),{title:'My Game'});
  assert.deepEqual(await readVerifiedProjectPublishDetails({...options,...reader(null,{detailStatus:404})}),{});
  for(const detailStatus of [401,403,410,429,500])await assert.rejects(readVerifiedProjectPublishDetails({...options,...reader(null,{detailStatus})}),/unavailable/);
  for(const thumbnailStatus of [403,429,500]) {
    await assert.rejects(readVerifiedProjectPublishDetails({...options,...reader({schema:1,title:'Game'},{thumbnailStatus})}),/unavailable/);
    assert.deepEqual(await readVerifiedProjectPublishDetails({...options,includeThumbnail:false,...reader({schema:1,title:'Game'},{thumbnailStatus})}),{title:'Game'});
  }
});

test('malformed or substituted metadata cannot adopt a title',async()=>{
  const options={repositoryFullName,commitSha};
  for(const details of [{schema:2,title:'x'},{schema:1},{schema:1,title:''},{schema:1,title:'x',extra:true},{schema:1,title:'a'.repeat(101)}])
    await assert.rejects(readVerifiedProjectPublishDetails({...options,...reader(details)}));
  for(const change of [entry=>({...entry,type:'symlink'}),entry=>({...entry,path:'other.json'}),entry=>({...entry,sha:'b'.repeat(40)}),entry=>({...entry,size:5000})])
    await assert.rejects(readVerifiedProjectPublishDetails({...options,...reader({schema:1,title:'Game'},{change})}));
  await assert.rejects(readVerifiedProjectPublishDetails({...options,repositoryFullName:'student/repo/../../secret',...reader(null)}),/identity/);
  await assert.rejects(readVerifiedProjectPublishDetails({...options,commitSha:'main',...reader(null)}),/identity/);
});

test('thumbnail identity readers refuse other paths and changed blobs',async()=>{
  await assert.rejects(readVerifiedProjectThumbnail({repositoryFullName,commitSha,path:'secrets',sha:'b'.repeat(40)}),/identity/);
  assert.equal(await readVerifiedProjectThumbnail({repositoryFullName,commitSha,path:'zerohub/thumbnail.png',sha:'b'.repeat(40)},
    {fetchImpl:async()=>Response.json(file('bad image','zerohub/thumbnail.png'))}),null);
});


test('GitHub wrapped padded Base64 with trailing LF decodes before canonical/blob validation',async()=>{
  const details={schema:1,title:'Wrapped title!'};
  const fetcher=reader(details,{change:entry=>{
    assert.match(entry.content,/=$/);
    return {...entry,content:entry.content.match(/.{1,12}/g).join('\r\n')+'\n'};
  }});
  assert.deepEqual(await readVerifiedProjectPublishDetails({repositoryFullName,commitSha,...fetcher}),{title:'Wrapped title!'});
  for(const content of ['YQ=','YQ===','YQ==x','YR==','YQ== '])
    await assert.rejects(readVerifiedProjectPublishDetails({repositoryFullName,commitSha,...reader(details,{change:entry=>({...entry,content})})}));
});
