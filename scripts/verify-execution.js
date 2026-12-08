// Playwright CLI, synthetic adapter in mobile-runtime-probe; no model calls.
async page=>{
 const base=new URL(page.url()).origin,browser=page.context().browser(),errors=[];if(!['127.0.0.1','localhost'].includes(new URL(base).hostname)||['4310','4311'].includes(new URL(base).port))throw Error('Isolated fixture required');
 const assert=(v,m)=>{if(!v)throw Error(m);};
 for(const mobile of [false,true]){
  const context=await browser.newContext({serviceWorkers:'block',viewport:mobile?{width:390,height:844}:{width:1440,height:1000},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'}),p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));
  try{
   await p.request.get(base+'/__mobile/scenario?name=reset');await p.request.get(base+'/__mobile/scenario?name=execution-seed');await p.goto(base);
   const surface=p.locator(mobile?'.mobile-office':'.app');
   const panel=surface.locator('.execution-panel');
   const ready=panel.getByText('합성 실행 어댑터 · 실제 모델 호출 없음',{exact:true});
   const open=async(waitForView=true)=>{if(mobile)await p.getByRole('navigation',{name:'모바일 화면'}).getByRole('button',{name:'작업',exact:true}).click();const summary=panel.locator(':scope>summary');await summary.focus();await summary.press('Enter');if(waitForView)await ready.waitFor();};
   const endpoint=base+'/api/execution',pollAlert=panel.getByRole('alert').filter({hasText:'실행 상태를 읽지 못했습니다.'});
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
   await panel.getByLabel('작업 카드',{exact:true}).selectOption('run-task-0');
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

   await panel.getByLabel('허용된 별도 worktree',{exact:true}).selectOption('fixture-root');await panel.getByRole('button',{name:'실행 내용 확인',exact:true}).click();
   await actionAlert.waitFor({timeout:10000});
   failPoll=true;
   await pollAlert.waitFor({timeout:10000});
   failPoll=false;
   await pollAlert.waitFor({state:'hidden',timeout:10000});
   if(!await actionAlert.isVisible())throw Error('poll recovery must preserve the action failure');
   if(posts!==1)throw Error('only the explicit action can send a POST');
   await p.unroute(endpoint);
   const prepare=async(task)=>{await panel.getByLabel('작업 카드',{exact:true}).selectOption(task);await panel.getByLabel('허용된 별도 worktree',{exact:true}).selectOption('fixture-root');await panel.getByRole('button',{name:'실행 내용 확인',exact:true}).click();await panel.getByRole('region',{name:'실행 전 확인'}).waitFor();return (await p.request.get(base+'/api/execution').then(r=>r.json())).runs.find(r=>r.taskId===task&&r.state==='prepared');};
   const draft=await prepare('run-task-0');assert(!draft.threadId,'prepare must not dispatch');await p.reload();await open();
   await panel.locator(`[data-run-id="${draft.id}"]`).getByRole('button',{name:'이 준비 내용 확인',exact:true}).click();await panel.getByRole('button',{name:'읽기 전용 Codex 실행 시작',exact:true}).click();
   const completed=panel.locator(`[data-run-id="${draft.id}"]`);await completed.getByRole('heading',{name:'합성 실행 결과 확인 · 응답 반환',exact:true}).waitFor();
   const post=()=>p.request.post(base+'/api/execution',{headers:{Origin:base,'X-Office-Intent':'manual'},data:{type:'start',runId:draft.id}});await Promise.all([post(),post()]);
   await completed.getByRole('button',{name:'이 실행의 응답 보기',exact:true}).click();await completed.getByText('합성 검증 답변 · 실제 모델 호출 없음',{exact:true}).waitFor();assert((await p.request.get(base+'/api/snapshot').then(r=>r.json())).board.tasks[0].state==='pending','manual card unchanged');
   const cancel=await prepare('run-task-1');await panel.getByRole('button',{name:'읽기 전용 Codex 실행 시작',exact:true}).click();const cancelling=panel.locator(`[data-run-id="${cancel.id}"]`);await cancelling.getByRole('button',{name:'이 소유 실행 중단 요청',exact:true}).click();await cancelling.getByRole('heading',{name:'합성 중단 검증 · 중단 요청 중',exact:true}).waitFor();await cancelling.getByRole('heading',{name:'합성 중단 검증 · 중단 확인',exact:true}).waitFor();
   const fail=await prepare('run-task-2');await panel.getByRole('button',{name:'읽기 전용 Codex 실행 시작',exact:true}).click();const failed=panel.locator(`[data-run-id="${fail.id}"]`);await failed.getByRole('heading',{name:'합성 실패 검증 · 실행 실패',exact:true}).waitFor();await failed.getByText('실행 근거와 식별자',{exact:true}).click();await failed.getByText('명령 결과 1개 · 실패 1개 · 결과 미확인 0개',{exact:true}).waitFor();
   const before=await p.request.get(base+'/api/execution').then(r=>r.json());await p.reload();await open();const after=await p.request.get(base+'/api/execution').then(r=>r.json());assert(before.runs.length===after.runs.length,'reload cannot create work');assert(after.runs.find(r=>r.id===draft.id).threadId===before.runs.find(r=>r.id===draft.id).threadId,'idempotent original id');
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');await panel.scrollIntoViewIfNeeded();await p.screenshot({path:`output/playwright/execution-${mobile?'mobile':'desktop'}.png`});
  }finally{await context.close();}
 }
 assert(!errors.length,errors.join('\n'));console.log(JSON.stringify({desktop:true,mobile:true,pageErrors:errors,modelCalls:0}));
}
