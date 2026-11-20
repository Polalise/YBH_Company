import type {ServerResponse} from 'node:http';
import {performance} from 'node:perf_hooks';

export const SSE_QUEUE_LIMIT=1024*1024,SSE_STALL_MS=5000,SSE_HEARTBEAT_MS=15000;
const CHUNK_UNITS=4096,FRAMING_RESERVE=1024;
const clients=new WeakMap<ServerResponse,SseClient>();
const delay=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
// One active frame and one latest unsent snapshot reference. Never queue encoded replay bodies.
export class SseClient{
 closed=false;private failure:Error|undefined;private initial:Iterator<string>|undefined;
 private current:string|undefined;private offset=0;private latest:string|(()=>string)|undefined;private ping=false;
 private writing=false;private blocked=false;private stall:ReturnType<typeof setTimeout>|undefined;
 private retry:ReturnType<typeof setTimeout>|undefined;private heartbeatTimer:ReturnType<typeof setInterval>|undefined;
 private sequence=0;private onClose:()=>void;
 private readonly drain=()=>{this.blocked=false;if(!this.writing)this.progress();};
 private readonly close=()=>this.stop();
 private readonly error=(error:Error)=>this.fail(error);
 constructor(private res:ServerResponse,onClose:()=>void=()=>{}){this.onClose=onClose;res.on('drain',this.drain);res.once('close',this.close);res.once('finish',this.close);res.once('error',this.error);}
 removal(onClose:()=>void){this.onClose=onClose;}
 start(initial:Iterator<string>){this.initial=initial;try{this.res.flushHeaders();this.heartbeatTimer=setInterval(()=>this.heartbeat(),SSE_HEARTBEAT_MS);this.heartbeatTimer.unref?.();this.pump();}catch(e){this.fail(e);}}
 snapshot(frame:string|(()=>string)){if(this.closed)return false;this.latest=frame;this.pump();return !this.closed;}
 heartbeat(){if(this.closed)return;this.ping=true;this.pump();}
 private arm(){if(!this.stall){this.stall=setTimeout(()=>this.fail(Error('SSE client stalled')),SSE_STALL_MS);this.stall.unref?.();}}
 private progress(){if(this.stall){clearTimeout(this.stall);this.stall=undefined;}this.pump();}
 private poll(){if(!this.retry){this.retry=setTimeout(()=>{this.retry=undefined;if(this.blocked&&!this.writing&&this.res.writableLength===0)this.blocked=false;this.pump();},10);this.retry.unref?.();}}
 private pump(){
  if(this.closed||this.writing)return;
  if(this.blocked){this.arm();this.poll();return;}
  try{
   if(this.res.destroyed||this.res.writableEnded){this.stop();return;}
   if(this.current===undefined){
    if(this.initial){const next=this.initial.next();if(next.done)this.initial=undefined;else this.current=next.value;}
    if(this.current===undefined&&this.latest!==undefined){const selected=this.latest;this.latest=undefined;
      this.current=typeof selected==='string'?selected:selected();}
    if(this.current===undefined&&this.ping){this.current=': observer alive\n\n';this.ping=false;}
    if(this.current===undefined)return;
    this.offset=0;
   }
   const frame=this.current;let end=Math.min(frame.length,this.offset+CHUNK_UNITS);
   if(end<frame.length&&end>this.offset){const before=frame.charCodeAt(end-1),after=frame.charCodeAt(end);if(before>=0xd800&&before<=0xdbff&&after>=0xdc00&&after<=0xdfff)end--;}
   const chunk=Buffer.from(frame.slice(this.offset,end),'utf8');
   if(this.res.writableLength+chunk.length+FRAMING_RESERVE>SSE_QUEUE_LIMIT){this.arm();this.poll();return;}
   this.offset=end;if(end===frame.length){this.current=undefined;this.offset=0;}
   this.writing=true;this.arm();const token=++this.sequence;let synchronous=true;
   const callback=(error?:Error|null)=>{const done=()=>{if(this.closed||token!==this.sequence)return;if(error){this.fail(error);return;}this.writing=false;if(this.blocked){this.poll();}else this.progress();};if(synchronous)queueMicrotask(done);else done();};
   const accepted=this.res.write(chunk,callback);synchronous=false;this.blocked=!accepted;
   if(this.res.writableLength>SSE_QUEUE_LIMIT){this.fail(Error('SSE queue budget'));return;}
   if(this.blocked)this.poll();
  }catch(e){this.fail(e);}
 }
 private hasWork(){return this.writing||this.blocked||!!this.initial||this.current!==undefined||this.latest!==undefined||this.ping;}
 async idle(timeoutMs=SSE_STALL_MS){const end=performance.now()+timeoutMs;while(!this.closed&&this.hasWork()){if(performance.now()>end){this.fail(Error('SSE flush deadline'));break;}await delay(1);}if(this.failure)throw this.failure;}
 private fail(error:unknown){if(this.closed)return;this.failure=error instanceof Error?error:Error(String(error));console.error('[office] event stream write failed');this.stop();try{this.res.destroy();}catch{}}
 private stop(){if(this.closed)return;this.closed=true;if(this.stall)clearTimeout(this.stall);if(this.retry)clearTimeout(this.retry);if(this.heartbeatTimer)clearInterval(this.heartbeatTimer);this.stall=this.retry=this.heartbeatTimer=undefined;
  try{this.initial?.return?.();}catch{}this.initial=undefined;this.current=this.latest=undefined;this.ping=false;this.writing=false;this.blocked=false;
  this.res.off('drain',this.drain);this.res.off('close',this.close);this.res.off('finish',this.close);this.res.off('error',this.error);this.onClose();
 }
 view(){return {closed:this.closed,writing:this.writing,blocked:this.blocked,initial:!!this.initial,current:this.current!==undefined,pendingSnapshots:this.latest===undefined?0:1,pendingHeartbeat:this.ping,heartbeatTimer:!!this.heartbeatTimer,stallTimer:!!this.stall,retryTimer:!!this.retry,failure:this.failure?.message};}
}
export function getSseClient(res:ServerResponse,onClose?:()=>void){let client=clients.get(res);if(!client){client=new SseClient(res,onClose);clients.set(res,client);}else if(onClose)client.removal(onClose);return client;}
export async function waitSseClientIdle(res:ServerResponse,timeoutMs=SSE_STALL_MS){await clients.get(res)?.idle(timeoutMs);}
