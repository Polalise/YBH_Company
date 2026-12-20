import type {ReplayReport,ReplayFrame} from '../shared/history-workbench.ts';

export const REPLAY_IMAGE_LIMITS={width:640,height:360,frames:32,pixels:640*360*32,bytes:10*1024*1024,seconds:32} as const;
const fail=()=>{throw Error('재생 이미지 범위·크기·버전을 확인해 주세요.');};
export function imageFrameIndices(total:number){
 if(!Number.isSafeInteger(total)||total<1||total>1001)return fail();
 const count=Math.min(total,REPLAY_IMAGE_LIMITS.frames);
 return Array.from({length:count},(_,i)=>count===1?0:Math.floor(i*(total-1)/(count-1)));
}
/** Fixed RGB332 palette; no external image, font, source path or network input. */
export function indexedPixels(rgba:Uint8ClampedArray){
 if(rgba.length!==REPLAY_IMAGE_LIMITS.width*REPLAY_IMAGE_LIMITS.height*4)return fail();
 const indexed=new Uint8Array(rgba.length/4);
 for(let p=0;p<indexed.length;p++){const i=p*4;indexed[p]=(rgba[i]&224)|((rgba[i+1]&224)>>3)|(rgba[i+2]>>6);}
 return indexed;
}
export function gifDelay(fps:number){if(![1,2,4,8].includes(fps))return fail();return Math.round(100/fps);}
/** Bounded literal LZW blocks. Clearing every200 pixels keeps all codes9-bit. */
export function encodeReplayGif(frames:readonly Uint8Array[],fps:number){
 const {width,height,bytes}=REPLAY_IMAGE_LIMITS,delay=gifDelay(fps);
 if(!frames.length||frames.length>32||frames.length*delay>3200||frames.some(f=>f.length!==width*height))return fail();
 const output=new Uint8Array(bytes);let offset=0;
 const put=(value:number)=>{if(offset>=output.length)return fail();output[offset++]=value;};
 const word=(value:number)=>{put(value&255);put(value>>8);};
 for(const c of 'GIF89a')put(c.charCodeAt(0));word(width);word(height);put(0xf7);put(0);put(0);
 for(let i=0;i<256;i++){put(Math.round(((i>>5)&7)*255/7));put(Math.round(((i>>2)&7)*255/7));put((i&3)*85);}
 // No loop extension: the bounded sampled sequence plays once.
 for(const frame of frames){
  put(0x21);put(0xf9);put(4);put(4);word(delay);put(0);put(0);
  put(0x2c);word(0);word(0);word(width);word(height);put(0);put(8);
  let bits=0,value=0,block:number[]=[];
  const flush=()=>{if(block.length){put(block.length);for(const b of block)put(b);block=[];}};
  const byte=(v:number)=>{block.push(v);if(block.length===255)flush();};
  const code=(v:number)=>{value|=v<<bits;bits+=9;while(bits>=8){byte(value&255);value>>>=8;bits-=8;}};
  for(let i=0;i<frame.length;i++){if(i%200===0)code(256);code(frame[i]);}
  code(257);if(bits)byte(value&255);flush();put(0);
 }
 put(0x3b);return output.slice(0,offset);
}

export function drawReplayFrame(canvas:HTMLCanvasElement,report:ReplayReport,frame:ReplayFrame,sample?:{index:number;count:number;fps:number}){
 canvas.width=REPLAY_IMAGE_LIMITS.width;canvas.height=REPLAY_IMAGE_LIMITS.height;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return fail();
 ctx.fillStyle='#f6f4ec';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#152f34';
 const line=(value:string,y:number,size=13)=>{ctx.font=`${size}px system-ui, sans-serif`;let clean=value.replace(/[\p{Cc}\p{Cf}]/gu,' ');while(clean.length&&ctx.measureText(clean).width>600)clean=clean.slice(0,-1);ctx.fillText(clean,20,y);};
 line('읽기 전용 보관 사건 · 부분 메타데이터 논리 재생',30,19);
 line(`${report.provider} · ${report.projectId} · ${report.sessionId}`,57);
 line(`요청 UTC: ${report.from} ~ ${report.to}`,81,12);
 line(`자료 버전: ${report.sourceVersion}`,104,12);
 line(`입력 digest: ${report.inputDigest}`,125,12);
 line(`위치 ${frame.position}/${report.recordCount} · seq ${frame.seq??'초기 미확인'} · ${frame.eventKind??'초기'}`,156,16);
 line(`phase ${frame.phase} · activity ${frame.activity} · stage ${frame.stage}`,185,16);
 line(`보관 미대응 요청 ${frame.pendingToolCount} · 마지막 결과 ${frame.lastOutcome}`,212,15);
 line(`사건 UTC ${frame.occurredAt??'미확인'} · 수집 ${frame.originalHistorical===null?'해당 없음':frame.originalHistorical?'복원':'수신'}`,238,12);
 line(sample?`GIF 표본 ${sample.index+1}/${sample.count} (전체 ${report.frames.length}위치) · 고정 ${gifDelay(sample.fps)*10}ms/프레임`:'PNG 현재 선택 위치 · 타임라인 전체 이미지 아님',267,13);
 line(`보고서 생성 UTC ${report.generatedAt}`,289,12);
 line('도구 재실행 없음 · 실제 과거 상태/업무 완료/시계차 인증 아님',318,13);
 line('부분 이력 · 고정 간격은 실제 사건 지연이 아님 · 해시는 출처 서명이 아님',341,12);
 return ctx;
}

export async function replayImage(report:ReplayReport,format:'png'|'gif',position:number,fps:number,signal:AbortSignal,onProgress:(done:number,total:number)=>void=()=>{}){
 const indices=imageFrameIndices(report.frames.length);if(!Number.isSafeInteger(position)||position<0||position>=report.frames.length)return fail();gifDelay(fps);
 const canvas=document.createElement('canvas'),abort=()=>{if(signal.aborted)throw new DOMException('취소됨','AbortError');};abort();
 try{
  if(format==='png'){drawReplayFrame(canvas,report,report.frames[position]);const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('PNG를 만들지 못했습니다.')),'image/png'));abort();if(blob.size>REPLAY_IMAGE_LIMITS.bytes)return fail();onProgress(1,1);return blob;}
  const frames:Uint8Array[]=[];
  for(const [i,index] of indices.entries()){abort();const ctx=drawReplayFrame(canvas,report,report.frames[index],{index:i,count:indices.length,fps});frames.push(indexedPixels(ctx.getImageData(0,0,canvas.width,canvas.height).data));onProgress(i+1,indices.length);await new Promise<void>(resolve=>setTimeout(resolve,0));}
  abort();const result=encodeReplayGif(frames,fps);abort();return new Blob([result],{type:'image/gif'});
 }finally{canvas.width=0;canvas.height=0;}
}
