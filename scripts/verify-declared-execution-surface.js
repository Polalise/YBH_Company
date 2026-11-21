// Synthetic records, real public API/SSE and shared PC/mobile controls. No native IME/NVDA claim.
async page=>{
 const base=new URL(page.url()).origin,stamp=Date.now(),results=[],errors=[];
 if(new URL(base).port!=='4391')throw Error('Owned isolated fixture only');const assert=(value,message)=>{if(!value)throw Error(message);};
 for(const mode of ['desktop','mobile']){
  const context=await page.context().browser().newContext({viewport:{width:mode==='mobile'?390:1360,height:mode==='mobile'?844:950},hasTouch:mode==='mobile'}),p=await context.newPage(),writes=[];
  try{
   p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.method()!=='GET')writes.push(r.method());});const scenario=async name=>p.request.get(base+'/__mobile/scenario?name='+name).then(r=>r.json());
   const setup=await scenario('reset');await scenario('declared-surface-seed');const before=await p.request.get(base+'/api/snapshot').then(r=>r.json());assert(before.observer.support.length===25,'original support25');assert(!JSON.stringify(before).includes('SYNTHETIC_DECLARATION_PRIVATE'),'no raw declaration payload');
   await p.goto(base);await p.bringToFront();const surface=p.locator(mode==='mobile'?'.mobile-office':'.app'),index=surface.locator('.project-workbench'),activate=async locator=>mode==='mobile'?locator.tap():locator.press('Enter');await index.getByText(/^통합 관제 작업대/).click();
   const cases=[[setup.ids.cat,'앱','과거 복원만 확인'],[setup.ids.rabbit,'CLI','새 신호 수신 근거 있음'],[setup.ids.dog,'미확인','명시 선언이 없거나'],[setup.ids.bear,'미확인','서로 모순'],['mobile-processing','미확인','하위·구조화'],['mobile-work','미확인','명시 선언이 없거나']];
   for(const [id,label,reason]of cases){
    const opener=index.locator('[data-workbench-open="'+id+'"]');await opener.focus();await activate(opener);const evidence=surface.locator('[data-workbench-session="'+id+'"] .observation-evidence'),summary=evidence.locator(':scope > summary');await summary.focus();await activate(summary);
    await evidence.getByText('실행 표면의 기록상 선언: '+label+' · 부분 메타데이터',{exact:true}).waitFor();const text=await evidence.innerText();assert(text.includes(reason),'reason/receipt '+id);assert(text.includes('실제 앱/CLI 실행·현재 연결·설치본 귀속을 인증하지 않습니다.'),'no runtime authentication');assert(!/SYNTHETIC_DECLARATION_PRIVATE|Codex Desktop|codex_cli_rs/.test(text),'raw metadata not exported');
    const expected=before.observer.support.filter(row=>row.provider===before.sessions.find(s=>s.id===id).provider);assert(await evidence.locator(':scope > ul').first().locator(':scope > li').count()===expected.length,'support row count unchanged');
    if(mode==='desktop'){await summary.focus();await p.keyboard.press('Space');assert(!await evidence.evaluate(e=>e.open),'Space closes');await p.keyboard.press('Enter');assert(await evidence.evaluate(e=>e.open),'Enter opens');}
   }
   const cat=index.locator('[data-workbench-open="'+setup.ids.cat+'"]');await cat.focus();await activate(cat);const evidence=surface.locator('[data-workbench-session="'+setup.ids.cat+'"] .observation-evidence');if(!await evidence.evaluate(e=>e.open))await activate(evidence.locator(':scope > summary'));
   await scenario('declared-surface-change');await evidence.getByText('실행 표면의 기록상 선언: CLI · 부분 메타데이터',{exact:true}).waitFor();const changed=await p.request.get(base+'/api/snapshot').then(r=>r.json());assert(changed.lastSeq===before.lastSeq,'declaration-only SSE without invented event');assert(JSON.stringify(changed.events)===JSON.stringify(before.events),'events unchanged');
   await scenario('declared-surface-invalid');await evidence.getByText('실행 표면의 기록상 선언: 미확인 · 부분 메타데이터',{exact:true}).waitFor();const invalid=await p.request.get(base+'/api/snapshot').then(r=>r.json());assert(!Object.hasOwn(invalid.sessions.find(s=>s.id===setup.ids.cat),'declaredExecutionSurface'),'invented runtime verified stripped');assert(!JSON.stringify(invalid).includes('SYNTHETIC_DECLARATION_PRIVATE'),'invalid canary stripped');
   await scenario('declared-surface-legacy');await evidence.getByText('명시 선언이 없거나 구형 자료에서 제공하지 않았습니다.',{exact:true}).waitFor();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal overflow');await evidence.scrollIntoViewIfNeeded();await evidence.screenshot({path:'output/declared-execution-surface/'+mode+'-evidence-'+stamp+'.png'});await p.screenshot({path:'output/declared-execution-surface/'+mode+'-page-'+stamp+'.png',fullPage:true});
   assert(writes.length===0,'no mutation/upload requests');results.push({mode,cases:cases.length,metadataOnlySse:true,legacyUnknown:true,invalidClaimsStripped:true,writes:0});
  }finally{await context.close();}
 }
 assert(errors.length===0,'page errors');return {stamp,results,errors,nativeImeNvda:'not-tested',providerCalls:0};
}
