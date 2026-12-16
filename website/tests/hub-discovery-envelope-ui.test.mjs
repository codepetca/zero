import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
import {parseProjectPlayRef} from '../lib/hub-play-selector.mjs';

const source=await readFile(new URL('../components/HubDiscovery.tsx',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const project={id:'maintained',title:'Maintained',description:'A game.',author:'owner',repositoryId:'123',ownerId:'7',sourceCommit:'b'.repeat(40),repositoryUrl:'https://github.com/owner/repo'};
const release={id:'shared',version:'1',kind:'game',status:'available',title:'Shared',repository:{id:'235',ownerId:'8',url:'https://github.com/other/repo'},source:{commit:'a'.repeat(40)}};
const status={id:project.id,kind:'game',repositoryUrl:project.repositoryUrl,stars:null,issuesEnabled:null,site:{status:'unknown'}};
function harness(projects=[project], enforceJamVisibility=true, fakeTimers=false, deferEligibility=false, monotonicTimers=false,navigationUrl){
  let baseline;let hooks=[], cursor=0, effects=[], params=new URLSearchParams('kind=game');
  const calls=[], listeners={};
  let time=0, nextTimer=0;const timers=new Map();
  const timerSet=fakeTimers?(fn,delay)=>{const id=++nextTimer;timers.set(id,{at:time+delay,fn});return id;}:setTimeout;
  const timerClear=fakeTimers?id=>timers.delete(id):clearTimeout;
  const advance=ms=>{time+=ms;for(const [id,timer] of [...timers])if(timer.at<=time){timers.delete(id);timer.fn();}};
  const window={location:{href:'https://zero.test/hub'},addEventListener:(name,fn)=>{listeners[`window:${name}`]=fn;},removeEventListener:name=>{if(name!=='popstate')delete listeners[`window:${name}`];}};
  const document={visibilityState:'visible',addEventListener:(name,fn)=>{listeners[`document:${name}`]=fn;},removeEventListener:name=>{delete listeners[`document:${name}`];},querySelectorAll:()=>[]};
  const element=(type,props)=>({type,props:props||{}});
  const react={useRef(initial){const i=cursor++;if(!(i in hooks))hooks[i]={current:initial};return hooks[i];},useState(initial){const i=cursor++;if(!(i in hooks))hooks[i]=typeof initial==='function'?initial():initial;return [hooks[i],value=>{hooks[i]=typeof value==='function'?value(hooks[i]):value;}];},useEffect(fn,deps){const i=cursor++,old=hooks[i];if(!old||deps.some((v,n)=>v!==old.deps[n])){effects.push(()=>{old?.cleanup?.();hooks[i]={deps,cleanup:fn()};});}}};
  const sharing={selectMaintainedProjects:(items,opts)=>opts.kind==='game'&&!opts.id&&!opts.version?items.filter(x=>x.title.toLowerCase().includes(opts.search.toLowerCase())):[],selectReleases:catalog=>catalog.releases,projectSummary:x=>x,maintainedPlayLink:p=>p.web?.url,releaseSummary:(r,p)=>p.find(x=>x.id===r.id&&x.sourceCommit===r.source.commit)?.description||r.description,releaseAuthor:(r,a)=>a.find(x=>x.id===r.id&&x.sourceCommits.includes(r.source.commit))?.author||'fallback',releaseImage:(r,p)=>p.find(x=>x.id===r.id&&x.sourceCommit===r.source.commit)?.image,playLink:()=>'/play',sourceLink:()=>'',dependencySnippet:()=>''};
  const card=()=>null;
  const modules={'react':react,'react/jsx-runtime':{jsx:element,jsxs:element,Fragment:'fragment'},'next/navigation':{useSearchParams:()=>params},'next/link':{default:'a'},'@/lib/sharing-client.mjs':sharing,'@/content/projects.json':{default:[project]},'@/content/project-previews.json':{default:{}},'@/content/release-authors.json':{default:{}},'@/app/hub/hub.module.css':{default:{}},'./HubProjectCard':{HubProjectCard:card},'@/lib/hub-metrics-client.mjs':{loadMetricBatches:async()=>{},metricLabel:(_kind,metric)=>Number.isSafeInteger(metric?.opens)?{text:`${metric.opens} opens`,hint:'Open count'}:null}};
  for(const [path,name] of [['./HubPublishedProjects','HubPublishedProjects'],['./CodeBlock','CodeBlock'],['./Icon','Icon'],['./HubProjectInfo','HubProjectInfo'],['./HubProjectFeedback','HubProjectFeedback']])modules[path]={[name]:()=>null,...(path.includes('Feedback')?{HubProjectDetails:()=>null}:{})};
  modules['@/lib/hub-play-selector.mjs']={parseProjectPlayRef};
  const exports={};
  vm.runInNewContext(compiled,{exports,require:name=>{if(!(name in modules))throw Error(name);return modules[name];},fetch:(url,options)=>new Promise((resolve,reject)=>{calls.push({url,options,resolve,reject,onReply:data=>{if(url==='/api/hub/discovery')baseline=data;}});if(url.includes('revalidate=1')&&!deferEligibility)resolve({ok:true,json:async()=>baseline});options.signal?.addEventListener('abort',()=>reject(Error('aborted')),{once:true});}),AbortController,AbortSignal,performance:monotonicTimers?{now:()=>time,getEntriesByType:()=>[{name:navigationUrl??window.location.href,startTime:0}]}:performance,URL,URLSearchParams,Set,Number,Date:monotonicTimers?class extends Date{static now(){return 0;}}:Date,Object,Array,JSON,Promise,setTimeout:timerSet,clearTimeout:timerClear,window,document});
  const render=(props={})=>{cursor=0;const tree=exports.HubDiscovery({enforceJamVisibility,...props});const pending=effects;effects=[];pending.forEach(fn=>fn());return tree;};
  const cards=tree=>{const found=[];function walk(node){if(!node||typeof node!=='object')return;if(Array.isArray(node)){node.forEach(walk);return;}if(node.type===card)found.push(node.props);walk(node.props?.children);}walk(tree);return found;};
  const search=tree=>{let input;function walk(node){if(!node||typeof node!=='object')return;if(Array.isArray(node)){node.forEach(walk);return;}if(node.type==='input'&&node.props.id==='sharing-search')input=node;walk(node.props?.children);}walk(tree);return value=>input.props.onChange({target:{value}});};
  const unmount=()=>{hooks.forEach(hook=>hook?.cleanup?.());hooks=[];};
  return {render,cards,calls,advance,search,unmount,window,setQuery:q=>{params=new URLSearchParams(q);},fire:name=>listeners[name]?.(),document};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const reply=(call,data,ok=true)=>{call.onReply?.(data);call.resolve({ok,json:async()=>data});};


const envelope=(maintained=[project],catalog={schema:1,releases:[]},presentation=[])=>({schema:1,maintained,catalog,presentation});
const discovery=h=>h.calls.filter(call=>call.url.includes('/api/hub/discovery')&&!call.url.includes('revalidate=1')).at(-1);
const statuses=h=>h.calls.filter(call=>call.url.startsWith('/api/hub/projects?')).at(-1);
const readiness=(h,ref)=>h.calls.find(call=>call.url===`/api/hub/projects/play?ref=${ref}`);
const button=(node,label)=>{
  if (!node || typeof node!=='object') return;
  if (Array.isArray(node)) return node.map(child=>button(child,label)).find(Boolean);
  if (node.type==='button' && node.props.children===label) return node;
  return button(node.props?.children,label);
};

test('endpoint supplies maintained cards independently of catalog failure without inventing play links',async()=>{
  const h=harness();assert.equal(h.cards(h.render()).length,0);
  assert.equal(discovery(h).url,'/api/hub/discovery');assert.equal(discovery(h).options.cache,'no-store');
  reply(discovery(h),envelope([project],null));await tick();
  assert.equal(h.cards(h.render())[0].title,'Maintained');
  reply(statuses(h),{schema:1,items:[status]});await tick();
  const cards=h.cards(h.render());assert.equal(cards.length,1);assert.equal(cards[0].title,'Maintained');assert.equal(cards[0].playHref,undefined);
});

test('Projects show the public card before status, then add Play after revalidation',async()=>{
  const h=harness([project],true,false,true);
  const published={...project,web:{provider:'github-pages',url:'https://owner.github.io/repo/',commit:project.sourceCommit,runId:1}};
  h.render();
  assert.equal(statuses(h),undefined);
  reply(discovery(h),envelope([published]));await tick();
  const [pending]=h.cards(h.render());
  assert.equal(pending.title,'Maintained');
  assert.equal(pending.playHref,undefined);
  assert.equal(pending.feedback,undefined);
  assert.equal(pending.details('Author').props.pending,true);

  reply(statuses(h),{schema:1,items:[{...status,stars:4,issuesEnabled:true,site:{status:'reachable'}}]});await tick();
  assert.equal(h.cards(h.render())[0].playHref,undefined);
  reply(h.calls.find(call=>call.url.includes('revalidate=1')),envelope([published]));await tick();
  const [ready]=h.cards(h.render());
  assert.equal(ready.playHref,published.web.url);
  assert.equal(ready.playInSameTab,true);
  assert.equal(ready.siteUnavailable,false);
  assert.equal(ready.feedback,undefined);
  assert.equal(ready.details('Author').props.pending,false);
  assert.equal(ready.details('Author').props.feedback.issuesEnabled,true);
});

test('Projects do not render cards or request status from a failed or ambiguous initial discovery',async()=>{
  for (const [response,ok] of [[envelope([project]),false],[envelope([project,project]),true],
    [envelope([{...project,repositoryId:undefined}]),true]]) {
    const h=harness();h.render();reply(discovery(h),response,ok);await tick();
    assert.deepEqual(h.cards(h.render()),[]);
    assert.equal(statuses(h),undefined);
  }
});

test('paginated Projects retire the old page and reset the cursor on search',async()=>{
  const h=harness([project],true,true,true);
  const render=()=>h.render({paginatedProjects:true});
  const page=(maintained,next=null)=>({...envelope(maintained),listings:[],next});
  render();
  const first=h.calls.at(-1);
  assert.equal(first.url,'/api/hub/projects/discover?q=');
  reply(first,page([project],'next-page'));await tick();
  const tree=render(), oldStatus=statuses(h);
  assert.equal(h.cards(tree).length,1);
  button(tree,'Next page').props.onClick();
  assert.equal(h.cards(render()).length,0);
  assert.equal(oldStatus.options.signal.aborted,true);
  const next=h.calls.at(-1);
  assert.equal(next.url,'/api/hub/projects/discover?q=&cursor=next-page');
  const second={...project,id:'second',title:'Second project',repositoryId:'124'};
  reply(next,page([second]));await tick();
  assert.equal(h.cards(render())[0].title,'Second project');
  reply(statuses(h),{},false);await tick();
  assert.equal(h.calls.some(call=>call.url.includes('revalidate=1')),false);
  assert.equal(h.cards(render())[0].title,'Second project');
  h.search(render())('needle');
  assert.equal(h.cards(render()).length,0);
  h.advance(300);
  assert.equal(h.calls.at(-1).url,'/api/hub/projects/discover?q=needle');
  reply(h.calls.at(-1),page([]));await tick();render();
});

test('the Projects grid renders the server order across lanes and rejects incomplete orders',()=>{
  const listing={id:'235',identity:'e'.repeat(64),title:'Published app',author:'student',
    repositoryUrl:'https://github.com/student/app'};
  const page={...envelope([project],{schema:1,releases:[release]}),listings:[listing],next:null,
    order:['l:235','r:shared@1','m:maintained']};
  const h=harness([],true,true);
  assert.deepEqual(h.cards(h.render({paginatedProjects:true,initialProjects:page})).map(card=>card.title),
    ['Published app','Shared','Maintained']);
  h.unmount();
  const invalid={...page,order:['l:235','m:maintained','l:235']};
  assert.deepEqual(h.cards(h.render({paginatedProjects:true,initialProjects:invalid})),[]);
  h.unmount();
});

test('published cards use stored health and recheck only through the guarded Play link',async()=>{
  const h=harness([],true,true,true);
  const publishedRef=`1.listing.235.${'a'.repeat(64)}.42`;
  const thumbnail=`/api/hub/listings/thumbnail/235/${'e'.repeat(40)}`;
  const published={id:'235',identity:'e'.repeat(64),title:'Published app',author:'student',playRef:publishedRef,opens:0,
    repositoryUrl:'https://github.com/student/app',stars:0,issuesEnabled:true,thumbnail,
    site:{status:'unreachable',checkedAt:'2026-12-02T12:00:00Z'}};
  const initialProjects={...envelope([]),listings:[published],next:null};
  const render=()=>h.render({paginatedProjects:true,initialProjects});
  const [broken]=h.cards(render());
  assert.equal(broken.feedback,undefined);
  assert.match(broken.metric.props.title,/^0 opens/);
  assert.equal(broken.fallbackPlayHref,`/hub/play?ref=${publishedRef}`);
  assert.equal(broken.playHref,undefined);
  assert.equal(broken.playInSameTab,true);
  assert.equal(broken.retryableUnavailable,true);
  const details=broken.details('Author').props;
  assert.equal(details.feedback.site.status,'unreachable');
  assert.equal(details.playHref,`https://zero.codepet.ca/hub/play?ref=${publishedRef}`);
  assert.equal(broken.image,thumbnail);
  assert.equal(readiness(h,publishedRef),undefined);
  assert.equal(h.calls.some(call=>call.url.includes('/discover')),false);

  h.document.visibilityState='hidden';h.fire('document:visibilitychange');
  h.advance(120_000);render();
  assert.equal(h.calls.some(call=>call.url.includes('/discover')),false);
  h.document.visibilityState='visible';h.fire('document:visibilitychange');
  h.advance(60_000);
  assert.equal(h.cards(render())[0].retryableUnavailable,true);
  const fresh=h.calls.at(-1);
  assert.equal(fresh.url,'/api/hub/projects/discover?q=');
  reply(fresh,{...initialProjects,listings:[{...published,site:{...published.site,status:'reachable'}}]});
  await tick();
  assert.equal(h.cards(render())[0].retryableUnavailable,false);
  assert.equal(h.cards(render())[0].fallbackPlayHref,`/hub/play?ref=${publishedRef}`);
  assert.equal(readiness(h,publishedRef),undefined);
});

test('background checks renew Play readiness without borrowing a previous direct URL',async()=>{
  const h=harness([],true,true);
  const playRef=`1.maintained.maintained.${'a'.repeat(64)}`;
  const page={...envelope([{...project,playRef}]),listings:[],next:null};
  const props={paginatedProjects:true,initialProjects:page};
  const card=()=>h.cards(h.render(props))[0];
  const url='https://student.github.io/app/';
  card();
  h.advance(45_000);
  reply(readiness(h,playRef),{url,freshForMs:30_000,siteStatus:'reachable'});await tick();
  assert.equal(card().playHref,url);
  h.advance(15_000);
  assert.equal(card().playHref,url);
  reply(h.calls.at(-1),page);await tick();
  assert.equal(card().playHref,undefined);
  assert.equal(card().fallbackPlayHref,`/hub/play?ref=${playRef}`);
  reply(h.calls.at(-1),{url:null,siteStatus:'unreachable'});await tick();
  assert.equal(card().siteUnavailable,true);
  h.advance(60_000);assert.equal(card().siteUnavailable,true);
  reply(h.calls.at(-1),page);await tick();
  assert.equal(card().siteUnavailable,true);
  reply(h.calls.at(-1),{url,freshForMs:30_000,siteStatus:'reachable'});await tick();
  assert.equal(card().siteUnavailable,false);
  assert.equal(card().playHref,url);
});

test('same-document history traversal discards a cached server-rendered project page',async()=>{
  const h=harness([],true,true);
  const initialProjects={...envelope([project]),listings:[],next:null};
  const props={paginatedProjects:true,initialProjects};
  assert.equal(h.cards(h.render(props)).length,1);
  assert.equal(new URL(statuses(h).url,'https://zero.test').searchParams.get('metadata'),'1');
  h.unmount();

  h.window.location.href='https://zero.test/docs';
  h.fire('window:popstate');
  h.window.location.href='https://zero.test/hub';
  h.fire('window:popstate');
  assert.equal(h.cards(h.render(props)).length,0);
  const fresh=h.calls.at(-1);
  assert.equal(fresh.url,'/api/hub/projects/discover?q=');
  reply(fresh,{...envelope([]),listings:[],next:null});await tick();
  assert.equal(h.cards(h.render(props)).length,0);
  h.unmount();

  const priorCount=h.calls.filter(call=>call.url.includes('/discover')).length;
  assert.equal(h.cards(h.render(props)).length,1);
  assert.equal(h.calls.filter(call=>call.url.includes('/discover')).length,priorCount);
  h.unmount();
});

test('lost visibility authority quarantines only the affected card',async()=>{
  const h=harness([],true,true);
  const a={...project,title:'Uncertain visibility',playRef:`1.maintained.maintained.${'a'.repeat(64)}`};
  const b={...project,id:'second',title:'Capacity limited',playRef:`1.maintained.second.${'b'.repeat(64)}`};
  const props={paginatedProjects:true,initialProjects:{...envelope([a,b]),listings:[],next:null}};
  assert.equal(h.cards(h.render(props)).length,2);
  const check=readiness(h,a.playRef);
  assert.equal(check.options.headers['X-ZeroHub-Background'],'1');
  check.resolve({ok:false,status:503,json:async()=>({code:'visibility-unavailable'})});
  readiness(h,b.playRef).resolve({ok:false,status:503,json:async()=>({error:'Try again'})});
  await tick();
  const tree=h.render(props);
  assert.deepEqual(h.cards(tree).map(card=>card.title),['Capacity limited']);
  assert.ok(button(tree,'Try again'));
});

test('a failed server-rendered Projects request is retried by the explicit user action',async()=>{
  const h=harness([],true,true);
  const props={paginatedProjects:true,initialProjects:null};
  const initial=h.render(props);
  assert.equal(h.calls.length,0);
  button(initial,'Try again').props.onClick();
  h.render(props);
  assert.equal(h.calls.at(-1).url,'/api/hub/projects/discover?q=');
  reply(h.calls.at(-1),{...envelope([]),listings:[],next:null});await tick();
});

test('focus and query changes retire old responses; practice uses the dedicated projection',async()=>{
  const h=harness();h.render();const old=discovery(h);
  h.setQuery('kind=practice');assert.equal(h.cards(h.render()).length,0);const practice=discovery(h);
  assert.equal(practice.url,'/api/hub/discovery?practice=1');
  reply(old,envelope());await tick();assert.equal(h.cards(h.render()).length,0);
  reply(practice,envelope([], {schema:1,releases:[]}));await tick();h.render();
  h.setQuery('kind=game');h.render();const beforeFocus=discovery(h);
  h.fire('window:focus');assert.equal(h.cards(h.render()).length,0);const afterFocus=discovery(h);
  assert.notEqual(beforeFocus,afterFocus);reply(beforeFocus,envelope());await tick();assert.equal(h.cards(h.render()).length,0);
  reply(afterFocus,envelope([], {schema:1,releases:[]}));await tick();assert.equal(h.cards(h.render()).length,0);
});

test('component does not import server-owned discovery metadata',()=>{
  assert.doesNotMatch(source, /@\/content\/(?:projects|project-previews|release-authors)\.json/);
});

test('My Libraries uses the signed-in owner ID before looking up release status',async()=>{
  const h=harness([],false);
  h.setQuery('kind=library&view=mine');
  const render=()=>h.render({libraryOwnerId:'8'});
  render();
  const mine={...release,kind:'library',id:'mine',title:'My release',artifacts:{}};
  const other={...mine,id:'other',title:'Another release',repository:{...mine.repository,ownerId:'9'}};
  reply(discovery(h),envelope([], {schema:1,releases:[mine,other]}));await tick();
  assert.deepEqual(h.cards(render()).map(card=>card.title),['My release']);
  assert.equal(new URL(statuses(h).url,'https://zero.test').searchParams.get('ids'),'mine');
  reply(statuses(h),{schema:1,items:[]});await tick();
});

test('presentation metadata is mapped by release ID and source commit',async()=>{
  const h=harness([],false);h.render();
  reply(discovery(h),envelope([], {schema:1,releases:[release]},[
    {id:'shared',sourceCommit:'old',description:'Old',author:'Old',image:'/old.png'},
    {id:'shared',sourceCommit:'a'.repeat(40),description:'Current',author:'Current author',image:'/current.png'}
  ]));await tick();const cards=h.cards(h.render());
  assert.equal(cards[0].description,'Current');assert.equal(cards[0].author,'Current author');assert.equal(cards[0].image,'/current.png');
  reply(statuses(h),{schema:1,items:[]});await tick();
});

test('exact game release links retain their new-tab Play behavior',async()=>{
  const h=harness([],false);
  h.setQuery('kind=game&id=shared&version=1');
  h.render();
  reply(discovery(h),envelope([],{schema:1,releases:[release]}));await tick();
  const [card]=h.cards(h.render());
  assert.equal(card.playHref,'/play');
  assert.equal(card.playInSameTab,false);
  h.unmount();
});

test('the verified Projects page renders before refresh and replaces cards from its result',async()=>{
  const h=harness([],true,true,false,true);
  const sourceRef=`1.maintained.${project.id}.${'a'.repeat(64)}`;
  const page=maintained=>({...envelope(maintained.map(item=>({...item,sourceRef}))),listings:[],next:null,verifiedForMs:90_000});
  const render=()=>h.render({paginatedProjects:true,projectDirectory:true,initialProjects:page([project])});
  const initial=render();
  assert.deepEqual(h.cards(initial).map(card=>card.title),['Maintained']);
  assert.equal(h.cards(initial)[0].repositoryHref,`/hub/play?ref=${sourceRef}&action=source`);
  assert.equal(h.cards(initial)[0].details(null).props.reportHref,`/hub/play?ref=${sourceRef}&action=report`);
  const check=h.calls.find(call=>call.url==='/api/hub/projects/discover?q=&check=1');
  assert.ok(check);
  assert.ok(!h.calls.some(call=>call.url==='/api/hub/projects/discover?q='));
  reply(check,page([]));
  await tick();
  assert.deepEqual(h.cards(render()),[]);
  h.advance(40_000);
  h.search(render())('needle');
  render();
  h.advance(300);
  const stored=h.calls.find(call=>call.url==='/api/hub/projects/discover?q=needle');
  assert.ok(stored,'a new search still reads the directory first after an active refresh');
  reply(stored,page([{...project,title:'Needle project'}]));
  await tick();
  assert.deepEqual(h.cards(render()).map(card=>card.title),['Needle project']);
  assert.ok(h.calls.some(call=>call.url==='/api/hub/projects/discover?q=needle&check=1'));
  h.unmount();
});


test('stored Projects verification expires on the monotonic clock even with a slow wall clock',()=>{
  const h=harness([],true,true,false,true);
  const sourceRef=`1.maintained.${project.id}.${'a'.repeat(64)}`;
  const initialProjects={...envelope([{...project,sourceRef}]),listings:[],next:null,verifiedForMs:5000};
  const render=()=>h.render({paginatedProjects:true,projectDirectory:true,initialProjects});
  assert.equal(h.cards(render()).length,1);
  h.advance(4999);
  assert.equal(h.cards(render()).length,1);
  h.advance(1);
  assert.equal(h.cards(render()).length,0);
  h.unmount();
});


test('a busy directory refresh keeps denied cards hidden and retries later',async()=>{
  const h=harness([],true,true,false,true);
  const playRef=`1.maintained.${project.id}.${'a'.repeat(64)}`;
  const sourceRef=`1.maintained.${project.id}.${'b'.repeat(64)}`;
  const page={...envelope([{...project,sourceRef,playRef}]),listings:[],next:null,verifiedForMs:90_000};
  const render=()=>h.render({paginatedProjects:true,projectDirectory:true,initialProjects:page});
  const checks=()=>h.calls.filter(call=>call.url==='/api/hub/projects/discover?q=&check=1');
  const plays=()=>h.calls.filter(call=>call.url.startsWith('/api/hub/projects/play?'));
  assert.equal(h.cards(render()).length,1);
  reply(checks().at(-1),page);
  plays().at(-1).resolve({ok:false,status:404});
  await tick();
  assert.equal(h.cards(render()).length,0);
  h.advance(40_000);
  render();
  checks().at(-1).resolve({ok:true,status:202});
  await tick();
  assert.equal(h.cards(render()).length,0);
  assert.equal(plays().length,1);
  h.advance(40_000);
  render();
  assert.equal(checks().length,3);
  reply(checks().at(-1),page);
  await tick();
  assert.equal(h.cards(render()).length,0,'a cached positive does not override the later Play denial');
  assert.equal(plays().length,2);
  reply(plays().at(-1),{url:null,siteStatus:'unreachable'});
  await tick();
  assert.equal(h.cards(render()).length,1,'the new live eligibility check allows the card again');
  h.unmount();
});


test('client transitions measure a new directory read when server payload age is unknown',async()=>{
  const h=harness([],true,true,false,true,'https://zero.test/docs');
  const sourceRef=`1.maintained.${project.id}.${'a'.repeat(64)}`;
  const initialProjects={...envelope([{...project,sourceRef}]),listings:[],next:null,verifiedForMs:5000};
  const render=()=>h.render({paginatedProjects:true,projectDirectory:true,initialProjects});
  assert.equal(h.cards(render()).length,0);
  assert.equal(h.calls.length,1);
  assert.equal(h.calls[0].url,'/api/hub/projects/discover?q=');
  reply(h.calls[0],initialProjects);
  await tick();
  assert.equal(h.cards(render()).length,1);
  h.unmount();
});
