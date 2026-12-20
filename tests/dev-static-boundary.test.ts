import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtemp,mkdir,writeFile,readFile,rm,symlink,copyFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createServer} from 'vite';
import {createRequestHandler} from '../server/http.ts';
import {createDevStaticGuard,devStaticBoundaryPlugin,unaliasedStaticPath} from '../server/dev-static-boundary.ts';
import {staticRequestPath} from '../shared/static-request-boundary.mjs';
const {createRemoteGateway}=await import('../scripts/'+'remote-gateway.mjs');
import type {Snapshot} from '../shared/contracts.ts';

const fake='FAKE_PRIVATE_CANARY_402_NOT_CREDENTIALS';
const cleanupTasks=new WeakMap<test.TestContext,Array<()=>unknown>>();
function cleanup(t:test.TestContext,fn:()=>unknown){let tasks=cleanupTasks.get(t);if(!tasks){tasks=[];cleanupTasks.set(t,tasks);t.after(async()=>{for(const task of tasks!.reverse())await task();});}tasks.push(fn);}
const denied=['/config/projects.json','/CONFIG/projects.json?raw','/%63onfig/projects.json?import','/.office/local.json','/%2eoffice/local.json','/output/proof.json','/src/../config/projects.json','/src/%2e%2e/config/projects.json','/config%5cprojects.json','/config%252fprojects.json','//server/share','/@fs/C:/config/a.json','/@fs/C:/allowed/a.json:stream','/NUL.txt','/src/a.ts%00','/.git/config','/src//main.tsx','/src/a.ts.'];
const request=(port:number,route:string,method='GET')=>new Promise<{status:number,body:string,cache:string|undefined}>((resolve,reject)=>{
  const req=http.request({hostname:'127.0.0.1',port,path:route,method},res=>{const chunks:Buffer[]=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode!,body:Buffer.concat(chunks).toString(),cache:res.headers['cache-control']}));});req.on('error',reject);req.setTimeout(5000,()=>req.destroy(Error('Owned fixture request timeout')));req.end();
});
async function listen(server:http.Server){await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));return (server.address() as {port:number}).port;}
async function close(server:http.Server){server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));}
async function fixture(t:test.TestContext){
  const root=await mkdtemp(path.join(tmpdir(),'office-static-402-'));
  cleanup(t,()=>rm(root,{recursive:true,force:true}));
  for(const dir of ['config','.office','output','public','src','shared','scripts','dist','node_modules/.vite/deps'])await mkdir(path.join(root,dir),{recursive:true});
  for(const name of ['config/projects.json','.office/local.json','output/proof.json'])await writeFile(path.join(root,name),fake);
  await writeFile(path.join(root,'index.html'),'<!doctype html><title>Synthetic</title><script type="module" src="/src/main.tsx"></script>');
  await writeFile(path.join(root,'src/main.tsx'),'export const synthetic = true;');
  await writeFile(path.join(root,'shared/model.ts'),'export const model = true;');
  await writeFile(path.join(root,'scripts/room-studies-v2-layout.ts'),'export const study = true;');
  await writeFile(path.join(root,'public/office.svg'),'<svg/>');
  await writeFile(path.join(root,'dist/index.html'),'<html>production synthetic</html>');
  await writeFile(path.join(root,'dist/office.svg'),'<svg/>');
  await symlink(path.join(root,'config'),path.join(root,'public/alias'),process.platform==='win32'?'junction':'dir');
  await symlink(path.join(root,'config'),path.join(root,'src/alias'),process.platform==='win32'?'junction':'dir');
  await symlink(path.join(root,'config'),path.join(root,'dist/alias'),process.platform==='win32'?'junction':'dir');
  return root;
}
test('lexical static boundary rejects raw/encoded/private/device paths without filesystem access',()=>{
  for(const route of denied)assert.equal(staticRequestPath(route),null,route);
  // Pure string tests only: do not send new device-name probes to HTTP or FS.
  for(const route of ['/src/CONIN$','/src/conout$.txt','/src/CLOCK$.txt','/src/COM¹','/src/LPT².txt','/src/lpt³','/src/COM%C2%B9.txt','/src/a\u202e.ts'])assert.equal(staticRequestPath(route),null,route);
  for(const route of ['/','/src/main.tsx?import','/node_modules/.vite/deps/react.js?v=123','/office-assets/v1/catalog.json'])assert.notEqual(staticRequestPath(route),null,route);
});
test('actual Vite + Office handler block private files/aliases while frontend and public assets work',async t=>{
  const root=await fixture(t);
  const vite=await createServer({root,configFile:false,logLevel:'silent',resolve:{alias:{'/src/aliased-private':path.join(root,'config/projects.json'),'/src/alias-prefix':path.join(root,'config/projects'),'/src/aliased-valid':path.join(root,'shared/model.ts')}},server:{middlewareMode:true,hmr:false},appType:'spa'});
  cleanup(t,()=>vite.close());let port=0;
  let handler:ReturnType<typeof createRequestHandler>;
  const server=http.createServer((req,res)=>void handler(req,res));
  port=await listen(server);handler=createRequestHandler({port,distRoot:path.join(root,'dist'),vite,snapshot:()=>({} as Snapshot),after:()=>[],clients:new Set()});cleanup(t,()=>close(server));
  for(const route of [...denied,'/src/aliased-private?raw','/src/alias-prefix.json','/public/alias/projects.json','/alias/projects.json','/src/alias/projects.json?raw','/server/index.ts','/docs/private.md','/scripts/remote-run.ps1',`/@fs/${path.join(root,'config/projects.json').replaceAll('\\','/')}`]){
    for(const method of ['GET','HEAD']){const r=await request(port,route,method);assert.equal(r.status,403,route);assert.equal(r.cache,'no-store');assert.ok(!r.body.includes(fake));}
  }
  for(const route of ['/','/src/main.tsx','/shared/model.ts','/src/aliased-valid','/scripts/room-studies-v2-layout.ts','/office.svg'])assert.equal((await request(port,route)).status,200,route);
  // This fake root has no Vite installation; its client's default alias points
  // outside the selected root and is refused. Real-root browser smoke covers it.
  assert.equal((await request(port,'/@vite/client')).status,403);
});
test('standalone design Vite plugin rejects public aliases; production handler rejects dist aliases',async t=>{
  const root=await fixture(t);
  const vite=await createServer({root,configFile:false,logLevel:'silent',plugins:[devStaticBoundaryPlugin()],server:{middlewareMode:true,hmr:false},appType:'spa'});cleanup(t,()=>vite.close());
  const standalone=http.createServer(vite.middlewares);const vp=await listen(standalone);cleanup(t,()=>close(standalone));
  assert.equal((await request(vp,'/config/projects.json')).status,403);assert.equal((await request(vp,'/alias/projects.json')).status,403);assert.equal((await request(vp,'/src/main.tsx')).status,200);
  let port=0;const server=http.createServer((req,res)=>void createRequestHandler({port,distRoot:path.join(root,'dist'),snapshot:()=>({} as Snapshot),after:()=>[],clients:new Set()})(req,res));port=await listen(server);cleanup(t,()=>close(server));
  assert.equal((await request(port,'/alias/projects.json')).status,403);assert.equal((await request(port,'/office.svg')).status,200);assert.equal((await request(port,'/')).status,200);
  const guard=createDevStaticGuard(root,path.join(root,'public'));
  assert.equal(await guard('/@fs/'+path.join(root,'..','outside.ts').replaceAll('\\','/')),false);
  assert.equal(await createDevStaticGuard(path.join(root,'absent-root'),false)('/src/main.tsx'),false);
  assert.equal(await unaliasedStaticPath(path.join(root,'dist/alias'),path.join(root,'dist/alias/projects.json')),false);
  let resolverCalls=0;const custom=createDevStaticGuard(root,false,[{find:'/src/custom',replacement:path.join(root,'shared/model.ts'),customResolver:()=>{resolverCalls++;}}]);
  assert.equal(await custom('/src/custom'),false);assert.equal(resolverCalls,0);
  const viteShape='/@fs/'+path.join(root,'shared/model.ts').replaceAll('\\','/').replace(/^\//,'');
  assert.equal(await createDevStaticGuard(root,false,[{find:'/src/vite-shaped',replacement:viteShape}])('/src/vite-shaped'),true);
});
test('gateway rejects lexical private paths before contacting any upstream',async t=>{
  let calls=0;const upstream=http.createServer((req,res)=>{calls++;res.end(fake);});const up=await listen(upstream);cleanup(t,()=>close(upstream));
  const gateway=createRemoteGateway({upstreamPort:up});const port=await listen(gateway);cleanup(t,()=>gateway.stop());
  for(const route of denied)for(const method of ['GET','HEAD']){const r=await request(port,route,method);assert.equal(r.status,403,route);assert.ok(!r.body.includes(fake));}
  assert.equal(calls,0);assert.equal((await request(port,'/office.svg')).status,200);assert.equal(calls,1);
});
test('fresh fake gateway installation contains its complete static module closure',async t=>{
  const base=await mkdtemp(path.join(tmpdir(),'office-gateway-package-402-'));t.after(()=>rm(base,{recursive:true,force:true}));
  const root=path.join(base,'install');await mkdir(root);
  // Previous installer copied only the entry to InstallDir root. Its existing
  // ../shared import cannot load in a fresh isolated installation.
  await copyFile('scripts/remote-gateway.mjs',path.join(root,'remote-gateway.mjs'));
  await assert.rejects(import(pathToFileURL(path.join(root,'remote-gateway.mjs')).href),{code:'ERR_MODULE_NOT_FOUND'});
  const source=await readFile('scripts/install-remote-gateway.ps1','utf8');
  const block=source.match(/\$gatewayFiles = @\(([\s\S]*?)\n\)/)![1];
  const files=[...block.matchAll(/'([^']+)'/g)].map(m=>m[1]);assert.equal(new Set(files).size,files.length);
  for(const file of files){assert.match(file,/^(scripts|shared)\/[\w-]+\.(mjs|ts)$/);await mkdir(path.dirname(path.join(root,file)),{recursive:true});await copyFile(file,path.join(root,file));}
  const entry=pathToFileURL(path.join(root,'scripts/remote-gateway.mjs')).href;
  const module=await import(entry);assert.equal(typeof module.createRemoteGateway,'function');
  const loaded=spawnSync(process.execPath,['--input-type=module','-e',`await import(${JSON.stringify(entry)})`],{cwd:root,encoding:'utf8',windowsHide:true,timeout:15000});
  assert.equal(loaded.status,0,loaded.stderr);
  assert.match(await readFile('scripts/remote-run.ps1','utf8'),/scripts\/remote-gateway\.mjs/);
});
