async(page,options={})=>{
 if(options.adapter!=='ybh-room-capture/v1'||typeof options.writeOutput!=='function'||typeof options.bindBrowser!=='function'||!['render-v1','render-v2','verify-v2'].includes(options.case))throw Error('Use node --import tsx scripts/run-room-capture.mjs --root <worktree> --cli <existing-playwright-cli.js> --case <render-v1|render-v2|verify-v2>');
 const url=new URL(options.base);if(url.protocol!=='http:'||url.hostname!=='127.0.0.1'||!url.port||['4310','4311'].includes(url.port)||url.pathname!=='/'||url.search||url.hash||url.username||url.password)throw Error('Owned room fixture required');
 const base=url.origin,browser=page.context().browser(),auth={Authorization:'Bearer '+options.token},checks=[],errors=[];
 const report={schema:'ybh-room-browser-result/v1',id:options.id,case:options.case,synthetic:true,browserVersion:browser.version(),stage:'identity',checks,errors};
 const assert=value=>{if(!value)throw Error('Room browser verification failed');};
 const response=await page.request.get(base+'/__room/identity',{headers:auth,maxRedirects:0});assert(response.ok());const identity=await response.json();assert(identity.kind==='ybh-room-capture/v1'&&identity.id===options.id&&identity.case===options.case&&identity.synthetic===true&&identity.collector===false&&identity.database===false&&identity.modelCalls===0);checks.push('owned-static-fixture');
 const context=await browser.newContext({viewport:{width:1600,height:1200},deviceScaleFactor:1,serviceWorkers:'block',extraHTTPHeaders:auth});
 await context.route('**/*',route=>{try{if(new URL(route.request().url()).origin===base)return route.continue();}catch{}return route.abort();});
 const owned=await context.newPage();owned.on('pageerror',()=>{if(!errors.includes('page-error'))errors.push('page-error');});
 try{
  report.stage='browser-binding';let signal={status:'unsupported',browserVersion:browser.version()};
  try{const cdp=await browser.newBrowserCDPSession();try{const reply=await cdp.send('Browser.getBrowserCommandLine'),first=Array.isArray(reply.arguments)?reply.arguments[0]:undefined;reply.arguments=undefined;if(typeof first==='string'&&first.length<=2048&&!/[\p{Cc}\p{Cf}]/u.test(first)&&/^(?:[A-Za-z]:[\\/]|\/)/.test(first))signal={status:'reported',executable:first,browserVersion:browser.version()};else signal={status:'unavailable',browserVersion:browser.version()};}finally{await cdp.detach();}}catch{}
  await options.bindBrowser(signal);signal=undefined;
  if(options.case!=='verify-v2'){
   report.stage='render';await owned.goto(base+'/__room/render');await owned.waitForFunction(()=>typeof window.renderRoomCapture==='function');await owned.evaluate(()=>document.fonts.ready);
   const result=await owned.evaluate(async()=>{const value=await window.renderRoomCapture();if(JSON.stringify(value).length>2*1024*1024)throw Error('Room render budget exceeded');return value;});
   await options.writeOutput('render-result.json',Buffer.from(JSON.stringify(result)));checks.push('rendered12-rooms-and-quality-reports');
   report.stage='exports';
   for(const image of options.images){
    const selector=options.case==='render-v1'?`canvas[data-room="${image.room}"][data-occupied="${image.occupied}"]`:`canvas[data-room="${image.room}"][data-variant="${image.variant}"]`,canvas=owned.locator(selector);assert(await canvas.count()===1);assert(await canvas.evaluate(c=>c.width===1600&&c.height===1200));
    const data=await canvas.evaluate(c=>{const value=c.toDataURL('image/png');if(value.length>12*1024*1024||!value.startsWith('data:image/png;base64,'))throw Error('Room PNG budget exceeded');return value.slice(22);}),bytes=Buffer.from(data,'base64');assert(bytes.length<=8*1024*1024);await options.writeOutput(image.name,bytes);
   }
   checks.push('exported-all-expected-images');
  }else checks.push('selected-legacy-input-quality-verified');
  report.stage='gallery';await owned.goto(base+'/__room/review-board.html');const gallery=[];
  for(const width of[1440,390]){await owned.setViewportSize({width,height:900});const measured=await owned.evaluate(async()=>{const images=[...document.images];await Promise.all(images.map(i=>i.decode()));return {count:images.length,broken:images.filter(i=>!i.naturalWidth).length,overflow:document.documentElement.scrollWidth>innerWidth};});assert(measured.count===options.images.length&&measured.broken===0&&measured.overflow===false);gallery.push({width,...measured});checks.push('gallery-'+width);}
  report.gallery=gallery;assert(errors.length===0);report.stage='completed';
 }catch(error){report.failureKind=error?.name==='TimeoutError'?'timeout':'verification';errors.push('verification-failed');}
 finally{try{await context.close();}catch{errors.push('context-close-failed');}}
 return report;
}
