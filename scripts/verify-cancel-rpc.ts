// Explicit Windows integration probe. No production configuration or paid provider is used.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {once} from 'node:events';
import {execFileSync} from 'node:child_process';
import {mkdtemp,mkdir,writeFile,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {Store} from '../server/store.ts';
import {ExecutionManager} from '../server/execution.ts';
import {CodexDriver,type DriverFactory} from '../server/codex-driver.ts';
import type {OfficeConfig} from '../shared/contracts.ts';

test('owned cancel reaches installed Codex app-server and returns interrupted before worker cleanup',async t=>{
  assert.equal(process.platform,'win32');
  const root=await mkdtemp(path.join(tmpdir(),'office-rpc-')),repo=path.join(root,'repo'),work=path.join(root,'work');
  const home=path.join(root,'codex');await mkdir(home);
  const bin=path.join(process.env.APPDATA!, 'npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-'+process.arch+'/vendor/'+(process.arch==='arm64'?'aarch64':'x86_64')+'-pc-windows-msvc/bin/codex.exe');
  const version=execFileSync(bin,['--version'],{encoding:'utf8'}).trim();
  execFileSync('git',['init','-q','--initial-branch=main',repo]);
  execFileSync('git',['-C',repo,'-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','--allow-empty','-qm','fixture']);
  execFileSync('git',['-C',repo,'worktree','add','-q','-b','probe',work]);
  let streams=0;
  const endpoint=http.createServer((req,res)=>{
    if(req.method!=='POST'||req.url!=='/v1/responses'){res.writeHead(404).end();return;}
    req.resume();streams++;res.writeHead(200,{'Content-Type':'text/event-stream'});res.write(': held by fixture\n\n');
  });
  endpoint.listen(0,'127.0.0.1');await once(endpoint,'listening');
  t.after(()=>{endpoint.closeAllConnections();endpoint.close();});
  const address=endpoint.address();assert(address&&typeof address==='object');
  await writeFile(path.join(home,'config.toml'),[
    'model_provider="fixture"','model="gpt-5"','[analytics]','enabled=false','[feedback]','enabled=false',
    '[model_providers.fixture]','name="Local synthetic stream"','wire_api="responses"',
    'base_url="http://127.0.0.1:'+address.port+'/v1"','supports_websockets=false','request_max_retries=0','stream_max_retries=0'
  ].join('\n'));
  // This standalone probe owns its process environment. Route non-loopback HTTP(S) to a closed proxy.
  process.env.CODEX_HOME=home;
  for(const key of ['OPENAI_API_KEY','CODEX_API_KEY','OPENAI_BASE_URL','CODEX_CONFIG_OVERRIDES'])delete process.env[key];
  process.env.HTTPS_PROXY=process.env.HTTP_PROXY=process.env.ALL_PROXY='http://127.0.0.1:1';
  process.env.NO_PROXY='127.0.0.1,localhost';
  const store=new Store(':memory:');t.after(()=>store.close());
  store.saveBoard({tasks:[{id:'task',projectId:'p',title:'fixture',dependsOn:[],stage:'research',state:'pending',acceptanceCriteria:['fixture cancellation receipt'],completionNote:'',studioSeat:'document',updatedAt:new Date().toISOString(),source:'manual',revision:1}],collaborations:[],revision:1});
  const board=store.board();
  const config:OfficeConfig={workspaceRoot:root,projects:[{id:'p',name:'fixture',root:repo,floor:1,color:'#000',enabled:true}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:1000}};
  const interrupts:unknown[]=[], terminal:{thread:string;turn:string;status:string}[]=[], methods:string[]=[];
  let ack=false,closed=false;
  const factory:DriverFactory=(exe,cwd,emit,gone)=>{
    const driver=new CodexDriver(exe,cwd,m=>{
      if(m.method==='turn/completed')terminal.push({thread:m.params.threadId,turn:m.params.turn.id,status:m.params.turn.status});
      emit(m);
    },gone);
    return {pid:driver.pid,ready:driver.ready,notify:(m,p)=>driver.notify(m,p),async close(){return closed=await driver.close();},
      async request(method,params){methods.push(method);if(method==='turn/interrupt')interrupts.push(params);
        const result=await driver.request(method,params);if(method==='turn/interrupt')ack=true;return result;}};
  };
  const manager=new ExecutionManager(store,config,{enabled:true,reason:'fixture',bin,model:'gpt-5',roots:[{id:'w',projectId:'p',path:await realpath(work)}]},()=>{},factory);
  try{
    const run=await manager.mutate({type:'prepare',taskId:'task',taskRevision:1,rootId:'w',requestKey:'fixture'});
    await manager.mutate({type:'start',runId:run.id});
    const until=async(check:()=>boolean)=>{for(let i=0;i<400;i++){if(check())return;const state=manager.view().runs[0].state;
      if(['failed','stopped','unconfirmed'].includes(state))throw Error('unexpected '+state+' after '+methods.join(','));
      await delay(50);}throw Error('timeout after '+methods.join(','));};
    await until(()=>streams===1&&manager.view().runs[0].state==='running');
    const running=manager.view().runs[0];
    const first=await manager.mutate({type:'cancel',runId:run.id});
    assert.equal(first.state,'cancelling');await manager.mutate({type:'cancel',runId:run.id});
    await until(()=>manager.view().runs[0].state==='interrupted');
    assert.deepEqual(interrupts,[{threadId:running.threadId,turnId:running.turnId}]);
    assert.deepEqual(terminal,[{thread:running.threadId,turn:running.turnId,status:'interrupted'}]);
    assert(ack);assert(closed);assert.equal(streams,1);assert.deepEqual(store.board(),board);
    t.diagnostic(JSON.stringify({version,provider:'loopback synthetic',streams,rpcAcknowledged:ack,terminal:'interrupted',workerClosed:closed}));
  }finally{await manager.stop();}
});
