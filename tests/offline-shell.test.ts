import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {webcrypto,createHash} from 'node:crypto';
import {officeShellAssets,officeShellPlugin} from '../scripts/office-shell-build.ts';
import {mkdtemp,mkdir,writeFile,copyFile,rm,readFile as read} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {build,type Plugin} from 'vite';
const origin='http://127.0.0.1:4399',body='export const current=true;',sha=(v:string)=>createHash('sha256').update(v).digest('hex');
async function worker(){
 const callbacks=new Map<string,Function>(),file={path:'/assets/main-abcdefgh.js',sha256:sha(body),bytes:Buffer.byteLength(body),type:'text/javascript',preload:false},metadata={id:'a'.repeat(64),files:[file]},template=await readFile('scripts/office-shell-worker-template.js','utf8');
 const context=vm.createContext({self:{location:{origin},addEventListener:(name:string,fn:Function)=>callbacks.set(name,fn)},crypto:webcrypto,URL,Response,Request,AbortController,AbortSignal,TextDecoder,Uint8Array,setTimeout,clearTimeout,console});
 const helpers=vm.runInContext(template.replace('__OFFICE_SHELL_BUILD__',JSON.stringify(metadata))+'\n;({fileFor,verified,callbacks:undefined});',context);return {callbacks,helpers,file,context};
}
function network(text:string,type='text/javascript',extra:{url?:string;redirected?:boolean;responseType?:string}={}){const r=new Response(text,{headers:{'Content-Type':type,'Set-Cookie':'AUTH_PRIVATE_CANARY'}});Object.defineProperties(r,{url:{value:extra.url??origin+'/assets/main-abcdefgh.js'},redirected:{value:extra.redirected??false},type:{value:extra.responseType??'basic'}});return r;}
test('offline cache allowlist excludes APIs, SSE, HTML, query strings and external origins',async()=>{
 const {helpers}=await worker();assert(helpers.fileFor(origin+'/assets/main-abcdefgh.js'));for(const path of ['/api/snapshot','/api/events','/api/execution','/api/history','/index.html','/auth','/assets/main-abcdefgh.js?token=PRIVATE'])assert.equal(helpers.fileFor(origin+path),undefined);assert.equal(helpers.fileFor('https://external.invalid/assets/main-abcdefgh.js'),undefined);
});
test('static cache accepts only exact bytes/build and strips authentication headers and URLs',async()=>{
 const {helpers,file}=await worker(),copy=await helpers.verified(network(body),file);assert.equal(await copy.clone().text(),body);assert.equal(copy.headers.get('Set-Cookie'),null);assert.equal(copy.url,'');assert.equal(copy.headers.get('X-Office-Shell-Build'),'a'.repeat(64));assert.equal(await (await helpers.verified(copy,file,false)).text(),body);
 for(const r of [network(body+'old'),network(body,'text/html'),network(body,'text/javascript',{redirected:true}),network(body,'text/javascript',{url:'https://external.invalid/assets/main-abcdefgh.js'}),network(body,'text/javascript',{responseType:'opaque'}),network('previous bundle body')])await assert.rejects(helpers.verified(r,file));
 const previous=new Response(body,{headers:{'Content-Type':'text/javascript','X-Office-Shell-Build':'b'.repeat(64)}});await assert.rejects(helpers.verified(previous,file,false));
});
test('worker never intercepts API, foreign or non-GET requests and never returns offline HTML for a denied navigation',async()=>{
 const {callbacks,context}=await worker();const fetch=callbacks.get('fetch')!;let intercepted=false;
 for(const request of [new Request(origin+'/api/snapshot'),new Request(origin+'/api/events'),new Request(origin+'/api/execution',{method:'POST'}),new Request('https://external.invalid/assets/main-abcdefgh.js')]){fetch({request,respondWith(){intercepted=true;}});assert.equal(intercepted,false);}
 context.fetch=async()=>new Response('denied',{status:403});let response:Promise<Response>|undefined;fetch({request:{url:origin+'/',method:'GET',mode:'navigate'},respondWith(p:Promise<Response>){response=p;}});assert.equal((await response)!.status,403);
});
test('build identity includes worker policy and exact assets; only fixed offline notice/icons preload',()=>{
 const bundle={a:{type:'chunk',fileName:'assets/main-abcdefgh.js',code:body},b:{type:'asset',fileName:'private.html',source:'AUTH_PRIVATE_CANARY'},c:{type:'asset',fileName:'assets/style-abcdefgh.css',source:'body{}'}},first=officeShellAssets(bundle,process.cwd()),again=officeShellAssets(bundle,process.cwd()),changed=officeShellAssets({...bundle,a:{...bundle.a,code:body+'next'}},process.cwd());assert.equal(first.meta.id,again.meta.id);assert.notEqual(first.meta.id,changed.meta.id);assert(!JSON.stringify(first.meta).includes('AUTH_PRIVATE_CANARY'));assert(first.meta.files.every(f=>f.bytes<=1024*1024));assert.deepEqual(first.meta.files.filter(f=>f.preload).map(f=>f.path),['/offline.html','/office-icon-192.png','/office-icon-512.png']);assert(!first.worker.includes('__OFFICE_SHELL_BUILD__'));
});
test('actual Vite late bundle rewriting is hashed after mutation and post-write mutation rejects the build',async t=>{
 const root=await mkdtemp(path.join(tmpdir(),'office-shell-order-'));t.after(async()=>{assert(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep));await rm(root,{recursive:true,force:true});});await mkdir(path.join(root,'public'));
 for(const name of ['offline.html','office-icon-192.png','office-icon-512.png'])await copyFile(path.resolve('public',name),path.join(root,'public',name));
 await writeFile(path.join(root,'index.html'),'<meta name="office-build-id" content="__OFFICE_BUILD_ID__"><script type="module" src="/main.js"></script>');await writeFile(path.join(root,'main.js'),'console.log("synthetic shell order fixture")');
 const mutate:Plugin={name:'synthetic-late-default-order',generateBundle(_opts,bundle){for(const item of Object.values(bundle))if(item.type==='chunk')item.code+='\n/* synthetic final preload rewrite */';}};
 const config={root,configFile:false as const,logLevel:'silent' as const,build:{outDir:'dist'},plugins:[officeShellPlugin(),mutate]};await build(config);
 const meta=JSON.parse(await read(path.join(root,'dist/office-shell-build.json'),'utf8')),file=meta.files.find((f:{preload:boolean;type:string})=>!f.preload&&f.type==='text/javascript'),bytes=await read(path.join(root,'dist',file.path.slice(1)));assert(bytes.toString().includes('synthetic final preload rewrite'));assert.equal(sha(bytes.toString()),file.sha256);
 const corrupt:Plugin={name:'synthetic-post-write-default-order',async writeBundle(){await writeFile(path.join(root,'dist',file.path.slice(1)),Buffer.from('different physical bytes'));}};
 await assert.rejects(build({...config,plugins:[officeShellPlugin(),mutate,corrupt]}),/office shell final/);
});
