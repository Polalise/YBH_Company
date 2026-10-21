import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtemp,mkdir,rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { readWorkCatalog } from '../server/work.ts';
import { Collector } from '../server/collector.ts';
import { Store } from '../server/store.ts';
import { recentActivity,visibleSessions,actorBob } from '../src/office-state.ts';
import type { OfficeConfig } from '../shared/contracts.ts';

test('Work catalog merges mapped Work conversations without activity, content or unrelated chats',async()=>{
  const root=await mkdtemp(join(tmpdir(),'office-work-'));let db:DatabaseSync|undefined;let store:Store|undefined;
  try{
    await mkdir(join(root,'sqlite'));await mkdir(join(root,'project'));
    db=new DatabaseSync(join(root,'sqlite','codex-dev.db'));
    db.exec(`CREATE TABLE local_thread_catalog(thread_id TEXT,display_title TEXT,source_updated_at REAL,project_id TEXT,source_kind TEXT,conversation_origin TEXT,missing_candidate INTEGER,body TEXT)`);
    const insert=db.prepare('INSERT INTO local_thread_catalog VALUES(?,?,?,?,?,?,?,?)');
    const now=Date.now()/1000;
    for(const [id,project,kind,origin,missing,at] of [
      ['older','mapped','chatgpt','tpp',0,now-1],['work','mapped','chatgpt','tpp',0,now],
      ['other','elsewhere','chatgpt','tpp',0,now+1],['regular','mapped','chatgpt',null,0,now+2],
      ['missing','mapped','chatgpt','tpp',1,now+3],['cli','mapped','cli','tpp',0,now+4],
    ] as const)insert.run(id,`Title ${id}`,at,project,kind,origin,missing,'PRIVATE BODY');
    const config:OfficeConfig={workspaceRoot:root,projects:[{id:'office',name:'Office',root:join(root,'project'),floor:1,color:'#000',enabled:true,workProjectIds:['mapped']}],observer:{mode:'rollout',pollMs:1000,discoveryMs:0,maxSessionsPerProject:1,maxInitialBytes:200000}};
    store=new Store(':memory:');const collector=new Collector(config,store,()=>{},root,join(root,'claude'));
    await collector.poll();let snapshot=collector.snapshot();
    assert.equal(snapshot.sessions.length,1);const s=snapshot.sessions[0];assert.equal(s.id,'work:work');assert.equal(s.title,'Title work');assert.equal(s.provider,'work');
    assert.equal(s.checkout,'');assert.equal(s.phase,'unknown');assert.equal(snapshot.projects[0].sessionCount,1);assert.equal(snapshot.events.length,0);
    assert.equal(recentActivity(s),false);assert.deepEqual(visibleSessions([s],null),[]);assert.equal(actorBob(s,false,250,false),0);
    assert.ok(!JSON.stringify(snapshot).includes('PRIVATE BODY'));assert.ok(!JSON.stringify(store.sessions()).includes('PRIVATE BODY'));
    db.prepare('UPDATE local_thread_catalog SET display_title=? WHERE thread_id=?').run('Renamed','work');await collector.poll();assert.equal(collector.snapshot().sessions[0].title,'Renamed');
    db.prepare('UPDATE local_thread_catalog SET missing_candidate=1 WHERE thread_id=?').run('work');await collector.poll();snapshot=collector.snapshot();assert.equal(snapshot.sessions[0].id,'work:older');
    config.projects[0].enabled=false;await collector.discover();assert.equal(collector.snapshot().sessions.length,0);
  }finally{store?.close();db?.close();await rm(root,{recursive:true,force:true});}
});

test('missing or unsupported desktop catalog does not create files or break local collection',async()=>{
  const root=await mkdtemp(join(tmpdir(),'office-work-missing-'));let db:DatabaseSync|undefined;
  const config:OfficeConfig={workspaceRoot:root,projects:[],observer:{mode:'rollout',pollMs:1000,discoveryMs:0,maxSessionsPerProject:12,maxInitialBytes:200000}};
  try{
    assert.equal((await readWorkCatalog(config,root)).state.status,'unavailable');
    await mkdir(join(root,'sqlite'));db=new DatabaseSync(join(root,'sqlite','codex-dev.db'));db.exec('CREATE TABLE unsupported(id TEXT)');
    assert.equal((await readWorkCatalog(config,root)).state.status,'error');
    const store=new Store(':memory:');try{const collector=new Collector(config,store,()=>{},root,join(root,'claude'));await collector.poll();assert.equal(collector.snapshot().observer.status,'watching');assert.equal(collector.snapshot().observer.work?.status,'error');}finally{store.close();}
  }finally{db?.close();await rm(root,{recursive:true,force:true});}
});
