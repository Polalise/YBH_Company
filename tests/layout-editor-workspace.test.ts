import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {studies} from '../src/office/room-design.ts';
import {validateLayout} from '../src/layout-editor/validation.ts';
import {transformGroup} from '../src/layout-editor/transforms.ts';
import {readWorkspace,nextWorkspace,sameWorkspace,savePreset,layoutChanges} from '../src/layout-editor/workspace.ts';
import {issueSelection,ContactPanel} from '../src/layout-editor/diagnostics.tsx';
import {applyLayoutFile,layoutHash} from '../scripts/apply-room-layout.ts';
import type {Asset} from '../src/office/assets.ts';

const assets=(await Promise.all(['full-v3','room-studies-v2'].map(async name=>JSON.parse(await readFile('public/office-assets/'+name+'/catalog.json','utf8')).assets as Asset[]))).flat();
const source=layoutHash(studies),copy=()=>structuredClone(studies);
test('collision diagnostics use the actual overlapping rectangles and keep both selectable targets',()=>{
 const value=copy(),room=value[0],a=room.obstacles[0],b=room.obstacles[1];Object.assign(b,{x:a.x+.1,y:a.y+.1,width:a.width,height:a.height});
 const report=validateLayout(value,assets),collision=report.collisions.find(c=>c.first===a.id&&c.second===b.id)!;
 assert(collision);assert.equal(collision.intersection.x,b.x);assert.equal(collision.intersection.y,b.y);assert(Math.abs(collision.intersection.width-(a.width-.1))<1e-9);
 const issue=report.issues.find(i=>i.target===a.id&&i.related?.includes(b.id))!;assert(issue);assert.deepEqual(issueSelection(room,issue,report),{kind:'obstacles',id:a.id});
 assert.deepEqual(studies,copy());assert.equal(report.contactChecks.filter(c=>c.room===room.id).length,0);
});
test('unreachable contact diagnostics retain the exact projected goal and first failing fixed-arm sample',()=>{
 const value=copy();value[0].stations[0].dy=1;const report=validateLayout(value,assets),contact=report.contactChecks.find(c=>c.room==='reading'&&c.station===value[0].stations[0].id)!;
 assert(contact&&!contact.reachable&&contact.sample);assert(report.issues.some(i=>i.target===contact.station));
 assert(Object.values(contact.target).every(Number.isFinite));assert(contact.sample.seconds>=0&&contact.sample.seconds<=12);
 const html=renderToStaticMarkup(createElement(ContactPanel,{room:value[0],selection:{kind:'stations',id:contact.station},report}));
 assert.match(html,/도달 실패 표본/);assert.match(html,/아이소메트릭 투영 좌표/);assert.doesNotMatch(html,/NaN|Infinity/);
 const normal=validateLayout(studies,assets);assert.equal(normal.contactChecks.length,24);assert(normal.contactChecks.every(c=>c.reachable&&c.sample));
});
test('a furniture registration failure does not select an identically named station',()=>{
 const value=copy();value[0].items.find(i=>i.id==='read-1')!.dx=1;const report=validateLayout(value,assets),issue=report.issues.find(i=>i.target==='read-1'&&i.kind==='items')!;
 assert(issue);assert.deepEqual(issueSelection(value[0],issue,report),{kind:'items',id:'read-1'});
});
test('workspace source/revision/token and validated preset payloads survive round-trip without sharing live object references',()=>{
 const empty=readWorkspace(null,source),presets=savePreset(empty,'책상 시안',studies,randomUUID()),next=nextWorkspace(empty,randomUUID(),presets);
 assert.equal(next.revision,1);assert.equal(next.presets.length,1);assert(sameWorkspace(next,readWorkspace(JSON.stringify(next),source)));assert(!sameWorkspace(empty,next));
 presets[0].designs[0].items[0].x+=1;assert.notDeepEqual(presets,next.presets);assert.deepEqual(next.presets[0].designs,studies);
 const replacement=savePreset(next,'책상 시안',transformGroup(studies,'reading','read-1',{x:4.15,y:2.2}),randomUUID());assert.equal(replacement.length,1);assert.equal(replacement[0].id,next.presets[0].id);
});
test('corrupt, cross-source, oversized, unknown-field, duplicate and forged-topology presets fail closed',()=>{
 const one=nextWorkspace(readWorkspace(null,source),randomUUID(),[{id:randomUUID(),name:'이름',designs:copy()}]);
 for(const change of [(v:any)=>v.source='b'.repeat(64),(v:any)=>v.revision=-1,(v:any)=>v.token='stale',(v:any)=>v.extra='untrusted',(v:any)=>v.presets.push(v.presets[0]),(v:any)=>v.presets[0].name='bad\u202e',(v:any)=>v.presets[0].designs[0].items[0].key='https://untrusted.invalid']){
  const value=structuredClone(one);change(value);assert.throws(()=>readWorkspace(JSON.stringify(value),source));
 }
 assert.throws(()=>readWorkspace('{',source));assert.throws(()=>readWorkspace('x'.repeat(2*1024*1024+1),source));
 let current=readWorkspace(null,source);for(let i=0;i<5;i++)current=nextWorkspace(current,randomUUID(),savePreset(current,'시안'+i,studies,randomUUID()));
 assert.throws(()=>savePreset(current,'여섯번째',studies,randomUUID()),/최대 5개/);
});
test('layout diff follows stable room/entity IDs and includes coupled flip/position changes without mutating input',()=>{
 const value=transformGroup(studies,'reading','read-1',{x:4.15,y:2.2}),result=layoutChanges(studies,value);
 assert(result.changes.some(c=>c.room==='reading'&&c.id==='read-1'&&c.field==='x'&&c.before==='4.1'&&c.after==='4.15'));
 assert(result.changes.some(c=>c.kind==='stations'&&c.field==='at'));assert.equal(layoutChanges(studies,[...studies].reverse()).total,0);
 const limited=layoutChanges(studies,value,1);assert.equal(limited.changes.length,1);assert.equal(limited.omitted,result.total-1);
 const bad=copy();bad[0].items[0].key='other';assert.throws(()=>layoutChanges(studies,bad));assert.deepEqual(studies,copy());
});
test('an existing source apply lock is preserved and concurrent writers cannot both pass the same base revision',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'layout-lock-')),target=path.join(root,'room-designs.json'),original=JSON.stringify(studies,null,2)+'\n';
 try{
  await writeFile(target,original);await writeFile(target+'.edit.lock','another-writer');
  await assert.rejects(applyLayoutFile(original,target,assets,source),/source lock/);assert.equal(await readFile(target,'utf8'),original);assert.equal(await readFile(target+'.edit.lock','utf8'),'another-writer');
  await rm(target+'.edit.lock');
  const input=JSON.stringify(transformGroup(studies,'reading','read-1',{x:4.15,y:2.2})),results=await Promise.allSettled([applyLayoutFile(input,target,assets,source),applyLayoutFile(input,target,assets,source)]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(results.filter(r=>r.status==='rejected').length,1);assert.equal(layoutHash(JSON.parse(await readFile(target,'utf8'))),layoutHash(JSON.parse(input)));
  await assert.rejects(readFile(target+'.edit.lock'),{code:'ENOENT'});
 }finally{assert(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep));await rm(root,{recursive:true,force:true});}
});
