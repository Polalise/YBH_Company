import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {execFile} from 'node:child_process';
import {mkdtemp, realpath, rm, writeFile} from 'node:fs/promises';
import http from 'node:http';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {once} from 'node:events';
import {Store} from '../server/store.ts';
import {ExecutionManager} from '../server/execution.ts';
import {createRequestHandler} from '../server/http.ts';
import {mutateDirectory} from '../server/directory.ts';

const exec=promisify(execFile);
const root=fileURLToPath(new URL('../',import.meta.url));
const [cli,browser='msedge']=process.argv.slice(2);
if(process.argv.length<3||process.argv.length>4||!path.isAbsolute(cli)||path.basename(cli)!=='playwright-cli.js'||!['msedge','chrome','firefox','webkit'].includes(browser)){
 throw Error('Use node --import tsx scripts/run-report-style-browser.mjs <absolute playwright-cli.js> [browser]');
}
const check=fileURLToPath(new URL('./verify-report-style-browser.js',import.meta.url));
const session='ybh-report-fixture-'+randomUUID();
const pw=(...args)=>exec(process.execPath,[cli,'-s='+session,...args],{timeout:85000,windowsHide:true});
const fixture=await mkdtemp(path.join(tmpdir(),'ybh-report-ui-'));
const repository=path.join(fixture,'repo'),work=path.join(fixture,'work');
const git=(...args)=>exec('git',args,{windowsHide:true});
const store=new Store(':memory:');
const project={id:'p',name:'합성 프로젝트',root:repository,enabled:true,exists:true,color:'#333333',floor:1,sessionCount:0};
const config={workspaceRoot:fixture,projects:[project],observer:{mode:'rollout',pollMs:1000}};
const task={id:'task',projectId:'p',title:'합성 보고',dependsOn:[],stage:'research',state:'pending',acceptanceCriteria:['합성 README 확인'],completionNote:'',studioSeat:'document',updatedAt:new Date().toISOString(),source:'manual',revision:1};
const addEmployee=(data)=>{const {generation,revision}=store.directory();return mutateDirectory(store,config,[],{type:'employee.save',data,generation,revision});};
const staff={name:'합성 직원',species:'cat',speakingStyle:'UI_PROFILE_FIXTURE'};
const person=addEmployee(staff).employees[0];
store.saveBoard({tasks:[task,{...task,id:'cancel',title:'합성 중단 보고'}],collaborations:[],revision:1});
let manager, server, handler;
const calls=[];
let cancelled=0;

try{
 await git('init','--initial-branch=main',repository);
 await writeFile(path.join(repository,'README.md'),'synthetic UI evidence\n');
 await git('-C',repository,'add','README.md');
 await git('-C',repository,'-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-m','fixture');
 await git('-C',repository,'worktree','add','-b','synthetic-ui',work);
 const driver=(_bin,cwd,event)=>{
  const threadId=randomUUID(),turnId=randomUUID();
  let timer;
  return {pid:process.pid,ready:Promise.resolve(),notify(){},async request(method,params){
   if(method==='config/read')return {config:{}};
   if(method==='thread/start')return {thread:{id:threadId},model:'fixture',cwd,sandbox:{type:'readOnly',networkAccess:false},approvalPolicy:'never'};
   if(method==='mcpServerStatus/list')return {data:[]};
   if(method==='turn/start'){
    calls.push(params.input[0].text);
    if(params.input[0].text.includes('합성 중단 보고'))return {turn:{id:turnId}};
    timer=setTimeout(()=>{
     event({method:'item/completed',params:{threadId:threadId,turnId:turnId,item:{type:'agentMessage',text:'합성 응답 <b>평문</b>'}}});
     event({method:'turn/completed',params:{threadId:threadId,turn:{id:turnId,status:'completed'}}});
    },30);
    return {turn:{id:turnId}};
   }
   if(method==='turn/interrupt'){
    cancelled++;
    timer=setTimeout(()=>event({method:'turn/completed',params:{threadId,turn:{id:turnId,status:'interrupted'}}}),30);
   }
  },async close(){clearTimeout(timer);return true;}};
 };
 manager=new ExecutionManager(store,config,{enabled:true,reportStyleEnabled:true,reason:'합성 검증 서버',bin:'fixture.exe',roots:[{id:'root',projectId:'p',path:await realpath(work)}]},()=>{},driver);
 server=http.createServer((req,res)=>void handler(req,res));server.listen(0,'127.0.0.1');await once(server,'listening');
 const port=server.address().port,base='http://127.0.0.1:'+port;
 assert(![4310,4311].includes(port));
 const snapshot=()=>({workspaceRoot:fixture,projects:[project],sessions:[],events:[],lastSeq:store.seq,board:store.board(),directory:store.directory(),observer:{mode:'rollout',status:'watching',files:0,parseErrors:0,unsupported:0,codexHome:'fixture',scope:'fixture'}});
 handler=createRequestHandler({port,distRoot:path.join(root,'dist'),clients:new Set(),snapshot,after:()=>[],directory:()=>store.directory(),execution:manager,editDirectory:(input)=>mutateDirectory(store,config,[],input)});
 await pw('open',base,'--browser='+browser);
 const result=await pw('run-code','--filename',check);
 process.stdout.write(result.stdout);
 assert.match(result.stdout,/REPORT_UI_PASSED/);
 assert.equal(calls.length,4);
 assert.equal(cancelled,2);
 assert(calls.every(call=>call.endsWith('보고 작성 지침\n간결한 존댓말로 보고합니다.')&&!call.includes('UI_PROFILE_FIXTURE')&&!call.includes(person.id)));
 assert.deepEqual(store.board().tasks.map(card=>card.state),['pending','pending']);
 assert.equal(store.seq,0);
} catch(error){process.stderr.write(error.stdout??'');process.stderr.write(error.stderr??'');throw error;}
finally{
 await pw('close').catch(()=>{});
 await manager?.stop();
 if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
 store.close();
 const expected=path.join(tmpdir(),path.basename(fixture));
 assert.equal(path.resolve(fixture),path.resolve(expected));
 assert(path.basename(fixture).startsWith('ybh-report-ui-'));
 await rm(fixture,{force:true,recursive:true});
}
