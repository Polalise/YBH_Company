import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLLABORATION_HISTORY_LIMIT,mutateBoard } from '../server/board.ts';
import { Store } from '../server/store.ts';
import { BOARD_NETWORK_ERROR,boardErrorMessage,linkUpdatePayload } from '../src/board-api.ts';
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
    assert.equal(link.note,'메모 60');assert.equal(link.revision,61);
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
    assert.deepEqual({...trimmed,history:[]},{...legacy,history:[]});
    assert.equal(latest().history.length,1);
  }finally{store.close();}
});
