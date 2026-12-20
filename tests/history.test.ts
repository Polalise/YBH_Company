import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Store} from '../server/store.ts';
import {HistoryReader} from '../server/history.ts';
import {emptyHandoffNotes,makeHandoff,handoffText} from '../shared/history.ts';
import type {Observation,Session,OfficeConfig} from '../shared/contracts.ts';
const now=Date.parse('2026-10-28T10:00:00.000Z'),at=new Date(now-3600000).toISOString();
const config:OfficeConfig={workspaceRoot:'F:/fixture',projects:['p','q','disabled'].map((id,i)=>({id,name:id,root:`F:/${id}`,floor:i+1,enabled:id!=='disabled',color:'#336699'})),observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:2097152}};
const session=(id='s',projectId='p'):Session=>({id,projectId,provider:'codex',checkout:'F:/fixture',version:'fixture',phase:'active',activity:'editing',summary:'fixture',lastEventAt:at,lastObservedAt:at,activeTools:{},historyLimited:true});
const event=(i:number,extra:Partial<Observation>={}):Observation=>({key:`event-${i}`,sessionId:'s',projectId:'p',occurredAt:at,observedAt:at,kind:'tool.started',activity:'editing',summary:'EXCLUDED prompt and tool output',evidence:{source:'rollout',file:'F:/private/fixture.jsonl',lineOffset:i,historical:true},detail:{label:'EXCLUDED body',targets:[{kind:'file',name:'F:/private/same.ts'},{kind:'web',name:'reference',url:'https://example.com/path?token=secret#fragment'}]},...extra});
const params=(extra:Record<string,string>={})=>new URLSearchParams({projectId:'all',from:new Date(now-86400000).toISOString(),to:new Date(now).toISOString(),...extra});
function fixture(t:{after:(fn:()=>void)=>void}){const store=new Store(':memory:');t.after(()=>store.close());return {store,reader:new HistoryReader(store,config,()=>now)};}
test('history pages use stable time/sequence order, scope and anchor without enlarging snapshot',t=>{
 const {store,reader}=fixture(t);for(let i=1;i<=121;i++)store.append(event(i),session());
 const first=reader.read(params());assert.equal(first.records.length,50);assert.equal(first.records[0].seq,121);assert.equal(store.forSessions(['s']).length,35);
 store.append(event(122),session());const second=reader.read(new URLSearchParams({cursor:first.nextCursor!}));const third=reader.read(new URLSearchParams({cursor:second.nextCursor!}));
 const all=[...first.records,...second.records,...third.records];assert.equal(all.length,121);assert.equal(new Set(all.map(e=>e.key)).size,121);assert.equal(third.nextCursor,undefined);assert.equal(second.anchor,121);
 assert.throws(()=>reader.read(new URLSearchParams({cursor:first.nextCursor!,projectId:'q'})));assert.throws(()=>reader.read(new URLSearchParams({cursor:first.nextCursor!+'bad'})));assert.throws(()=>new HistoryReader(store,config,()=>now).read(new URLSearchParams({cursor:first.nextCursor!})));
});
test('filters exclude disabled projects, Work, progress and unrelated sessions; targets and DTO are sanitized',t=>{
 const {store,reader}=fixture(t);store.append(event(1),session());store.append(event(2,{sessionId:'other',projectId:'q',outcome:'failed',kind:'tool.completed'}),session('other','q'));
 store.append(event(3,{projectId:'disabled',sessionId:'disabled'}),session('disabled','disabled'));
 store.append(event(4,{sessionId:'work:x'}),{...session('work:x'),provider:'work'});
 store.append(event(5,{kind:'agent.progress',progress:{kind:'commentary',text:'EXCLUDED progress'}}),session());
 const page=reader.read(params());assert.equal(page.records.length,2);assert.equal(page.coverage.partialSession,true);
 const encoded=JSON.stringify(page);for(const secret of ['EXCLUDED','F:/private','?token','fragment'])assert.equal(encoded.includes(secret),false);
 assert.deepEqual(page.records.find(e=>e.key==='event-1')!.targets,[{kind:'file',name:'same.ts'},{kind:'web',name:'reference',url:'https://example.com/path'}]);
 assert.deepEqual(reader.read(params({failuresOnly:'true'})).records.map(e=>e.key),['event-2']);
 assert.equal(reader.read(params({projectId:'p',sessionId:'other'})).records.length,0);
 assert.throws(()=>reader.read(params({projectId:'disabled'})));assert.throws(()=>reader.read(params({sessionId:'work:x'})));
});
test('period bounds, clamping, cursor expiry and storage reset are explicit',t=>{
 const {store}=fixture(t);for(let i=0;i<60;i++)store.append(event(i),session());let clock=now;const reader=new HistoryReader(store,config,()=>clock);
 assert.throws(()=>reader.read(params({from:'bad'})));assert.throws(()=>reader.read(params({from:new Date(now-31*86400000).toISOString()})));
 assert.throws(()=>reader.read(params({from:new Date(now-40*86400000).toISOString(),to:new Date(now-35*86400000).toISOString()})));
 const clamped=reader.read(params({from:new Date(now-31*86400000).toISOString(),to:new Date(now-29*86400000).toISOString()}));assert.equal(clamped.coverage.periodClamped,true);
 const page=reader.read(params());clock+=600001;assert.throws(()=>reader.read(new URLSearchParams({cursor:page.nextCursor!})));clock=now;store.db.exec('DELETE FROM events');assert.throws(()=>reader.read(new URLSearchParams({cursor:page.nextCursor!})));
});
test('same-project candidate scan limit supports an empty matching window followed by older evidence',t=>{
 const {store,reader}=fixture(t);const insert=store.db.prepare('INSERT INTO events(event_key,session_id,data) VALUES(?,?,?)');store.save(session());store.db.exec('BEGIN');
 for(let i=0;i<5002;i++){const e=event(i,{kind:i===0?'tool.started':'agent.progress',projectId:'p',occurredAt:new Date(now-100000+i).toISOString()});insert.run(e.key,e.sessionId,JSON.stringify(e));}store.db.exec('COMMIT');
 const page=reader.read(params({projectId:'p'}));assert.equal(page.records.length,0);assert.equal(page.coverage.scanned,5000);assert.ok(page.nextCursor);
 const next=reader.read(new URLSearchParams({cursor:page.nextCursor!}));assert.equal(next.records.length,1);assert.equal(next.nextCursor,undefined);
});
test('history lookahead reports continuation only when the page boundary has another candidate',t=>{
 const {store,reader}=fixture(t),query=params({projectId:'p'});
 for(let i=1;i<=50;i++)store.append(event(i),session());
 const exact=reader.read(query);
 assert.equal(exact.records.length,50);
 assert.equal(exact.coverage.scanned,50);
 assert.equal(exact.nextCursor,undefined);

 store.append(event(51),session());
 const first=reader.read(query);
 assert.equal(first.records.length,50);
 assert.equal(first.coverage.scanned,50);
 assert.ok(first.nextCursor);
 const next=reader.read(new URLSearchParams({cursor:first.nextCursor}));
 assert.deepEqual(next.records.map(record=>record.seq),[1]);
 assert.equal(next.coverage.scanned,1);
 assert.equal(next.nextCursor,undefined);
});
test('handoff keeps observed outcomes, identities and manual contradictions separate and rejects out of scope evidence',t=>{
 const {store,reader}=fixture(t);store.append(event(1),session());store.append(event(2,{kind:'turn.returned',sessionId:'other'}),session('other'));
 const page=reader.read(params()),selected=page.records.map(e=>`${e.seq}:${e.key}`),manual={...emptyHandoffNotes(),notes:'수동 주장: 모두 성공했다'};
 const bundle=makeHandoff(page,page.records,selected,manual),text=handoffText(bundle);assert.match(text,/도구 요청 관측 · 성공 미확인/);assert.match(text,/응답 반환 · 전체 업무 검증 완료 아님/);assert.match(text,/사용자 작성 · 관측 사실과 별도/);assert.match(text,/수동 주장: 모두 성공했다/);
 for(const e of page.records){assert.ok(text.includes(`${e.seq}:${e.key}`));assert.ok(text.includes(e.sessionId));assert.ok(text.includes(`byte ${e.source.byteOffset}`));}
 assert.throws(()=>makeHandoff(page,page.records,['missing'],manual));assert.throws(()=>makeHandoff({...page,anchor:0},page.records,selected,manual));assert.throws(()=>makeHandoff({...page,filters:{...page.filters,failuresOnly:true}},page.records,selected,manual));assert.throws(()=>makeHandoff(page,page.records,selected,{...manual,notes:'x'.repeat(5001)}));assert.throws(()=>makeHandoff(page,page.records,[],manual));
 bundle.evidence[0].source.file='mutated';assert.notEqual(page.records[0].source.file,'mutated');
});
test('malformed evidence is excluded; credentials and known secrets never become export metadata',t=>{
 const {store,reader}=fixture(t);store.append(event(1,{tool:'Bearer secret-value',detail:{label:'EXCLUDED',targets:[{kind:'web',name:'private',url:'https://user:password@example.com/a'},{kind:'file',name:'sk-abcdefghijk.ts'}]}}),{...session(),title:'token=secret-value'});
 store.append(event(2,{evidence:{source:'rollout',file:'invalid.jsonl',lineOffset:-1,historical:false}}),session());
 const page=reader.read(params());assert.equal(page.records.length,1);assert.equal(page.coverage.skipped,1);assert.equal(page.records[0].targets.some(t=>!!t.url),false);
 const json=JSON.stringify(page);for(const secret of ['Bearer secret-value','sk-abcdefghijk','user:password','EXCLUDED'])assert.equal(json.includes(secret),false);
 assert.ok(Buffer.byteLength(json)<512*1024);
});
test('cursor fails when enabled project scope changes and absent sessions remain explicitly partial',t=>{
 const {store}=fixture(t),local=structuredClone(config),reader=new HistoryReader(store,local,()=>now);for(let i=0;i<51;i++)store.append(event(i),session());
 const page=reader.read(params());local.projects[1].enabled=false;assert.throws(()=>reader.read(new URLSearchParams({cursor:page.nextCursor!})));
 store.db.exec('DELETE FROM sessions');assert.equal(reader.read(params()).coverage.partialSession,true);
});
test('selection is capped at 100 even when multiple history pages are loaded',t=>{
 const {store,reader}=fixture(t);for(let i=0;i<101;i++)store.append(event(i),session());let page=reader.read(params()),records=[...page.records];while(page.nextCursor){page=reader.read(new URLSearchParams({cursor:page.nextCursor}));records.push(...page.records);}
 const ids=records.map(e=>`${e.seq}:${e.key}`);assert.throws(()=>makeHandoff(page,records,ids,emptyHandoffNotes()));assert.equal(makeHandoff(page,records,ids.slice(0,100),emptyHandoffNotes()).selectedCount,100);
});
