// playwright-cli -s=contact108 run-code --filename scripts/verify-contact-poses.js
async ownedPage=>{
 const targeted=ownedPage.url().endsWith('#standing');
 const out='output/playwright/contact-poses',base='http://127.0.0.1:4408';
 const context=await ownedPage.context().browser().newContext({viewport:{width:1600,height:1100},deviceScaleFactor:2});
 const page=await context.newPage(),report={synthetic:true,base,capturedAt:new Date().toISOString(),rooms:[],species:[],motion:[],mobile:[],errors:[]};
 const check=(v,m)=>{if(!v)throw Error(m);};
 page.on('pageerror',e=>report.errors.push(e.message));
 await page.addInitScript(()=>localStorage.setItem('devspace-office.appearances.v3',JSON.stringify({version:3,records:{'contact-0':'cat','contact-1':'rabbit','contact-2':'bear','contact-3':'dog','contact-4':'otter','contact-5':'penguin'}})));
 const canvas=page.locator('canvas.office-canvas'),focus=page.getByRole('combobox',{name:'확대할 방'});
 const actors=async()=>JSON.parse(await canvas.getAttribute('data-actors'));
 // Roster selection can scroll the scene offscreen. Bring it back before
 // waiting for actor metadata: the renderer intentionally sleeps offscreen.
 const ready=async(room)=>{await canvas.scrollIntoViewIfNeeded();await page.locator('.office-renderer[data-asset-status=ready]').waitFor();await page.waitForFunction(({n,room})=>{const aa=JSON.parse(document.querySelector('canvas.office-canvas')?.dataset.actors||'[]');return aa.length===n&&aa.every(a=>a.room===room);},{n:room==='executing'?6:4,room});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));};
 const scenario=async(room,name='contact-room')=>{const r=await page.request.get(base+'/__probe/scenario?name='+name+'&room='+room);check(r.ok(),'fixture response');};
 try{
  await page.goto(base);await page.getByRole('checkbox',{name:'움직임 줄이기'}).check();
  const rooms=await focus.locator('option').evaluateAll(es=>es.map(e=>({id:e.value,name:e.textContent})).filter(e=>e.id));
  for(const room of rooms){
   if(targeted)break;
   await scenario(room.id);await focus.selectOption(room.id);await ready(room.id);
   const aa=await actors();check(new Set(aa.map(a=>a.station)).size===aa.length,'duplicate station');
   for(const a of aa){if(a.contact)check(a.contact.painted,room.id+'/'+a.station+' unreachable '+a.contact.distance);}
   await canvas.screenshot({path:out+'/rooms/'+room.id+'.png'});report.rooms.push({...room,actors:aa});
  }
  const names=['cat','dog','bear','rabbit','fox','red-panda','deer','sheep','penguin','wolf','tiger','hamster','pig','hedgehog','otter','raccoon-dog'];
  const cases=[...['editing','reading','production','planning','quota','searching','lounge','testing'].map(room=>({room,key:room,id:['planning','quota','lounge','testing'].includes(room)?'contact-2':'contact-0'})),{room:'executing',key:'rack',id:'contact-2'},{room:'executing',key:'bench',id:'contact-4'},{room:'reading',key:'shelf',id:'contact-2'}];
  for(const {room,key,id}of cases){
   if(targeted&&!['rack','bench'].includes(key))continue;
   report.progress={room,key,step:'scenario'};
   await scenario(room);await focus.selectOption(room);await ready(room);
   await page.locator('.session-row').filter({hasText:id.slice(-4)}).click();
   for(const species of names){
    report.progress={room,key,species,step:'appearance'};
    await page.getByRole('combobox',{name:'직원 외형'}).selectOption(species);await ready(room);
    const a=(await actors()).find(a=>a.id===id);check(a?.species===species,room+'/'+species+' selection');
    if(!['planning','quota'].includes(room))check(a.contact?.painted,key+'/'+species+' missing contact '+JSON.stringify(a.contact));
    const box=await canvas.boundingBox(),width=260,height=220,x=Math.max(box.x,Math.min(box.x+a.rect.x+a.rect.width/2-width/2,box.x+box.width-width)),y=Math.max(box.y,Math.min(box.y+a.rect.y+a.rect.height/2-height/2,box.y+box.height-height));
    await page.screenshot({path:out+'/species/'+key+'-'+species+'.png',clip:{x,y,width,height}});
    report.species.push({room:key,sourceRoom:room,species,actor:a});
   }
  }
  if(targeted)return{report,html:''};
  // Wrist movement changes; pelvis/seat anchor stays fixed. The two screenshots
  // are evidence of different sampled phases, not independently authored frames.
  await scenario('editing');await focus.selectOption('editing');await ready('editing');await page.getByRole('checkbox',{name:'움직임 줄이기'}).uncheck();
  const samples=[];for(let i=0;i<16;i++){samples.push((await actors()).filter(a=>a.seated));await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));}
  for(const first of samples[0]){const all=samples.map(s=>s.find(a=>a.id===first.id));check(all.every(a=>a.anchor.x===first.anchor.x&&a.anchor.y===first.anchor.y),'pelvis bob');check(new Set(all.map(a=>a.contact?.target.y)).size>1,'typing wrist frozen');}
  await canvas.screenshot({path:out+'/motion/typing.png'});report.motion.push({case:'typing',samples});
  await page.getByRole('checkbox',{name:'움직임 줄이기'}).check();await ready('editing');const reduced=await actors();await page.evaluate(()=>new Promise(r=>setTimeout(r,180)));check(JSON.stringify(await actors())===JSON.stringify(reduced),'reduced motion changes');report.motion.push({case:'reduced',stable:true});
  const before=(await actors()).filter(a=>a.seated);await scenario('editing','contact-gap');await ready('editing');for(const a of (await actors()).filter(a=>a.seated)){const old=before.find(o=>o.id===a.id);check(a.pose==='desk-back'&&!a.contact,'gap pose/action');check(JSON.stringify(a.anchor)===JSON.stringify(old.anchor),'gap seat jump');}report.motion.push({case:'tool-gap',stable:true});
  await scenario('editing');await ready('editing');await scenario('editing','contact-offline');await page.waitForFunction(()=>JSON.parse(document.querySelector('canvas.office-canvas')?.dataset.actors||'[]').filter(a=>a.seated).every(a=>!a.contact));
  for(const a of (await actors()).filter(a=>a.seated)){const old=before.find(o=>o.id===a.id);check(a.pose==='desk-back'&&JSON.stringify(a.anchor)===JSON.stringify(old.anchor),'disconnected seat jump');}report.motion.push({case:'observer-disconnected',stable:true});
  await page.setViewportSize({width:390,height:844});
  for(const room of rooms){await scenario(room.id);await page.locator('.mobile-office').waitFor();await page.waitForFunction(()=>document.querySelector('.mo-scene canvas')?.dataset.ready==='true');check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile overflow');await page.screenshot({path:out+'/mobile/'+room.id+'.png',fullPage:true});report.mobile.push(room.id);}
  check(!report.errors.length,'browser errors '+report.errors.join(';'));
  const html='<!doctype html><html lang="ko"><meta charset="utf-8"><title>착석·도구 접점 개선</title><style>body{margin:24px;background:#eef2f6;color:#243243;font:16px/1.6 system-ui}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px}figure{margin:0;background:white}img{width:100%;display:block}figcaption{padding:10px}</style><h1>착석·도구 접점 개선</h1><p>격리 합성 직원 재현. 운영 활동 기록 아님. 손목과 도구 연출은 관측된 도구 활동을 표현하며 실제 물리 동작 증거가 아닙니다.</p><div class="grid">'+report.rooms.map(r=>'<figure><a href="rooms/'+r.id+'.png"><img src="rooms/'+r.id+'.png"></a><figcaption>'+r.name+'</figcaption></figure>').join('')+'</div>'+cases.map(({key})=>'<h2>'+key+'</h2><div class="grid">'+names.map(n=>'<figure><img loading="lazy" src="species/'+key+'-'+n+'.png"><figcaption>'+n+'</figcaption></figure>').join('')+'</div>').join('');
  return{report,html};
 }catch(e){report.errors.push(e.message);report.debug=await page.evaluate(()=>({status:document.querySelector('.office-renderer')?.dataset,actors:JSON.parse(document.querySelector('canvas.office-canvas')?.dataset.actors||'[]'),text:document.querySelector('.office-section')?.textContent,focus:document.querySelector('[aria-label="확대할 방"]')?.value}));await canvas.screenshot({path:out+'/failure.png'});return{report,html:'',failed:true};}finally{await context.close();}
}
