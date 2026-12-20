import sharp from 'sharp';
import {createHash} from 'node:crypto';
import {actionFrameGeometry} from './action-filmstrips.mjs';
export const MOBILE_VIDEO_KEYS=Object.freeze(['shelf','rack','search','board','bench','monitor','coffee','typing','read','draw','meeting','lounge-seat','quota-seat']);
export const MOBILE_VIDEO_TIMES=Object.freeze([.5,1.7,3.3,5.1,7.1,9.1]);
// These are the three static exceptions in the original review-mobile-room-videos.mjs, not new behavior claims.
export const MOBILE_VIDEO_STATIC=Object.freeze(['meeting','lounge-seat','quota-seat']);
export const MOBILE_VIDEO_FRAMES=Object.freeze(MOBILE_VIDEO_KEYS.flatMap(key=>MOBILE_VIDEO_TIMES.map((time,index)=>Object.freeze({key,index,time,name:'frames/'+key+'-'+index+'.png'}))));
const check=v=>{if(!v)throw Error('Mobile video data refused');},hash=b=>createHash('sha256').update(b).digest('hex');
export async function mobileFrameInfo(bytes){
 check(Buffer.isBuffer(bytes)&&bytes.length>24&&bytes.length<=8*1024*1024&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));
 const {info,data}=await sharp(bytes,{limitInputPixels:4194304,failOn:'error'}).ensureAlpha().raw().toBuffer({resolveWithObject:true});check(info.width>0&&info.width<=2048&&info.height>0&&info.height<=2048&&info.width*info.height<=4194304);return {width:info.width,height:info.height,rgbaSha256:hash(data),fullDecode:true};
}
export function mobileFrameCheck(row,images){
 check(MOBILE_VIDEO_KEYS.includes(row?.key)&&Array.isArray(images)&&images.length===6&&images.every((f,i)=>f.key===row.key&&f.index===i&&f.time===MOBILE_VIDEO_TIMES[i]&&/^[a-f0-9]{64}$/.test(f.rgbaSha256)&&f.fullDecode===true));
 const geometry=actionFrameGeometry(row,images),distinctRgba=new Set(images.map(f=>f.rgbaSha256)).size,staticAllowed=MOBILE_VIDEO_STATIC.includes(row.key);
 return {key:row.key,staticAllowed,distinctRgba,geometry,passed:staticAllowed||distinctRgba>=2};
}
/** Original mobile review layout: resize(340,310), 3x2, 28px captions, PNG then WebP quality90. */
export async function mobileFilmstrip(key,frames){
 check(MOBILE_VIDEO_KEYS.includes(key)&&Array.isArray(frames)&&frames.length===6);const infos=await Promise.all(frames.map(mobileFrameInfo));check(infos.every(f=>f.width===infos[0].width&&f.height===infos[0].height));const layers=[],resized=[];
 for(let i=0;i<6;i++){const image=await sharp(frames[i]).resize(340,310).png().toBuffer(),raw=await sharp(image).ensureAlpha().raw().toBuffer();resized.push({index:i,rgbaSha256:hash(raw)});layers.push({input:image,left:i%3*340,top:Math.floor(i/3)*338},{input:Buffer.from(`<svg width="340" height="28"><rect width="100%" height="100%" fill="#f7f5ee"/><text x="8" y="20" font-size="15">${key} · ${MOBILE_VIDEO_TIMES[i]}s</text></svg>`),left:i%3*340,top:Math.floor(i/3)*338+310});}
 const png=await sharp({create:{width:1020,height:676,channels:4,background:'#f7f5ee'}}).composite(layers).png().toBuffer(),webp=await sharp(png).webp({quality:90}).toBuffer();check(png.length<=16*1024*1024&&webp.length<=8*1024*1024);
 for(const bytes of [png,webp]){const {info}=await sharp(bytes,{limitInputPixels:16777216,failOn:'error'}).raw().toBuffer({resolveWithObject:true});check(info.width===1020&&info.height===676);}
 return {png,webp,width:1020,height:676,resized,resize:{width:340,height:310,fit:'cover',position:'centre',kernel:'lanczos3'},captionHeight:28,columns:3,rows:2,webpQuality:90,fullDecode:true};
}
export function normalizeMobileVideoReport(v,id){
 check(v?.schema==='ybh-mobile-video-review/v1'&&v.runId===id&&v.synthetic===true&&Array.isArray(v.rows)&&v.rows.length<=13&&Array.isArray(v.errors)&&v.errors.length<=3&&v.errors.every(e=>['page-error','verification-failed','context-close-failed'].includes(e))&&['identity','completed',...MOBILE_VIDEO_KEYS].includes(v.step)&&['none','timeout','verification','unsupported-codec','unsupported-frame'].includes(v.failureKind)&&typeof v.browserVersion==='string'&&/^(?:unknown|\d{1,4}(?:\.\d{1,6}){3})$/.test(v.browserVersion)&&v.originalCanvasRechecked===false&&v.videoCreated===false&&[v.apiRequests,v.blockedRequests].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=100));
 const rows=v.rows.map((r,i)=>{check(r?.key===MOBILE_VIDEO_KEYS[i]&&Number.isFinite(r.duration)&&r.duration>=9.1&&r.duration<=60&&typeof r.initialDurationFinite==='boolean'&&Number.isSafeInteger(r.width)&&r.width>0&&r.width<=2048&&Number.isSafeInteger(r.height)&&r.height>0&&r.height<=2048&&r.width*r.height<=4194304&&['maybe','probably'].includes(r.canPlayType)&&Array.isArray(r.frames)&&r.frames.length===6);let previous=0;return {key:r.key,duration:r.duration,initialDurationFinite:r.initialDurationFinite,width:r.width,height:r.height,canPlayType:r.canPlayType,frames:r.frames.map((f,n)=>{const time=MOBILE_VIDEO_TIMES[n];check(f?.requested===time&&Number.isFinite(f.currentTime)&&Math.abs(f.currentTime-time)<=.15&&Number.isFinite(f.mediaTime)&&Math.abs(f.mediaTime-time)<=.2&&Number.isSafeInteger(f.presentedFrames)&&f.presentedFrames>previous);previous=f.presentedFrames;return {requested:time,currentTime:f.currentTime,mediaTime:f.mediaTime,presentedFrames:f.presentedFrames};})};});
 return {schema:v.schema,runId:id,synthetic:true,rows,step:v.step,failureKind:v.failureKind,errors:[...v.errors],browserVersion:v.browserVersion,apiRequests:v.apiRequests,blockedRequests:v.blockedRequests,originalCanvasRechecked:false,videoCreated:false};
}
