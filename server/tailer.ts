import {isUtf8} from 'node:buffer';
import { open,type FileHandle } from 'node:fs/promises';
import {setImmediate as yieldToIO} from 'node:timers/promises';
import {performance} from 'node:perf_hooks';
const RECORD_SLICE_MS=12;
// Metadata scans are bounded byte windows, not streams. Strip partial records
// before UTF-8 decoding so a split code point cannot alter byte accounting.
export async function readJsonlWindow(file:FileHandle,offset:number,length:number){
  const prefix=offset>0?1:0,buffer=Buffer.alloc(length+prefix);
  const result=await file.read(buffer,0,buffer.length,offset-prefix),data=buffer.subarray(0,result.bytesRead);
  let start=prefix;
  if(prefix&&data[0]!==10){const newline=data.indexOf(10,start);start=newline<0?data.length:newline+1;}
  const end=data.lastIndexOf(10)+1;
  // Keep an invalid first row as a blank line: never promote a later header.
  const lines:string[]=[];let cursor=start;
  while(cursor<end){const newline=data.indexOf(10,cursor),part=data.subarray(cursor,newline);lines.push(isUtf8(part)?part.toString('utf8'):'');cursor=newline+1;}
  return {text:lines.length?lines.join('\n')+'\n':'',bytesRead:Math.max(0,result.bytesRead-prefix)};
}
// A well-formed record whose handler failed. The tailer has rewound to that line, so the next poll retries it.
export class RecordHandlerError extends Error {
  constructor(public offset:number,cause:unknown){super(`Record handler failed at byte ${offset}`,{cause});this.name='RecordHandlerError';}
}
export class JsonlTailer {
  offset=0;private pending=Buffer.alloc(0);private generation='';private anchor=Buffer.alloc(0);private checkpoint=Buffer.alloc(0);private checkpointAt=0;private skipping=false;private historicalUntil=0;
  get initialReadComplete(){return !!this.generation&&this.offset>=this.historicalUntil;}
  constructor(public file:string,private maxInitialBytes:number,private onRecord:(record:unknown,offset:number,generation:string,historical:boolean,endOffset:number)=>unknown,private onError:()=>void,private onReset:()=>unknown=()=>{},private onSlice:()=>void=()=>{}){}
  async poll(){const f=await open(this.file,'r');try{
    // Bind generation and size to the bytes actually opened, even if the path is replaced before open.
    const s=await f.stat(),identity=`${s.dev}:${s.ino}:${s.birthtimeMs}`;
    const head=Buffer.alloc(Math.min(256,s.size));await f.read(head,0,head.length,0);
    // A writer may truncate and regrow between polls without changing the inode,
    // header, or final size. Compare a bounded window of already-read tail bytes.
    // Keep this checkpoint unchanged until reset succeeds, just like the offset.
    let checkpointMatches=true;if(this.checkpoint.length){const previous=Buffer.alloc(this.checkpoint.length),read=await f.read(previous,0,previous.length,this.checkpointAt);checkpointMatches=read.bytesRead===previous.length&&previous.equals(this.checkpoint);}
    const changed=this.generation&&(identity!==this.generation||s.size<this.offset||(this.anchor.length>0&&!head.subarray(0,this.anchor.length).equals(this.anchor))||!checkpointMatches);
    const initialOffset=Math.max(0,s.size-this.maxInitialBytes);let skipInitial=initialOffset>0;
    // The window may already begin at a complete record. Inspect the preceding
    // byte before committing/resetting state, and skip only a partial prefix.
    if((!this.generation||changed)&&skipInitial){const previous=Buffer.alloc(1);const r=await f.read(previous,0,1,initialOffset-1);skipInitial=r.bytesRead!==1||previous[0]!==10;}
    // Reset only after the handler succeeds; otherwise the unchanged state re-detects the replacement and retries it next poll.
    if(changed){try{await this.onReset();}catch(error){throw new RecordHandlerError(this.offset,error);}this.offset=0;this.pending=Buffer.alloc(0);this.skipping=false;}
    // Lines already in the file when a generation starts are history, however many polls the catch-up takes.
    if(!this.generation||changed){this.generation=identity;this.anchor=head;this.checkpoint=Buffer.alloc(0);this.checkpointAt=0;this.offset=initialOffset;this.skipping=skipInitial;this.historicalUntil=s.size;}
    // Catch-up is bounded per poll; reads preserve byte offsets and unfinished UTF-8 lines.
    const end=Math.min(s.size,this.offset+4*1024*1024);if(end<=this.offset)return;
    const b=Buffer.alloc(end-this.offset);const {bytesRead}=await f.read(b,0,b.length,this.offset);const start=this.offset-this.pending.length;this.offset+=bytesRead;
    // Track bytes read even if a later handler rewinds delivery. Their content
    // must still match before retrying that physical record.
    if(bytesRead){this.checkpoint=Buffer.from(b.subarray(Math.max(0,bytesRead-256),bytesRead));this.checkpointAt=this.offset-this.checkpoint.length;}
    const all=Buffer.concat([this.pending,b.subarray(0,bytesRead)]);let cursor=0,index:number,sliceAt=performance.now();
    while((index=all.indexOf(10,cursor))!==-1){
      // Yield only at record boundaries, with no transaction held open. A single
      // native parse/write may exceed this budget; its work cannot be preempted.
      if(performance.now()-sliceAt>=RECORD_SLICE_MS){await yieldToIO();this.onSlice();sliceAt=performance.now();}
      const part=all.subarray(cursor,index);const at=start+cursor;cursor=index+1;if(this.skipping){this.skipping=false;continue;}if(part.length>4*1024*1024){this.onError();continue;}if(!part.length)continue;
      // Validate only LF-complete rows; an unfinished multibyte sequence stays pending.
      if(!isUtf8(part)){this.onError();continue;}
      let record:unknown;try{record=JSON.parse(part.toString('utf8'));}catch{this.onError();continue;}
      // A logical record may contain many committed provider events. Await its
      // handler so yielding/rejection never advances delivery past that record.
      try{await this.onRecord(record,at,this.generation,at<this.historicalUntil,start+cursor);}
      catch(error){
        // Earlier lines were delivered; resume from this line's first byte so nothing after it is lost.
        this.offset=at;this.pending=Buffer.alloc(0);this.skipping=false;
        throw new RecordHandlerError(at,error);
      }
    }
    this.pending=Buffer.from(all.subarray(cursor));if(this.pending.length>4*1024*1024){this.pending=Buffer.alloc(0);this.skipping=true;this.onError();}
  }finally{await f.close();}}
}
