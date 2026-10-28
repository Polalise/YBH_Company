// Explicit live, bounded integration check. One model turn; never production DB.
import {realpath,stat,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {Store} from '../server/store.ts';
import {ExecutionManager} from '../server/execution.ts';
import type {OfficeConfig} from '../shared/contracts.ts';
if(!process.argv.includes('--live'))throw Error('Use --live only for the authorized one-turn integration check.');
const cwd=await realpath(process.cwd());if(!(await stat(path.join(cwd,'.git'))).isFile())throw Error('Use a separate linked worktree.');
const bin=process.env.OFFICE_CODEX_BIN||path.join(process.env.APPDATA||'','npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe');
const store=new Store(':memory:'),at=new Date().toISOString();
const config:OfficeConfig={workspaceRoot:cwd,projects:[{id:'probe',name:'Synthetic owned-run probe',root:cwd,floor:1,color:'#336ab1',enabled:true}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:1,maxInitialBytes:1000}};
store.saveBoard({tasks:[{id:'probe-task',projectId:'probe',title:'실행 연결 확인 · 파일/명령/외부 도구를 사용하지 말고 짧은 확인 문구만 응답',dependsOn:[],stage:'research',state:'pending',acceptanceCriteria:['도구를 사용하지 않고 실행 연결 확인이라고만 응답'],completionNote:'',studioSeat:'document',updatedAt:at,source:'manual',revision:1}],collaborations:[],revision:1});
const manager=new ExecutionManager(store,config,{enabled:true,reason:'Explicit live probe',bin,roots:[{id:'probe-root',projectId:'probe',path:cwd}]});
try{
 const draft=await manager.mutate({type:'prepare',taskId:'probe-task',taskRevision:1,rootId:'probe-root',requestKey:'live-probe'});await manager.mutate({type:'start',runId:draft.id});
 let result;for(let i=0;i<280;i++){result=manager.view().runs[0];if(!['prepared','starting','running','cancelling'].includes(result.state))break;await new Promise(r=>setTimeout(r,500));}
 if(!result)throw Error('No result');
 const proof={date:at,state:result.state,threadId:result.threadId,turnId:result.turnId,model:result.model,resultHash:result.resultHash,commands:result.commandResults.length,manualTaskState:store.board().tasks[0].state,productionDatabase:false};
 await mkdir('output/execution',{recursive:true});await writeFile('output/execution/live-proof.json',JSON.stringify(proof,null,2));console.log(JSON.stringify(proof));
 if(result.state!=='completed'||!result.resultHash||!result.threadId||!result.turnId)throw Error('Live completion not confirmed; do not retry automatically.');
}finally{await manager.stop();store.close();}
