import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {studies,type Study} from '../src/office/room-design.ts';
import {validateLayout,parseLayoutFile,layoutShape,LAYOUT_FILE_LIMIT} from '../src/layout-editor/validation.ts';
import {transformGroup} from '../src/layout-editor/transforms.ts';
import {activatePreview,resetPreview} from '../src/layout-editor/preview.ts';
import {designFor} from '../src/office/design-furniture.ts';
import {stationsFor,layoutFor} from '../src/office/layout.ts';
import {applyLayoutFile,layoutHash,readLayoutInput} from '../scripts/apply-room-layout.ts';
import type {Asset} from '../src/office/assets.ts';
const assets=(await Promise.all(['full-v3','room-studies-v2'].map(async name=>JSON.parse(await readFile('public/office-assets/'+name+'/catalog.json','utf8')).assets as Asset[]))).flat();
const copy=()=>structuredClone(studies);
test('canonical Study JSON round-trips without changing authored positions, ownership or registration',()=>{
 const text=JSON.stringify(studies,null,2)+'\n',parsed=parseLayoutFile(text,assets);assert.deepEqual(parsed.designs,studies);assert.equal(parsed.report.paths.length,40);assert.equal(parsed.report.contacts,24);assert.equal(parsed.report.samples,24960);assert.ok(!parsed.report.issues.length);
 const reordered=copy().reverse();reordered[0].entry={y:reordered[0].entry.y,x:reordered[0].entry.x};assert.equal(layoutShape(reordered).length,0);
});
test('nonfinite values, wrong topology, unknown assets/fields, dimensions and malformed files are rejected before geometry work',()=>{
 for(const modify of [(d:any)=>d.pop(),(d:any)=>d[0].items[0].key='https://untrusted.invalid/image.png',(d:any)=>d[0].items[0].x=NaN,(d:any)=>d[0].stations[0].approach.x=Infinity,(d:any)=>d[0].items.push(d[0].items[0]),(d:any)=>d[0].size=[1000000,1000000],(d:any)=>d[0].items[0].rotation=90,(d:any)=>d[0].stations[0].at=null]){
  const d=copy();modify(d);const report=validateLayout(d,assets);assert.ok(report.issues.length);assert.equal(report.samples,0);
 }
 assert.throws(()=>parseLayoutFile('{',assets));assert.throws(()=>parseLayoutFile('한'.repeat(LAYOUT_FILE_LIMIT),assets),/256 KiB/);assert.ok(validateLayout(studies,[]).issues.length);
});
test('blocked entries and paths, overlap and undersized footprints cannot become valid layouts',()=>{
 for(const modify of [(r:Study)=>{r.obstacles[0].x=r.entry.x-.3;r.obstacles[0].y=r.entry.y-.3;},(r:Study)=>{r.obstacles[1]={...r.obstacles[0],id:r.obstacles[1].id};},(r:Study)=>{r.obstacles[0].width=.05;},(r:Study)=>{r.stations[0].approach={x:r.items[0].x,y:r.items[0].y};},(r:Study)=>{r.items[0].x+=.5;}]){const d=copy();modify(d[0]);assert.ok(validateLayout(d,assets).issues.length);}
});
test('seat owners, wall clearance, attachment and reachable fixed-length arms are validated',()=>{
 for(const modify of [(r:Study)=>{r.stations[0].owner='missing';},(r:Study)=>{r.stations[0].at.x+=.5;},(r:Study)=>{r.stations[0].facing='nw';},(r:Study)=>{r.stations[0].approach.x=.25;},(r:Study)=>{r.items.find(i=>i.support)!.x+=.4;},(r:Study)=>{r.stations[0].dy=1;}]){const d=copy();modify(d[0]);assert.ok(validateLayout(d,assets).issues.length);}
});
test('moving and reflecting a desk moves its supported props, chair, stations and footprints coherently',()=>{
 const before=copy(),moved=transformGroup(before,'reading','read-1',{x:4.15,y:2.2}),room=moved[0],original=before[0];
 for(const id of ['read-1','read-1-chair','read-1-upper','read-1-lower'])assert.ok(Math.abs(room.items.find(i=>i.id===id)!.x-original.items.find(i=>i.id===id)!.x-.05)<1e-9);
 assert.ok(Math.abs(room.stations[0].at.x-original.stations[0].at.x-.05)<1e-9);assert.equal(validateLayout(moved,assets).issues.length,0);assert.deepEqual(before,studies);
 const mirrored=transformGroup(studies,'reading','read-1',{mirror:true});assert.equal(mirrored[0].stations[0].facing,'nw');assert.equal(validateLayout(mirrored,assets).issues.length,0);
});
test('valid preview invalidates live layout caches; invalid import never changes applied runtime geometry',t=>{
 t.after(resetPreview);const initial=layoutFor('reading'),old=stationsFor('reading')[0],moved=transformGroup(studies,'reading','read-1',{x:4.15,y:2.2});activatePreview(moved,assets);
 assert.notStrictEqual(layoutFor('reading'),initial);assert.ok(Math.abs(stationsFor('reading')[0].x-old.x-.05)<1e-9);assert.equal(designFor('reading')!.items.find(i=>i.id==='read-1')!.x,4.15);
 const current=layoutFor('reading'),invalid=copy();invalid[0].stations[0].at.x=-100;assert.throws(()=>activatePreview(invalid,assets));assert.strictEqual(layoutFor('reading'),current);assert.equal(designFor('reading')!.items.find(i=>i.id==='read-1')!.x,4.15);
});
test('file apply validates before writing, refuses a stale base and atomically preserves rejected files',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'office-layout-')),target=path.join(root,'room-designs.json');
 try{const original=JSON.stringify(studies,null,2)+'\n';await writeFile(target,original);const sha=layoutHash(studies),moved=transformGroup(studies,'reading','read-1',{x:4.15,y:2.2});
  await assert.rejects(applyLayoutFile('{',target,assets,sha));assert.equal(await readFile(target,'utf8'),original);
  await assert.rejects(applyLayoutFile(JSON.stringify(moved),target,assets,'outdated'));assert.equal(await readFile(target,'utf8'),original);
  const result=await applyLayoutFile(JSON.stringify(moved),target,assets,sha);assert.equal(result.changed,true);assert.deepEqual(JSON.parse(await readFile(target,'utf8')),moved);assert.deepEqual(JSON.parse(await readLayoutInput(target)),moved);
  const current=await readFile(target,'utf8');await assert.rejects(applyLayoutFile(JSON.stringify(studies),target,assets,sha));assert.equal(await readFile(target,'utf8'),current);
  await writeFile(path.join(root,'large.json'),'x'.repeat(LAYOUT_FILE_LIMIT+1));await assert.rejects(readLayoutInput(path.join(root,'large.json')));
 }finally{assert.ok(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep));await rm(root,{recursive:true,force:true});}
});
