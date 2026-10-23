import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mutateBoard,projectStages,BoardError } from '../server/board.ts';
import { Store } from '../server/store.ts';
import { commandDetail } from '../server/work-detail.ts';
import { normalize,reduce } from '../server/normalize.ts';
import { roomId,roomsForView } from '../src/rooms.ts';
import { recentActivity,actorBob } from '../src/office-state.ts';
import type { OfficeConfig,Session,OfficeTask } from '../shared/contracts.ts';

const config:OfficeConfig={workspaceRoot:'F:/DevSpace',projects:[{id:'office',name:'Office',root:'F:/DevSpace/YBH_Company',floor:1,enabled:true,color:'#336ab1'},{id:'other',name:'Other',root:'F:/DevSpace/Other',floor:2,enabled:true,color:'#336ab1'}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:200000}};
const at='2026-10-21T12:00:00Z';
const sessions:Session[]=['codex','claude','work'].map(provider=>({id:provider,provider:provider as Session['provider'],projectId:'office',checkout:'F:/DevSpace/YBH_Company',version:'fixture',phase:provider==='work'?'unknown':'active',activity:'reading',summary:'',lastEventAt:at,lastObservedAt:at,activeTools:{}}));
const task=(extra:Partial<OfficeTask>={})=>({title:'검증',projectId:'office',dependsOn:[],acceptanceCriteria:['요구한 결과 확인'],completionNote:'',stage:'review',state:'pending',studioSeat:'document',...extra});
function harness(){const store=new Store(':memory:');return {store,change:(type:string,data:unknown)=>mutateBoard(store,config,sessions,{type,data,revision:store.board().revision})};}

test('purpose and activity remain independent; review reading, browser testing, Work manual production never invents activity',()=>{
  const {store,change}=harness();try{
    change('task.save',task({ownerSessionId:'claude',state:'active'}));
    const review=projectStages(sessions,store.board()).find(s=>s.id==='claude')!;assert.equal(roomId(review),'review');assert.equal(review.activity,'reading');assert.equal(review.stage?.source,'manual');
    change('task.save',task({title:'화면 검증',ownerSessionId:'codex',stage:'testing',state:'active'}));
    const browser={...projectStages(sessions,store.board())[0],activity:'searching' as const};assert.equal(roomId(browser),'testing');assert.equal(roomId({...sessions[0],activity:'searching'}),'searching');
    const next=change('task.save',task({title:'보고서',ownerSessionId:'work',stage:'production',state:'active'}));
    const work=projectStages(sessions,next).find(s=>s.id==='work')!;assert.equal(roomId(work),'production');assert.equal(work.phase,'unknown');assert.equal(recentActivity(work),false);assert.equal(actorBob(work,false,250,false),0);
    const active=next.tasks.find(t=>t.ownerSessionId==='work')!;change('task.save',{...active,state:'completed',completionNote:'문서를 직접 확인함'});
    assert.equal(projectStages(sessions,store.board()).find(s=>s.id==='work')?.stage,undefined);
    assert.equal(roomId({...review,activity:'input'}),'input');assert.equal(store.recent().length,0);
    assert.deepEqual(roomsForView('verification').map(r=>r.id),['executing','review','testing']);
  }finally{store.close();}
});

test('explicit test/static commands distinguish request/result; stale events and turn return do not revive stage',()=>{
  for(const [cmd,stage] of [['yarn test','testing'],['npm run lint','review'],['npx tsc --noEmit','review'],['yarn build','integration']] as const)assert.equal(commandDetail(cmd,sessions[0].checkout)?.stage,stage);
  assert.equal(commandDetail('echo "yarn test"',sessions[0].checkout)?.stage,undefined);
  assert.equal(commandDetail('echo "hello\nyarn test"',sessions[0].checkout)?.stage,undefined);
  assert.equal(commandDetail('node --test tests/*.test.js',sessions[0].checkout)?.stage,'testing');
  const event=normalize({type:'event_msg',timestamp:'2026-10-21T12:01:00Z',payload:{type:'item_started',item:{type:'CommandExecution',command:'yarn test',id:'test'}}},{session:sessions[0],key:'test',file:'fixture',offset:1,historical:false})!;
  let s=reduce(sessions[0],event);assert.equal(s.stage?.stage,'testing');assert.equal(s.lastOutcome,undefined);
  s=reduce(s,{...event,key:'done',kind:'tool.completed',outcome:'failed'});assert.equal(s.lastOutcome,'failed');assert.equal(s.phase,'active');
  s=reduce(s,{...event,occurredAt:'2026-10-21T12:02:00Z',kind:'turn.returned'});assert.equal(s.stage,undefined);assert.equal(reduce(s,event).stage,undefined);
  const closed={...s,turnId:'closed'};assert.equal(reduce(closed,{...event,turnId:'closed',occurredAt:'2026-10-21T12:03:00Z',kind:'tool.completed'}).stage,undefined);
});

test('task links validate project identity, dependencies, cycles, completion evidence and optimistic concurrency',()=>{
  const {store,change}=harness();try{
    const first=change('task.save',task()).tasks[0];
    const child=change('task.save',task({title:'後続',dependsOn:[first.id],parentTaskId:first.id})).tasks[1];
    assert.throws(()=>change('task.save',{...first,dependsOn:[child.id]}),/순환/);
    assert.throws(()=>change('task.save',{...child,state:'active'}),/선행/);
    assert.throws(()=>change('task.save',{...first,state:'completed'}),/완료 기준과 완료 근거/);
    change('task.save',{...first,state:'completed',completionNote:'직접 확인'});change('task.save',{...child,state:'active'});
    assert.throws(()=>change('task.save',{...first,state:'pending'}),/후속/);
    assert.throws(()=>change('task.delete',{id:first.id}),/연결된/);
    assert.throws(()=>change('task.save',task({projectId:'other',ownerSessionId:'codex'})),/같은 프로젝트/);
    assert.throws(()=>mutateBoard(store,config,sessions,{revision:0,type:'task.save',data:task()}),(e:unknown)=>e instanceof BoardError&&e.status===409);
    assert.equal(store.board().tasks.length,2);assert.equal(store.sessions().length,0);
  }finally{store.close();}
});

test('handoffs require task, two explicit participants and exact artifact version; manual history is retained',()=>{
  const {store,change}=harness();try{
    const t=change('task.save',task({artifact:{id:'changes',name:'변경분',version:'v1'}})).tasks[0];
    const link={taskId:t.id,kind:'review-handoff',requesterSessionId:'codex',reviewerSessionId:'claude',state:'prepared',note:''};
    assert.throws(()=>change('collaboration.save',{...link,reviewerSessionId:'codex'}),/서로 다른/);
    let c=change('collaboration.save',link).collaborations[0];
    assert.throws(()=>change('collaboration.save',{...c,state:'returned',note:'검토'}),/순서대로/);
    c=change('collaboration.save',{...c,state:'delivered',note:'별도 도구에서 전달을 확인함'}).collaborations[0];assert.equal(c.history.length,2);assert.equal(c.source,'manual');
    change('task.save',{...t,artifact:{...t.artifact,version:'v2'}});
    assert.throws(()=>change('collaboration.save',{...c,state:'reviewing',note:'이전 버전 검토'}),/버전이 바뀌/);
    c=change('collaboration.save',{...c,state:'closed',note:'버전 변경으로 종료'}).collaborations[0];assert.equal(c.artifactVersion,'v1');
    assert.equal(store.recent().length,0);assert.equal(store.board().collaborations.length,1);
  }finally{store.close();}
});

test('existing handoffs can close after artifact removal while retaining identity and history',()=>{
  const {store,change}=harness();try{
    const t=change('task.save',task({artifact:{id:'report',name:'보고서',version:'v1'}})).tasks[0];
    let c=change('collaboration.save',{taskId:t.id,kind:'review-handoff',requesterSessionId:'codex',reviewerSessionId:'claude',state:'prepared',note:''}).collaborations[0];
    c=change('collaboration.save',{...c,state:'delivered',note:'전달 확인'}).collaborations[0];
    change('task.save',{...t,artifact:undefined});
    const before=store.board();
    assert.throws(()=>change('collaboration.save',{...c,id:undefined,state:'prepared'}),/산출물/);
    assert.throws(()=>change('collaboration.save',{...c,state:'reviewing',note:'검토'}),/산출물/);
    assert.throws(()=>change('collaboration.save',{...c,state:'closed',note:''}),/메모/);
    assert.throws(()=>change('collaboration.save',{...c,state:'closed',note:'종료',reviewerSessionId:'work'}),/참가자/);
    assert.deepEqual(store.board(),before,'rejected changes must not alter the link or board');
    const closed=change('collaboration.save',{...c,state:'closed',note:'산출물 제거로 종료'}).collaborations[0];
    assert.equal(closed.state,'closed');assert.equal(closed.artifactId,'report');assert.equal(closed.artifactVersion,'v1');
    assert.equal(closed.id,c.id);assert.equal(closed.revision,c.revision+1);
    assert.deepEqual(closed.history.slice(0,-1),c.history);assert.equal(closed.history.at(-1)?.note,'산출물 제거로 종료');
    assert.equal(store.board().tasks[0].artifact,undefined);assert.equal(store.recent().length,0);
  }finally{store.close();}
});
