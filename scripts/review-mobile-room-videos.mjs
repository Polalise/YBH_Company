import path from 'node:path';
import {fileURLToPath} from 'node:url';
export async function reviewMobileRoomVideos(ownedPage,options={}){
 const keys=['shelf','rack','search','board','bench','monitor','coffee','typing','read','draw','meeting','lounge-seat','quota-seat'],times=[.5,1.7,3.3,5.1,7.1,9.1];
 if(options.adapter!=='ybh-mobile-video-review/v1'||typeof options.writeOutput!=='function'||!/^[a-f0-9]{64}$/.test(options.token)||!/^[a-f0-9-]{36}$/.test(options.runId))throw Error('Use the explicit owned mobile video staging runner');
 const url=new URL(options.base);if(url.protocol!=='http:'||url.hostname!=='127.0.0.1'||!url.port||['4310','4311'].includes(url.port)||url.pathname!=='/'||url.search||url.hash||url.username||url.password)throw Error('Owned gallery required');
 const base=url.origin,headers={Authorization:'Bearer '+options.token},browser=ownedPage.context().browser(),rawVersion=browser.version(),report={schema:'ybh-mobile-video-review/v1',runId:options.runId,synthetic:true,rows:[],errors:[],step:'identity',failureKind:'none',browserVersion:/^\d{1,4}(?:\.\d{1,6}){3}$/.test(rawVersion)?rawVersion:'unknown',apiRequests:0,blockedRequests:0,originalCanvasRechecked:false,videoCreated:false};let context;
 const check=(v,m)=>{if(!v)throw Error(m);};
 try{
  const identity=await ownedPage.request.get(base+'/identity',{headers,maxRedirects:0}),value=await identity.json();check(identity.ok()&&value.schema==='ybh-mobile-video-gallery/v1'&&value.runId===options.runId&&JSON.stringify(value.keys)===JSON.stringify(keys)&&value.staticOnly===true,'Gallery identity refused');
  context=await browser.newContext({viewport:{width:1600,height:1100},deviceScaleFactor:1,serviceWorkers:'block',acceptDownloads:false,extraHTTPHeaders:headers});
  await context.route('**/*',route=>{try{if(new URL(route.request().url()).origin===base)return route.continue();}catch{}report.blockedRequests++;return route.abort();});
  const page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',()=>{if(!report.errors.includes('page-error'))report.errors.push('page-error');});page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/'))report.apiRequests++;});await page.goto(base+'/review.html');
  check(JSON.stringify(await page.locator('video').evaluateAll(es=>es.map(e=>e.dataset.key)))===JSON.stringify(keys),'Exact thirteen video keys required');
  for(const key of keys){
   report.step=key;const video=page.locator('video[data-key="'+key+'"]');await video.scrollIntoViewIfNeeded();
   const metadata=await video.evaluate(async v=>{
    const wait=(type,action)=>new Promise((resolve,reject)=>{let timer;const clear=()=>{clearTimeout(timer);v.removeEventListener(type,done);v.removeEventListener('error',bad);},done=()=>{clear();resolve();},bad=()=>{clear();reject(Error('Media refused'));};v.addEventListener(type,done,{once:true});v.addEventListener('error',bad,{once:true});timer=setTimeout(bad,10000);try{action?.();}catch{bad();}});
    v.pause();v.controls=false;if(v.readyState<1)await wait('loadedmetadata');const initialFinite=Number.isFinite(v.duration);
    if(!initialFinite)await wait('seeked',()=>{v.currentTime=3600;});
    const width=v.videoWidth,height=v.videoHeight;v.style.width=width+'px';v.style.height=height+'px';
    return {duration:v.duration,initialDurationFinite:initialFinite,width,height,canPlayType:v.canPlayType('video/webm')};
   });
   if(!['maybe','probably'].includes(metadata.canPlayType))throw Object.assign(Error('Codec unavailable'),{code:'unsupported-codec'});
   check(Number.isFinite(metadata.duration)&&metadata.duration>=9.1&&metadata.duration<=60&&metadata.width>0&&metadata.width<=2048&&metadata.height>0&&metadata.height<=2048&&['maybe','probably'].includes(metadata.canPlayType),'Finite bounded current decoder metadata required');
   if(!await video.evaluate(v=>typeof v.requestVideoFrameCallback==='function'))throw Object.assign(Error('Decoded frame callback unavailable'),{code:'unsupported-frame'});
   const frames=[];
   for(const [index,time]of times.entries()){
    const frame=await video.evaluate(async(v,time)=>{
     if(typeof v.requestVideoFrameCallback!=='function')throw Object.assign(Error('Decoded frame callback unavailable'),{code:'unsupported-frame'});
     return new Promise((resolve,reject)=>{let timer,callback;const clear=()=>{clearTimeout(timer);if(callback!==undefined)v.cancelVideoFrameCallback(callback);v.removeEventListener('error',bad);},bad=()=>{clear();reject(Error('Decoded frame unavailable'));};v.addEventListener('error',bad,{once:true});timer=setTimeout(bad,10000);callback=v.requestVideoFrameCallback((_,m)=>{clear();resolve({requested:time,currentTime:v.currentTime,mediaTime:m.mediaTime,presentedFrames:m.presentedFrames});});try{v.currentTime=time;}catch{bad();}});
    },time);
    check(Number.isFinite(frame.currentTime)&&Math.abs(frame.currentTime-time)<=.15&&Number.isFinite(frame.mediaTime)&&Math.abs(frame.mediaTime-time)<=.2&&Number.isSafeInteger(frame.presentedFrames)&&frame.presentedFrames>0,'Decoded timestamp mismatch');
    await options.writeOutput('frames/'+key+'-'+index+'.png',await video.screenshot({scale:'css'}));frames.push(frame);
   }
   report.rows.push({key,...metadata,frames});
  }
  check(report.rows.length===13&&report.errors.length===0&&report.apiRequests===0&&report.blockedRequests===0,'Video review incomplete');report.step='completed';
 }catch(error){report.failureKind=['unsupported-codec','unsupported-frame'].includes(error?.code)?error.code:error?.name==='TimeoutError'?'timeout':'verification';report.errors.push('verification-failed');}
 finally{if(context)try{await context.close();}catch{report.errors.push('context-close-failed');}}
 return report;
}

// CLI guard: original FFmpeg/stale-seek verification remains historical; no cache lookup or fixed output.
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){console.error('Use the explicit current mobile video staging runner; legacy FFmpeg discovery/fixed writes are disabled');process.exitCode=1;}
