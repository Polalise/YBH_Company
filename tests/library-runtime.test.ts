import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import type {Session} from '../shared/contracts.ts';
import {speciesForSession,runtimeSpecies,sceneSessions,runtimeAssetKeys} from '../src/office/runtime.ts';
import {roomsForView} from '../src/rooms.ts';
const now=Date.parse('2026-10-25T12:00:00Z');
const session=(id:string,activity='reading',phase='active')=>({id,activity,phase,lastEventAt:new Date(now).toISOString(),provider:'codex',activeTools:{}} as Session);
test('four appearances remain tied to identity across room/provider changes and filtering',()=>{
  const sessions=Array.from({length:20},(_,i)=>session('stable-'+i));
  assert.deepEqual(new Set(sessions.map(s=>speciesForSession(s.id))),new Set(runtimeSpecies));
  for(const s of sessions){const changed={...s,activity:'editing',provider:'claude'};assert.equal(speciesForSession(s.id),speciesForSession(changed.id));}
  const original=new Map(sessions.map(s=>[s.id,speciesForSession(s.id)]));
  for(const s of sessions.reverse().filter((_,i)=>i%2))assert.equal(speciesForSession(s.id),original.get(s.id));
});
test('library focus preserves the real visibility rules and a selected historical reading session',()=>{
  const active=Array.from({length:5},(_,i)=>session('reading-'+i)),history={...session('old-reading','reading','returned'),lastEventAt:new Date(now-600000).toISOString()};
  const list=[...active,session('editing','editing'),{...history,id:'work',provider:'work'} as Session,history];
  assert.equal(sceneSessions(list,null,'reading',now).length,4);
  assert.ok(!sceneSessions(list,null,'reading',now).some(s=>s.id==='old-reading'));
  const selected=sceneSessions(list,'old-reading','reading',now);
  assert.equal(selected.length,4);assert.ok(selected.some(s=>s.id==='old-reading'));
  assert.ok(!selected.some(s=>s.activity!=='reading'));assert.ok(!selected.some(s=>s.id==='work'));
  assert.equal(sceneSessions(list,null,'all',now).length,6);
  assert.deepEqual(sceneSessions(active,null,'reading',now).map(s=>s.id),sceneSessions([...active].reverse(),null,'reading',now).map(s=>s.id));
  assert.deepEqual(roomsForView('reading').map(r=>r.id),['reading']);
});
test('runtime catalog contains exactly four standing species and nine library assets with valid provenance',async()=>{
  const catalog=JSON.parse(await fs.readFile('public/office-assets/runtime-v1/catalog.json','utf8'));
  assert.deepEqual(new Set(catalog.assets.map((a:{key:string})=>a.key)),new Set(runtimeAssetKeys));
  const hash=(bytes:Buffer)=>crypto.createHash('sha256').update(bytes).digest('hex');
  assert.equal(catalog.animationReady,false);
  for(const a of catalog.assets){assert.equal(hash(await fs.readFile(a.source)),a.sourceSha256);for(const file of a.files)assert.equal(hash(await fs.readFile(file.file)),file.sha256);}
  const sources=JSON.parse(await fs.readFile('assets/design-source/runtime-v1/manifest.json','utf8'));
  assert.equal(sources.artifacts.length,2);
  for(const a of sources.artifacts){assert.equal(a.transparent,true);assert.ok((await fs.readFile(a.prompt,'utf8')).length>100);for(const ref of a.references)assert.equal(hash(await fs.readFile(ref.file)),ref.sha256);}
});
