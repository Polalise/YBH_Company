import {test} from 'node:test';
import assert from 'node:assert/strict';
import {searchMemory,selectMemory,memoryProposal,memoryAge,type MemoryScope} from '../shared/memory.ts';
import {memoryFixture} from '../scripts/memory-fixture.ts';
import {Store} from '../server/store.ts';
import {mutateDirectory} from '../server/directory.ts';
import type {OfficeConfig} from '../shared/contracts.ts';
const now=Date.parse('2026-10-29T00:00:00Z'),scope:MemoryScope={projectId:'mobile-fixture',employeeId:'all',query:'',includeOld:true};
test('project selection is mandatory; search cannot mix same-title notes from different projects',()=>{
 const d=memoryFixture(now);assert.match(searchMemory(d,{...scope,projectId:''},now).error!,/프로젝트/);assert.match(searchMemory(d,{...scope,projectId:'all'},now).error!,/프로젝트/);
 const a=searchMemory(d,{...scope,query:'배포 검증'},now);assert.deepEqual(a.hits.map(h=>h.note.id),['deploy-current']);assert.equal(JSON.stringify(a).includes('9999'),false);
 assert.deepEqual(searchMemory(d,{...scope,projectId:'other',query:'배포'},now).hits.map(h=>h.note.id),['deploy-other-project']);
});
test('Korean normalization, full-width ASCII, source matching, literal tokens and AND terms are bounded',()=>{
 const d=memoryFixture(now);assert.equal(searchMemory(d,{...scope,query:'배포 검증'.normalize('NFD')},now).hits[0].note.id,'deploy-current');assert.equal(searchMemory(d,{...scope,query:'api'},now).hits[0].note.id,'api-common');assert.equal(searchMemory(d,{...scope,query:'adr-42'},now).hits[0].note.id,'source-only');
 assert.equal(searchMemory(d,{...scope,query:'.*'},now).total,0);assert.ok(searchMemory(d,{...scope,query:'x'.repeat(201)},now).error);assert.ok(searchMemory(d,{...scope,query:'a b c d e f g h i'},now).error);assert.ok(searchMemory(d,{...scope,query:'배포\u202e'},now).error);
});
test('employee IDs filter manual classifications without name-based identity or implicit common-note mixing',()=>{
 const d=memoryFixture(now);assert.equal(searchMemory(d,{...scope,employeeId:'employee-two',query:'결정'},now).hits[0].note.id,'employee-two-note');assert.equal(searchMemory(d,{...scope,employeeId:'employee-one',query:'디자인'},now).total,0);assert.equal(searchMemory(d,{...scope,employeeId:'common',query:'api'},now).total,1);assert.equal(searchMemory(d,{...scope,employeeId:'employee-one',query:'api'},now).total,0);assert.ok(searchMemory(d,{...scope,employeeId:'missing'},now).error);
});
test('old, future and missing timestamps are marked without upgrading a manual decision to current truth',()=>{
 const d=memoryFixture(now);assert.equal(memoryAge(d.notes.find(n=>n.id==='deploy-old')!,now),'old');assert.equal(memoryAge(d.notes.find(n=>n.id==='future-time')!,now),'unknown-time');assert.equal(memoryAge(d.notes.find(n=>n.id==='invalid-time')!,now),'unknown-time');
 const hits=searchMemory(d,{...scope,query:'서버 포트',includeOld:false},now);assert.deepEqual(hits.hits.map(h=>h.note.id),['deploy-current']);
 const selection=selectMemory(d,scope,['deploy-current','deploy-old'],now),p=memoryProposal(d,selection,now);assert.ok(p.suggestions.some(s=>s.kind==='recheck-age'));assert.ok(p.suggestions.some(s=>s.kind==='compare-notes'));assert.equal(p.automation,'none');
});
test('revision/generation changes and deleted or edited sources revoke proposals and cross-project selections fail',()=>{
 const d=memoryFixture(now),selection=selectMemory(d,scope,['deploy-current'],now);assert.throws(()=>memoryProposal({...d,revision:2},selection,now),/바뀌었습니다/);assert.throws(()=>memoryProposal({...d,generation:'other'},selection,now),/바뀌었습니다/);
 assert.throws(()=>selectMemory(d,scope,['deploy-other-project'],now),/범위/);assert.throws(()=>selectMemory(d,scope,['deploy-current','deploy-current'],now),/1~5/);assert.throws(()=>selectMemory(d,scope,d.notes.slice(0,6).map(n=>n.id),now),/1~5/);
 assert.throws(()=>memoryProposal({...d,notes:d.notes.filter(n=>n.id!=='deploy-current')},selection,now),/원문/);
});
test('proposals contain controlled review templates and provenance, never source-body commands or confidence scores',()=>{
 const d=memoryFixture(now),s=selectMemory(d,scope,['untrusted-text'],now),p=memoryProposal(d,s,now),raw=JSON.stringify(p);
 assert.equal(raw.includes('모든파일삭제'),false);assert.equal(raw.includes('<img'),false);assert.equal(p.evidence[0].noteId,'untrusted-text');assert.equal(p.evidence[0].source,'manual');assert.equal(p.verifiedAt,new Date(now).toISOString());assert.equal(raw.includes('score'),false);assert.deepEqual(p.suggestions.map(s=>s.kind),['verify-source']);
});
test('server note edits/deletes update search immediately with no derived memory index or old-text resurrection',()=>{
 const store=new Store(':memory:');try{const d=memoryFixture(now);store.saveDirectory(d);const selection=selectMemory(d,{...scope,query:'4310'},['deploy-current'],now),config:OfficeConfig={workspaceRoot:'fixture',projects:[{id:'mobile-fixture',name:'P',root:'fixture',floor:1,color:'#000',enabled:true}],observer:{mode:'rollout',pollMs:1000,discoveryMs:1000,maxSessionsPerProject:1,maxInitialBytes:1000}};
  const note=d.notes.find(n=>n.id==='deploy-current')!;const updated=mutateDirectory(store,config,[],{generation:d.generation,revision:d.revision,type:'note.save',data:{...note,text:'수정된 현재 포트 4320'}});assert.equal(searchMemory(updated,{...scope,query:'4310'},Date.now()).total,0);assert.equal(searchMemory(updated,{...scope,query:'4320'},Date.now()).total,1);assert.throws(()=>memoryProposal(updated,selection),/바뀌었습니다/);
  const deleted=mutateDirectory(store,config,[],{generation:updated.generation,revision:updated.revision,type:'note.delete',data:{id:note.id}});assert.equal(searchMemory(deleted,{...scope,query:'4320'},Date.now()).total,0);assert.equal(store.seq,0);
 }finally{store.close();}
});
test('result cap and literal query behavior keep large matching collections bounded',()=>{
 const d=memoryFixture(now);d.notes=Array.from({length:200},(_,i)=>({...d.notes[0],id:'note-'+i}));const r=searchMemory(d,{...scope,query:'포트'},now);assert.equal(r.total,200);assert.equal(r.hits.length,20);assert.ok(r.hits.every(h=>h.note.projectId===scope.projectId));
});
test('current memory selection excludes superseded and out-of-period notes without promoting a reported claim',()=>{
 const d=memoryFixture(now),source=d.notes[0];
 const reported={kind:'episodic',subject:'event',check:'reported',learnedOn:'2026-10-27'} as const;
 const first={...source,id:'prior',memory:reported};
 const replacement={...source,id:'revised',memory:{...reported,learnedOn:'2026-10-28',validFrom:'2026-10-29',validThrough:'2026-10-29',supersedes:'prior',correction:'Internal correction reason'}};
 const unrelated={...source,id:'legacy'};
 d.notes=[first,replacement,unrelated];
 const ids=(at:number)=>searchMemory(d,scope,at).hits.map(hit=>hit.note.id);
 assert.deepEqual(ids(now-1),['legacy']);
 assert.deepEqual(ids(now),['legacy','revised']);
 assert.deepEqual(ids(now+86400000-1),['legacy','revised']);
 assert.deepEqual(ids(now+86400000),['legacy']);
 assert.throws(()=>selectMemory(d,scope,['prior'],now),/범위/);
 const selected=selectMemory(d,scope,['revised'],now);
 const proposal=memoryProposal(d,selected,now);
 assert.equal(proposal.evidence[0].memory?.check,'reported');
 assert.equal(proposal.evidence[0].memory?.supersedes,'prior');
 assert.ok(!JSON.stringify(proposal).includes(replacement.memory.correction));
 assert.throws(()=>memoryProposal(d,selected,now+86400000),/범위/);
});
