import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {appendFile, mkdtemp, mkdir, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Collector} from '../server/collector.ts';
import {Store} from '../server/store.ts';
import {normalize} from '../server/normalize.ts';
import {recordedModelSignal, recordUsageModel} from '../server/usage-efficiency.ts';
import type {Observation, OfficeConfig, Session} from '../shared/contracts.ts';
import {compareInputDiagnostics, type InputDiagnosticsReport} from '../shared/input-diagnostics.ts';
import {UsageEfficiencyDetails} from '../src/UsageEfficiencyDetails.tsx';

const at = (second: number) => new Date(Date.UTC(2026, 10, 26, 0, 0, second)).toISOString();
const scope = {from: at(0), until: at(12), projectId: 'fixture', efficiency: true};

test('Collector counts unique Claude responses and structured Skill requests without retaining body text', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'u046-efficiency-'));
  const checkout = path.join(root, 'checkout');
  const claude = path.join(root, 'claude'), transcripts = path.join(claude, 'projects', 'fixture');
  await mkdir(checkout);
  await mkdir(transcripts, {recursive: true});
  const config: OfficeConfig = {workspaceRoot:root,projects:[{id:'fixture',name:'Fixture',root:checkout,floor:1,color:'#123456',enabled:true}],
    observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:8,maxInitialBytes:200000}};
  const assistant = (when: number, id: string, model: string, content: object[] = []) => ({
    type:'assistant',timestamp:at(when),sessionId:'fixture',cwd:checkout,message:{role:'assistant',id,model,content},
  });
  const records = [
    assistant(1,'msg_a','claude-one',[{type:'text',text:'PRIVATE_TEXT Skill Bash'}]),
    assistant(2,'msg_a','claude-one',[{type:'tool_use',id:'toolu_private_id',name:'Skill',input:{skill:'PRIVATE_SKILL'}}]),
    {type:'user',timestamp:at(3),sessionId:'fixture',cwd:checkout,
      message:{role:'user',content:[{type:'tool_result',tool_use_id:'toolu_private_id',is_error:false,content:'PRIVATE_RESULT'}]}},
    assistant(4,'msg_b','claude-two'),
    {...assistant(5,'msg_meta','not-a-call'),isMeta:true},
    assistant(6,'','label-only'),
  ];
  const db = path.join(root,'fixture.sqlite');
  await writeFile(path.join(transcripts,'fixture.jsonl'), records.map(row => JSON.stringify(row)).join('\n')+'\n');
  let store = new Store(db);
  let collector = new Collector(config,store,()=>{},path.join(root,'codex'),claude,path.join(root,'inbox'));
  t.after(async()=>{await collector.stop();store.close();});
  await collector.poll();
  const report = store.usageLedger.read(scope,['fixture']);
  assert.deepEqual(report.efficiency?.models,[
    {provider:'claude',model:'claude-one',evidence:'assistant-response',count:1},
    {provider:'claude',model:'claude-two',evidence:'assistant-response',count:1},
  ]);
  assert.deepEqual(report.efficiency?.tools,[{provider:'claude',tool:'Skill',requests:1,succeeded:1,failed:0,unknown:0}]);
  assert.equal(report.efficiency?.modelLabelChanges.claude,1);
  assert.equal(store.seq,2);
  assert.doesNotMatch(JSON.stringify(report),/PRIVATE|toolu_private_id|msg_a/);
  assert.match(renderToStaticMarkup(createElement(UsageEfficiencyDetails,{report:report.efficiency!})),/1\/1/);
  assert.throws(()=>store.usageLedger.read(scope,[]));
  assert.equal(store.usageLedger.read({...scope,efficiency:undefined},['fixture']).efficiency,undefined);
  assert.equal(store.usageLedger.read({...scope,until:at(3)},['fixture']).efficiency?.tools[0].unknown,1);
  await collector.stop();
  store.close();
  store = new Store(db);
  collector = new Collector(config,store,()=>{},path.join(root,'codex'),claude,path.join(root,'inbox'));
  await collector.poll();
  assert.deepEqual(store.usageLedger.read(scope,['fixture']).efficiency,report.efficiency);
});

test('Codex labels are context, and only unambiguous retained results form the denominator', () => {
  const store = new Store(':memory:');
  try {
    const session = {id:'codex-fixture',projectId:'fixture',provider:'codex'} as Session;
    store.save(session);
    const context = (time:number, turn:string, model:string) => recordedModelSignal({
      type:'turn_context',timestamp:at(time),payload:{turn_id:turn,model},
    },session);
    for (const signal of [context(1,'one','gpt-one'),context(2,'two','gpt-two'),context(2,'three','gpt-three'),context(3,'four','gpt-three')])
      recordUsageModel(store.db,signal!,session);
    assert.equal(recordedModelSignal({type:'response_item',timestamp:at(1),payload:{model:'label-only'}},session),undefined);
    const add = (second:number, call:string, kind:Observation['kind'], turn?:string, outcome?:Observation['outcome']) => store.append({
      key:`event-${second}`,sessionId:session.id,projectId:session.projectId,occurredAt:at(second),observedAt:at(second+1),
      kind,tool:'command',toolId:call,turnId:turn,outcome,summary:'Skill mention',activity:'neutral',
      evidence:{source:'rollout',file:'private.jsonl',lineOffset:second,historical:false},
    },session);
    add(1,'reused','tool.started','turn-one');
    add(2,'reused','tool.completed','turn-one','failed');
    add(3,'reused','tool.started','turn-two');
    add(4,'reused','tool.completed','turn-two','succeeded');
    add(5,'duplicate','tool.started','turn-three');
    add(6,'duplicate','tool.started','turn-three');
    add(7,'unplaced','tool.started');
    add(8,'unplaced','tool.completed',undefined,'succeeded');
    add(9,'event-9','tool.started','synthetic-id');
    add(10,'later','tool.started','turn-four');
    add(12,'later','tool.completed','turn-four','succeeded');
    const report=store.usageLedger.read(scope,['fixture']).efficiency!;
    assert(report.models.every(row=>row.evidence==='turn-context'));
    assert.equal(report.modelLabelChanges.codex,0);
    assert.deepEqual(report.tools,[{provider:'codex',tool:'command',requests:4,succeeded:1,failed:1,unknown:2}]);
    assert.equal(report.excludedToolRequests,3);
    assert.doesNotMatch(JSON.stringify(report),/private\.jsonl|Skill mention/);
  } finally {store.close();}
});

test('Lookups with an oversized evidence window do not report partial success rates', () => {
  const store = new Store(':memory:');
  try {
    store.save({id:'claude:fixture',projectId:'fixture',provider:'claude'} as Session);
    store.db.exec(`WITH RECURSIVE ids(n) AS (VALUES(1) UNION ALL SELECT n+1 FROM ids WHERE n<10001)
      INSERT INTO events(event_key,session_id,data)
      SELECT 'key-'||n,'claude:fixture',json_object('projectId','fixture','occurredAt','${at(1)}',
        'kind','tool.started','tool','Read','toolId','id-'||n,'evidence',json_object('source','claude')) FROM ids`);
    const report = store.usageLedger.read(scope,['fixture']).efficiency!;
    assert.equal(report.toolWindowLimited,true);
    assert.deepEqual(report.tools,[]);
    assert.equal(report.modelWindowLimited,false);
    assert.throws(()=>store.usageLedger.read({...scope,efficiency:'true'},['fixture']));
  } finally {store.close();}
});

test('Selected settings comparisons require matching provider and classified readable layers', () => {
  const layer:InputDiagnosticsReport['layers'][number] = {id:'layer-1',source:'user',sourceBasis:'file-location',read:'readable',
    format:'json-hooks',disableAllHooks:'not-provided',modelSetting:'declared',events:[{event:'SessionEnd',observer:'absent',otherHandlers:0}],
    installation:{state:'none',backupVersion:null,adapterVersion:'unknown',restore:'original-if-unchanged-otherwise-owned-entries-only'}};
  const before:InputDiagnosticsReport = {schema:'devspace-input-diagnostics/v1',generatedAt:at(1),provider:'codex',
    sourceScope:'explicit-selected-files',adapterVersion:'2.0.0',wireVersions:[1,2],effective:'unknown',layers:[layer],definitions:[]};
  const after:InputDiagnosticsReport = {...before,generatedAt:at(2),layers:[{...layer,id:'layer-2',modelSetting:'absent'}],
    definitions:[{id:'definition-0',kind:'skill',source:'project',read:'absent',format:'unknown',declaredVersion:'unknown',runtimeLoaded:'unknown'}]};
  assert.deepEqual(compareInputDiagnostics(before,after),{
    layers:[{source:'user',model:true,disableAllHooks:false,events:[{event:'SessionEnd',changed:false}]}],
    skills:{before:{readable:0,absent:0,unknown:0},after:{readable:0,absent:1,unknown:0}},
  });
  assert.equal(compareInputDiagnostics(after,before),undefined);
  assert.equal(compareInputDiagnostics(before,{...after,provider:'claude'}),undefined);
  assert.deepEqual(compareInputDiagnostics(before,{...after,layers:[...after.layers,layer]})?.layers,[]);
});

test('Native tool clocks can equal receipt time and fallback clocks stay excluded after replay', t => {
  const store = new Store(':memory:');
  t.after(()=>store.close());
  t.mock.timers.enable({apis:['Date'],now:Date.parse(at(2))});
  const session = {id:'clock',projectId:'fixture',provider:'codex',checkout:'F:/fixture'} as Session;
  const command=(key:string, phase:'started'|'completed', timestamp?:string, call='verified')=>normalize({
    type:'event_msg',timestamp,payload:{type:'item_'+phase,turn_id:'turn',item:{type:'CommandExecution',id:call,exitCode:0,status:'Completed'}},
  },{session,key,file:'fixture.jsonl',offset:1,historical:false})!;
  const start=command('start','started',at(2)), end=command('end','completed',at(2));
  const missing=command('missing','started',undefined,'fallback'),invalid=command('invalid','started','bad','invalid');
  assert.equal(start.occurredAt,start.observedAt);
  assert.equal(end.occurredAt,end.observedAt);
  for(const event of [start,end,missing,invalid]){
    store.append({...event,evidence:{...event.evidence,occurredAtSource:undefined}},session);
  }
  assert.deepEqual(store.usageLedger.read(scope,['fixture']).efficiency?.tools,[]);
  t.mock.timers.setTime(Date.parse(at(3)));
  store.append(command('start','started',at(2)),session,true);
  store.append(command('end','completed',at(2)),session,true);
  store.append(command('missing','started',undefined,'fallback'),session,true);
  store.append(command('invalid','started','bad','invalid'),session,true);
  assert.equal(store.after(0).find(row=>row.key==='missing')?.occurredAt,at(2));
  const report=store.usageLedger.read(scope,['fixture']).efficiency!;
  assert.deepEqual(report.tools,[{provider:'codex',tool:'command',requests:1,succeeded:1,failed:0,unknown:0}]);
  assert.equal(report.excludedToolRequests,2);
});

test('Historical tools, models and token intervals remain in their recorded project after reassignment', t => {
  const store = new Store(':memory:');
  t.after(()=>store.close());
  const codex = {id:'codex-fixture',projectId:'fixture',provider:'codex',checkout:'F:/fixture'} as Session;
  const claude = {id:'claude:fixture',projectId:'fixture',provider:'claude'} as Session;
  store.save(codex);
  store.save(claude);
  const ownerB = {...codex,projectId:'new-project'};
  const model=recordedModelSignal({type:'turn_context',timestamp:at(1),payload:{turn_id:'turn',model:'gpt-fixture'}},codex)!;
  const response=recordedModelSignal({type:'assistant',sessionId:'fixture',timestamp:at(1),message:{role:'assistant',id:'msg_keep',model:'claude-fixture'}},claude)!;
  recordUsageModel(store.db,model,codex);
  recordUsageModel(store.db,response,claude);
  const add=(second:number,payload:object,owner=codex)=>{
    const event=normalize({type:'event_msg',timestamp:at(second),payload},{session:owner,key:'record-'+second,
      file:'fixture.jsonl',offset:second,historical:false})!;
    store.append(event,owner,false,{pathKey:'a'.repeat(64),generation:'fixture'});
    return event;
  };
  add(2,{type:'token_count',info:{total_token_usage:{input_tokens:10}}});
  add(3,{type:'token_count',info:{total_token_usage:{input_tokens:20}}});
  const base={turn_id:'turn',item:{type:'CommandExecution',id:'call',exitCode:0,status:'Completed'}};
  const start=add(4,{...base,type:'item_started'});
  add(5,{...base,type:'item_completed'});
  const before=store.usageLedger.read(scope,['fixture','new-project']);
  assert.equal(before.groups[0].tokens.input,10);
  assert.equal(before.efficiency?.tools[0].succeeded,1);
  assert.equal(before.efficiency?.models.length,2);

  store.save(ownerB);
  const movedClaude={...claude,projectId:'new-project'};
  store.save(movedClaude);
  recordUsageModel(store.db,response,movedClaude);
  store.append({...start,projectId:ownerB.projectId,detail:{label:'Changed projection after replay',targets:[]}},ownerB,true);
  assert.deepEqual(store.usageLedger.read(scope,['fixture','new-project']),before);
  const other=store.usageLedger.read({...scope,projectId:'new-project'},['fixture','new-project']);
  assert.deepEqual([other.groups,other.efficiency?.tools,other.efficiency?.models],[[],[],[]]);
  assert.throws(()=>store.usageLedger.read(scope,['new-project']));
});

for(const version of ['current','legacy','legacy with duplicate'] as const) {
  test(`Codex model context retains its project across Collector restart with ${version} storage`, async t => {
    const root=await mkdtemp(path.join(tmpdir(),'u046-model-restart-'));
    const home=path.join(root,'codex'),logs=path.join(home,'sessions'),database=path.join(root,'state.sqlite');
    const checkoutA=path.join(root,'project-a'),checkoutB=path.join(root,'project-b');
    await Promise.all([mkdir(logs,{recursive:true}),mkdir(checkoutA),mkdir(checkoutB)]);
    const projects=['a','b'];
    const config:OfficeConfig={workspaceRoot:root,projects:[checkoutA,checkoutB].map((checkout,index)=>({
      id:projects[index],name:projects[index],root:checkout,floor:index+1,color:'#336ab1',enabled:true,
    })),observer:{mode:'rollout',pollMs:1000,discoveryMs:0,maxSessionsPerProject:8,maxInitialBytes:200000}};
    const sessionId='fixture-session',file=path.join(logs,'rollout-fixture.jsonl');
    const line=(record:object)=>JSON.stringify(record)+'\n';
    const turn=(second:number,turnId:string,cwd:string)=>line({type:'turn_context',timestamp:at(second),
      payload:{cwd,turn_id:turnId,model:'gpt-a'}});
    await writeFile(file,line({type:'session_meta',payload:{id:sessionId,cwd:checkoutA,timestamp:at(0)}})+turn(1,'turn-a',checkoutA));

    let store:Store|undefined,collector:Collector|undefined;
    const stop=async()=>{
      await collector?.stop();
      collector=undefined;
      store?.close();
      store=undefined;
    };
    t.after(stop);
    const start=async()=>{
      store=new Store(database);
      collector=new Collector(config,store,()=>{},home,path.join(root,'claude'),path.join(root,'inbox'));
      await collector.poll();
      assert.equal(collector.snapshot().observer.status,'watching');
    };
    const modelCounts=(projectId?:string)=>store!.usageLedger
      .read({...scope,projectId},projects).efficiency!.models.map(row=>row.count);
    const legacyId=(projectId:string)=>createHash('sha256').update(JSON.stringify(['codex',projectId,sessionId,'turn-a'])).digest('hex');
    await start();
    assert.deepEqual([modelCounts('a'),modelCounts('b'),modelCounts()],[[1],[],[1]]);
    await appendFile(file,line({type:'event_msg',timestamp:at(2),payload:{type:'thread_settings_applied',thread_settings:{cwd:checkoutB}}}));
    await collector!.discover();
    assert.equal(collector!.snapshot().sessions[0].projectId,'b');
    assert.deepEqual([modelCounts('a'),modelCounts('b'),modelCounts()],[[1],[],[1]]);

    if(version!=='current'){
      store!.db.exec('DROP TABLE usage_model_legacy_projects');
      store!.db.prepare('UPDATE usage_model_records SET id=?').run(legacyId('a'));
      if(version==='legacy with duplicate'){
        store!.db.prepare(`INSERT INTO usage_model_records(id,project_id,session_id,provider,model,at,ambiguous)
          SELECT ?,'b',session_id,provider,model,at,ambiguous FROM usage_model_records WHERE id=?`).run(legacyId('b'),legacyId('a'));
        store!.db.exec('UPDATE usage_model_state SET admitted=2');
        assert.deepEqual(modelCounts(),[2]);
      }
    }
    await stop();
    await start();
    assert.equal(collector!.snapshot().sessions[0].projectId,'b');
    assert.deepEqual([modelCounts('a'),modelCounts('b'),modelCounts()],[[1],[],[1]]);
    assert.equal(store!.db.prepare('SELECT admitted FROM usage_model_state WHERE id=1').get()?.admitted,1);
    await appendFile(file,turn(3,'turn-b',checkoutB));
    await collector!.poll();
    assert.deepEqual([modelCounts('a'),modelCounts('b'),modelCounts()],[[1],[1],[2]]);

    await stop();
    await start();
    assert.deepEqual([modelCounts('a'),modelCounts('b'),modelCounts()],[[1],[1],[2]]);
    assert.equal(store!.db.prepare('SELECT admitted FROM usage_model_state WHERE id=1').get()?.admitted,2);
  });
}
