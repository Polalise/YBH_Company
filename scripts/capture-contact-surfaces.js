async ownedPage=>{
 const base='http://127.0.0.1:4420',out='output/playwright/contact-surfaces';
 const context=await ownedPage.context().browser().newContext({viewport:{width:1800,height:1300},deviceScaleFactor:2});const page=await context.newPage();
 const report={synthetic:true,base,at:new Date().toISOString(),zoom:'300%',rooms:[],errors:[]};page.on('pageerror',e=>report.errors.push(e.message));
 await page.addInitScript(()=>localStorage.setItem('devspace-office.appearances.v3',JSON.stringify({version:3,records:{'contact-0':'cat','contact-1':'rabbit','contact-2':'bear','contact-3':'dog','contact-4':'otter','contact-5':'penguin'}})));
 const canvas=page.locator('canvas.office-canvas'),focus=page.getByRole('combobox',{name:'확대할 방'}),motion=page.getByRole('checkbox',{name:'움직임 줄이기'}),actors=async()=>JSON.parse(await canvas.getAttribute('data-actors'));
 const raf=async()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const ready=async room=>{await canvas.scrollIntoViewIfNeeded();await page.locator('.office-renderer[data-asset-status=ready]').waitFor();await page.waitForFunction(({room,n})=>{const a=JSON.parse(document.querySelector('canvas.office-canvas')?.dataset.actors||'[]');return a.length===n&&a.every(a=>a.room===room)},{room,n:room==='executing'?6:4});await raf();};
 const center=async id=>{await canvas.scrollIntoViewIfNeeded();const box=await canvas.boundingBox();for(let i=0;i<10;i++){const a=(await actors()).find(a=>a.id===id),dx=box.width/2-a.anchor.x,dy=330-a.anchor.y;if(Math.hypot(dx,dy)<1)break;const x=box.x+box.width/2,y=box.y+box.height/2;await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+Math.max(-500,Math.min(500,dx)),y+Math.max(-180,Math.min(180,dy)),{steps:3});await page.mouse.up();await raf();}return box;};
 const shot=async(id,file)=>{const b=await center(id),a=(await actors()).find(a=>a.id===id);await page.mouse.move(b.x+10,b.y+b.height-10);await page.screenshot({path:out+'/'+file,clip:{x:b.x+b.width/2-250,y:b.y+40,width:500,height:430}});return a;};
 try{
  await page.goto(base);await motion.check();const rooms=await focus.locator('option').evaluateAll(es=>es.map(e=>({id:e.value,name:e.textContent})).filter(e=>e.id));
  for(const room of rooms){await page.request.get(base+'/__probe/scenario?name=contact-room&room='+room.id);await focus.selectOption(room.id);await ready(room.id);await page.getByRole('button',{name:'화면 맞춤',exact:true}).click();await raf();await canvas.screenshot({path:out+'/rooms/'+room.id+'.png'});
   const ids=(await actors()).map(a=>a.id),rr={...room,actors:[],phases:[]};report.rooms.push(rr);
   for(let i=0;i<8;i++)await page.getByRole('button',{name:'사무실 확대',exact:true}).click();await raf();
   for(const id of ids){const initial=(await actors()).find(a=>a.id===id),file='closeups/'+room.id+'-'+initial.station+'.png';const actor=await shot(id,file);rr.actors.push({file,actor});}
   const standing=(await actors()).filter(a=>a.gesture&&a.pose==='work-body');
   for(const s of standing){await center(s.id);await motion.uncheck();await raf();const phases=s.gesture.mode==='view'?['scan']:s.gesture.action==='shelf'?['contact','check','return','release']:s.gesture.action==='coffee'?['contact','brew','hold','return','release']:['contact','release','check'];
    for(const phase of phases){await page.waitForFunction(({id,phase})=>{const a=JSON.parse(document.querySelector('canvas.office-canvas')?.dataset.actors||'[]').find(a=>a.id===id);return a?.gesture?.phase===phase&&(phase!=='contact'||a.gesture.action!=='shelf'||a.gesture.book<.15)},{id:s.id,phase},{timeout:16000});const file='phases/'+room.id+'-'+s.station+'-'+phase+'.png';rr.phases.push({file,actor:await shot(s.id,file)});}
    await motion.check();await raf();
   }
  }
  return{report};
 }catch(e){report.errors.push(String(e));return{report,failed:true};}finally{await context.close();}
}
