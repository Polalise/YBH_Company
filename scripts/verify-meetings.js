// Playwright CLI integration against synthetic in-memory fixture; no model calls.
async page=>{
 const base=new URL(page.url()).origin,browser=page.context().browser(),errors=[];
 if(!['127.0.0.1','localhost'].includes(new URL(base).hostname)||['4310','4311'].includes(new URL(base).port))throw Error('Isolated fixture required');
 const assert=(condition,message)=>{if(!condition)throw Error(message);};
 for(const mobile of [false,true]){
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:1000},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'}),p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));
  try{
   await p.request.get(base+'/__mobile/scenario?name=reset');await p.request.get(base+'/__mobile/scenario?name=meeting-seed');await p.goto(base);
   const surface=p.locator(mobile?'.mobile-office':'.app');
   const open=async()=>{if(mobile)await p.getByRole('navigation',{name:'모바일 화면'}).getByRole('button',{name:'작업',exact:true}).click();const summary=surface.locator('.meeting-panel>summary');await summary.focus();await summary.press('Enter');await surface.getByText('실험 · AI 검토 역할 2개 · 한 파일 버전 · 최대 2발언 · 각 발언 120초 뒤 중단 요청',{exact:true}).waitFor();};await open();
   const panel=surface.locator('.meeting-panel');await panel.getByLabel('산출물이 있는 작업',{exact:true}).selectOption('meeting-task');await panel.getByLabel('검토 위치',{exact:true}).selectOption('fixture-root');await panel.getByLabel('파일 상대 경로',{exact:true}).fill('output/meeting/ui-fixture.md');await panel.getByRole('button',{name:'파일 내용 확인 · 모델 호출 없음',exact:true}).click();
   await panel.getByRole('region',{name:'회의 시작 전 확인'}).waitFor();const before=await p.request.get(base+'/api/meetings').then(r=>r.json()),draft=before.meetings.find(m=>m.state==='prepared');assert(draft&&draft.roles.every(r=>!r.runId),'prepare cannot dispatch');assert(await panel.getByRole('button',{name:'두 역할 검토 시작',exact:true}).isDisabled(),'consent required');
   await p.reload();await open();const row=panel.locator(`[data-meeting-id="${draft.id}"]`);await row.getByRole('button',{name:'이 파일 버전 확인',exact:true}).click();await panel.getByRole('checkbox').check();await panel.getByRole('button',{name:'두 역할 검토 시작',exact:true}).click();
   await row.getByRole('heading',{name:'합성 문서 자동 검토 · 두 발언 반환',exact:true}).waitFor();await row.getByRole('button',{name:'반환된 발언 보기',exact:true}).click();await row.getByText('앞선 발언과 의견 차이',{exact:false}).waitFor();await row.getByText('원문 1줄 · 합성 반례: 추가 기준을 확인해 주세요.',{exact:true}).waitFor();
   const post=body=>p.request.post(base+'/api/meetings',{headers:{Origin:base,'X-Office-Intent':'manual'},data:body});await Promise.all([post({type:'start',meetingId:draft.id,confirmHash:draft.hash}),post({type:'start',meetingId:draft.id,confirmHash:draft.hash})]);const after=await p.request.get(base+'/api/meetings').then(r=>r.json()),current=after.meetings.find(m=>m.id===draft.id);assert(current.roles.filter(r=>r.runId).length===2,'exactly two role runs');assert(!current.conclusion,'no automatic conclusion');
   await row.getByText('사용자 결론 기록',{exact:true}).click();await row.getByLabel('결정',{exact:true}).selectOption('hold');await row.getByLabel('직접 확인한 근거',{exact:true}).fill('의견 차이를 원문에서 추가 확인합니다.');await row.getByRole('button',{name:'결론 저장',exact:true}).click();await row.getByText('사용자 결론 · 보류 · 의견 차이를 원문에서 추가 확인합니다.',{exact:true}).waitFor();
   const snapshot=await p.request.get(base+'/api/snapshot').then(r=>r.json());assert(snapshot.board.tasks[0].state==='pending'&&!snapshot.board.collaborations.length,'manual board unchanged');
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');await row.scrollIntoViewIfNeeded();await p.screenshot({path:`output/playwright/meetings-${mobile?'mobile':'desktop'}.png`});
   await p.reload();await open();await panel.locator(`[data-meeting-id="${draft.id}"]`).getByText('사용자 결론 · 보류 · 의견 차이를 원문에서 추가 확인합니다.',{exact:true}).waitFor();const final=await p.request.get(base+'/api/meetings').then(r=>r.json());assert(final.meetings.find(m=>m.id===draft.id).roles[0].runId===current.roles[0].runId,'reload cannot replay');
  }finally{await context.close();}
 }
 assert(!errors.length,errors.join('\n'));console.log(JSON.stringify({desktop:true,touchMobile:true,consent:true,twoRoles:true,disagreement:true,manualConclusion:true,reloadNoReplay:true,pageErrors:errors,modelCalls:0}));
}
