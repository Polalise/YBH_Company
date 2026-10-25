// Run with playwright-cli run-code against library-runtime-probe on OFFICE_PORT=4323.
async page=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const assert=(v,m)=>{if(!v)throw Error(m);};
 const scenario=async name=>page.evaluate(async name=>{await fetch('/__probe/scenario?name='+name);},name);
 const ready=async()=>{await page.locator('.office-renderer[data-asset-status=ready]').waitFor();await page.locator('canvas').first().scrollIntoViewIfNeeded();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));};
 const check=async()=>{await ready();return page.evaluate(()=>{
  const c=document.querySelector('canvas.office-canvas'),actors=JSON.parse(c.dataset.actors||'[]'),overlays=JSON.parse(c.dataset.overlays||'[]');
  const overlap=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
  const control=document.querySelector('.office-camera')?.getBoundingClientRect(),canvasBox=c.getBoundingClientRect();
  if(control&&overlays.some(o=>overlap(o.rect,{x:control.x-canvasBox.x,y:control.y-canvasBox.y,width:control.width,height:control.height})))throw Error('Overlay behind camera controls');
  if(overlays.some(o=>actors.some(a=>overlap(o.rect,a.rect))))throw Error('Overlay covers a character');
  if(overlays.some((o,i)=>overlays.slice(i+1).some(b=>overlap(o.rect,b.rect))))throw Error('Overlays overlap');
  return {actors:actors.length,labels:overlays.filter(o=>o.kind==='room').length,statuses:overlays.filter(o=>o.kind==='status').length};
 });};
 await page.setViewportSize({width:1440,height:1000});await scenario('floor-24');await scenario('processing-all');await ready();await page.getByRole('checkbox',{name:'움직임 줄이기'}).check();
 const overview=await check();assert(overview.actors===24&&overview.labels===12&&overview.statuses===24,'Crowded overview missing overlays');
 await page.locator('.office-renderer').screenshot({path:'output/playwright/spatial-overview.png'});
 await page.getByRole('combobox',{name:'확대할 방'}).selectOption('executing');const server=await check();assert(server.actors===4&&server.statuses===4,'Server focus');await page.locator('.office-renderer').screenshot({path:'output/playwright/spatial-server.png'});
 await page.getByRole('combobox',{name:'확대할 방'}).selectOption('');await scenario('reset');await ready();await page.getByRole('checkbox',{name:'움직임 줄이기'}).uncheck();await scenario('move');
 await page.waitForFunction(()=>JSON.parse(document.querySelector('canvas').dataset.actors||'[]').some(a=>a.pose.startsWith('walk-')));
 for(let i=0;i<8;i++){await check();await page.waitForTimeout(120);}
 await page.getByRole('checkbox',{name:'움직임 줄이기'}).check();await scenario('floor-24');await scenario('processing-all');await ready();
 await page.setViewportSize({width:390,height:844});const mobile=await check();assert(mobile.labels===12&&mobile.actors===24&&mobile.statuses===24,'Mobile missing overlays');await page.locator('.office-renderer').screenshot({path:'output/playwright/spatial-mobile.png'});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Mobile horizontal overflow');
 await page.getByRole('combobox',{name:'확대할 방'}).selectOption('executing');await check();await page.locator('.office-renderer').screenshot({path:'output/playwright/spatial-mobile-server.png'});
 assert(errors.length===0,JSON.stringify(errors));return {overview,server,mobile,walkingFramesChecked:8,errors};
}
