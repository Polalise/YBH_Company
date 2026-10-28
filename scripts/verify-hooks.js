// Real built App + HTTP/SSE; synthetic signals only, isolated port and memory database.
async page=>{
 const base=new URL(page.url()).origin,browser=page.context().browser(),results=[],errors=[];
 if(new URL(base).port==='4310'||!['127.0.0.1','localhost'].includes(new URL(base).hostname))throw Error('Use isolated loopback fixture.');
 const assert=(ok,message)=>{if(!ok)throw Error(message);};
 for(const mobile of [false,true]){
  const context=await browser.newContext({hasTouch:mobile,viewport:{width:mobile?390:1360,height:mobile?844:950}}),p=await context.newPage();
  try{
   p.on('pageerror',e=>errors.push(e.message));const scenario=async name=>{const r=await p.request.get(base+'/__mobile/scenario?name='+name);assert(r.ok(),'fixture '+name);return r.json();};
   const {ids}=await scenario('reset');await p.goto(base);const surface=p.locator(mobile?'.mobile-office':'.app');await surface.locator(mobile?'.mo-connection[aria-label="관찰기 연결됨"]':'.connection.connected').waitFor();
   if(mobile)await surface.getByRole('navigation',{name:'모바일 화면'}).getByRole('button',{name:'기록',exact:true}).click();
   assert(await surface.getByText(/선택 Hooks ·/).count()===0,'disabled hooks stay unobtrusive');
   const before=await p.request.get(base+'/api/snapshot').then(r=>r.json()),s=before.sessions.find(s=>s.id===ids.rabbit);
   await scenario('hook-permission');await surface.getByText(/이번 기동 처리 1건/).waitFor();
   if(mobile)await surface.getByRole('region',{name:'활동 기록',exact:true}).getByText('권한 요청 hook 관측 · 승인·실행 여부 미확인',{exact:true}).waitFor();
   else{await surface.locator('.session-row').filter({hasText:'검증 토끼'}).click();await surface.locator('.timeline').getByText('권한 요청 hook 관측 · 승인·실행 여부 미확인',{exact:true}).waitFor();}
   await scenario('hook-ended');await surface.getByText(/이번 기동 처리 2건/).waitFor();await (mobile?surface.getByRole('region',{name:'활동 기록',exact:true}):surface.locator('.timeline')).getByText('세션 종료 hook 관측 · 업무 완료와 별도',{exact:true}).waitFor();
   const after=await p.request.get(base+'/api/snapshot').then(r=>r.json());assert(JSON.stringify(after.sessions.find(s=>s.id===ids.rabbit))===JSON.stringify(s),'signals must not change tool/turn state');assert(after.events.filter(e=>e.kind==='tool.started'&&e.sessionId===ids.rabbit).length===before.events.filter(e=>e.kind==='tool.started'&&e.sessionId===ids.rabbit).length,'tool evidence remains single source');
   await scenario('hook-error');await surface.getByText(/Hooks 수신함 확인 실패/).waitFor();const errorSnapshot=await p.request.get(base+'/api/snapshot').then(r=>r.json());assert(errorSnapshot.observer.status==='watching'&&errorSnapshot.observer.hooks.status==='error','transcript observer remains separate');
   if(mobile){await p.setViewportSize({width:740,height:390});await surface.getByText(/Hooks 수신함 확인 실패/).waitFor();await p.setViewportSize({width:390,height:844});}
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow');await surface.getByText(/Hooks 수신함 확인 실패/).scrollIntoViewIfNeeded();await p.screenshot({path:`output/playwright/hooks-${mobile?'mobile':'desktop'}.png`});results.push({mobile,permission:true,sessionEnd:true,unchangedProjection:true,errorIsolation:true});
  }finally{await context.close();}
 }
 assert(!errors.length,errors.join('\n'));return {passed:true,results,errors};
}
