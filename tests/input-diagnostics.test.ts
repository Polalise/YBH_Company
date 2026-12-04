import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {promisify} from 'node:util';
import {execFile} from 'node:child_process';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {inspectOfficeInputs,manageHooks,hookFragment} from '../scripts/manage-office-hooks.mjs';
import {compareInputDiagnostics,parseInputDiagnosticsReport,inputInvocationSummary} from '../shared/input-diagnostics.ts';
import {InputDiagnosticsPanel} from '../src/InputDiagnosticsPanel.tsx';
import {normalizeClaude} from '../server/claude.ts';
import {hookEnvelope,enqueueHook} from '../scripts/office-hook.mjs';
import {HookInbox} from '../server/hooks.ts';
import {publicHookAdapterState,hookAdapterReceipt} from '../shared/input-adapters.mjs';
import {snapshotObservationBoundary} from '../shared/observation-boundary.mjs';
import type {Snapshot,Session,Observation} from '../shared/contracts.ts';
const run=promisify(execFile),at='2026-11-22T00:00:00.000Z';
async function fixture(t:{after:(fn:()=>Promise<void>)=>void}){const root=await mkdtemp(path.join(tmpdir(),'office-input-diagnostics-'));t.after(async()=>{assert(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep));await rm(root,{recursive:true,force:true});});const home=path.join(root,'home'),project=path.join(root,'project'),inbox=path.join(root,'inbox');await Promise.all([mkdir(home),mkdir(project)]);return {root,home,project,inbox};}
const session=(extra:Partial<Session>={}):Session=>({id:'claude:s',provider:'claude',projectId:'p',checkout:'fixture',title:'Skill Agent Task mentioned only',version:'fixture',phase:'active',activity:'neutral',summary:'SECRET_BODY',lastEventAt:at,lastObservedAt:at,activeTools:{},...extra});
const snap=(sessions:Session[],events:Observation[]):Snapshot=>({workspaceRoot:'fixture',projects:[],sessions,events:events.map((e,n)=>({...e,seq:n+1})),lastSeq:events.length,observer:{mode:'rollout',status:'watching',files:0,parseErrors:0,unsupported:0,codexHome:'fixture',scope:'synthetic'}});
test('Inspect comparisons keep malformed settings unavailable even when both reports are unknown',async t=>{
 const {project,inbox}=await fixture(t),file=path.join(project,'.claude','settings.json');
 await mkdir(path.dirname(file),{recursive:true});
 t.mock.timers.enable({apis:['Date'],now:Date.parse(at)});
 const inspect=async (data:object)=>{
  await writeFile(file,JSON.stringify(data));
  const report=parseInputDiagnosticsReport(JSON.stringify(await inspectOfficeInputs('claude',[file],inbox,{projectRoot:project})));
  t.mock.timers.tick(1000);
  return report;
 };
 const known=await inspect({disableAllHooks:true,hooks:{SessionEnd:[]}});
 const malformed={disableAllHooks:'maybe',hooks:{SessionEnd:[{hooks:'broken'}],PermissionRequest:[{hooks:[{type:'command',command:'fixture'}]}]}};
 const first=await inspect(malformed),second=await inspect(malformed);
 for(const [before,after] of [[known,first],[first,second]]){
  assert.equal(after.layers[0].disableAllHooks,'unknown');
  assert.equal(after.layers[0].events.find(event=>event.event==='SessionEnd')?.observer,'unknown');
  const layer=compareInputDiagnostics(before,after)?.layers[0];
  assert.equal(layer?.disableAllHooks,null);
  assert.equal(layer?.events.find(event=>event.event==='SessionEnd')?.changed,null);
  assert.equal(layer?.events.find(event=>event.event==='PermissionRequest')?.changed,before===known);
 }
});
test('explicit selected user/project/local files expose location/declarations only and never values, commands, paths or bodies',async t=>{
 const {root,home,project,inbox}=await fixture(t),user=path.join(home,'.claude/settings.json'),shared=path.join(project,'.claude/settings.json'),local=path.join(project,'.claude/settings.local.json'),skill=path.join(project,'.claude/skills/private/SKILL.md');await Promise.all([mkdir(path.dirname(user),{recursive:true}),mkdir(path.dirname(shared),{recursive:true}),mkdir(path.dirname(skill),{recursive:true})]);
 await writeFile(user,JSON.stringify({model:'SECRET_MODEL',env:{TOKEN:'SECRET_ENV'},hooks:{SessionEnd:[{hooks:[{type:'command',command:'SECRET_COMMAND'}]}]}}));await writeFile(shared,JSON.stringify({disableAllHooks:true}));await writeFile(local,JSON.stringify({disableAllHooks:false}));await writeFile(skill,'---\nname: SECRET_SKILL_NAME\nversion: "1.2.3"\n---\nSECRET_DEFINITION_BODY');
 const original=await Promise.all([readFile(user),readFile(shared),readFile(local),readFile(skill)]),report=parseInputDiagnosticsReport(JSON.stringify(await inspectOfficeInputs('claude',[user,shared,local],inbox,{homeRoot:home,projectRoot:project,definitions:[{kind:'skill',file:skill}]})));
 assert.deepEqual(report.layers.map(l=>l.source),['user','project','local']);assert.deepEqual(report.layers.map(l=>l.disableAllHooks),['not-provided','true','false']);assert.equal(report.layers[0].modelSetting,'declared');assert.equal(report.layers[0].events.find(e=>e.event==='SessionEnd')?.otherHandlers,1);assert.equal(report.definitions[0].declaredVersion,'1.2.3');assert.equal(report.definitions[0].runtimeLoaded,'unknown');assert.equal(report.effective,'unknown');assert(!JSON.stringify(report).includes('SECRET'));assert(!JSON.stringify(report).includes(root));assert.deepEqual(await Promise.all([readFile(user),readFile(shared),readFile(local),readFile(skill)]),original);
});
test('missing, malformed, future/TOML settings and ambiguous definition versions remain unknown without creating sources',async t=>{
 const {root,project,inbox}=await fixture(t),missing=path.join(root,'not-created','settings.json'),bad=path.join(root,'malformed.json'),toml=path.join(root,'config.toml'),agent=path.join(root,'agent.md');await writeFile(bad,'{SECRET');await writeFile(toml,'[features]\nhooks = false\nTOKEN="SECRET"');await writeFile(agent,'---\nversion: 1.2.3\nversion: SECRET\n---\nSECRET');
 const report=parseInputDiagnosticsReport(JSON.stringify(await inspectOfficeInputs('codex',[missing,bad,toml],inbox,{projectRoot:project,definitions:[{kind:'agent',file:agent}]})));assert.equal(report.layers[0].read,'absent');assert(report.layers.every(l=>l.format==='unknown'&&l.modelSetting==='unknown'));assert.equal(report.definitions[0].declaredVersion,'unknown');assert(!JSON.stringify(report).includes('SECRET'));assert(!(await readdir(root)).includes('not-created'));
});
for(const provider of ['claude','codex'])for(const backupVersion of [1,2])test(`installation provenance and exact restore preserve pre-existing hooks ${provider} backup-v${backupVersion}`,async t=>{
 const {root,project,inbox}=await fixture(t),file=path.join(project,'.'+provider,provider==='codex'?'hooks.json':'settings.json');await mkdir(path.dirname(file),{recursive:true});const fragment=hookFragment(provider,inbox),event=Object.keys(fragment.hooks)[0],original=' {"disableAllHooks":true,"model":"SECRET_MODEL","hooks":{"'+event+'":[{"hooks":[{"type":"command","command":"SECRET_EXISTING"}]}]}}\r\n';await writeFile(file,original);await manageHooks('install',file,provider,inbox);const installed=await readFile(file);if(backupVersion===1){const saved=JSON.parse(await readFile(file+'.office-hook-backup','utf8'));saved.version=1;delete saved.adapterVersion;await writeFile(file+'.office-hook-backup',JSON.stringify(saved));}
 const report=parseInputDiagnosticsReport(JSON.stringify(await manageHooks('inspect',file,provider,inbox,{projectRoot:project})));assert.equal(report.layers[0].installation.backupVersion,backupVersion);assert.equal(report.layers[0].installation.state,'same-installation-bytes');assert(report.layers[0].events.every(e=>e.observer==='present'));assert(!JSON.stringify(report).includes('SECRET'));assert.deepEqual(await readFile(file),installed);await manageHooks('remove',file,provider,inbox);assert.equal(await readFile(file,'utf8'),original);
});
test('changed settings keep unrelated and initially identical hooks; future backup versions never remove settings',async t=>{
 const {root,inbox}=await fixture(t),file=path.join(root,'settings.json'),fragment=hookFragment('claude',inbox),original={disableAllHooks:true,hooks:{PermissionRequest:fragment.hooks.PermissionRequest}};await writeFile(file,JSON.stringify(original));await manageHooks('install',file,'claude',inbox);const edited={...JSON.parse(await readFile(file,'utf8')),private:'SECRET_LATER_EDIT'};await writeFile(file,JSON.stringify(edited));const report=await manageHooks('inspect',file,'claude',inbox);assert.equal(report.layers[0].installation.state,'later-edits');const backup=await readFile(file+'.office-hook-backup','utf8');await writeFile(file+'.office-hook-backup',JSON.stringify({...JSON.parse(backup),version:99}));await assert.rejects(manageHooks('remove',file,'claude',inbox));assert.deepEqual(JSON.parse(await readFile(file,'utf8')),edited);await writeFile(file+'.office-hook-backup',JSON.stringify({...JSON.parse(backup),added:{hooks:[]}}));await assert.rejects(manageHooks('remove',file,'claude',inbox));assert.deepEqual(JSON.parse(await readFile(file,'utf8')),edited);await writeFile(file+'.office-hook-backup',backup);await manageHooks('remove',file,'claude',inbox);assert.deepEqual(JSON.parse(await readFile(file,'utf8')),{...original,private:'SECRET_LATER_EDIT'});
});
test('CLI inspect accepts repeated explicit sources and prints the strict redacted report without source writes',async t=>{
 const {root,project,inbox}=await fixture(t),a=path.join(root,'a.json'),b=path.join(root,'b.json');await writeFile(a,'{"env":{"TOKEN":"SECRET_CLI"}}');await writeFile(b,'{}');const before=await readdir(root),{stdout,stderr}=await run(process.execPath,[path.resolve('scripts/manage-office-hooks.mjs'),'inspect','--provider','claude','--settings',a,'--settings',b,'--inbox',inbox,'--project-root',project]);assert.equal(stderr,'');assert.equal(parseInputDiagnosticsReport(stdout).layers.length,2);assert(!stdout.includes('SECRET'));assert(!stdout.includes(root));assert.deepEqual(await readdir(root),before);
});
test('structured Claude Skill/Agent requests are deduplicated; mentions/definitions/Work/Codex never create invocation counts',()=>{
 const s=session(),context={session:s,key:'one',file:'fixture.jsonl',offset:0,historical:false},raw=(name:string,id:string)=>({type:'assistant',sessionId:'s',timestamp:at,message:{content:[{type:'tool_use',name,id,input:{skill:'SECRET_NAME',prompt:'SECRET_PROMPT'}}]}}),skill=normalizeClaude(raw('Skill','call-skill'),context),agent=normalizeClaude(raw('Agent','call-agent'),{...context,key:'two',offset:1}),mentions=normalizeClaude({type:'user',sessionId:'s',timestamp:at,message:{content:'Skill Agent Task called SECRET_TEXT'}},{...context,key:'three',offset:2});const snapshot=snap([s],[...skill,...agent,...mentions]),before=structuredClone(snapshot),result=inputInvocationSummary(snapshot);assert.equal(result.skillRequests,1);assert.equal(result.agentRequests,1);assert.equal(result.legacyTaskRequests,null);assert(!JSON.stringify(result).includes('SECRET'));assert.deepEqual(snapshot,before);
 assert.equal(inputInvocationSummary(snap([s],mentions)).skillRequests,null);assert.equal(inputInvocationSummary(snap([{...s,provider:'work'}],skill)).skillRequests,null);assert.equal(inputInvocationSummary(snap([s,s],skill)).skillRequests,null);const duplicate=structuredClone(snapshot);duplicate.events.push({...duplicate.events[0],seq:99,key:'new-key'});assert.equal(inputInvocationSummary(duplicate).skillRequests,null);assert.equal(inputInvocationSummary(duplicate).excluded,2);assert(!JSON.stringify(snapshot).includes('SECRET_PROMPT'));
});
test('report parser refuses extra raw fields, claimed runtime effectiveness, contradictory states and oversized inputs',async t=>{
 const {root,inbox}=await fixture(t),file=path.join(root,'a.json');await writeFile(file,'{}');const report=await manageHooks('inspect',file,'claude',inbox);assert.doesNotThrow(()=>parseInputDiagnosticsReport(JSON.stringify(report)));for(const edit of [(r:any)=>r.command='SECRET',(r:any)=>r.effective='applied',(r:any)=>r.layers[0].path='SECRET',(r:any)=>r.layers[0].format='unknown',(r:any)=>r.layers[0].installation={...r.layers[0].installation,state:'same-installation-bytes'}]){const next=structuredClone(report);edit(next);assert.throws(()=>parseInputDiagnosticsReport(JSON.stringify(next)));}assert.throws(()=>parseInputDiagnosticsReport(' '.repeat(65537)));
});
test('SSR has labelled native report input and exact unknown semantics without reading files or changing settings',()=>{const s=session(),snapshot=snap([s],[]),html=renderToStaticMarkup(createElement(InputDiagnosticsPanel,{snapshot}));assert.match(html,/입력 출처 진단 보고서/);assert.match(html,/본문 언급/);assert.match(html,/실효 적용은 미확인/);assert.match(html,/type="file"/);assert(!html.includes('SECRET_BODY'));assert(!html.includes('envelope v1/v2'));});
