async page=>{
 const base=new URL(page.url()).origin,browser=page.context().browser();
 const expect=(value,message)=>{if(!value)throw Error(message);};
 for(const mobile of [false,true]){
  const context=await browser.newContext({serviceWorkers:'block',viewport:mobile?{width:390,height:844}:{width:1440,height:1000},hasTouch:mobile,isMobile:mobile});
  try{
   const p=await context.newPage(),errors=[];
   await context.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
   p.on('pageerror',error=>errors.push(error.message));
   const panel=p.locator(mobile?'.mobile-office .execution-panel':'.app .execution-panel');
   const open=async()=>{
    if(mobile)await p.getByRole('navigation',{name:'모바일 화면'}).getByRole('button',{name:'작업',exact:true}).click();
    await panel.locator(':scope>summary').click();
    await panel.getByText('합성 검증 서버',{exact:true}).waitFor();
   };
   await p.goto(base);await open();
   const snapshot=()=>p.request.get(base+'/api/snapshot').then(response=>response.json());
   const baseline=await snapshot();
   const prepare=async(task)=>{
    await panel.getByLabel('작업 카드',{exact:true}).selectOption(task);
    await panel.getByLabel('허용된 별도 worktree',{exact:true}).selectOption('root');
    await panel.getByLabel('실행 모드',{exact:true}).selectOption('report');
    await panel.getByLabel('보고 지침을 연결할 직원',{exact:true}).selectOption({index:1});
    await panel.getByRole('checkbox',{name:'간결한 존댓말',exact:true}).check();
    await panel.getByRole('button',{name:'실행 내용 확인',exact:true}).click();
   };
   await prepare('task');
   const region=panel.getByRole('region',{name:'실행 전 확인'});
   await region.getByText('보고 작성 지침 간결한 존댓말로 보고합니다.',{exact:true}).waitFor();
   const prepared=await p.request.get(base+'/api/execution').then(r=>r.json());
   let run=prepared.runs.find(run=>run.reportStyle&&run.state==='prepared');
   expect(!run.threadId && !JSON.stringify(prepared.runs).includes('간결한 존댓말로 보고합니다.'),'preview must stay out of the list');
   {
    const preview=await p.request.get(base+'/api/execution?preview='+run.id).then(r=>r.json());
    const listing=await p.request.get(base+'/api/directory').then(r=>r.json());
    const selected=listing.employees[0];
    const saved=await p.request.post(base+'/api/directory',{headers:{Origin:base,'X-Office-Intent':'manual'},data:{type:'employee.save',generation:listing.generation,revision:listing.revision,data:{id:selected.id,name:selected.name,species:selected.species,speakingStyle:'UI_CHANGED_FIXTURE'}}});
    expect(saved.ok(),'fixture profile edit');
    const rejected=await p.request.post(base+'/api/execution',{headers:{Origin:base,'X-Office-Intent':'manual'},data:{type:'start',runId:run.id,confirmation:preview.reportPreview.confirmation}});
    expect(rejected.status()===409,'stale confirmation must be rejected by the server');
    await region.getByRole('status').filter({hasText:'조건이 바뀌었거나'}).waitFor();
    expect(await region.locator('pre').count()===0,'stale preview text must be hidden');
    expect(await region.getByRole('button',{name:'확인하고 시작'}).isDisabled(),'stale prepared run must not start');
    await region.getByRole('button',{name:'새 준비 선택'}).click();
    await panel.getByRole('button',{name:'실행 내용 확인',exact:true}).click();
    await region.locator('pre').waitFor();
    const current=await p.request.get(base+'/api/execution').then(r=>r.json());
    const next=current.runs.find(value=>value.reportStyle&&value.state==='prepared');
    expect(next.id!==run.id,'new preparation must have a new identity');
    run=next;
   }
   await p.reload();await open();
   await panel.locator('[data-run-id="'+run.id+'"]').getByRole('button',{name:'이 준비 내용 확인'}).click();
   await region.getByText('보고 작성 지침 간결한 존댓말로 보고합니다.',{exact:true}).waitFor();
   await region.getByRole('button',{name:'확인하고 시작',exact:true}).click();
   const record=panel.locator('[data-run-id="'+run.id+'"]');
   await record.getByRole('button',{name:'생성된 보고 보기',exact:true}).click();
   await record.getByText('합성 응답 <b>평문</b>',{exact:true}).waitFor();
   expect(await record.locator('pre b').count()===0,'result must stay plain text');
   await prepare('cancel');
   await region.locator('pre').waitFor();
   const cancelling=(await p.request.get(base+'/api/execution').then(r=>r.json())).runs.find(value=>value.taskId==='cancel'&&value.state==='prepared');
   await region.getByRole('button',{name:'확인하고 시작',exact:true}).click();
   const cancelRecord=panel.locator('[data-run-id="'+cancelling.id+'"]');
   await cancelRecord.getByRole('button',{name:'이 소유 실행 중단 요청',exact:true}).click();
   await cancelRecord.getByRole('heading',{name:'합성 중단 보고 · 중단 확인',exact:true}).waitFor();
   const after=await snapshot();
   for(const key of ['board','events','sessions','lastSeq'])expect(JSON.stringify(after[key])===JSON.stringify(baseline[key]),key+' must remain unchanged');
   expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page must fit viewport');
   expect(await panel.evaluate(node=>node.scrollWidth<=node.clientWidth+1),'execution panel must fit viewport');
   expect(errors.length===0,'page error '+errors.join('; '));
  }finally{await context.close();}
 }
 return 'REPORT_UI_PASSED';
}