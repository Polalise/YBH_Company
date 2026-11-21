import {isUtf8} from 'node:buffer';
import {lstat,readdir,open,unlink} from 'node:fs/promises';
import path from 'node:path';
import type {Observation,Session,HookObserverState} from '../shared/contracts.ts';
import {hookEnvelope} from '../scripts/office-hook.mjs';
import {supportedHookWire,emptyHookAdapterState,hookAdapterReceipt} from '../shared/input-adapters.mjs';
export const HOOK_PACKET_LIMIT=8192,HOOK_BATCH_LIMIT=100,HOOK_TTL=86400000;
const HOOK_FAILURE='Hooks 수신함 확인 실패 · 기존 JSONL 관찰은 계속됩니다.';
type Packet=import('../scripts/office-hook.mjs').HookEnvelope;
export type HookState=HookObserverState;
const canonical=(p:string)=>process.platform==='win32'?path.resolve(p).toLowerCase():path.resolve(p);
export class HookInbox{
 state:HookState={status:'disabled',accepted:0,rejected:0,pending:0,inputAdapter:emptyHookAdapterState()};
 constructor(private inbox:string|undefined,private now=Date.now){}
 async poll(resolve:(packet:Packet)=>Session|undefined,append:(event:Observation,session:Session)=>void){
  if(!this.inbox)return;this.state={...this.state,status:'watching',pending:0,error:undefined,lastPollAt:new Date(this.now()).toISOString()};
  try{
   if(!path.isAbsolute(this.inbox))throw Error();const root=await lstat(this.inbox).catch(e=>{if(e.code==='ENOENT')return;throw e;});if(!root)return;
   if(!root.isDirectory()||root.isSymbolicLink())throw Error();
   const names=(await readdir(this.inbox)).filter(n=>/^[a-f0-9-]{36}\.json$/.test(n)).sort();this.state.pending=names.length;
   // Rotate pending unknown sessions so they cannot starve later packets.
   const start=this.offset%Math.max(names.length,1),batch=[...names.slice(start),...names.slice(0,start)].slice(0,HOOK_BATCH_LIMIT);this.offset+=batch.length;
   for(const name of batch){const file=path.join(this.inbox,name);let packet:Packet|undefined;
    try{const stat=await lstat(file);if(stat.isSymbolicLink()||!stat.isFile()||stat.size>HOOK_PACKET_LIMIT)throw Error();const handle=await open(file,'r');try{const buffer=Buffer.alloc(HOOK_PACKET_LIMIT+1),{bytesRead}=await handle.read(buffer,0,buffer.length,0);if(bytesRead>HOOK_PACKET_LIMIT)throw Error();const bytes=buffer.subarray(0,bytesRead);if(!isUtf8(bytes))throw Error();const input=JSON.parse(bytes.toString('utf8'));
      const validated=hookEnvelope({session_id:input.sessionId,hook_event_name:input.event,cwd:input.cwd,transcript_path:input.transcript,tool_name:input.tool,tool_use_id:input.toolId},input.provider);
      if(!validated||!supportedHookWire(input)||input.id!==name.slice(0,-5)||typeof input.receivedAt!=='string'||!Number.isFinite(Date.parse(input.receivedAt))||Math.abs(this.now()-Date.parse(input.receivedAt))>HOOK_TTL){this.state.inputAdapter=hookAdapterReceipt(this.state.inputAdapter,'unknown');throw Error();}
      this.state.inputAdapter=hookAdapterReceipt(this.state.inputAdapter,input.version);
      // Rebuild a whitelist rather than trusting extra keys in a queue file.
      packet={version:input.version,...(input.version===2?{adapter:validated.adapter}:{}),id:input.id,provider:validated.provider,sessionId:validated.sessionId,event:validated.event,cwd:validated.cwd,transcript:validated.transcript,receivedAt:new Date(input.receivedAt).toISOString(),tool:validated.tool,toolId:validated.toolId};
     }finally{await handle.close();}
    }catch(error){
      // A filesystem error is not evidence of a malformed packet. Keep it for the next poll.
      if(error&&typeof error==='object'&&typeof (error as NodeJS.ErrnoException).code==='string'){this.state.status='error';this.state.error=HOOK_FAILURE;continue;}
      this.state.rejected++;
      // Rejection does not ACK the file: retain pending on unlink failure and keep the batch moving.
      try{await unlink(file);this.state.pending--;}catch{this.state.status='error';this.state.error=HOOK_FAILURE;}continue;
    }
    const session=resolve(packet);if(!session)continue;
    const event:Observation={key:`hook:${packet.id}`,sessionId:session.id,projectId:session.projectId,occurredAt:packet.receivedAt,observedAt:new Date(this.now()).toISOString(),kind:packet.event==='PermissionRequest'?'permission.requested':'session.ended',activity:'neutral',summary:packet.event==='PermissionRequest'?'권한 요청 hook 관측 · 승인·실행 여부 미확인':'세션 종료 hook 관측 · 업무 완료와 별도',tool:packet.tool,toolId:packet.toolId,evidence:{source:'hook',file:name,lineOffset:0,historical:this.now()-Date.parse(packet.receivedAt)>60000}};
    // A failed DB write leaves the same packet/key in place for a later poll.
    append(event,session);
    try{await unlink(file);this.state.accepted++;this.state.pending--;}catch{this.state.status='error';this.state.error=HOOK_FAILURE;}
   }
  }catch{this.state.status='error';this.state.error=HOOK_FAILURE;}
 }
 private offset=0;
 static matches(packet:Packet,session:Session,source:string){return packet.provider===(session.provider||'codex')&&canonical(packet.cwd)===canonical(session.checkout)&&canonical(packet.transcript)===canonical(source)&&packet.sessionId===(session.provider==='claude'?session.id.split(':')[1]:session.id);}
}
