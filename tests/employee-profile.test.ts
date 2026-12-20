import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
import {build} from 'esbuild';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Store} from '../server/store.ts';
import {mutateDirectory,searchEmployeeMemory} from '../server/directory.ts';
import {employeeForSession,type Directory} from '../shared/directory.ts';
import {employeeProfileIssue} from '../shared/employee-profile.ts';
import {directoryViewIssue} from '../shared/directory-view.ts';
import {searchMemory} from '../shared/memory.ts';
import {linkedSessionEmployees,profileSessions} from '../src/directory-state.ts';
import type {OfficeConfig,Session} from '../shared/contracts.ts';
import type {DirectoryController} from '../src/use-directory.ts';
const staffBundle=path.resolve('output/completion-control/staff-profile-ssr-'+randomUUID()+'.mjs');
await build({stdin:{contents:"export {SessionStaffProfile,StaffPanel} from './src/StaffPanel.tsx';",resolveDir:process.cwd(),loader:'tsx'},bundle:true,platform:'node',format:'esm',packages:'external',loader:{'.css':'empty'},outfile:staffBundle,logLevel:'silent'});
const {SessionStaffProfile,StaffPanel}=await import(pathToFileURL(staffBundle).href);
const config:OfficeConfig={workspaceRoot:'F:/synthetic',projects:[{id:'p',name:'p',root:'F:/synthetic',floor:1,enabled:true,color:'#123456'}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:1000}};
const session:Session={id:'s',projectId:'p',provider:'codex',checkout:'F:/synthetic',version:'fixture-v1',phase:'active',activity:'reading',summary:'observed unchanged',activeTools:{},lastEventAt:'2026-11-21T00:00:00Z',lastObservedAt:'2026-11-21T00:00:00Z'};
const input={name:'가상 직원',role:'자료 확인',species:'cat',profileBasis:'user-reported',principles:'출처를 먼저 확인',commitments:'검증 전 완료라고 하지 않기',experience:'사용자가 확인한 경험',provenance:'사용자 작성 결정문'};
const send=(store:Store,data:unknown,type='employee.save',sessions=[session])=>mutateDirectory(store,config,sessions,{generation:store.directory().generation,revision:store.directory().revision,type,data});

test('persistent employee profile versions survive reopening and model/session changes never merge identity',async t=>{
 const root=await mkdtemp(path.join(tmpdir(),'office-profile-')),file=path.join(root,'fixture.sqlite');let store=new Store(file);t.after(()=>store.close());
 const first=send(store,{...input,profileVersion:999,source:'observed',updatedAt:'fake'}).employees[0];
 assert.equal(first.source,'manual');assert.equal(first.profile?.version,1);assert.equal(first.profile?.basis,'user-reported');assert.notEqual(first.updatedAt,'fake');
 send(store,{employeeId:first.id,sessionId:session.id,projectId:session.projectId,provider:session.provider},'session.link');
 const observed=structuredClone(session);
 const second=send(store,{...input,id:first.id,commitments:'수정 약속'}).employees[0];assert.equal(second.id,first.id);assert.equal(second.profile?.version,2);
 store.close();store=new Store(file);const directory=store.directory();
 assert.equal(employeeForSession(directory,{...session,version:'different-runtime'})?.profile?.version,2);
 assert.equal(employeeForSession(directory,{...session,id:'new-session-same-title',title:input.name}),undefined);
 assert.equal(employeeForSession(directory,{...session,provider:'claude'}),undefined);
 assert.deepEqual(session,observed);assert.equal(directory.employees[0].profile?.commitments,'수정 약속');
});

test('same-name employees show only the linked full ID in session details and desktop/mobile unlink rows',t=>{
 const store=new Store(':memory:');t.after(()=>store.close());
 send(store,input);
 const [first,second]=send(store,input).employees;
 const target={...session,id:'selected-session'},sessions=[session,target];
 const link=(s:Session,employeeId:string)=>send(store,{employeeId,sessionId:s.id,projectId:s.projectId,provider:s.provider},'session.link',sessions);
 const renderLink=(directory:Directory)=>{
  const employee=linkedSessionEmployees(sessions,directory).get(target.id);
  const detail=employee?renderToStaticMarkup(createElement(SessionStaffProfile,{employee,session:target})):'';
  const controller={directory,canEdit:true} as DirectoryController;
  const rows=[false,true].map(mobile=>{
   const html=renderToStaticMarkup(createElement(StaffPanel,{controller,projects:[],sessions,mobile}));
   return html.match(/<li\b.*?<\/li>/gs)?.find(row=>row.includes('세션 연결 해제')&&row.includes(target.id))||'';
  });
  return [detail,...rows].map(html=>html.replace(/<[^>]+>/g,''));
 };
 link(session,first.id);
 for(const [current,other] of [[first,second],[second,first]]){
  const linked=link(target,current.id);
  for(const text of renderLink(linked)){
   assert.ok(text.includes(current.id),text);
   assert.ok(!text.includes(other.id),text);
  }
  const unlinked=send(store,{sessionId:target.id},'session.unlink',sessions);
  assert.deepEqual(renderLink(unlinked),['','','']);
  assert.equal(employeeForSession(unlinked,session)?.id,first.id);
 }
});

test('legacy writes preserve a versioned profile and legacy employees remain readable',t=>{
 const store=new Store(':memory:');t.after(()=>store.close());
 const legacy=send(store,{name:'legacy',role:'',species:'fox'}).employees[0];assert.equal(legacy.profile,undefined);assert.equal(directoryViewIssue(store.directory()),undefined);
 const modern=send(store,input).employees.find(e=>e.id!==legacy.id)!;
 send(store,{id:modern.id,name:'renamed',role:'role',species:'dog'});
 assert.deepEqual(store.directory().employees.find(e=>e.id===modern.id)?.profile,modern.profile);
});

test('fictional fields are optional, independently editable, and preserved by older profile writes',t=>{
 const store=new Store(':memory:');t.after(()=>store.close());
 const first=send(store,{name:'fixture',species:'cat',personality:'  차분함  ',speakingStyle:'짧은 문장'}).employees[0];
 assert.equal(first.profile?.version,1);
 assert.equal(first.profile?.personality,'차분함');
 assert.equal(first.profile?.speakingStyle,'짧은 문장');
 const old=send(store,{...input,id:first.id,personalityDescription:'ignored',profileVersion:20}).employees[0];
 assert.equal(old.profile?.version,2);
 assert.equal(old.profile?.personality,'차분함');
 assert.equal(old.profile?.speakingStyle,'짧은 문장');
 assert(!Object.hasOwn(old.profile!,'personalityDescription'));
 const cleared=send(store,{id:first.id,name:first.name,species:first.species,personality:' '}).employees[0];
 assert.equal(cleared.profile?.version,3);
 assert(!Object.hasOwn(cleared.profile!,'personality'));
 assert.equal(cleared.profile?.speakingStyle,'짧은 문장');
 assert.equal(cleared.profile?.experience,input.experience);
 assert.equal(directoryViewIssue(store.directory()),undefined);
});

test('invalid or concurrent fictional profile edits leave persisted content intact',t=>{
 const store=new Store(':memory:');t.after(()=>store.close());
 const before=send(store,{...input,personality:'x'.repeat(200)}),employee=before.employees[0];
 const update={id:employee.id,name:employee.name,species:employee.species};
 for(const patch of [{personality:'x'.repeat(201)},{speakingStyle:'spoof\u202e'},{speakingStyle:'line\nbreak'},{personality:null},{speakingStyle:[]}]){
  assert.throws(()=>send(store,{...update,...patch}));assert.deepEqual(store.directory(),before);
 }
 const current=send(store,{...update,speakingStyle:'최신 말투'});
 assert.throws(()=>mutateDirectory(store,config,[session],{generation:before.generation,revision:before.revision,type:'employee.save',data:{...update,personality:''}}),/다른 변경/);
 assert.deepEqual(store.directory(),current);
});

test('fictional profile content never links sessions or becomes observation or memory input',t=>{
 const store=new Store(':memory:');t.after(()=>store.close());
 const observed=structuredClone(session);
 const saved=send(store,{...input,personality:'PERSONA_FIXTURE',speakingStyle:'STYLE_FIXTURE'});
 assert.deepEqual(saved.links,[]);
 assert.deepEqual(saved.notes,[]);
 assert.deepEqual(profileSessions([session],saved),[observed]);
 const linked=send(store,{employeeId:saved.employees[0].id,sessionId:session.id,projectId:session.projectId,provider:session.provider},'session.link');
 assert.doesNotMatch(JSON.stringify(profileSessions([session],linked)),/PERSONA_FIXTURE|STYLE_FIXTURE/);
 assert.deepEqual(session,observed);
 for(const query of ['PERSONA_FIXTURE','STYLE_FIXTURE']){
  const scope={projectId:'p',employeeId:'all',query,includeOld:true};
  assert.equal(searchMemory(linked,scope).total,0);
  assert.equal(searchEmployeeMemory(store,config,session,scope).total,0);
 }
});

test('source spoofing, missing provenance, controls, oversize and stale revisions cannot erase saved content',t=>{
 const store=new Store(':memory:');t.after(()=>store.close());const before=send(store,input),employee=before.employees[0];
 for(const patch of [{profileBasis:'observed'},{profileBasis:null},{experience:'claimed experience',provenance:''},{principles:'x'.repeat(2001)},{commitments:'spoof\u202e'},{experience:[]},{provenance:'x'.repeat(301)}]){
  assert.throws(()=>send(store,{...input,id:employee.id,...patch}));assert.deepEqual(store.directory(),before);
 }
 assert.throws(()=>mutateDirectory(store,config,[session],{generation:before.generation,revision:before.revision-1,type:'employee.save',data:{...input,id:employee.id}}),/다른 변경/);
 const changed=send(store,{...input,id:employee.id,profileBasis:'fictional',experience:'가상 경력',provenance:''});assert.equal(changed.employees[0].profile?.basis,'fictional');assert.equal(changed.employees[0].source,'manual');
});

test('corrupt profile metadata is rejected by display/linking and cannot be silently overwritten',t=>{
 const store=new Store(':memory:');t.after(()=>store.close());const saved=send(store,input),profile=saved.employees[0].profile!;
 for(const patch of [{version:0},{version:2147483648},{basis:'observed'},{provenance:'\u0000'},{unknown:'injected'}])assert(employeeProfileIssue({...profile,...patch}));
 const bad:Directory={...saved,employees:[{...saved.employees[0],profile:{...profile,version:0}}],links:[{employeeId:saved.employees[0].id,sessionId:session.id,projectId:'p',provider:'codex',source:'manual',updatedAt:session.lastEventAt}]};
 assert(directoryViewIssue(bad));assert.equal(employeeForSession(bad,session),undefined);
 store.saveDirectory(bad);assert.throws(()=>send(store,{...input,id:bad.employees[0].id}),/확인하지 못했/);assert.deepEqual(store.directory(),bad);
});

test('desktop/mobile display keeps fictional and user-reported content separate and escapes profile text',t=>{
 const store=new Store(':memory:');t.after(()=>store.close());let directory=send(store,{...input,profileBasis:'fictional',experience:'<script>fictional</script>',provenance:''});directory=send(store,{...input,personality:'<img src=x onerror=fixture>',speakingStyle:'차분하고 간결하게'});
 const controller={directory,busy:false,canEdit:false,uncertain:false,draft:null,error:'',feedback:'',conflict:false} as unknown as DirectoryController;
 for(const mobile of [false,true]){
  const html=renderToStaticMarkup(createElement(StaffPanel,{controller,projects:[],sessions:[],mobile}));
  assert.match(html,/가상 직원 설정/);assert.match(html,/사용자가 확인해 기록한 내용/);assert.match(html,/관측 사실·실행 권한·모델 지시와 별도/);assert.match(html,/버전 1/);assert.match(html,/&lt;script&gt;fictional&lt;\/script&gt;/);assert.doesNotMatch(html,/<script>fictional/);
  assert.match(html,/<section [^>]*aria-label="가상 설정"[^>]*>.*성격.*&lt;img src=x onerror=fixture&gt;.*말투.*차분하고 간결하게.*<\/section>/s);
  assert.doesNotMatch(html,/<img src=x/);
 }
});
