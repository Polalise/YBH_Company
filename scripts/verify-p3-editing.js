// Run via Playwright CLI against an empty isolated server at 4312.
async (page)=>{
  const base='http://127.0.0.1:4312',assert=(ok,message)=>{if(!ok)throw new Error(message);};
  assert(new URL(page.url()).origin===base,'Open the isolated server first');
  const peer=await page.context().newPage();await peer.goto(base);
  const snapshot=async()=>(await page.request.get(base+'/api/snapshot')).json();
  const initial=await snapshot();assert(!initial.board.tasks.length&&!initial.board.collaborations.length,'Use an empty verification database');
  const project=initial.projects.find(p=>initial.sessions.filter(s=>s.projectId===p.id).length>=2);assert(project,'Two fixture sessions are required');
  const owners=initial.sessions.filter(s=>s.projectId===project.id).slice(0,2);
  const change=(type,data)=>peer.evaluate(async({type,data})=>{const s=await fetch('/api/snapshot').then(r=>r.json());const r=await fetch('/api/board',{method:'POST',headers:{'Content-Type':'application/json','X-Office-Intent':'manual'},body:JSON.stringify({type,data,revision:s.board.revision})});const body=await r.json();if(!r.ok)throw new Error(body.error);return body;},{type,data});
  const update=(link,state,note)=>({id:link.id,taskId:link.taskId,kind:link.kind,requesterSessionId:link.requesterSessionId,reviewerSessionId:link.reviewerSessionId,state,note});
  const input={projectId:project.id,title:'P3 검토 초안 검증',dependsOn:[],acceptanceCriteria:['입력 보존'],completionNote:'',stage:'review',state:'pending',studioSeat:'document',artifact:{id:'p3-fixture',name:'검증 산출물',version:'v1'}};
  let task,link,unrelated;
  try{
    task=(await change('task.save',input)).tasks[0];
    const newLink={taskId:task.id,kind:'review-handoff',requesterSessionId:owners[0].id,reviewerSessionId:owners[1].id,state:'prepared',note:''};
    link=(await change('collaboration.save',newLink)).collaborations[0];
    const form=page.getByRole('form',{name:'검토 연결 편집'}),note=form.getByRole('textbox',{name:'직접 확인한 근거 메모'}),state=form.getByRole('combobox',{name:'인계 상태'}),save=form.getByRole('button',{name:'상태 기록',exact:true});
    await note.fill('내 검토 초안');await state.selectOption('delivered');
    unrelated=(await change('task.save',{...input,title:'P3 무관한 작업',artifact:undefined})).tasks.at(-1);
    await page.getByRole('heading',{name:'P3 무관한 작업',exact:true}).waitFor();
    assert(await note.inputValue()==='내 검토 초안','Unrelated SSE update lost the draft');assert(await save.isEnabled(),'Unrelated updates blocked this form');
    link=(await change('collaboration.save',update(link,'delivered','다른 창의 근거'))).collaborations[0];
    const reload=form.getByRole('button',{name:'내 입력을 버리고 최신 검토 내용 열기'});await reload.waitFor();
    assert(await note.inputValue()==='내 검토 초안','A conflicting update lost the draft');assert(await save.isDisabled(),'A conflicting update must block saving');
    await reload.click();assert(await note.inputValue()==='다른 창의 근거','Explicit reload failed');
    await note.fill('내 검토 결과');await state.selectOption('reviewing');
    const sent=page.waitForResponse(r=>r.url()===base+'/api/board'&&r.request().method()==='POST'&&r.status()===200);await save.click();const response=await sent;
    const payload=response.request().postDataJSON();assert(typeof payload.revision==='number','Missing board revision');
    assert(JSON.stringify(Object.keys(payload.data).sort())===JSON.stringify(['id','taskId','kind','requesterSessionId','reviewerSessionId','state','note'].sort()),'The real TaskBoard POST leaked history or unused fields');
    await page.waitForFunction(()=>document.querySelector('form[aria-label="검토 연결 편집"] button[type="submit"]')?.disabled===false);
    assert(await note.inputValue()==='내 검토 결과','Saved form did not reset to the server result');
    link=(await snapshot()).board.collaborations[0];await note.fill('경합 직전 내 초안');await state.selectOption('returned');
    await page.route('**/api/board',async route=>{await change('collaboration.save',update(link,'returned','저장 직전 다른 창'));await route.continue();},{times:1});
    const raced=page.waitForResponse(r=>r.url()===base+'/api/board'&&r.status()===409);await save.click();await raced;await reload.waitFor();
    assert(await note.inputValue()==='경합 직전 내 초안','409 refresh lost the draft');assert(await save.isDisabled(),'409 must block stale resubmission');
    await change('collaboration.delete',{id:link.id});await form.getByText('다른 창에서 검토 연결을 삭제했습니다. 작성 중인 입력은 유지됩니다.').waitFor();
    assert(await note.inputValue()==='경합 직전 내 초안','Deletion lost the draft');await form.getByRole('button',{name:'입력 버리고 닫기'}).click();await form.waitFor({state:'detached'});
    link=(await change('collaboration.save',newLink)).collaborations[0];const cycle=['delivered','reviewing','returned','incorporated','recheck'];
    for(let i=1;i<=60;i++)link=(await change('collaboration.save',update(link,cycle[(i-1)%cycle.length],`이력 ${i}`))).collaborations[0];
    assert(link.history.length===50&&link.historyOmitted===11,'History retention metadata is wrong');
    await page.getByText('수동 인계 이력 · 50개',{exact:true}).click();await page.getByText('보관 한도로 이전 이력 11개가 제외되었습니다. 최근 이력만 표시합니다.',{exact:true}).waitFor();
    await page.screenshot({path:'output/playwright/p3-link-history.png',fullPage:true});
    await change('collaboration.delete',{id:link.id});await change('task.delete',{id:task.id});await change('task.delete',{id:unrelated.id});
    const final=await snapshot();assert(!final.board.tasks.length&&!final.board.collaborations.length,'Fixture cleanup failed');
    console.log('PASS: link drafts across unrelated/conflicting SSE, explicit reload, actual POST fields, successful save, 409 race, deletion and history truncation notice');
  }finally{await peer.close();}
}
