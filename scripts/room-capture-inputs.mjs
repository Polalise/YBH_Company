import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {mkdirSync,lstatSync,realpathSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {stableVisualFile} from './visual-build-source.mjs';
import {assetRelativePath} from './asset-stage.mjs';
export const ROOM_INPUT_LIMITS=Object.freeze({files:256,archives:32,fileBytes:8*1024*1024,rawBundleBytes:8*1024*1024,rawBytes:64*1024*1024,serializedBundleBytes:12*1024*1024,serializedBytes:96*1024*1024,compressedFileBytes:16*1024*1024,compressedBytes:64*1024*1024});
const hash=bytes=>createHash('sha256').update(bytes).digest('hex'),requireValue=value=>{if(!value)throw Error('Room input bundle refused');};
const roles=new Set(['source','project','snapshot','catalog','deployment','declared-source','prompt-reference','legacy-image','review-template']);
export function roomLogicalPath(value){requireValue(typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9_./@-]{0,399}$/.test(value)&&!value.split('/').some(part=>!part||part==='.'||part==='..'||/^(?:\.git|\.env(?:\..*)?|\.office)$/i.test(part))&&(/^(?:scripts|src|shared|server|public|assets)\//.test(value)||/^docs\/design\/room-studies(?:-v2)?\//.test(value)||['package.json','yarn.lock','tsconfig.json'].includes(value)));try{assetRelativePath(value);}catch{throw Error('Room input bundle refused');}return value;}
function selectedRoles(value){requireValue(Array.isArray(value)&&value.length>0&&value.length<=roles.size&&value.every(v=>roles.has(v))&&value.join('|')===[...new Set(value)].sort().join('|'));return value;}
function limits(overrides={}){const out={...ROOM_INPUT_LIMITS};for(const [key,value]of Object.entries(overrides)){requireValue(Object.hasOwn(out,key)&&Number.isSafeInteger(value)&&value>0&&value<=out[key]);out[key]=value;}return out;}
/** Strict in-memory validator only: it never extracts a logical path or writes files. */
export function decodeRoomInputBundles(archives,overrides={}){
 const max=limits(overrides),result=new Map(),seen=new Set();let compressed=0,serialized=0,raw=0;
 requireValue(Array.isArray(archives)&&archives.length>0&&archives.length<=max.archives);
 for(const bytes of archives){
  requireValue(Buffer.isBuffer(bytes)&&bytes.length>0&&bytes.length<=max.compressedFileBytes&&(compressed+=bytes.length)<=max.compressedBytes);
  const unpacked=gunzipSync(bytes,{maxOutputLength:max.serializedBundleBytes});requireValue((serialized+=unpacked.length)<=max.serializedBytes);
  const text=new TextDecoder('utf-8',{fatal:true}).decode(unpacked);requireValue(text.endsWith('\n'));let bundleRaw=0;
  for(const line of text.slice(0,-1).split('\n')){
   const row=JSON.parse(line);requireValue(row&&Object.keys(row).join('|')==='path|roles|bytes|sha256|base64'&&JSON.stringify(row)===line);
   roomLogicalPath(row.path);selectedRoles(row.roles);const key=row.path.toLowerCase();requireValue(!seen.has(key)&&seen.size<max.files);seen.add(key);
   requireValue(Number.isSafeInteger(row.bytes)&&row.bytes>=0&&row.bytes<=max.fileBytes&&typeof row.sha256==='string'&&/^[a-f0-9]{64}$/.test(row.sha256)&&typeof row.base64==='string'&&row.base64.length<=Math.ceil(max.fileBytes/3)*4);
   const decoded=Buffer.from(row.base64,'base64');requireValue(decoded.length===row.bytes&&decoded.toString('base64')===row.base64&&hash(decoded)===row.sha256&&(raw+=decoded.length)<=max.rawBytes&&(bundleRaw+=decoded.length)<=max.rawBundleBytes);
   result.set(row.path,{roles:row.roles,sha256:row.sha256,bytes:decoded});
  }
 }
 return {files:result,coverage:{selectedFiles:result.size,rawBytes:raw,serializedBytes:serialized,compressedBytes:compressed},limits:max};
}
function directory(root,relative){let current=root;for(const part of relative.split('/')){requireValue(/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(part));current=path.join(current,part);try{mkdirSync(current);}catch(error){if(error.code!=='EEXIST')throw error;}requireValue(lstatSync(current).isDirectory()&&!lstatSync(current).isSymbolicLink()&&realpathSync(current).startsWith(root+path.sep));}return current;}
/** Archive only explicitly selected repository files; preserve originals and past UUIDs. */
export function writeRoomInputBundles({root,sourceRoot,runId,files}){
 requireValue(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(runId)&&Array.isArray(files)&&files.length>0&&files.length<=ROOM_INPUT_LIMITS.files);
 root=realpathSync(root);sourceRoot=realpathSync(sourceRoot);directory(root,'output/room-capture-inputs');const prefix='output/room-capture-inputs/run-'+runId;mkdirSync(path.join(root,prefix));
 const archives=[],entries=[],seen=new Set();let lines=[],raw=0,serialized=0,totalRaw=0,totalSerialized=0,totalCompressed=0;
 const flush=()=>{if(!lines.length)return;const text=Buffer.from(lines.join('')),bytes=gzipSync(text),name='inputs-'+String(archives.length).padStart(3,'0')+'.ndjson.gz';requireValue(archives.length<ROOM_INPUT_LIMITS.archives&&bytes.length<=ROOM_INPUT_LIMITS.compressedFileBytes&&(totalCompressed+=bytes.length)<=ROOM_INPUT_LIMITS.compressedBytes);writeFileSync(path.join(root,prefix,name),bytes,{flag:'wx'});archives.push({name,bytes,sha256:hash(bytes),serializedBytes:text.length,rawBytes:raw});lines=[];raw=0;serialized=0;};
 for(const item of files){
  const logical=roomLogicalPath(item.path),selected=selectedRoles(item.roles),key=logical.toLowerCase();requireValue(!seen.has(key));seen.add(key);
  const bytes=stableVisualFile(sourceRoot,logical,ROOM_INPUT_LIMITS.fileBytes),sha256=hash(bytes),line=JSON.stringify({path:logical,roles:selected,bytes:bytes.length,sha256,base64:bytes.toString('base64')})+'\n',lineBytes=Buffer.byteLength(line);
  requireValue(lineBytes<=ROOM_INPUT_LIMITS.serializedBundleBytes&&(totalRaw+=bytes.length)<=ROOM_INPUT_LIMITS.rawBytes&&(totalSerialized+=lineBytes)<=ROOM_INPUT_LIMITS.serializedBytes);
  if(lines.length&&(raw+bytes.length>ROOM_INPUT_LIMITS.rawBundleBytes||serialized+lineBytes>ROOM_INPUT_LIMITS.serializedBundleBytes))flush();
  entries.push({path:logical,roles:selected,bytes:bytes.length,sha256,bundle:'inputs-'+String(archives.length).padStart(3,'0')+'.ndjson.gz'});lines.push(line);raw+=bytes.length;serialized+=lineBytes;
 }
 flush();const decoded=decodeRoomInputBundles(archives.map(a=>{const bytes=stableVisualFile(root,prefix+'/'+a.name,ROOM_INPUT_LIMITS.compressedFileBytes);requireValue(hash(bytes)===a.sha256);return bytes;}));requireValue(decoded.coverage.selectedFiles===entries.length&&entries.every(e=>decoded.files.get(e.path)?.sha256===e.sha256&&hash(stableVisualFile(sourceRoot,e.path,ROOM_INPUT_LIMITS.fileBytes))===e.sha256));
 const index={schema:'ybh-room-selected-inputs/v1',runId,entries,archives:archives.map(({name,bytes,sha256,serializedBytes,rawBytes})=>({name,bytes:bytes.length,sha256,serializedBytes,rawBytes})),coverage:decoded.coverage,limits:ROOM_INPUT_LIMITS,assurance:'selected-files-only; not complete repository or dependency archive; no extraction writes'};
 writeFileSync(path.join(root,prefix,'selection.json'),JSON.stringify(index,null,2)+'\n',{flag:'wx'});
 return {inputs:[prefix+'/selection.json',...archives.map(a=>prefix+'/'+a.name)],files:decoded.files,index,prefix};
}
