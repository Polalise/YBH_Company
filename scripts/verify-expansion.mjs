// Run against the isolated verification server, never the user's main office DB.
import assert from 'node:assert/strict';
import { writeFile,mkdir } from 'node:fs/promises';
const base='http://127.0.0.1:4311';
const snapshot=()=>fetch(`${base}/api/snapshot`).then(r=>r.json());
let state=await snapshot();assert.equal(state.board.tasks.length,0,'Use an empty isolated OFFICE_STATE_FILE on port 4311.');
const work=state.sessions.find(s=>s.provider==='work'&&state.sessions.some(c=>c.provider==='codex'&&c.projectId===s.projectId));
assert.ok(work,'A catalog Work session and observed Codex session in the same project are required.');
const reviewer=state.sessions.find(s=>s.provider==='codex'&&s.projectId===work.projectId);
async function change(type,data,expected=200){state=await snapshot();const r=await fetch(`${base}/api/board`,{method:'POST',headers:{Origin:base,'Content-Type':'application/json','X-Office-Intent':'manual'},body:JSON.stringify({type,data,revision:state.board.revision})});const result=await r.json();assert.equal(r.status,expected,JSON.stringify(result));return result;}
const task={title:'[검증용] Work 결과 보고서',projectId:work.projectId,ownerSessionId:work.id,dependsOn:[],stage:'production',state:'active',studioSeat:'document',acceptanceCriteria:['본문과 근거 링크 직접 확인'],completionNote:'',artifact:{id:'qa-report',name:'검증 보고서',version:'v1'}};
let board=await change('task.save',task);let report=board.tasks[0];
state=await snapshot();const assigned=state.sessions.find(s=>s.id===work.id);assert.equal(assigned.phase,'unknown');assert.equal(assigned.stage.source,'manual');assert.equal(assigned.stage.stage,'production');
board=await change('task.save',{...task,title:'[검증용] 보고서 검토',ownerSessionId:reviewer.id,stage:'review',state:'pending',artifact:undefined,parentTaskId:report.id});
const linkInput={taskId:report.id,kind:'review-handoff',requesterSessionId:work.id,reviewerSessionId:reviewer.id,state:'prepared',note:'별도 전송 없음 · 표시 검증'};
board=await change('collaboration.save',linkInput);let link=board.collaborations[0];
board=await change('collaboration.save',{...link,state:'delivered',note:'검증용 수동 전달 기록'});link=board.collaborations[0];assert.equal(link.history.length,2);
board=await change('task.save',{...report,artifact:{...report.artifact,version:'v2'}});report=board.tasks.find(t=>t.id===report.id);
await change('collaboration.save',{...link,state:'reviewing',note:'구버전 검토 요청'},400);
const wrongOrigin=await fetch(`${base}/api/board`,{method:'POST',headers:{Origin:'https://example.com','Content-Type':'application/json','X-Office-Intent':'manual'},body:'{}'});assert.equal(wrongOrigin.status,403);
const noOrigin=await fetch(`${base}/api/board`,{method:'POST',headers:{'Content-Type':'application/json','X-Office-Intent':'manual'},body:'{}'});assert.equal(noOrigin.status,403);
const invalidJson=await fetch(`${base}/api/board`,{method:'POST',headers:{Origin:base,'Content-Type':'application/json','X-Office-Intent':'manual'},body:'invalid'});assert.equal(invalidJson.status,400);
const outdated=await fetch(`${base}/api/board`,{method:'POST',headers:{Origin:base,'Content-Type':'application/json','X-Office-Intent':'manual'},body:JSON.stringify({revision:0,type:'task.save',data:task})});assert.equal(outdated.status,409);
const controller=new AbortController();const stream=await fetch(`${base}/api/events`,{signal:controller.signal});const reader=stream.body.getReader();let text='';
const timer=setTimeout(()=>controller.abort(),5000);
try{
  while(!text.includes('event: snapshot')){const chunk=await reader.read();text+=new TextDecoder().decode(chunk.value);}
  board=await change('task.save',{...report,title:'[검증용] Work 결과 보고서 · 저장 확인'});
  const expected=`"revision":${board.revision}`;
  while(!text.includes(expected)){const chunk=await reader.read();text+=new TextDecoder().decode(chunk.value);}
}finally{clearTimeout(timer);controller.abort();}
state=await snapshot();assert.equal(state.board.tasks.length,2);assert.equal(state.board.collaborations.length,1);
await mkdir('output/expansion',{recursive:true});await writeFile('output/expansion/api-verification.json',JSON.stringify({verifiedAt:new Date().toISOString(),taskCount:state.board.tasks.length,linkCount:state.board.collaborations.length,workManualStage:true,versionMismatchRejected:true,originGuards:true,malformedJsonRejected:true,conflictRejected:true,sseBoardUpdate:true,boardRevision:state.board.revision},null,2));
console.log('Expansion API verification passed; isolated board remains for browser verification.');
