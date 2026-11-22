// Playwright CLI run-code against scripts/mobile-runtime-probe.ts, never production.
async (page,adapter)=>{
 if(!adapter||adapter.adapter!=='ybh-attention-meetings-capture/v1'||adapter.caseName!=='attention'||!/^http:\/\/127\.0\.0\.1:[0-9]+$/.test(adapter.base)||!/^([a-f0-9]{8}-){0}[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(adapter.fixtureId)||!/^[a-f0-9]{64}$/.test(adapter.fixtureToken)||typeof adapter.writeOutput!=='function')throw Error('Direct fixed-path capture is disabled; use node scripts/run-attention-meetings-capture.mjs --case attention --root <owned-worktree> --cli <existing-cli>');
 const base=adapter.base,browser=page.context().browser(),results=[],errors=[];
 if(new URL(base).port==='4310'||!['127.0.0.1','localhost'].includes(new URL(base).hostname))throw Error('Use an isolated loopback fixture.');
 const assert=(ok,message)=>{if(!ok)throw Error(message);};
 const scenario=async(p,name)=>{const response=await p.request.get(base+'/__mobile/scenario?name='+name);assert(response.ok(),'fixture '+name);return response.json();};
 for(const mode of ['desktop','mobile','denied','unsupported','blocked-storage','delivery-failure']){
  let phase='context';const context=await browser.newContext({serviceWorkers:'block',extraHTTPHeaders:{Authorization:'Bearer '+adapter.fixtureToken},viewport:{width:mode==='mobile'?390:1360,height:mode==='mobile'?844:950}});let p;
  try{p=await context.newPage();phase='navigation';
   p.on('pageerror',()=>errors.push('page-error'));
   await p.addInitScript(({mode})=>{
    window.__notifications=[];window.__sounds=0;window.__permission='default';window.__hidden=false;
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>window.__hidden});
    if(mode==='unsupported')Object.defineProperty(window,'Notification',{configurable:true,value:undefined});
    else Object.defineProperty(window,'Notification',{configurable:true,value:class{
     static get permission(){return mode==='denied'?'denied':window.__permission;}
     static async requestPermission(){window.__permission='granted';return 'granted';}
     constructor(title,options){if(mode==='delivery-failure')throw Error('Unsupported notification constructor');window.__notifications.push({title,...options});}close(){}
    }});
    window.AudioContext=class{state='running';currentTime=0;destination={};async resume(){this.state='running';}async close(){this.state='closed';}createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){}};}createOscillator(){return {frequency:{value:0},connect(){},disconnect(){},start(){window.__sounds++;},stop(){}};}};
    if(mode==='blocked-storage'){const get=Storage.prototype.getItem,set=Storage.prototype.setItem;Storage.prototype.getItem=function(key){if(key.startsWith('devspace:attention:'))throw Error('blocked');return get.call(this,key);};Storage.prototype.setItem=function(key,value){if(key.startsWith('devspace:attention:'))throw Error('blocked');return set.call(this,key,value);};}
   },{mode});
   await scenario(p,'reset');await p.goto(base);const surface=p.locator(mode==='mobile'?'.mobile-office':'.app'),panel=surface.getByRole('region',{name:'주의 사건 목록'});
   await surface.locator(mode==='mobile'?'.mo-connection':'.connection.connected').waitFor();await panel.getByRole('button',{name:'사건 목록 열기',exact:true}).click();await panel.getByText('과거 기록 · 알림 제외').first().waitFor();
   assert((await p.evaluate(()=>window.__notifications.length))===0,'bootstrap must be quiet');
   await panel.getByText('알림 설정',{exact:true}).click();
   if(['denied','unsupported'].includes(mode)){
    assert(await panel.getByRole('checkbox',{name:'입력 요청 브라우저 알림',exact:true}).isDisabled(),'permission fallback');
    await scenario(p,'attention-input');await panel.locator('[data-incident-kind=input]').filter({hasText:'합성 입력 요청'}).waitFor();
    await panel.locator('[data-incident-kind=input]').last().waitFor();results.push({mode,fallback:true});console.log(JSON.stringify({mode,passed:true}));continue;
   }
   await panel.getByRole('button',{name:'브라우저 알림 허용',exact:true}).click();
   await panel.getByRole('checkbox',{name:'입력 요청 브라우저 알림',exact:true}).check();await panel.getByRole('checkbox',{name:'입력 요청 소리',exact:true}).check();
   await panel.getByRole('checkbox',{name:'연결 단절 브라우저 알림',exact:true}).check();await panel.getByRole('checkbox',{name:'연결 복구 브라우저 알림',exact:true}).check();
   phase='events';const before=await p.request.get(base+'/api/snapshot').then(r=>r.json());await scenario(p,'attention-input');
   const request=panel.locator('[data-incident-kind=input]').first();await request.waitFor();
   await p.waitForFunction(mode=>mode==='delivery-failure'?document.body.textContent.includes('알림을 표시하지 못했습니다'):window.__notifications.length===1,mode);
   assert(await p.evaluate(()=>window.__sounds===1),'selected sound');
   const initialCount=await panel.locator('li').count();await scenario(p,'attention-replay');await p.waitForTimeout(150);assert((await panel.locator('li').count())===initialCount,'replay duplicates');
   await scenario(p,'attention-failure');await panel.locator('[data-incident-kind=failure]').filter({hasText:'다른 검증 프로젝트'}).waitFor();
   assert(await p.evaluate(mode=>window.__notifications.length===(mode==='delivery-failure'?0:1),mode),'unselected failure must be quiet');
   phase='evidence';const input=panel.locator('[data-incident-kind=input]').first();await input.getByRole('button',{name:'세션·근거 보기'}).click();await surface.getByRole('region',{name:'선택한 사건 근거'}).waitFor();
   const after=await p.request.get(base+'/api/snapshot').then(r=>r.json());assert(after.sessions.find(s=>s.id===before.sessions[0].id).activity==='input','navigation cannot resolve input');
   phase='confirmation';await input.getByRole('button',{name:'확인 처리',exact:true}).click();await panel.getByRole('checkbox',{name:'확인한 사건 포함',exact:true}).check();await panel.getByRole('button',{name:'미확인으로 되돌리기',exact:true}).waitFor();
   phase='background';await scenario(p,'attention-past');assert(await p.evaluate(mode=>window.__notifications.length===(mode==='delivery-failure'?0:1),mode),'historical must be quiet');
   await p.evaluate(()=>{window.__hidden=true;document.dispatchEvent(new Event('visibilitychange'));});await scenario(p,'attention-input');await p.waitForTimeout(150);
   await p.evaluate(()=>{window.__hidden=false;document.dispatchEvent(new Event('visibilitychange'));});await scenario(p,'attention-replay');await p.waitForTimeout(150);
   assert(await p.evaluate(mode=>window.__notifications.length===(mode==='delivery-failure'?0:1),mode),'background and foreground catchup quiet');
   if(mode==='blocked-storage')assert((await panel.textContent()).includes('이번 화면에서만 유지'),'blocked storage fallback');
   phase='connection';await scenario(p,'disconnect');await panel.locator('[data-incident-kind=disconnected]').filter({hasNotText:'과거 기록 · 알림 제외'}).waitFor();
   await scenario(p,'restore');await panel.locator('[data-incident-kind=recovered]').filter({hasNotText:'과거 기록 · 알림 제외'}).waitFor({timeout:15000});
   const count=await p.evaluate(()=>window.__notifications.length);assert(count===(mode==='delivery-failure'?0:3),'connection transitions once');
   if(mode==='desktop'||mode==='mobile'){
    await p.evaluate(()=>{window.__hidden=true;document.dispatchEvent(new Event('visibilitychange'));});
    await scenario(p,'disconnect');await p.waitForTimeout(150);await scenario(p,'restore');
    await p.evaluate(()=>{window.__hidden=false;document.dispatchEvent(new Event('visibilitychange'));});
    await surface.locator(mode==='mobile'?'.mo-connection[aria-label="관찰기 연결됨"]':'.connection.connected').waitFor({timeout:15000});
    assert(await p.evaluate(count=>window.__notifications.length===count,count),'background connection recovery must remain quiet');
   }
   phase='reload';await p.reload();await panel.waitFor();await surface.locator(mode==='mobile'?'.mo-connection':'.connection.connected').waitFor();await panel.getByRole('button',{name:'사건 목록 열기',exact:true}).click();
   assert(await p.evaluate(()=>window.__notifications.length===0),'reload quiet');
   if(mode!=='blocked-storage'){await panel.getByRole('checkbox',{name:'확인한 사건 포함',exact:true}).check();const expand=panel.getByRole('button',{name:/목록 펼치기/});if(await expand.count())await expand.click();await panel.getByRole('button',{name:'미확인으로 되돌리기',exact:true}).waitFor();}
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
   if(mode==='desktop'||mode==='mobile'){
    phase='image-write';await panel.getByRole('heading',{name:/확인이 필요한 사건/}).scrollIntoViewIfNeeded();await adapter.writeOutput(`images/attention-${mode}.png`,await p.screenshot({fullPage:false}));
    if(mode==='mobile'){await p.setViewportSize({width:740,height:390});await panel.getByRole('heading',{name:/확인이 필요한 사건/}).scrollIntoViewIfNeeded();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'landscape overflow');await adapter.writeOutput('images/attention-landscape.png',await p.screenshot({fullPage:false}));}
   }
   results.push({mode,selection:true,replayQuiet:true,confirmation:true,backgroundQuiet:true,connection:true,reloadQuiet:true});console.log(JSON.stringify({mode,passed:true}));
  }catch(error){if(p)try{const v=p.viewportSize(),name=v?.width===740?'landscape':mode==='mobile'?'mobile':'desktop';await adapter.writeOutput('images/attention-'+name+'-failure.png',await p.screenshot({fullPage:false,timeout:5000}));}catch{}throw Object.assign(Error('Attention verification failed'),{capturePhase:phase,captureMode:mode,captureFailureKind:error?.name==='TimeoutError'?'timeout':typeof error?.message==='string'&&error.message.includes('strict mode violation')?'selector-strict':'verification'});}finally{await context.close();}
 }
 assert(errors.length===0,'page errors: '+errors.join('; '));return {passed:true,checks:results.map(r=>r.mode),errors:[]};
}
