async (ownedPage, options={})=>{
 if(typeof options.writeOutput!=='function')throw Error('Use scripts/run-contact-capture.mjs; fixed-path capture is disabled');
 const url=new URL(options.base);if(url.protocol!=='http:'||url.hostname!=='127.0.0.1'||!url.port||['4310','4311'].includes(url.port)||url.pathname!=='/'||url.search||url.hash||url.username||url.password)throw Error('Explicit isolated fixture origin required');
 const base=url.origin,save=options.writeOutput,token=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/.test(v);
 const checked=(v)=>{if(!token(v))throw Error('Invalid fixture identity');return v;};
 const actorRecord=a=>({id:checked(a.id),station:checked(a.station),room:checked(a.room),...(token(a.pose)?{pose:a.pose}:{}),...(a.anchor&&Number.isFinite(a.anchor.x)&&Number.isFinite(a.anchor.y)?{anchor:{x:a.anchor.x,y:a.anchor.y}}:{}),...(a.gesture?{gesture:Object.fromEntries(Object.entries(a.gesture).filter(([k,v])=>['mode','action','phase'].includes(k)&&token(v)||k==='book'&&Number.isFinite(v)))}:{})});
 const report={schema:'ybh-contact-capture/v2',synthetic:true,base,at:new Date().toISOString(),zoom:'300%',rooms:[],errors:[]};let context;
 try{
  context=await ownedPage.context().browser().newContext({viewport:{width:1800,height:1300},deviceScaleFactor:2,serviceWorkers:'block'});const page=await context.newPage();const problem=code=>{if(!report.errors.includes(code))report.errors.push(code);};page.on('pageerror',()=>problem('page-error'));
  await context.route('**/*',route=>{try{if(new URL(route.request().url()).origin===base)return route.continue();}catch{}return route.abort();});
  await page.addInitScript(()=>localStorage.setItem('devspace-office.appearances.v3',JSON.stringify({version:3,records:{'contact-0':'cat','contact-1':'rabbit','contact-2':'bear','contact-3':'dog','contact-4':'otter','contact-5':'penguin'}})));
  const canvas=page.locator('canvas.office-canvas'),focus=page.getByRole('combobox',{name:'확대할 방'}),motion=page.getByRole('checkbox',{name:'움직임 줄이기'}),actors=async()=>JSON.parse(await canvas.getAttribute('data-actors'));
  const raf=async()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const ready=async room=>{await canvas.scrollIntoViewIfNeeded();await page.locator('.office-renderer[data-asset-status=ready]').waitFor();await page.waitForFunction(({room,n})=>{const a=JSON.parse(document.querySelector('canvas.office-canvas')?.dataset.actors||'[]');return a.length===n&&a.every(a=>a.room===room)},{room,n:room==='executing'?6:4});await raf();};
  const center=async id=>{await canvas.scrollIntoViewIfNeeded();const box=await canvas.boundingBox();if(!box)throw Error('Canvas unavailable');for(let i=0;i<10;i++){const a=(await actors()).find(a=>a.id===id);if(!a)throw Error('Actor unavailable');const dx=box.width/2-a.anchor.x,dy=330-a.anchor.y;if(Math.hypot(dx,dy)<1)break;const x=box.x+box.width/2,y=box.y+box.height/2;await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+Math.max(-500,Math.min(500,dx)),y+Math.max(-180,Math.min(180,dy)),{steps:3});await page.mouse.up();await raf();}return box;};
  const shot=async(id,file)=>{const b=await center(id),a=(await actors()).find(a=>a.id===id);await page.mouse.move(b.x+10,b.y+b.height-10);await save(file,await page.screenshot({clip:{x:b.x+b.width/2-250,y:b.y+40,width:500,height:430}}));return actorRecord(a);};
  await page.goto(base);await motion.check();let rooms=await focus.locator('option').evaluateAll(es=>es.map(e=>({id:e.value,name:e.textContent})).filter(e=>e.id));if(options.roomIds){if(!Array.isArray(options.roomIds)||!options.roomIds.length||new Set(options.roomIds).size!==options.roomIds.length||options.roomIds.some(id=>!token(id)||!rooms.some(room=>room.id===id)))throw Error('Unknown requested fixture rooms');rooms=rooms.filter(room=>options.roomIds.includes(room.id));}if(!rooms.length||rooms.length>20)throw Error('No fixture rooms');
  for(const room of rooms){checked(room.id);const response=await page.request.get(base+'/__probe/scenario?name=contact-room&room='+encodeURIComponent(room.id),{maxRedirects:0});if(!response.ok())throw Error('Fixture scenario rejected');await focus.selectOption(room.id);await ready(room.id);await page.getByRole('button',{name:'화면 맞춤',exact:true}).click();await raf();await save('rooms/'+room.id+'.png',await canvas.screenshot({}));
   const ids=(await actors()).map(a=>checked(a.id)),rr={id:room.id,actors:[],phases:[]};report.rooms.push(rr);
   for(let i=0;i<8;i++)await page.getByRole('button',{name:'사무실 확대',exact:true}).click();await raf();
   for(const id of ids){const initial=(await actors()).find(a=>a.id===id),file='closeups/'+room.id+'-'+checked(initial.station)+'.png';rr.actors.push({file,actor:await shot(id,file)});}
   const standing=options.includePhases===false?[]:(await actors()).filter(a=>a.gesture&&a.pose==='work-body');
   for(const s of standing){await center(s.id);await motion.uncheck();await raf();const phases=s.gesture.mode==='view'?['scan']:s.gesture.action==='shelf'?['contact','check','return','release']:s.gesture.action==='coffee'?['contact','brew','hold','return','release']:['contact','release','check'];
    for(const phase of phases){await page.waitForFunction(({id,phase})=>{const a=JSON.parse(document.querySelector('canvas.office-canvas')?.dataset.actors||'[]').find(a=>a.id===id);return a?.gesture?.phase===phase&&(phase!=='contact'||a.gesture.action!=='shelf'||a.gesture.book<.15)},{id:s.id,phase},{timeout:16000});const file='phases/'+room.id+'-'+checked(s.station)+'-'+phase+'.png';rr.phases.push({file,actor:await shot(s.id,file)});}
    await motion.check();await raf();
   }
  }
 }catch{report.errors.push('capture-failed');}finally{if(context)try{await context.close();}catch{report.errors.push('context-close-failed');}}
 return {report,failed:report.errors.length>0};
}
