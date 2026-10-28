import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,readdir,rm,appendFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {hookEnvelope,enqueueHook} from '../scripts/office-hook.mjs';
import {HookInbox,HOOK_TTL} from '../server/hooks.ts';
import {Store} from '../server/store.ts';
import {Collector} from '../server/collector.ts';
import {normalizeClaude} from '../server/claude.ts';
import {reduce} from '../server/normalize.ts';
import type {OfficeConfig,Session,Observation} from '../shared/contracts.ts';
// Explicitly opt-in JS utility; exercised only against temporary settings below.
import {hookFragment,manageHooks,mergeHooks} from '../scripts/manage-office-hooks.mjs';
const stamp=()=>new Date().toISOString();
async function fixture(t:{after:(fn:()=>Promise<void>)=>void}){const root=await mkdtemp(path.join(tmpdir(),'office-hooks-'));t.after(async()=>{assert.ok(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep));await rm(root,{recursive:true,force:true});});const cwd=path.join(root,'project'),inbox=path.join(root,'inbox'),transcript=path.join(root,'claude','projects','fixture','s.jsonl');await mkdir(cwd);await mkdir(path.dirname(transcript),{recursive:true});return {root,cwd,inbox,transcript};}
function raw(cwd:string,transcript:string,event='PermissionRequest'){return {session_id:'s',hook_event_name:event,cwd,transcript_path:transcript,tool_name:'Bash',tool_use_id:'call_1',tool_input:{command:'EXCLUDED secret command'},tool_response:'EXCLUDED tool output',prompt:'EXCLUDED prompt',last_assistant_message:'EXCLUDED answer',permission_suggestions:['EXCLUDED policy']};}
const session=(cwd:string):Session=>({id:'claude:s',projectId:'p',provider:'claude',checkout:cwd,version:'fixture',phase:'active',activity:'executing',summary:'transcript request',activeTools:{call_1:'executing'},lastEventAt:stamp(),lastObservedAt:stamp()});
test('only missing lifecycle signals are whitelisted; tool and prompt hooks create no duplicate activity',async t=>{
 const {cwd,transcript,inbox}=await fixture(t);const envelope=hookEnvelope(raw(cwd,transcript),'claude')!;await enqueueHook(inbox,envelope);const stored=await readFile(path.join(inbox,envelope.id+'.json'),'utf8');assert.ok(!stored.includes('EXCLUDED'));assert.equal(stored.includes('tool_input'),false);
 for(const event of ['PreToolUse','PostToolUse','PostToolUseFailure','UserPromptSubmit','Stop','SubagentStop'])assert.equal(hookEnvelope(raw(cwd,transcript,event),'claude'),undefined);
 assert.equal(hookEnvelope(raw(cwd,transcript),'codex'),undefined);assert.ok(hookEnvelope(raw(cwd,transcript,'SessionEnd'),'codex'));
 const context={session:session(cwd),key:'raw',file:'s.jsonl',offset:0,historical:false};assert.deepEqual(normalizeClaude(raw(cwd,transcript),context),[]);
});
test('receiver uses exact transcript/provider/checkout identity and never changes execution projection',async t=>{
 const {cwd,transcript,inbox}=await fixture(t),store=new Store(':memory:');t.after(async()=>store.close());const s=session(cwd);await enqueueHook(inbox,hookEnvelope(raw(cwd,transcript),'claude'));
 const reader=new HookInbox(inbox);await reader.poll(p=>HookInbox.matches(p,s,transcript)?s:undefined,(e,current)=>{assert.strictEqual(reduce(current,e),current);store.append(e,current);});assert.equal(reader.state.accepted,1);assert.equal(reader.state.pending,0);assert.equal(store.recent()[0].kind,'permission.requested');assert.deepEqual(store.sessions()[0],s);
 const packet=hookEnvelope(raw(cwd,transcript,'SessionEnd'),'claude')!;assert.equal(HookInbox.matches(packet,{...s,provider:'codex'},transcript),false);assert.equal(HookInbox.matches(packet,s,transcript+'.other'),false);assert.equal(HookInbox.matches(packet,{...s,checkout:path.join(cwd,'other')},transcript),false);
 await enqueueHook(inbox,packet);await reader.poll(()=>undefined,()=>{throw Error('unknown session must not append');});assert.equal(reader.state.pending,1);
});
test('same packet is durable through DB failure and repeat delivery; expired/oversize/malformed packets are discarded',async t=>{
 const {cwd,transcript,inbox}=await fixture(t),store=new Store(':memory:');t.after(async()=>store.close());const s=session(cwd),packet=hookEnvelope(raw(cwd,transcript),'claude')!;await enqueueHook(inbox,packet);const reader=new HookInbox(inbox);
 await reader.poll(()=>s,()=>{throw Error('synthetic disk failure');});assert.equal(reader.state.status,'error');assert.equal((await readdir(inbox)).length,1);
 const accept=(e:Observation,current:Session)=>{store.append(e,current);};await reader.poll(()=>s,accept);await enqueueHook(inbox,packet);await reader.poll(()=>s,accept);assert.equal(store.seq,1);assert.equal(reader.state.status,'watching');
 const expired={...packet,id:randomUUID(),receivedAt:new Date(Date.now()-HOOK_TTL-1000).toISOString()};await enqueueHook(inbox,expired);await writeFile(path.join(inbox,randomUUID()+'.json'),'x'.repeat(9000));await writeFile(path.join(inbox,randomUUID()+'.json'),'{');await reader.poll(()=>s,accept);assert.equal(reader.state.rejected,3);assert.equal(store.seq,1);
});
test('disabled and unavailable hooks leave transcript observation independent',async t=>{
 const {root}=await fixture(t);const disabled=new HookInbox(undefined);await disabled.poll(()=>{throw Error();},()=>{throw Error();});assert.equal(disabled.state.status,'disabled');
 const file=path.join(root,'not-directory');await writeFile(file,'fixture');const invalid=new HookInbox(file);await invalid.poll(()=>undefined,()=>{});assert.equal(invalid.state.status,'error');
});
async function invoke(input:string,args:string[],keepOpen=false){return new Promise<{code:number|null;stdout:string;stderr:string;elapsed:number}>(resolve=>{const started=Date.now(),child=spawn(process.execPath,[path.resolve('scripts/office-hook.mjs'),...args],{stdio:['pipe','pipe','pipe']}),timer=setTimeout(()=>child.kill(),3000);let stdout='',stderr='';child.stdout.on('data',b=>stdout+=b);child.stderr.on('data',b=>stderr+=b);child.stdin.on('error',()=>{});child.on('close',code=>{clearTimeout(timer);resolve({code,stdout,stderr,elapsed:Date.now()-started});});if(keepOpen)child.stdin.write(input);else child.stdin.end(input);});}
test('command hook fails open with silence on malformed, blocked, oversized or never-ending input',async t=>{
 const {root,cwd,transcript,inbox}=await fixture(t),blocked=path.join(root,'blocked');await writeFile(blocked,'not a directory');
 for(const [input,queue,keepOpen]of [[JSON.stringify(raw(cwd,transcript)),inbox,false],['{',inbox,false],[JSON.stringify(raw(cwd,transcript)),blocked,false],['x'.repeat(1024*1024+1),inbox,false],['{',inbox,true]] as const){const result=await invoke(input,['--provider','claude','--inbox',queue],keepOpen);assert.equal(result.code,0);assert.equal(result.stdout,'');assert.equal(result.stderr,'');assert.ok(result.elapsed<2500);}
});
test('generated command runs through the Windows/default shell with paths containing spaces',async t=>{
 const {root,cwd,transcript}=await fixture(t),inbox=path.join(root,'queue with spaces'),command=hookFragment('claude',inbox).hooks.SessionEnd[0].hooks[0].command;
 const result=await new Promise<{code:number|null;output:string}>(resolve=>{const child=spawn(command,{shell:true,stdio:['pipe','pipe','pipe']}),timer=setTimeout(()=>child.kill(),3000);let output='';child.stdout.on('data',b=>output+=b);child.stderr.on('data',b=>output+=b);child.stdin.on('error',()=>{});child.on('close',code=>{clearTimeout(timer);resolve({code,output});});child.stdin.end(JSON.stringify(raw(cwd,transcript,'SessionEnd')));});
 assert.deepEqual(result,{code:0,output:''});assert.equal((await readdir(inbox)).filter(n=>n.endsWith('.json')).length,1);
});
test('opt-in configuration preserves existing hooks, is idempotent and restores original bytes',async t=>{
 const {root,inbox}=await fixture(t),settings=path.join(root,'settings.json'),original='{ "env": {"KEEP":"fixture"}, "hooks": {"SessionEnd":[{"matcher":"other","hooks":[{"type":"command","command":"existing command"}]}]} }\n';await writeFile(settings,original);
 const plan=await manageHooks('plan',settings,'claude',inbox);assert.equal(await readFile(settings,'utf8'),original);assert.ok(plan.hooks.PermissionRequest);
 await manageHooks('install',settings,'claude',inbox);const installed=JSON.parse(await readFile(settings,'utf8'));assert.equal(installed.hooks.SessionEnd.length,2);assert.equal(installed.env.KEEP,'fixture');assert.deepEqual(await manageHooks('install',settings,'claude',inbox),{changed:false});
 await manageHooks('remove',settings,'claude',inbox);assert.equal(await readFile(settings,'utf8'),original);assert.equal((await readdir(root)).some(n=>n.endsWith('.office-hook-lock')||n.endsWith('.office-hook-backup')),false);
});
test('removal preserves later edits; malformed settings and mismatched backup fail without replacing settings',async t=>{
 const {root,inbox}=await fixture(t),settings=path.join(root,'hooks.json');await writeFile(settings,'{}');await manageHooks('install',settings,'codex',inbox);let current=JSON.parse(await readFile(settings,'utf8'));current.later='keep';await writeFile(settings,JSON.stringify(current));await manageHooks('remove',settings,'codex',inbox);assert.deepEqual(JSON.parse(await readFile(settings,'utf8')),{later:'keep'});
 await writeFile(settings,'{');await assert.rejects(manageHooks('install',settings,'claude',inbox));assert.equal(await readFile(settings,'utf8'),'{');assert.equal((await readdir(root)).some(n=>n.endsWith('.office-hook-lock')),false);
 assert.throws(()=>hookFragment('claude',path.join(root,'unsafe$path')));assert.equal(mergeHooks({unrelated:1},hookFragment('codex',inbox)).unrelated,1);
});
test('partially pre-existing observer hooks survive removal after unrelated settings edits',async t=>{
 const {root,inbox}=await fixture(t),settings=path.join(root,'settings.json'),fragment=hookFragment('claude',inbox),original={hooks:{PermissionRequest:fragment.hooks.PermissionRequest}};
 await writeFile(settings,JSON.stringify(original));await manageHooks('install',settings,'claude',inbox);let edited=JSON.parse(await readFile(settings,'utf8'));edited.newSetting=true;await writeFile(settings,JSON.stringify(edited));
 await assert.rejects(manageHooks('remove',settings,'codex',inbox));assert.deepEqual(JSON.parse(await readFile(settings,'utf8')),edited);
 await manageHooks('remove',settings,'claude',inbox);assert.deepEqual(JSON.parse(await readFile(settings,'utf8')),{...original,newSetting:true});
});
test('collector interleaves hook and transcript arrivals without duplicating tools or regressing state, including restart',async t=>{
 const {root,cwd,transcript,inbox}=await fixture(t),codex=path.join(root,'codex'),claude=path.join(root,'claude');await mkdir(path.join(codex,'sessions'),{recursive:true});
 const config:OfficeConfig={workspaceRoot:root,projects:[{id:'p',name:'fixture',root:cwd,floor:1,enabled:true,color:'#123456'}],observer:{mode:'rollout',pollMs:1000,discoveryMs:0,maxSessionsPerProject:4,maxInitialBytes:200000}};
 const row=(type:string,content:unknown,time:string)=>({type,cwd,sessionId:'s',timestamp:time,version:'fixture',message:{content}}),start=new Date(Date.now()-10000).toISOString(),end=new Date(Date.now()-5000).toISOString();
 await writeFile(transcript,JSON.stringify(row('assistant',[{type:'tool_use',name:'Bash',id:'call_1',input:{command:'echo EXCLUDED'}}],start))+'\n');let store=new Store(path.join(root,'state.sqlite')),collector=new Collector(config,store,()=>{},codex,claude,inbox);collector.workCatalog=async()=>({sessions:[],state:{status:'watching',sessions:0}});await collector.poll();
 await enqueueHook(inbox,hookEnvelope(raw(cwd,transcript),'claude'));await collector.poll();assert.equal(collector.snapshot().events.filter(e=>e.kind==='tool.started').length,1);assert.equal(collector.snapshot().sessions[0].activeTools.call_1,'executing');
 await appendFile(transcript,JSON.stringify(row('user',[{type:'tool_result',tool_use_id:'call_1',is_error:true,content:'EXCLUDED output'}],end))+'\n');await enqueueHook(inbox,hookEnvelope(raw(cwd,transcript,'SessionEnd'),'claude'));await collector.poll();const state=collector.snapshot().sessions[0];assert.equal(state.lastOutcome,'failed');assert.equal(state.phase,'active');assert.deepEqual(state.activeTools,{});assert.equal(collector.snapshot().observer.hooks?.accepted,2);const seq=store.seq;
 await collector.stop();store.close();store=new Store(path.join(root,'state.sqlite'));collector=new Collector(config,store,()=>{},codex,claude,inbox);collector.workCatalog=async()=>({sessions:[],state:{status:'watching',sessions:0}});try{await collector.poll();assert.equal(store.seq,seq);assert.equal(collector.snapshot().sessions[0].lastOutcome,'failed');assert.equal(JSON.stringify(collector.snapshot()).includes('EXCLUDED'),false);await collector.stop();const blocked=path.join(root,'blocked-inbox');await writeFile(blocked,'fixture');collector=new Collector(config,store,()=>{},codex,claude,blocked);collector.workCatalog=async()=>({sessions:[],state:{status:'watching',sessions:0}});await collector.poll();assert.equal(collector.snapshot().observer.status,'watching');assert.equal(collector.snapshot().observer.hooks?.status,'error');assert.equal(collector.snapshot().sessions[0].lastOutcome,'failed');}finally{await collector.stop();store.close();}
});
