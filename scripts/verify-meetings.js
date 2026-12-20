// Playwright CLI integration against synthetic in-memory fixture; no model calls.
async (page,adapter)=>{
 if(!adapter||adapter.adapter!=='ybh-attention-meetings-capture/v1'||adapter.caseName!=='meetings'||!/^http:\/\/127\.0\.0\.1:[0-9]+$/.test(adapter.base)||!/^([a-f0-9]{8}-){0}[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(adapter.fixtureId)||!/^[a-f0-9]{64}$/.test(adapter.fixtureToken)||typeof adapter.writeOutput!=='function')throw Error('Direct fixed-path capture is disabled; use node scripts/run-attention-meetings-capture.mjs --case meetings --root <owned-worktree> --cli <existing-cli>');
 const base=adapter.base,browser=page.context().browser(),errors=[];
 if(!['127.0.0.1','localhost'].includes(new URL(base).hostname)||['4310','4311'].includes(new URL(base).port))throw Error('Isolated fixture required');
 const assert=(condition,message)=>{if(!condition)throw Error(message);};
 for(const mobile of [false,true]){
  const context=await browser.newContext({serviceWorkers:'block',extraHTTPHeaders:{Authorization:'Bearer '+adapter.fixtureToken},viewport:mobile?{width:390,height:844}:{width:1440,height:1000},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});let p;
  try{p=await context.newPage();p.on('pageerror',()=>errors.push('page-error'));
   await p.request.get(base+'/__mobile/scenario?name=reset');await p.request.get(base+'/__mobile/scenario?name=meeting-seed');await p.goto(base);
   const surface=p.locator(mobile?'.mobile-office':'.app');
   const panel=surface.locator('.meeting-panel');
   const ready=panel.getByText('실험 · AI 검토 역할 2개 · 한 파일 버전 · 최대 2발언 · 발언별 시간 경계에서 중단 요청',{exact:true});
   const open=async(waitForView=true)=>{if(mobile)await p.getByRole('navigation',{name:'모바일 화면'}).getByRole('button',{name:'작업',exact:true}).click();const summary=panel.locator(':scope>summary');await summary.focus();await summary.press('Enter');if(waitForView)await ready.waitFor();};
   const endpoint=base+'/api/meetings',pollAlert=panel.getByRole('alert').filter({hasText:'회의 상태를 읽지 못했습니다.'});
   const actionMessage='합성 상태 변경 실패',actionAlert=panel.getByRole('alert').filter({hasText:actionMessage});
   let failPoll=true,posts=0,pollGate;
   const isPoll=r=>r.url()===endpoint&&r.method()==='GET';
   await p.route(endpoint,async route=>{
    if(route.request().method()==='POST'){
     posts++;
     return route.fulfill({status:409,json:{error:actionMessage}});
    }else if(isPoll(route.request())){
     if(pollGate)await pollGate.promise;
     if(failPoll)return route.fulfill({status:503,json:{}});
    }
    return route.continue();
   });
   await open(false);await pollAlert.waitFor({timeout:10000});
   failPoll=false;
   await ready.waitFor({timeout:10000});
   await pollAlert.waitFor({state:'hidden',timeout:10000});
   if(posts!==0)throw Error('poll recovery cannot send a POST');

   const staleGate=Promise.withResolvers();
   pollGate=staleGate;
   await p.waitForRequest(isPoll,{timeout:10000});
   await panel.getByLabel('산출물이 있는 작업',{exact:true}).selectOption('meeting-task');
   failPoll=true;
   const staleResponse=p.waitForResponse(r=>isPoll(r.request())&&r.status()===503,{timeout:10000});
   staleGate.resolve();
   await staleResponse;
   const nextGate=Promise.withResolvers();
   pollGate=nextGate;
   try{
    await p.waitForRequest(isPoll,{timeout:10000});
    if(await pollAlert.isVisible())throw Error('obsolete poll failure must be ignored');
    failPoll=false;
   }finally{nextGate.resolve();pollGate=undefined;}

   await panel.getByLabel('검토 위치',{exact:true}).selectOption('fixture-root');await panel.getByLabel('파일 상대 경로',{exact:true}).fill('output/meeting/ui-fixture.md');await panel.getByRole('button',{name:'파일 내용 확인 · 모델 호출 없음',exact:true}).click();
   await actionAlert.waitFor({timeout:10000});
   failPoll=true;
   await pollAlert.waitFor({timeout:10000});
   failPoll=false;
   await pollAlert.waitFor({state:'hidden',timeout:10000});
   if(!await actionAlert.isVisible())throw Error('poll recovery must preserve the action failure');
   if(posts!==1)throw Error('only the explicit action can send a POST');
   await p.unroute(endpoint);
   await panel.getByLabel('검토 위치',{exact:true}).selectOption('fixture-root');await panel.getByLabel('파일 상대 경로',{exact:true}).fill('output/meeting/ui-fixture.md');await panel.getByRole('button',{name:'파일 내용 확인 · 모델 호출 없음',exact:true}).click();
   await panel.getByRole('region',{name:'회의 시작 전 확인'}).waitFor();const before=await p.request.get(base+'/api/meetings').then(r=>r.json()),draft=before.meetings.find(m=>m.state==='prepared');assert(draft&&draft.roles.every(r=>!r.runId),'prepare cannot dispatch');assert(await panel.getByRole('button',{name:'두 역할 검토 시작',exact:true}).isDisabled(),'consent required');
   await p.reload();await open();const row=panel.locator(`[data-meeting-id="${draft.id}"]`);await row.getByRole('button',{name:'이 파일 버전 확인',exact:true}).click();await panel.getByRole('checkbox').check();await panel.getByRole('button',{name:'두 역할 검토 시작',exact:true}).click();
   await row.getByRole('heading',{name:'합성 문서 자동 검토 · 두 발언 반환',exact:true}).waitFor();await row.getByRole('button',{name:'반환된 발언 보기',exact:true}).click();await row.getByText('앞선 발언과 의견 차이',{exact:false}).waitFor();await row.getByText('원문 1줄 · 합성 반례: 추가 기준을 확인해 주세요.',{exact:true}).waitFor();
   const post=body=>p.request.post(base+'/api/meetings',{headers:{Origin:base,'X-Office-Intent':'manual'},data:body});await Promise.all([post({type:'start',meetingId:draft.id,confirmHash:draft.hash}),post({type:'start',meetingId:draft.id,confirmHash:draft.hash})]);const after=await p.request.get(base+'/api/meetings').then(r=>r.json()),current=after.meetings.find(m=>m.id===draft.id);assert(current.roles.filter(r=>r.runId).length===2,'exactly two role runs');assert(!current.conclusion,'no automatic conclusion');
   await row.getByText('사용자 결론 기록',{exact:true}).click();await row.getByLabel('결정',{exact:true}).selectOption('hold');await row.getByLabel('직접 확인한 근거',{exact:true}).fill('의견 차이를 원문에서 추가 확인합니다.');await row.getByRole('button',{name:'결론 저장',exact:true}).click();await row.getByText('사용자 결론 · 보류 · 의견 차이를 원문에서 추가 확인합니다.',{exact:true}).waitFor();
   const snapshot=await p.request.get(base+'/api/snapshot').then(r=>r.json());assert(snapshot.board.tasks[0].state==='pending'&&!snapshot.board.collaborations.length,'manual board unchanged');

   const speechButton=row.getByRole('button',{name:'반환된 발언 보기',exact:true});
   const findings=row.getByText(/^원문 \d+줄 · /);
   await speechButton.waitFor({timeout:10000});
   assert(await findings.count()===2,'fixture must show both speech bodies before expiry');
   assert(current.note&&current.hash&&current.roles.every(role=>role.hash),'fixture must have terminal evidence and hashes');
   const resultUrl=endpoint+'?result='+encodeURIComponent(draft.id);
   const captured=Promise.withResolvers(),release=Promise.withResolvers();
   await p.route(resultUrl,async route=>{
    const response=await route.fetch({timeout:5000}).catch(()=>null);
    captured.resolve(response?.ok());
    if(!response)return route.abort();
    await release.promise;
    await route.fulfill({response});
   });
   await speechButton.click();
   try{
    assert(await captured.promise,'the delayed GET must have a successful response before expiry');
    await p.route(endpoint,async route=>{
     const response=await route.fetch(),view=await response.json();
     view.meetings.find(meeting=>meeting.id===draft.id).responsesAvailable=false;
     await route.fulfill({status:response.status(),json:view});
    });
    await speechButton.waitFor({state:'hidden',timeout:10000});
    assert(await findings.count()===0,'expired speech bodies must be removed from the DOM');
    await row.getByText(current.note,{exact:true}).waitFor();
    await row.getByText('버전·실행 근거',{exact:true}).click();
    await row.getByText('SHA-256 '+current.hash,{exact:true}).waitFor();
    for(const role of current.roles)await row.getByText('응답 해시 '+role.hash).waitFor();
    const delivered=p.waitForEvent('requestfinished',{predicate:r=>r.url()===resultUrl,timeout:10000});
    release.resolve();
    await delivered;
    assert(await findings.count()===0,'delayed speech bodies must stay absent');
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
    await row.scrollIntoViewIfNeeded();await adapter.writeOutput(`images/meetings-${mobile?'mobile':'desktop'}.png`,await p.screenshot());
    // Restore only the synthetic status flag to expose any stale client cache.
    await p.unroute(endpoint);
    await speechButton.waitFor({timeout:10000});
    assert(await findings.count()===0,'speech bodies must require a fresh GET after expiry');
   }finally{release.resolve();await p.unroute(resultUrl);}
   await p.reload();await open();await panel.locator(`[data-meeting-id="${draft.id}"]`).getByText('사용자 결론 · 보류 · 의견 차이를 원문에서 추가 확인합니다.',{exact:true}).waitFor();const final=await p.request.get(base+'/api/meetings').then(r=>r.json());assert(final.meetings.find(m=>m.id===draft.id).roles[0].runId===current.roles[0].runId,'reload cannot replay');
  }catch(error){if(p)try{await adapter.writeOutput(`images/meetings-${mobile?'mobile':'desktop'}-failure.png`,await p.screenshot({timeout:5000}));}catch{}throw Error('Meeting verification failed',{cause:error});}finally{await context.close();}
 }
 assert(!errors.length,errors.join('\n'));return {passed:true,checks:['desktop','mobile'],errors:[]};
}
