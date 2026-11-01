async (ownedPage, options={})=>{
 const base=new URL(options.base),rooms=options.rooms;
 if(base.protocol!=='http:'||base.hostname!=='127.0.0.1'||!base.port||['4310','4311'].includes(base.port)||base.pathname!=='/'||base.search||base.hash||base.username||base.password||!Array.isArray(rooms)||rooms.length!==12||new Set(rooms).size!==12||rooms.some(r=>!/^[a-z]+$/.test(r)))throw Error('Explicit synthetic twelve-room fixture required');
 const identity=await ownedPage.request.get(base.origin+'/__probe/capture-identity',{maxRedirects:0});const marker=await identity.json();
 if(!identity.ok()||marker.id!==options.fixtureId||!marker.synthetic||marker.surface!=='office-built-ui'||marker.rooms.length!==12||rooms.some(r=>!marker.rooms.includes(r)))throw Error('Fixture identity mismatch');
 const context=await ownedPage.context().browser().newContext({viewport:{width:1800,height:1300},deviceScaleFactor:2,locale:'ko-KR',timezoneId:'UTC',reducedMotion:'reduce',serviceWorkers:'block'});
 const report={schema:'ybh-room-visual-audit/v1',synthetic:true,rooms:[],errors:[],environment:{viewport:{width:1800,height:1300},dpr:2,locale:'ko-KR',timezone:'UTC',reducedMotion:true,browser:ownedPage.context().browser().version()},visualAcceptance:'not-evaluated',clock:'not-frozen'};
 try{
  await context.route('**/*',route=>new URL(route.request().url()).origin===base.origin?route.continue():route.abort());
  const page=await context.newPage();page.on('pageerror',()=>report.errors.push('page-error'));
  await page.goto(base.origin);const canvas=page.locator('canvas.office-canvas'),focus=page.getByRole('combobox',{name:'확대할 방'});await page.getByRole('checkbox',{name:'움직임 줄이기'}).check();
  for(const room of rooms){
   const response=await page.request.get(base.origin+'/__probe/scenario?name=contact-room&room='+room,{maxRedirects:0});if(!response.ok())throw Error('Scenario rejected');
   await focus.selectOption(room);await page.locator('.office-renderer[data-asset-status=ready]').waitFor();
   await page.waitForFunction(({room,n})=>{const a=JSON.parse(document.querySelector('canvas.office-canvas')?.dataset.actors||'[]');return a.length===n&&a.every(a=>a.room===room)},{room,n:room==='executing'?6:4});
   await page.getByRole('button',{name:'화면 맞춤',exact:true}).click();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const data=await canvas.evaluate(el=>{const actors=JSON.parse(el.dataset.actors||'[]'),rooms=JSON.parse(el.dataset.rooms||'[]'),furniture=JSON.parse(el.dataset.furniture||'[]'),bounds=el.getBoundingClientRect(),ctx=el.getContext('2d'),pixels=ctx.getImageData(0,0,el.width,el.height).data;let colored=0;for(let i=0;i<pixels.length;i+=256)if(pixels[i+3]&&Math.max(pixels[i],pixels[i+1],pixels[i+2])-Math.min(pixels[i],pixels[i+1],pixels[i+2])>10)colored++;return {actors:actors.map(a=>({id:a.id,station:a.station,room:a.room,pose:a.pose,anchor:a.anchor})),rooms,furnitureCount:furniture.length,width:bounds.width,height:bounds.height,pixelWidth:el.width,pixelHeight:el.height,coloredSamples:colored,documentOverflow:document.documentElement.scrollWidth>innerWidth};});
   const checks={count:data.actors.length===(room==='executing'?6:4),identity:data.actors.every(a=>/^contact-[0-5]$/.test(a.id)&&a.room===room),stations:new Set(data.actors.map(a=>a.station)).size===data.actors.length,anchors:data.actors.every(a=>Number.isFinite(a.anchor?.x)&&Number.isFinite(a.anchor?.y)&&a.anchor.x>=0&&a.anchor.x<=data.width&&a.anchor.y>=0&&a.anchor.y<=data.height),roomGeometry:data.rooms.some(r=>r.id===room&&r.width>0&&r.height>0),painted:data.coloredSamples>100,canvas:data.width>100&&data.height>100&&data.pixelWidth>data.width,noHorizontalOverflow:!data.documentOverflow};
   report.rooms.push({id:room,checks,...data});
  }
 }catch{report.errors.push('audit-failed');}finally{await context.close();}
 report.passed=report.errors.length===0&&report.rooms.length===12&&report.rooms.every(r=>Object.values(r.checks).every(Boolean));return report;
}
