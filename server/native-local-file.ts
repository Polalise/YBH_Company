import {lstat,open,realpath} from 'node:fs/promises';
import path from 'node:path';
import type {BigIntStats} from 'node:fs';
export class NativeLocalPathError extends Error {constructor(){super('선택한 로컬 파일의 경로·별칭·regular FD 경계를 확인하지 못했습니다.');}}
const fail=()=>{throw new NativeLocalPathError();};
const driveAbsolute=/^[a-z]:[\\/]/i;
/** Pure lexical gate: never touch a UNC/device/ADS/protected path to test whether it exists. */
export function assertNativeLocalSyntax(value:unknown):asserts value is string{
 if(typeof value!=='string'||!value.length||value.length>4096||value.trim()!==value||/[\p{Cc}\p{Cf}]/u.test(value)||/^\\|^\/[\\/]/.test(value))return fail();
 const drive=driveAbsolute.test(value);if(value.includes(':')&&(!drive||value.slice(2).includes(':')))return fail();
 const parts=value.split(/[\\/]/).filter(Boolean);if(parts.some(p=>/^(?:con|prn|aux|nul|clock\$|conin\$|conout\$|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(p)||/[. ]$/.test(p)||/^(?:\.git|\.office|\.codex-attachments|\.private|private|secrets?|credentials?|tokens?|\.env(?:\..*)?|auth\.json|credentials\.json|private-work\.json)$/i.test(p)||/\.(?:pem|pfx|p12|key)$/i.test(p)))return fail();
 if(!drive&&/^\/(?:dev|proc|sys)(?:\/|$)/.test(value))return fail();
}
export function assertNativeLocalAbsolute(value:unknown):asserts value is string{
 assertNativeLocalSyntax(value);
 if(process.platform==='win32' ? !driveAbsolute.test(value) : !path.isAbsolute(value))return fail();
}
async function walk(value:string,directory:boolean,missing=false){
 assertNativeLocalAbsolute(value);const resolved=path.resolve(value),root=path.parse(resolved).root,parts=resolved.slice(root.length).split(path.sep).filter(Boolean);if(parts.length>64)return fail();let current=root;
 for(const [i,part]of parts.entries()){current=path.join(current,part);let stat;try{stat=await lstat(current,{bigint:true});}catch(error){if(missing&&(error as NodeJS.ErrnoException).code==='ENOENT')return resolved;throw error;}
  if(stat.isSymbolicLink()||(i<parts.length-1||directory)&&!stat.isDirectory()||i===parts.length-1&&!directory&&!stat.isFile())return fail();
 }
 return resolved;
}
export async function nativeLocalDirectory(value:string,allowMissing=false){const checked=await walk(value,true,allowMissing);return checked;}
export function sameNativeStat(a:BigIntStats,b:BigIntStats){return a.dev===b.dev&&a.ino===b.ino&&a.birthtimeNs===b.birthtimeNs&&a.size===b.size&&a.mtimeNs===b.mtimeNs&&a.ctimeNs===b.ctimeNs;}
/** Open only after every ancestor lstat; validate the same FD before reading any bytes. */
export async function openNativeLocalFile(value:string,maxBytes:number,minBytes=0){
 const checked=await walk(value,false),before=await lstat(checked,{bigint:true});if(!before.isFile()||before.isSymbolicLink()||before.size<BigInt(minBytes)||before.size>BigInt(maxBytes))return fail();
 const file=await open(checked,'r');try{const stat=await file.stat({bigint:true});if(!stat.isFile()||!sameNativeStat(before,stat))return fail();const physical=await realpath(checked);if(path.relative(checked,physical)!=='')return fail();return {file,stat,physical};}catch(error){await file.close();throw error;}
}
export async function readNativeLocalFile(value:string,maxBytes:number){
 const selected=await openNativeLocalFile(value,maxBytes);try{const chunks:Buffer[]=[];let count=0;for(;;){const bytes=Buffer.alloc(65536),read=await selected.file.read(bytes,0,bytes.length,null);if(!read.bytesRead)break;if((count+=read.bytesRead)>maxBytes)return fail();chunks.push(bytes.subarray(0,read.bytesRead));}const after=await selected.file.stat({bigint:true});if(!sameNativeStat(selected.stat,after)||count!==Number(selected.stat.size))return fail();return Buffer.concat(chunks,count);}finally{await selected.file.close();}
}
