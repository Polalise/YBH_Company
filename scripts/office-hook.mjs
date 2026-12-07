import {isUtf8} from 'node:buffer';
// Keep the callback standalone: missing companion modules must not break a runtime hook.
// Version fixtures pin this descriptor to shared/input-adapters.mjs.
const HOOK_WIRE_VERSION=2;
const hookAdapter=provider=>({id:'devspace-command-hook',version:'2.0.0',inputProfile:provider+'-command-fields/v1'});
// Optional command hook: stdin is transient; only an allowlisted envelope reaches disk.
// Never emit decisions, stdout, stderr, or a nonzero exit code to the agent runtime.
import {mkdir,lstat,readdir,writeFile,rename,unlink} from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
export const HOOK_INPUT_LIMIT=1024*1024,HOOK_QUEUE_LIMIT=2000;
const identifier=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,200}$/.test(v);
export function hookEnvelope(raw,provider,now=new Date()){
 if(!['claude','codex'].includes(provider)||!raw||typeof raw!=='object'||Array.isArray(raw)||!identifier(raw.session_id))return;
 if(!['SessionEnd','PermissionRequest'].includes(raw.hook_event_name))return;
 // Codex subagent hooks can identify their parent session; only main-thread SessionEnd is supported.
 if(provider==='codex'&&raw.hook_event_name!=='SessionEnd')return;
 if(typeof raw.cwd!=='string'||!path.isAbsolute(raw.cwd)||raw.cwd.length>2000||typeof raw.transcript_path!=='string'||!path.isAbsolute(raw.transcript_path)||raw.transcript_path.length>2000)return;
 const tool=typeof raw.tool_name==='string'&&/^[a-zA-Z0-9_./:-]{1,100}$/.test(raw.tool_name)?raw.tool_name:undefined;
 if(raw.hook_event_name==='PermissionRequest'&&!tool)return;
 return {version:HOOK_WIRE_VERSION,adapter:hookAdapter(provider),id:randomUUID(),provider,sessionId:raw.session_id,event:raw.hook_event_name,cwd:path.resolve(raw.cwd),transcript:path.resolve(raw.transcript_path),receivedAt:now.toISOString(),...(tool?{tool}:{}),...(identifier(raw.tool_use_id)?{toolId:raw.tool_use_id}:{} )};
}
export async function enqueueHook(inbox,envelope){
 if(!envelope||typeof inbox!=='string'||!path.isAbsolute(inbox))return false;
 await mkdir(inbox,{recursive:true,mode:0o700});const stat=await lstat(inbox);if(!stat.isDirectory()||stat.isSymbolicLink())return false;
 if((await readdir(inbox)).length>=HOOK_QUEUE_LIMIT)return false;
 const file=path.join(inbox,envelope.id+'.json'),temp=path.join(inbox,envelope.id+'.tmp');
 try{await writeFile(temp,JSON.stringify(envelope)+'\n',{flag:'wx',mode:0o600});await rename(temp,file);return true;}finally{await unlink(temp).catch(()=>{});}
}
async function main(){
 const deadline=setTimeout(()=>process.exit(0),750);let size=0,chunks=[];
 try{const args=process.argv.slice(2),provider=args[args.indexOf('--provider')+1],inbox=args[args.indexOf('--inbox')+1],wireIndex=args.indexOf('--wire-version'),wireVersion=wireIndex<0?1:Number(args[wireIndex+1]);if(![1,2].includes(wireVersion))return;
  for await(const chunk of process.stdin){size+=chunk.length;if(size>HOOK_INPUT_LIMIT)return;chunks.push(chunk);}
  const bytes=Buffer.concat(chunks);if(!isUtf8(bytes))return;let envelope=hookEnvelope(JSON.parse(bytes.toString('utf8')),provider);
  // Existing installed commands keep the v1 wire shape during mixed rollouts.
  if(envelope&&wireVersion===1){const {adapter,...legacy}=envelope;envelope={...legacy,version:1};}await enqueueHook(inbox,envelope);
 }catch{/* Observation must never change the original task's control flow. */}finally{clearTimeout(deadline);process.exit(0);}
}
// A single-file soak bundle gives this import the leaf's entry URL.
if(typeof __YBH_SOAK_LEAF_BUNDLE__==='undefined'&&process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))void main();
