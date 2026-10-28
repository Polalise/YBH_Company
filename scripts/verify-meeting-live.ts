// Explicit integration probe: one meeting, at most two model turns, isolated memory DB.
import {realpath,stat,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {Store} from '../server/store.ts';
import {ExecutionManager} from '../server/execution.ts';
import {MeetingManager} from '../server/meetings.ts';
import type {OfficeConfig} from '../shared/contracts.ts';
if(!process.argv.includes('--live'))throw Error('Explicit --live required; consumes up to two Codex model turns.');
const cwd=await realpath(process.cwd());if(!(await stat(path.join(cwd,'.git'))).isFile())throw Error('Separate linked worktree required.');
await mkdir('output/meeting',{recursive:true});await writeFile('output/meeting/fixture.md','# Review fixture\nA meeting has exactly two sequential review roles.\nA returned review does not mark its task complete.\n');
const store=new Store(':memory:'),at=new Date().toISOString();
const config:OfficeConfig={workspaceRoot:cwd,projects:[{id:'probe',name:'Synthetic review probe',root:cwd,floor:1,color:'#336ab1',enabled:true}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:1,maxInitialBytes:1000}};
store.saveBoard({tasks:[{id:'probe-task',projectId:'probe',title:'합성 문서 검토 · 주어진 원문만 확인하고 도구를 사용하지 않는다',artifact:{id:'fixture',name:'Synthetic review fixture',version:'v1'},dependsOn:[],stage:'research',state:'pending',acceptanceCriteria:['두 순차 역할과 카드 수동 완료 구분이 원문에 있는지 확인한다.'],completionNote:'',studioSeat:'document',updatedAt:at,source:'manual',revision:1}],collaborations:[],revision:1});
const bin=path.join(process.env.APPDATA||'','npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe');
const execution=new ExecutionManager(store,config,{enabled:true,meetingsEnabled:true,reason:'Explicit review probe',bin,roots:[{id:'probe-root',projectId:'probe',path:cwd}]}),meetings=new MeetingManager(store,config,execution);
try{
 const draft=await meetings.mutate({type:'prepare',requestKey:'live-review-probe',taskId:'probe-task',taskRevision:1,rootId:'probe-root',relativePath:'output/meeting/fixture.md'});await meetings.preview(draft.id);await meetings.mutate({type:'start',meetingId:draft.id,confirmHash:draft.hash});
 let m=meetings.view().meetings[0];for(let i=0;i<540;i++){m=meetings.view().meetings[0];if(!['running','cancelling'].includes(m.state))break;await new Promise(r=>setTimeout(r,500));}
 const runs=execution.view().runs,proof={date:at,state:m.state,roles:m.roles.map(role=>{const run=runs.find(r=>r.id===role.runId);return {name:role.name,state:role.state,position:role.position,peerResponse:role.peerResponse,responseHash:role.hash,threadId:run?.threadId,turnId:run?.turnId,model:run?.model,commands:run?.commandResults.length};}),manualTaskState:store.board().tasks[0].state,conclusion:m.conclusion??null,sourceHash:m.hash,productionDatabase:false,modelTurns:runs.filter(r=>r.turnId).length};
 await writeFile('output/meeting/live-proof.json',JSON.stringify(proof,null,2));console.log(JSON.stringify(proof));if(m.state!=='returned'||proof.modelTurns!==2)throw Error('Two valid review responses not confirmed; no automatic retry.');
}finally{await meetings.stop();await execution.stop();store.close();}
