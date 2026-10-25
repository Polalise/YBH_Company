// Run on library-runtime-probe.ts: fixture state uses the actual built App/HTTP/SSE.
async page=>{
 const assert=(v,m)=>{if(!v)throw Error(m);},report={scope:'office foundation, actual production entry with labelled synthetic data',counts:[],performance:[],errors:[]};
 page.on('pageerror',e=>report.errors.push(e.message));
 const scenario=async name=>page.evaluate(async name=>{const r=await fetch('/__probe/scenario?name='+name);if(!r.ok)throw Error('scenario');},name);
 const ready=async p=>{await p.locator('.office-renderer[data-asset-status=ready]').waitFor();await p.locator('.connection.connected').waitFor();};
 const settled=async p=>{await p.locator('canvas').scrollIntoViewIfNeeded();await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));};
 const rendered=async p=>p.locator('canvas').evaluate(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>0)n++;return n;});
 await page.setViewportSize({width:1440,height:1000});await scenario('reset');await page.reload();await ready(page);
 await page.locator('.sidebar').getByRole('button',{name:/1F 검증 예시/}).click();await page.getByRole('checkbox',{name:'움직임 줄이기'}).check();
 const picker=page.getByRole('combobox',{name:'확대할 방'});assert(await picker.locator('option').count()===13,'12 rooms plus overview missing');
 for(const count of [1,6,12,24]){
  await scenario('floor-'+count);await page.waitForFunction(n=>document.querySelectorAll('.session-row').length===n,count);await picker.selectOption('');await ready(page);await settled(page);
  assert((await page.locator('.scene-label').innerText()).includes('화면 '+count+'명'),'Canvas count mismatch');assert(await rendered(page)>10000,'Blank floor');report.counts.push(count);
  if(count===12||count===24){
   await page.getByRole('checkbox',{name:'움직임 줄이기'}).uncheck();
   const measurement=await page.evaluate(async()=>{const proto=CanvasRenderingContext2D.prototype,original=proto.clearRect,times=[];proto.clearRect=function(...args){if(this.canvas.classList.contains('office-canvas'))times.push(performance.now());return original.apply(this,args);};try{await new Promise(r=>setTimeout(r,1100));const intervals=times.slice(1).map((t,i)=>t-times[i]);return {frames:times.length,fps:times.length>1?(times.length-1)*1000/(times.at(-1)-times[0]):0,maxGapMs:Math.max(0,...intervals)};}finally{proto.clearRect=original;}});
   report.performance.push({actors:count,...measurement});assert(measurement.frames>5,'No animated redraws');await page.getByRole('checkbox',{name:'움직임 줄이기'}).check();
  }
 }
 await page.locator('.office-section').screenshot({path:'output/playwright/foundation-floor.png'});
 await scenario('development');await page.waitForFunction(()=>document.querySelectorAll('.session-row').length===4);await picker.selectOption('editing');await ready(page);await settled(page);
 assert(await rendered(page)>10000,'Development images blank');
 const rect=await page.locator('canvas').boundingBox();
 const sessions=await page.evaluate(async()=>(await(await fetch('/api/snapshot')).json()).sessions.sort((a,b)=>a.id.localeCompare(b.id)));
 for(const s of sessions){const a=await page.locator('canvas').evaluate((c,id)=>JSON.parse(c.dataset.actors||'[]').find(a=>a.id===id),s.id);await page.mouse.click(rect.x+a.rect.x+a.rect.width/2,rect.y+a.rect.y+10);await page.waitForFunction(id=>document.querySelector('.session-row.chosen')?.textContent?.includes(id),s.id.slice(-4));}
 const caption=await page.locator('.office-selection-note').boundingBox(),legend=await page.locator('.scene-footer').boundingBox();assert(caption.y+caption.height<=legend.y,'Caption overlap');
 await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:'output/playwright/foundation-desktop.png',scale:'css'});
 for(const room of ['lounge','quota']){await picker.selectOption(room);await ready(page);await settled(page);assert((await page.locator('.scene-label').innerText()).includes('화면 0명'),'Invented rest or quota placement');assert(await page.locator('.session-row').count()===4,'Focus lost records');}
 await scenario('neutral');await picker.selectOption('');await ready(page);await settled(page);assert(await rendered(page)>10000,'Neutral records broke navigation');
 const context=await page.context().browser().newContext({viewport:{width:390,height:844},deviceScaleFactor:2,reducedMotion:'reduce'});
 try{await scenario('development');const mobile=await context.newPage();await mobile.goto('http://127.0.0.1:4316');await ready(mobile);await mobile.getByRole('combobox',{name:'확대할 방'}).selectOption('editing');await ready(mobile);await settled(mobile);
  const size=await mobile.evaluate(()=>({width:innerWidth,page:document.documentElement.scrollWidth,canvas:document.querySelector('canvas').getBoundingClientRect().width,backing:document.querySelector('canvas').width}));assert(size.page<=size.width+1&&Math.abs(size.canvas*2-size.backing)<2,'Mobile fit/DPR');report.mobile=size;
  await mobile.locator('.office-section').screenshot({path:'output/playwright/foundation-mobile.png'});
  await scenario('empty');await mobile.getByText('관측된 세션이 없습니다',{exact:true}).waitFor();assert(await mobile.locator('.session-row').count()===0,'Synthetic records leaked into empty view');
 }finally{await context.close();}
 await scenario('reset');assert(report.errors.length===0,JSON.stringify(report.errors));return report;
}
