import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,appendFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {normalize,reduce} from '../server/normalize.ts';
import {normalizeClaude} from '../server/claude.ts';
import {progressText} from '../server/progress.ts';
import {Store} from '../server/store.ts';
import {Collector} from '../server/collector.ts';
import {progressHistory,progressTurn} from '../src/progress-state.ts';
import type {Session,Observation,OfficeConfig} from '../shared/contracts.ts';
const session:Session={id:'worker',projectId:'office',provider:'codex',checkout:'sample',version:'fixture',phase:'active',activity:'editing',summary:'editing',lastEventAt:'2026-10-26T00:00:00.000Z',lastObservedAt:'2026-10-26T00:00:00.000Z',activeTools:{a:'editing'},turnId:'current',lastOutcome:'failed'};
const context={session,key:'summary',file:'fixture.jsonl',offset:100,historical:false};
const row=(payload:unknown)=>({type:'response_item',timestamp:'2026-10-26T00:01:00Z',payload});
const summary=()=>normalize(row({type:'reasoning',summary:[{type:'summary_text',text:'테스트 결과를 검토합니다.'}],encrypted_content:'EXCLUDED encrypted',content:[{type:'reasoning_text',text:'EXCLUDED private'}]}),context)!;

test('only explicit summaries and public commentary are kept; mirrored, private and final text are excluded',()=>{
  const event=summary();assert.equal(event.kind,'agent.progress');assert.equal(event.progress?.kind,'reasoning-summary');assert.equal(event.progress?.text,'테스트 결과를 검토합니다.');assert.ok(!JSON.stringify(event).includes('EXCLUDED'));
  assert.equal(normalize(row({type:'message',role:'assistant',phase:'commentary',content:[{type:'output_text',text:'파일을 확인하겠습니다.'}]}),context)?.progress?.kind,'commentary');
  for(const p of [
    {type:'reasoning',content:[{type:'reasoning_text',text:'EXCLUDED'}],encrypted_content:'EXCLUDED'},
    {type:'reasoning',summary:[{type:'text',text:'EXCLUDED'},{type:'summary_text',text:' \n'}]},
    ...['analysis','final_answer',undefined].map(phase=>({type:'message',role:'assistant',phase,content:[{type:'output_text',text:'EXCLUDED'}]})),
    {type:'message',role:'user',phase:'commentary',content:[{type:'output_text',text:'EXCLUDED'}]},
    {type:'agent_reasoning',text:'EXCLUDED'},
  ])assert.equal(normalize(row(p),context),undefined);
  assert.equal(normalize({type:'event_msg',timestamp:row({}).timestamp,payload:{type:'agent_message',phase:'commentary',message:'mirrored'}},context),undefined);
});

test('Claude tool-request text is public progress; thinking, redacted blocks, final text and local metadata are excluded',()=>{
  const record={type:'assistant',timestamp:row({}).timestamp,message:{stop_reason:'tool_use',content:[{type:'thinking',thinking:'EXCLUDED'},{type:'redacted_thinking',data:'EXCLUDED'},{type:'text',text:'資料を確認します。'},{type:'tool_use',name:'Read',id:'read',input:{file_path:'README.md'}}]}};
  const events=normalizeClaude(record,{...context,session:{...session,provider:'claude'}});
  assert.equal(events.length,2);assert.equal(events[0].progress?.text,'資料を確認します。');assert.ok(!JSON.stringify(events).includes('EXCLUDED'));
  for(const message of [{stop_reason:'end_turn',content:[{type:'text',text:'EXCLUDED'}]},{content:[{type:'thinking',thinking:'EXCLUDED'}]}])assert.ok(normalizeClaude({...record,message},context).every(e=>!e.progress));
  assert.ok(normalizeClaude({...record,isMeta:true},context).every(e=>!e.progress));
});

test('summary sanitization bounds unicode, strips format characters and common credentials, and strips URL queries',()=>{
  const progress=progressText('commentary',['안녕\u202e\u0000\r\nBearer abcdef sk-proj-example123 password="example-secret" https://host.test/path?token=secret#fragment https://user:pass@host.test/path'])!;
  assert.ok(!/abcdef|example123|example-secret|token=|fragment|user:pass|\u202e|\u0000/.test(progress.text));assert.ok(progress.text.includes('https://host.test/path'));
  const long=progressText('reasoning-summary',['🐱'.repeat(2001)])!;assert.equal(Array.from(long.text).length,2000);assert.equal(long.limited,true);assert.ok(!long.text.includes('\ufffd'));
  assert.equal(progressText('commentary',[null,1,{},'\u0000\u202e  ']),undefined);
  assert.equal(progressText('commentary',['가'.repeat(20000)])?.limited,true);
});

test('HTTP URL sanitization is case-insensitive before summaries reach SQLite',()=>{
  const store=new Store(':memory:');
  try{
    for(const scheme of ['http','HTTP','hTtP','https','HTTPS','hTtPs']){
      const progress=progressText('commentary',[`${scheme}://host.test/path?q=PRIVATE_QUERY#PRIVATE_FRAGMENT ${scheme}://PRIVATE_USER:PRIVATE_PASS@host.test/path`])!;
      assert.equal(progress.text,`${scheme.toLowerCase()}://host.test/path [비공개 URL]`);
      store.append({...summary(),key:scheme,progress},session);
    }
    const stored=store.db.prepare('SELECT data FROM events').all();
    assert.equal(stored.length,6);assert.ok(!JSON.stringify(stored).includes('PRIVATE_'));
  }finally{store.close();}
});

test('quoted credential assignments and ASCII format obfuscation are redacted before either provider reaches SQLite',()=>{
  const inputs=[JSON.stringify({api_key:'CANARY_JSON_VALUE'}),JSON.stringify({OPENAI_API_KEY:'CANARY_UPPERCASE_VALUE'}),"{'password': 'CANARY_SINGLE_VALUE'}",`secret=${JSON.stringify('CANARY_ESCAPED_"QUOTES"_AND_SPACE tail')}`,`{"access_token": ${JSON.stringify('CANARY_BACKSLASH_\\_TAIL')}}`];
  for(const format of ['\u200b','\u200c','\u200d','\u200e','\u200f','\u2060','\ufeff'])inputs.push(`sk-proj-${format}CANARY_TOKEN_VALUE`,`to${format}ken${format} = CANARY_ASSIGNMENT_VALUE`,`token= ${format} "CANARY_SPACED_VALUE"`,`Bearer ${format} CANARY_BEARER_VALUE`,`h${format}ttps://host.test/path?q=CANARY_QUERY#CANARY_FRAGMENT`);
  const store=new Store(':memory:');try{
    for(const [i,input]of inputs.entries()){
      const codex=normalize(row({type:'message',role:'assistant',phase:'commentary',content:[{type:'output_text',text:input}]}),{...context,key:`codex-${i}`})!;
      const claude=normalizeClaude({type:'assistant',timestamp:row({}).timestamp,message:{stop_reason:'tool_use',content:[{type:'text',text:input},{type:'tool_use',name:'Read',id:'read',input:{file_path:'README.md'}}]}},{...context,key:`claude-${i}`,session:{...session,provider:'claude'}}).find(e=>e.kind==='agent.progress')!;
      for(const event of [codex,claude]){assert.ok(event.progress);assert.ok(!event.progress.text.includes('CANARY_'),`credential escaped redaction: ${JSON.stringify(input)}`);store.append(event,session);}
    }
    assert.ok(!JSON.stringify(store.db.prepare('SELECT data FROM events').all()).includes('CANARY_'));
    const readable='한글 진행 확인 · 가족 👨‍👩‍👧‍👦 개발 👩‍💻 · 일반 이름과 https://host.test/path';assert.equal(progressText('commentary',[readable])?.text,readable,'normal text and emoji joiners must remain intact');
  }finally{store.close();}
});

test('summary events never alter state, pending tools, outcomes, motion freshness or turn boundaries',()=>{
  const event=summary();for(const phase of ['unknown','active','returned','interrupted'] as const){const input={...session,phase};assert.deepEqual(reduce(input,event),input);}
  const started=reduce(session,{...event,kind:'turn.started',turnId:'next'});assert.equal(started.turnStartedAt,event.occurredAt);
  assert.equal(progressTurn(started,{...event,turnId:'current'}),'보관된 세션 턴 ID와 다름');assert.equal(progressTurn(started,{...event,turnId:'next'}),'보관된 세션 턴 ID와 일치');
  assert.equal(progressTurn({...started,turnId:undefined},{...event,turnId:undefined,occurredAt:session.lastEventAt}),'턴 ID 대응 미확인');
  assert.equal(progressTurn({...session,turnId:undefined},{...event,turnId:undefined}),'턴 ID 대응 미확인');
  assert.deepEqual(progressHistory({...session,provider:'work'},[event]),[]);
  assert.deepEqual(progressHistory({...session,id:'other'},[event]),[]);
});

test('summary history survives activity floods, adapter corrections, duplicates and SQLite reopen',async()=>{
  const dir=await mkdtemp(path.join(tmpdir(),'office-progress-db-'));let store:Store|undefined;
  try{
    const file=path.join(dir,'state.sqlite');store=new Store(file);const event=summary();
    for(let i=0;i<12;i++)store.append({...event,key:`progress-${i}`,progress:{kind:'commentary',text:`progress ${i}`}},session);
    for(let i=0;i<45;i++)store.append({...event,key:`tool-${i}`,kind:'tool.started',progress:undefined},session);
    const rows=store.forSessions([session.id]);assert.equal(rows.length,45);assert.equal(rows.filter(e=>e.kind==='agent.progress').length,10);
    const corrected={...event,key:'progress-11',progress:{kind:'commentary' as const,text:'corrected'}};
    assert.equal(store.append(corrected,session),12);assert.equal(store.append(corrected,session),undefined);
    const seq=store.seq;store.close();store=new Store(file);assert.equal(store.seq,seq);assert.equal(store.forSessions([session.id]).filter(e=>e.kind==='agent.progress').at(-1)?.progress?.text,'corrected');
    assert.equal(progressHistory(session,store.forSessions([session.id])).length,10);
  }finally{store?.close();await rm(dir,{recursive:true,force:true});}
});

test('JSONL collector delivers public summaries in snapshots, restores them once and never copies excluded fields',async()=>{
  const dir=await mkdtemp(path.join(tmpdir(),'office-progress-collector-'));let store:Store|undefined;let collector:Collector|undefined;
  try{
    const checkout=path.join(dir,'project'),home=path.join(dir,'codex'),file=path.join(home,'sessions','rollout-progress.jsonl');await mkdir(checkout);await mkdir(path.dirname(file),{recursive:true});
    const config:OfficeConfig={workspaceRoot:dir,projects:[{id:'office',name:'Office',root:checkout,floor:1,color:'#336ab1',enabled:true}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:1024*1024}};
    const rows=[{type:'session_meta',payload:{id:session.id,cwd:checkout,timestamp:session.lastEventAt}},{type:'event_msg',timestamp:session.lastEventAt,payload:{type:'task_started',turn_id:'current'}},row({type:'reasoning',summary:[{type:'summary_text',text:'提供された短い要約'}],encrypted_content:'EXCLUDED'})];
    await writeFile(file,rows.map(r=>JSON.stringify(r)).join('\n')+'\n');store=new Store(path.join(dir,'state.sqlite'));collector=new Collector(config,store,()=>{},home,path.join(dir,'claude'));await collector.poll();
    const snap=collector.snapshot();assert.equal(snap.sessions[0].lastEventAt,session.lastEventAt);assert.equal(snap.events.filter(e=>e.progress).length,1);assert.equal(snap.events.find(e=>e.progress)?.evidence.historical,true);assert.ok(!JSON.stringify(snap).includes('EXCLUDED'));
    await appendFile(file,JSON.stringify(row({type:'message',role:'assistant',phase:'commentary',content:[{type:'output_text',text:'公開進行説明'}]}))+'\n');await collector.poll();const seq=collector.snapshot().lastSeq;assert.equal(collector.snapshot().events.filter(e=>e.progress).length,2);
    await collector.stop();store.close();store=new Store(path.join(dir,'state.sqlite'));collector=new Collector(config,store,()=>{},home,path.join(dir,'claude'));await collector.poll();assert.equal(collector.snapshot().lastSeq,seq);assert.equal(collector.snapshot().events.filter(e=>e.progress).length,2);
  }finally{await collector?.stop();store?.close();await rm(dir,{recursive:true,force:true});}
});
