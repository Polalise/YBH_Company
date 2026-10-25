import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { BOARD_BYTE_LIMIT,COLLABORATION_HISTORY_LIMIT,mutateBoard,createBoardEditor } from '../server/board.ts';
import { Store } from '../server/store.ts';
import { BOARD_NETWORK_ERROR,boardErrorMessage,boardMutationBody,linkUpdatePayload } from '../src/board-api.ts';
import type { Collaboration,HandoffState,OfficeConfig,Session } from '../shared/contracts.ts';

const config:OfficeConfig={workspaceRoot:'F:/DevSpace',projects:[{id:'office',name:'Office',root:'F:/DevSpace/YBH_Company',floor:1,enabled:true,color:'#336ab1'}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:200000}};
const at='2026-10-21T12:00:00Z';
const sessions:Session[]=['codex','claude'].map(id=>({id,provider:id as Session['provider'],projectId:'office',checkout:'F:/DevSpace/YBH_Company',version:'fixture',phase:'active',activity:'reading',summary:'',lastEventAt:at,lastObservedAt:at,activeTools:{}}));
// Every update below follows the allowed order; recheck may return to delivered, so the cycle can repeat forever.
const cycle:HandoffState[]=['delivered','reviewing','returned','incorporated','recheck'];
const REQUEST_LIMIT=65536;

function harness(){
  const store=new Store(':memory:');
  const send=(type:string,data:unknown)=>mutateBoard(store,config,sessions,{type,data,revision:store.board().revision});
  const task=send('task.save',{title:'검토 대상',projectId:'office',dependsOn:[],acceptanceCriteria:['결과 확인'],completionNote:'',stage:'review',state:'pending',studioSeat:'document',artifact:{id:'changes',name:'변경분',version:'v1'}}).tasks[0];
  const link=send('collaboration.save',{taskId:task.id,kind:'review-handoff',requesterSessionId:'codex',reviewerSessionId:'claude',state:'prepared',note:''}).collaborations[0];
  const latest=()=>store.board().collaborations.find(c=>c.id===link.id)!;
  return {store,send,link,latest};
}
// The exact body the board page posts for a link update.
const updateBody=(link:Collaboration,state:string,note:string,revision:number)=>JSON.stringify({type:'collaboration.save',data:linkUpdatePayload(link,state,note),revision});

test('link history keeps only the latest entries however often the link is updated',()=>{
  const {store,send,latest}=harness();try{
    for(let i=1;i<=60;i++)send('collaboration.save',linkUpdatePayload(latest(),cycle[(i-1)%cycle.length],`메모 ${i}`));
    const link=latest();
    assert.equal(link.history.length,COLLABORATION_HISTORY_LIMIT);assert.equal(COLLABORATION_HISTORY_LIMIT,50);
    // 61 entries were written (prepared + 60 updates); the oldest 11 are dropped and the newest is last.
    assert.equal(link.history.at(-1)?.note,'메모 60');assert.equal(link.history[0].note,'메모 11');
    assert.equal(link.note,'메모 60');assert.equal(link.revision,61);assert.equal(link.historyOmitted,11);
  }finally{store.close();}
});

test('saving an unchanged state and note is a successful no-op',()=>{
  const {store,send,latest}=harness();try{
    send('collaboration.save',linkUpdatePayload(latest(),'delivered','전달 확인'));
    const before=store.board(),link=latest();
    const returned=send('collaboration.save',linkUpdatePayload(link,'delivered','전달 확인'));
    assert.deepEqual(returned,before);assert.deepEqual(store.board(),before);
    assert.equal(latest().history.length,2);assert.equal(latest().updatedAt,link.updatedAt);assert.equal(latest().revision,link.revision);
    // Surrounding whitespace is trimmed before comparing, as it is before storing.
    assert.equal(send('collaboration.save',linkUpdatePayload(link,'delivered','  전달 확인 ')).revision,before.revision);
    // Changing only the note, or only the state, is still recorded.
    assert.equal(send('collaboration.save',linkUpdatePayload(link,'delivered','전달 재확인')).revision,before.revision+1);
    assert.equal(latest().history.length,3);
    // A no-op still validates the request first.
    assert.throws(()=>send('collaboration.save',{...linkUpdatePayload(latest(),'delivered','전달 재확인'),reviewerSessionId:'codex'}),/서로 다른/);
  }finally{store.close();}
});

test('a link with long notes stays updatable and closable: the request body does not grow with its history',()=>{
  const {store,send,latest}=harness();try{
    const long=(i:number)=>`${i} `+'검'.repeat(2995);assert.ok(long(25).length<=3000);
    const sizes:number[]=[];
    for(let i=1;i<=25;i++){
      const body=updateBody(latest(),cycle[(i-1)%cycle.length],long(i),store.board().revision);sizes.push(Buffer.byteLength(body));
      mutateBoard(store,config,sessions,JSON.parse(body));
    }
    const close=updateBody(latest(),'closed',long(26),store.board().revision);sizes.push(Buffer.byteLength(close));
    assert.equal(mutateBoard(store,config,sessions,JSON.parse(close)).collaborations[0].state,'closed');
    // Every request carries one note (about 9 KB of UTF-8), never the accumulated history.
    assert.ok(Math.max(...sizes)<REQUEST_LIMIT,`largest body ${Math.max(...sizes)}`);assert.ok(Math.max(...sizes)-Math.min(...sizes)<64);
    assert.ok(!('history' in JSON.parse(close).data));assert.equal(latest().history.length,27);
  }finally{store.close();}
});

test('board error messages prefer the server JSON error and otherwise explain the status in Korean',()=>{
  const json='application/json; charset=utf-8';
  assert.equal(boardErrorMessage(409,json,JSON.stringify({error:'다른 변경이 먼저 저장되었습니다.'})),'다른 변경이 먼저 저장되었습니다.');
  assert.equal(boardErrorMessage(400,'Application/JSON',JSON.stringify({error:'입력 형식을 확인해 주세요.'})),'입력 형식을 확인해 주세요.');
  // Plain-text replies from older servers or proxies never surface as "Unexpected token … is not valid JSON".
  assert.match(boardErrorMessage(403,'text/plain','Local manual edits only'),/로컬 화면에서만 수정/);
  assert.match(boardErrorMessage(413,null,'Request too large'),/입력이 너무 큽니다/);
  assert.match(boardErrorMessage(500,undefined,'Local observer error'),/저장 중 오류.*잠시 후 다시 시도/);
  // JSON without a usable error, malformed JSON, or JSON under another content type falls back to the status text.
  for(const body of ['{"error":""}','{"error":42}','null','[]','not json','{"error":"'])assert.match(boardErrorMessage(500,json,body),/잠시 후 다시 시도/,body);
  assert.match(boardErrorMessage(403,'text/html','{"error":"서버 문구"}'),/로컬 화면에서만 수정/);
  assert.equal(boardErrorMessage(418,'text/plain',''),'저장하지 못했습니다. 다시 시도해 주세요.');
  assert.equal(BOARD_NETWORK_ERROR,'관찰기 연결을 확인해 주세요.');
});

test('any board save trims link histories saved before the limit existed, leaving the rest of each link as it was',()=>{
  const {store,send,latest}=harness();try{
    // A closed link from before the limit: it is never updated again, so only the save-time trim can shorten it.
    const legacy:Collaboration={...latest(),id:'legacy',state:'closed',revision:61,history:Array.from({length:60},(_,i)=>({state:'delivered' as const,note:`옛 메모 ${i+1}`,occurredAt:at}))};
    const board=store.board();store.saveBoard({...board,collaborations:[...board.collaborations,legacy]});
    send('task.save',{title:'다른 작업',projectId:'office',dependsOn:[],acceptanceCriteria:[],completionNote:'',stage:'planning',state:'pending',studioSeat:'document'});
    const trimmed=store.board().collaborations.find(c=>c.id==='legacy')!;
    assert.equal(trimmed.history.length,COLLABORATION_HISTORY_LIMIT);assert.equal(trimmed.history[0].note,'옛 메모 11');assert.equal(trimmed.history.at(-1)?.note,'옛 메모 60');
    assert.equal(trimmed.historyOmitted,11);
    const {historyOmitted,...rest}=trimmed;assert.deepEqual({...rest,history:[]},{...legacy,history:[]});
    assert.equal(latest().history.length,1);
  }finally{store.close();}
});

test('no-op link edits neither write nor notify; the actual POST helper excludes history and pins the expected revision',()=>{
  const {store,latest}=harness();try{
    let notifications=0;const edit=createBoardEditor(store,config,()=>sessions,()=>notifications++),link=latest();
    const body=boardMutationBody('collaboration.save',linkUpdatePayload(link,'prepared',''),store.board().revision);
    assert.deepEqual(JSON.parse(body),{type:'collaboration.save',data:{id:link.id,taskId:link.taskId,kind:link.kind,requesterSessionId:'codex',reviewerSessionId:'claude',state:'prepared',note:''},revision:2});
    assert.equal(edit(JSON.parse(body)).revision,2);assert.equal(notifications,0);
    edit(JSON.parse(boardMutationBody('collaboration.save',linkUpdatePayload(link,'delivered','근거'),2)));assert.equal(notifications,1);
    assert.throws(()=>edit(JSON.parse(body)),/다른 변경/);assert.equal(notifications,1);
  }finally{store.close();}
});

test('board bytes are bounded in UTF-8; rejection is atomic and legacy oversized boards remain reducible',()=>{
  const {store,send,latest}=harness();try{
    // Simulate a legacy large board while preserving its real tasks, participants and link history.
    const board=store.board(),legacy={...board,legacyPadding:'가'.repeat(Math.ceil(BOARD_BYTE_LIMIT/3))};store.saveBoard(legacy);
    const before=store.board();assert.ok(Buffer.byteLength(JSON.stringify(before))>BOARD_BYTE_LIMIT);
    assert.throws(()=>send('task.save',{...before.tasks[0],title:'더 큰 새 작업 제목'}),(error:unknown)=>error instanceof Error&&(error as {status?:number}).status===413);
    assert.deepEqual(store.board(),before,'refused writes leave revision and stored contents unchanged');
    send('collaboration.delete',{id:latest().id});assert.ok(Buffer.byteLength(JSON.stringify(store.board()))<Buffer.byteLength(JSON.stringify(before)));
    assert.equal(store.board().collaborations.length,0);
    // At the boundary, multi-byte text must count by bytes rather than JS string length.
    const normal=store.board();const baseBytes=Buffer.byteLength(JSON.stringify({...normal,legacyPadding:''}));
    const nearLimit={...normal,legacyPadding:'a'.repeat(BOARD_BYTE_LIMIT-baseBytes-4)};store.saveBoard(nearLimit);
    assert.throws(()=>send('task.save',{...normal.tasks[0],title:normal.tasks[0].title+'가가'}),/4 MiB/);
  }finally{store.close();}
});

test('display text loses bidi and zero-width controls, while identifiers retain exact identity',()=>{
  const {store,send,latest}=harness();try{
    const task=store.board().tasks[0];const saved=send('task.save',{...task,title:'정\u202e상\u200b 제목',completionNote:'메\ufeff모',acceptanceCriteria:['기\u2066준'],artifact:{...task.artifact,name:'산\u200d출물'}}).tasks[0];
    assert.equal(saved.title,'정상 제목');assert.equal(saved.completionNote,'메모');assert.deepEqual(saved.acceptanceCriteria,['기준']);assert.equal(saved.artifact?.name,'산출물');assert.equal(saved.id,task.id);
    send('collaboration.save',linkUpdatePayload(latest(),'delivered','직\u202e접 확인'));assert.equal(latest().note,'직접 확인');
    assert.throws(()=>send('task.save',{...saved,title:'\u200b\u202e'}),/필수 입력/);
    assert.throws(()=>send('task.save',{...saved,projectId:'off\u200bice'}),/제어 문자/);
    assert.throws(()=>send('task.save',{...saved,artifact:{...saved.artifact,id:'산\u202e출물'}}),/제어 문자/);
  }finally{store.close();}
});

test('cached board reads are isolated from edits and notice writes made through another connection',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'office-board-cache-')),file=join(dir,'state.sqlite');const store=new Store(file);let other:DatabaseSync|undefined;
  try{
    store.saveBoard({tasks:[],collaborations:[],revision:1});const copy=store.board();copy.revision=999;assert.equal(store.board().revision,1);
    other=new DatabaseSync(file);other.prepare('UPDATE office_board SET data=?').run(JSON.stringify({tasks:[],collaborations:[],revision:2}));
    assert.equal(store.board().revision,2,'external writes invalidate the cache');
    store.saveBoard({tasks:[],collaborations:[],revision:3});assert.equal(store.board().revision,3);
  }finally{other?.close();store.close();await rm(dir,{recursive:true,force:true});}
});
