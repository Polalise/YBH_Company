import {execFileSync} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import {openSync,closeSync,fstatSync,lstatSync,readSync,realpathSync,writeFileSync,renameSync} from 'node:fs';
import path from 'node:path';
const hash=(bytes,algorithm='sha256')=>createHash(algorithm).update(bytes).digest('hex');
const roots=['src','shared','public','scripts','package.json','yarn.lock','vite.config.ts','tsconfig.json','index.html','demo.html','layout-editor.html','asset-lab.html','design-proof.html','mobile-proof.html','office-proposal.html'];
const gitEnvironment=()=>({...Object.fromEntries(Object.entries(process.env).filter(([key])=>!key.toUpperCase().startsWith('GIT_'))),GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:process.platform==='win32'?'NUL':'/dev/null',GIT_NO_LAZY_FETCH:'1',GIT_TERMINAL_PROMPT:'0',GIT_OPTIONAL_LOCKS:'0'});
const git=(root,args)=>execFileSync('git',['--no-replace-objects','-c','core.fsmonitor=false','-c','protocol.allow=never','-C',root,...args],{env:gitEnvironment(),windowsHide:true,timeout:10000,maxBuffer:8*1024*1024});
export function stableVisualFile(root,relative,max=32*1024*1024){
 if(typeof relative!=='string'||!relative||relative.length>1000||/[\p{Cc}\p{Cf}\\:]/u.test(relative)||relative.split('/').some(p=>!p||p==='.'||p==='..'||/^(?:\.git|\.codex-attachments|\.env(?:\..*)?)$/i.test(p)))throw Error('Invalid visual input path');
 const base=realpathSync(root);let file=base;
 for(const part of relative.split('/')){file=path.join(file,part);if(lstatSync(file).isSymbolicLink())throw Error('Linked visual inputs are not accepted');}
 if(realpathSync(file)!==file)throw Error('Aliased visual input');
 const fd=openSync(file,'r');try{
  const before=fstatSync(fd);if(!before.isFile()||!Number.isSafeInteger(before.size)||before.size>max)throw Error('Visual input size exceeded');
  const bytes=Buffer.alloc(before.size+1);let offset=0;while(offset<bytes.length){const n=readSync(fd,bytes,offset,bytes.length-offset,offset);if(!n)break;offset+=n;}
  const after=fstatSync(fd),current=lstatSync(file);if(offset!==before.size||['size','dev','ino','mtimeMs','ctimeMs'].some(k=>after[k]!==before[k]||current[k]!==before[k])||current.isSymbolicLink())throw Error('Visual input changed');return bytes.subarray(0,offset);
 }finally{closeSync(fd);}
}
export function visualSourceFingerprint(root){
 try{
  // Git2.38 does not reliably honor NO_LAZY_FETCH; reject promisor repositories first.
  try{if(git(root,['config','--get-regexp','^(extensions[.]partialclone|remote[.].*[.]promisor)$']).length)throw Error('Partial repository unsupported');}catch(e){if(e.status!==1)throw e;}
  const sourceCommit=git(root,['rev-parse','--verify','HEAD^{commit}']).toString('utf8').trim();if(!/^[a-f0-9]{40}$/.test(sourceCommit))throw Error('Unsupported source identity');
  const rows=git(root,['ls-tree','-r','-z','HEAD','--',...roots]).toString('utf8').split('\0').filter(Boolean),inputs=[],fixtures=[];let total=0,sourceClean=true;
  if(rows.length>20000)throw Error('Visual source file bound exceeded');
  const headEntries=new Set(rows.map(row=>row.replace(' blob ',' ').replace(/\t/,' 0\t'))),index=git(root,['ls-files','--stage','-z','--',...roots]).toString('utf8').split('\0').filter(Boolean);
  if(index.length!==headEntries.size||index.some(row=>!headEntries.has(row)))sourceClean=false;
  for(const row of rows){const match=/^(100644|100755) blob ([a-f0-9]{40})\t(.+)$/.exec(row);if(!match)throw Error('Unsupported source file');const bytes=stableVisualFile(root,match[3]);total+=bytes.length;if(total>512*1024*1024)throw Error('Visual source byte bound exceeded');
   const blob=value=>hash(Buffer.concat([Buffer.from(`blob ${value.length}\0`),value]),'sha1');let gitMatch=blob(bytes)===match[2];
   if(!gitMatch&&(match[3]==='yarn.lock'||/\.(?:[cm]?tsx?|[cm]?js|json|css|html|svg|ps1|py|cmd|sh|ya?ml|txt|md|webmanifest)$/.test(match[3]))&&!bytes.includes(0)){const text=bytes.toString('utf8');if(Buffer.from(text).equals(bytes))gitMatch=blob(Buffer.from(text.replace(/\r\n/g,'\n')))===match[2];}
   sourceClean&&=gitMatch;inputs.push([match[3],hash(bytes)]);if(['src/demo/model.ts','src/office/room-designs.json'].includes(match[3]))fixtures.push([match[3],hash(Buffer.from(bytes.toString('utf8').replace(/\r\n/g,'\n')))]);
  }
  if(git(root,['ls-files','--others','--exclude-standard','-z','--',...roots]).length)sourceClean=false;
  return {sourceCommit,sourceClean,inputDigest:hash(JSON.stringify(inputs)),fixtureDigest:hash(JSON.stringify(fixtures)),inputCount:inputs.length,inputBytes:total};
 }catch{return {sourceCommit:'unknown',sourceClean:false,inputDigest:null,fixtureDigest:null,inputCount:0,inputBytes:0};}
}
/** Build trace is integrity metadata; it is not a signed provenance or rights assertion. */
export function visualBuildPlugin(){let before,root;return {name:'visual-build-source',apply:'build',buildStart(){root=realpathSync(process.cwd());before=visualSourceFingerprint(root);},writeBundle:{order:'post',handler(options,bundle){
 const directory=path.resolve(options.dir||'dist');if(directory!==path.join(root,'dist')||realpathSync(directory)!==directory)throw Error('Visual trace requires the project dist directory');
 const after=visualSourceFingerprint(root),files=[];
 for(const item of Object.values(bundle))if(/\.(?:js|css)$/.test(item.fileName)){const bytes=stableVisualFile(directory,item.fileName);files.push({path:item.fileName,sha256:hash(bytes),bytes:bytes.length});}
 files.sort((a,b)=>a.path.localeCompare(b.path));const metadata={schema:'ybh-visual-build/v1',...before,sourceClean:before.sourceClean&&after.sourceClean&&before.sourceCommit===after.sourceCommit&&before.inputDigest===after.inputDigest,node:process.version,platform:process.platform,arch:process.arch,bundleVerification:'final-files',files};
 const temporary=path.join(directory,'.visual-build-'+randomUUID()+'.json');writeFileSync(temporary,JSON.stringify(metadata,null,2)+'\n',{flag:'wx'});renameSync(temporary,path.join(directory,'visual-build.json'));
 }}};}
