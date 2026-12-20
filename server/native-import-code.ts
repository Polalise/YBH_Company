import {lstat,readFile,realpath,open} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {isBuiltin} from 'node:module';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {nativeLocalDirectory,readNativeLocalFile} from './native-local-file.ts';
import ts from 'typescript';

const MAX_FILES=128,MAX_FILE=2*1024*1024,MAX_TOTAL=8*1024*1024;
const fail=()=>{throw Error('Public import closure unavailable');};
const sha=(bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex');
const execute=promisify(execFile),publicFolders=new Set(['scripts','server','shared','src']);
/** Same read-only Git environment as visual source capture; never inherit alternate repo/index or config injection. */
export const nativeGitEnvironment=()=>({...Object.fromEntries(Object.entries(process.env).filter(([key])=>!key.toUpperCase().startsWith('GIT_'))),GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:process.platform==='win32'?'NUL':'/dev/null',GIT_NO_LAZY_FETCH:'1',GIT_TERMINAL_PROMPT:'0',GIT_OPTIONAL_LOCKS:'0'});
export class PublicImportBoundaryError extends Error {constructor(){super('Public tracked code path refused before reading code bytes');}}
const privateSegment=(name:string)=>name.startsWith('.')||/^(?:node_modules|output|state|fixtures?|local|cache)$/i.test(name)||/(?:^|[._-])(?:private|secrets?|credentials?|tokens?|attachments?)(?:[._-]|$)/i.test(name);
/** Static local module closure, including import types and literal/const-string dynamic imports.
 * Unresolved dynamic imports fail closed rather than silently producing a partial code hash.
 * Only repository code is archived; provider input paths are never accepted by this collector. */
export async function nativeImportCode(root:string){
 await nativeLocalDirectory(root);const base=await realpath(root),files=new Map<string,Buffer>(),edges:{from:string;specifier:string;to:string}[]=[],builtins=new Set<string>(),packages=new Set<string>(['tsx']),tracked=new Map<string,{mode:string;blob:string}>();let total=0;
 let listing:string;try{listing=(await execute('git',['--no-replace-objects','-c','core.fsmonitor=false','-c','protocol.allow=never','-C',base,'ls-files','--cached','--stage','-z','--'],{env:nativeGitEnvironment(),timeout:3000,maxBuffer:4*1024*1024,windowsHide:true})).stdout;}catch{return fail();}
 for(const row of listing.split('\0')){const match=/^(100644|100755) ([a-f0-9]{40,64}) 0\t(.+)$/.exec(row);if(match)tracked.set(match[3],{mode:match[1],blob:match[2]});}
 const relative=(file:string)=>{const value=path.relative(base,file).replace(/\\/g,'/'),parts=value.split('/'),special=value==='package.json'||value==='yarn.lock';if(value==='..'||value.startsWith('../')||path.isAbsolute(value)||!tracked.has(value)||!special&&(!publicFolders.has(parts[0])||parts.some(privateSegment)))throw new PublicImportBoundaryError();return value;};
 const bounded=async(file:string)=>{const logical=path.resolve(file);relative(logical);const bytes=await readNativeLocalFile(logical,MAX_FILE),physical=await realpath(logical);relative(physical);return {physical,bytes};};
 const visit=async(file:string):Promise<void>=>{
  if(!/\.(?:[cm]?ts|[cm]?js)$/.test(file))return fail();
  const {physical,bytes}=await bounded(file),name=relative(physical);if(files.has(name))return;if(!/\.(?:[cm]?ts|[cm]?js)$/.test(name)||files.size>=MAX_FILES||(total+=bytes.length)>MAX_TOTAL)return fail();files.set(name,bytes);
  const tree=ts.createSourceFile(name,bytes.toString('utf8'),ts.ScriptTarget.Latest,true),constants=new Map<string,string|undefined>(),imports=new Set<string>();
  const literal=(value:ts.Expression|undefined):string|undefined=>value&&(ts.isStringLiteralLike(value)?value.text:ts.isIdentifier(value)?constants.get(value.text):ts.isParenthesizedExpression(value)?literal(value.expression):ts.isBinaryExpression(value)&&value.operatorToken.kind===ts.SyntaxKind.PlusToken&&literal(value.left)!==undefined&&literal(value.right)!==undefined?literal(value.left)!+literal(value.right)!:undefined);
  const declarations=(node:ts.Node)=>{if(ts.isVariableDeclarationList(node)&&(node.flags&ts.NodeFlags.Const))for(const decl of node.declarations)if(ts.isIdentifier(decl.name)){const value=literal(decl.initializer);constants.set(decl.name.text,constants.has(decl.name.text)?undefined:value);}ts.forEachChild(node,declarations);};declarations(tree);
  const scan=(node:ts.Node)=>{
   if((ts.isImportDeclaration(node)||ts.isExportDeclaration(node))&&node.moduleSpecifier){if(!ts.isStringLiteralLike(node.moduleSpecifier))return fail();imports.add(node.moduleSpecifier.text);}
   if(ts.isImportEqualsDeclaration(node)&&ts.isExternalModuleReference(node.moduleReference)){const value=node.moduleReference.expression;if(!value||!ts.isStringLiteralLike(value))return fail();imports.add(value.text);}
   if(ts.isImportTypeNode(node)){if(!ts.isLiteralTypeNode(node.argument)||!ts.isStringLiteralLike(node.argument.literal))return fail();imports.add(node.argument.literal.text);}
   if(ts.isCallExpression(node)&&(node.expression.kind===ts.SyntaxKind.ImportKeyword||ts.isIdentifier(node.expression)&&node.expression.text==='require')){const value=literal(node.arguments[0]);if(value===undefined)return fail();imports.add(value);}
   ts.forEachChild(node,scan);
  };scan(tree);
  for(const specifier of [...imports].sort()){
   if(isBuiltin(specifier)){builtins.add(specifier.startsWith('node:')?specifier:'node:'+specifier);continue;}
   if(!specifier.startsWith('.')){if(!/^(@[a-zA-Z0-9_-]+\/)?[a-zA-Z0-9_-]+(?:\/[-a-zA-Z0-9_./]+)?$/.test(specifier))return fail();packages.add(specifier.startsWith('@')?specifier.split('/').slice(0,2).join('/'):specifier.split('/')[0]);continue;}
   if(specifier.split(/[\\/]/).some(part=>part!=='.'&&part!=='..'&&privateSegment(part)))throw new PublicImportBoundaryError();const target=path.resolve(path.dirname(physical),specifier);relative(target);edges.push({from:name,specifier,to:relative(target)});await visit(target);
  }
  const declaration=physical.replace(/\.mjs$/,'.d.mts').replace(/\.cjs$/,'.d.cts').replace(/(?<!\.d)\.js$/,'.d.ts');if(declaration!==physical){let exists=false;try{await lstat(declaration);exists=true;}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;}if(exists){edges.push({from:name,specifier:'local-declaration-companion',to:relative(await realpath(declaration))});await visit(declaration);}}
 };
 await visit(path.join(base,'scripts/import-native-history.ts'));
 for(const name of ['package.json','yarn.lock']){const {physical,bytes}=await bounded(path.join(base,name)),key=relative(physical);if(!files.has(key)){if(files.size>=MAX_FILES||(total+=bytes.length)>MAX_TOTAL)return fail();files.set(key,bytes);}}
 const external=[];
 for(const name of [...packages].sort()){
  const entry=await realpath(fileURLToPath(import.meta.resolve(name)));let folder=path.dirname(entry),manifestBytes:Buffer|undefined,manifest:any;
  for(let i=0;i<8;i++){try{const bytes=await readFile(path.join(folder,'package.json'));if(bytes.length<=1024*1024){const value=JSON.parse(bytes.toString('utf8'));if(value.name===name){manifestBytes=bytes;manifest=value;break;}}}catch{}const parent=path.dirname(folder);if(parent===folder)break;folder=parent;}
  if(!manifestBytes||typeof manifest.version!=='string'||manifest.version.length>100)return fail();const fd=await open(entry,'r'),digest=createHash('sha256');let size=0;try{const buffer=Buffer.alloc(65536);for(;;){const {bytesRead}=await fd.read(buffer,0,buffer.length,null);if(!bytesRead)break;if((size+=bytesRead)>64*1024*1024)return fail();digest.update(buffer.subarray(0,bytesRead));}}finally{await fd.close();}
  external.push({name,version:manifest.version,manifestSha256:sha(manifestBytes),entry:path.relative(folder,entry).replace(/\\/g,'/'),entrySha256:digest.digest('hex'),entryBytes:size,resolution:'current-import-condition' as const});
 }
 return {files:[...files].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([name,bytes])=>({path:name,bytes,indexMode:tracked.get(name)!.mode,indexBlobSha:tracked.get(name)!.blob})),edges,builtins:[...builtins].sort(),external,runtime:{node:process.version,platform:process.platform,arch:process.arch,v8:process.versions.v8,packageScope:'direct-bare-imports-and-tsx-loader-manifest-and-entry-only',localScope:'git-index-stage0-regular-public-folders-no-private-segments-no-aliases-working-tree-bytes',limits:{files:MAX_FILES,fileBytes:MAX_FILE,totalBytes:MAX_TOTAL}}};
}
