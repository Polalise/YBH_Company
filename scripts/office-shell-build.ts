import {readFileSync,lstatSync} from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import type {Plugin} from 'vite';
const hash=(s:string|Uint8Array)=>createHash('sha256').update(s).digest('hex');
type File={path:string;sha256:string;bytes:number;type:string;preload:boolean};
type Output={fileName:string;type:string;code?:string;source?:string|Uint8Array};
export function officeShellAssets(bundle:Record<string,Output>,root:string){
 const template=readFileSync(new URL('./office-shell-worker-template.js',import.meta.url),'utf8'),files:File[]=[],all:{path:string;sha256:string}[]=[];
 for(const item of Object.values(bundle).sort((a,b)=>a.fileName.localeCompare(b.fileName))){if(!/^assets\/[a-zA-Z0-9_.-]+-[a-zA-Z0-9_-]{8,}\.(js|css)$/.test(item.fileName))continue;const bytes=Buffer.from(item.type==='chunk'?item.code||'':item.source||'');all.push({path:'/'+item.fileName,sha256:hash(bytes)});if(bytes.length<=1024*1024&&files.length<60)files.push({path:'/'+item.fileName,sha256:hash(bytes),bytes:bytes.length,type:item.fileName.endsWith('.css')?'text/css':'text/javascript',preload:false});}
 for(const name of ['offline.html','office-icon-192.png','office-icon-512.png']){const bytes=readFileSync(path.join(root,'public',name));if(bytes.length>1024*1024)throw Error('offline asset limit');files.push({path:'/'+name,sha256:hash(bytes),bytes:bytes.length,type:name.endsWith('.html')?'text/html':'image/png',preload:true});}
 const id=hash(template+JSON.stringify(all)+JSON.stringify(files)),meta={schema:'ybh-office-shell/v1',id,files,limits:{files:64,totalBytes:8*1024*1024,fileBytes:1024*1024}};
 return {meta,worker:template.replace('__OFFICE_SHELL_BUILD__',JSON.stringify(meta))};
}
export function verifyOfficeShellOutput(dir:string,generated:ReturnType<typeof officeShellAssets>){
 const {meta,worker}=generated;
 const read=(name:string,max:number,exact?:number)=>{const target=path.join(dir,name),entry=lstatSync(target);if(!entry.isFile()||entry.size>max||exact!==undefined&&entry.size!==exact)throw Error('office shell final file boundary: '+name);return readFileSync(target);};
 for(const file of meta.files){const bytes=read(file.path.slice(1),1024*1024,file.bytes);if(hash(bytes)!==file.sha256)throw Error('office shell final asset mismatch: '+file.path);}
 if(read('office-shell-worker.js',1024*1024).toString()!==worker||read('office-shell-build.json',65536).toString()!==JSON.stringify(meta))throw Error('office shell final metadata mismatch');
 const html=read('index.html',1024*1024).toString();if(!html.includes('content="'+meta.id+'"')||html.includes('__OFFICE_BUILD_ID__'))throw Error('office shell final HTML mismatch');
}
export function officeShellPlugin():Plugin {let root='',outDir='',generated:ReturnType<typeof officeShellAssets>|undefined;return {name:'office-shell-build',enforce:'post',configResolved(config){root=config.root;outDir=config.build.outDir;},generateBundle:{order:'post',handler(_options,bundle){
 // Vite rewrites dynamic-import preload dependencies in its generateBundle
 // hook. Hash only after that hook, then verify the bytes actually written.
 generated=officeShellAssets(bundle,root);const {meta,worker}=generated;for(const item of Object.values(bundle))if(item.type==='asset'&&item.fileName==='index.html')item.source=String(item.source).replace('__OFFICE_BUILD_ID__',meta.id);this.emitFile({type:'asset',fileName:'office-shell-build.json',source:JSON.stringify(meta)});this.emitFile({type:'asset',fileName:'office-shell-worker.js',source:worker});}},writeBundle:{order:'post',sequential:true,handler(options){if(!generated)throw Error('missing office shell metadata');verifyOfficeShellOutput(path.resolve(root,options.dir||outDir),generated);}}};}
