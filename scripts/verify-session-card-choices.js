// Playwright CLI run-code against session-card-choices-probe.ts, with isolated synthetic data.
async page=>{
 const base=new URL(page.url()).origin;if(!['localhost','127.0.0.1'].includes(new URL(base).hostname)||new URL(base).port==='4310')throw Error('Owned loopback fixture required');
 const assert=(ok,message)=>{if(!ok)throw Error(message);},browser=page.context().browser(),results=[],errors=[];
 for(const mobile of [false,true]){
  const context=await browser.newContext({hasTouch:mobile,viewport:{width:mobile?390:1360,height:mobile?844:950},reducedMotion:'reduce'}),p=await context.newPage(),requests=[];
  await context.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push({method:r.method(),path:new URL(r.url()).pathname}));
  try{
   const before=await(await p.request.get(base+'/__proof')).json();await p.goto(base);const surface=p.locator(mobile?'.mobile-office':'.app');await surface.locator(mobile?'.mo-connection':'.connection.connected').waitFor();
   const nav=surface.getByRole('navigation',{name:'모바일 화면',exact:true}),tab=async name=>{if(mobile)await nav.getByRole('button',{name,exact:true}).click();};
   await tab('직원');await surface.getByLabel('세션 검색',{exact:true}).fill('codex-0');await surface.locator(mobile?'.mo-employee':'.session-row').first().click();
   const links=surface.getByRole('region',{name:'선택 세션의 수동 지정 카드',exact:true});await links.getByText('진행/차단 수동 지정 12개',{exact:false}).waitFor();assert(await links.locator('button').count()===10,'ten bounded alternatives');assert((await links.innerText()).includes('표시하지 않은 수동 지정 2개'),'omitted count');assert(!(await links.innerText()).includes('PRIVATE_CARD_CANARY'),'unrelated titles excluded');assert(!(await links.innerText()).includes('대안 카드 11'),'outside display bound');
   await tab('작업');await surface.getByRole('button',{name:'작업 추가',exact:true}).click();const taskDraft=surface.locator('.task-board input[name="title"]');await taskDraft.fill('보존할 작업 초안');
   await tab('기록');const history=surface.locator('.history-handoff');if(!mobile)await history.locator('summary').first().click();await history.getByRole('button',{name:'조회 적용',exact:true}).click();await history.locator('.history-records input[type="checkbox"]').first().waitFor();await history.locator('.history-records input[type="checkbox"]').first().check();await history.getByRole('button',{name:'선택 근거로 인계 초안 만들기',exact:true}).click();const notes=history.getByRole('textbox',{name:'수동 메모',exact:true,includeHidden:true}),preview=history.getByRole('textbox',{name:'인계 묶음 미리보기',exact:true,includeHidden:true});await notes.fill('보존할 인계 초안');const oldPreview=await preview.inputValue(),scope=await history.locator('.history-scope').textContent(),queries=requests.filter(r=>r.path==='/api/history').length;
   await tab('직원');await links.scrollIntoViewIfNeeded();await p.screenshot({path:`output/playwright/card-choices-${mobile?'mobile':'desktop'}-detail.png`});
   for(const position of [2,3,10]){
    await tab('직원');const button=links.getByRole('button',{name:'수동 카드 보기 · 대안 카드 '+(position===3?2:position)+' · '+position+'번째',exact:true});await button.scrollIntoViewIfNeeded();if(mobile)await button.tap();else{await button.focus();await button.press('Enter');}
    const expected=(mobile?'mobile-':'')+'task-card-'+position;await p.waitForFunction(expected=>document.activeElement?.id===expected,expected);assert(await taskDraft.inputValue()==='보존할 작업 초안','board draft preserved');assert(await notes.inputValue()==='보존할 인계 초안','handoff draft preserved');assert(await preview.inputValue()===oldPreview,'handoff evidence unchanged');assert(await history.locator('.history-scope').textContent()===scope,'history conditions unchanged');assert(await history.locator('.history-records input:checked').count()===1,'history selection preserved');
   }
   assert(requests.filter(r=>r.path==='/api/history').length===queries&&queries===1,'no extra History query');assert(!requests.some(r=>!['GET','HEAD'].includes(r.method)),'no application writes');const after=await(await p.request.get(base+'/__proof')).json();assert(JSON.stringify(before)===JSON.stringify(after),'source/manual state unchanged');
   if(mobile){await p.setViewportSize({width:740,height:390});assert(await taskDraft.inputValue()==='보존할 작업 초안','landscape retains draft');assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'landscape overflow');}
   await p.screenshot({path:`output/playwright/card-choices-${mobile?'mobile':'desktop'}-target.png`});results.push({mobile,alternatives:12,shown:10,omitted:2,explicitTargets:[2,3,10],duplicateTitlesDistinguished:true,exactFocus:true,boardAndHandoffDraftPreserved:true,historyQueries:queries,extraQueries:0,appWrites:0,serverStateUnchanged:true});
  }catch(e){await p.screenshot({path:`output/playwright/card-choices-${mobile?'mobile':'desktop'}-failure.png`}).catch(()=>{});throw e;}finally{await context.close();}
 }
 assert(!errors.length,errors.join('\n'));return {passed:true,results,pageErrors:errors,physicalDevice:false,actualTaskStatusCertified:false};
}
