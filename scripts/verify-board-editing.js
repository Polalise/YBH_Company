// Playwright CLI run-code --filename=scripts/verify-board-editing.js
// Requires the isolated server on 4312 with an empty OFFICE_STATE_FILE.
async (page) => {
  const base='http://127.0.0.1:4312';
  if(new URL(page.url()).origin!==base)throw new Error('Open the isolated verification server on port 4312.');
  const assert=(ok,message)=>{if(!ok)throw new Error(message);};
  const snapshot=async()=>{const r=await page.request.get(`${base}/api/snapshot`);assert(r.ok(),'snapshot failed');return r.json();};
  const initial=await snapshot();
  assert(initial.board.tasks.length===0&&initial.board.collaborations.length===0,'Use an empty isolated verification DB.');
  const projectId=initial.projects[0].id;
  const input={projectId,title:'동시 편집 검증',dependsOn:[],acceptanceCriteria:['기존 기준'],completionNote:'',stage:'review',state:'pending',studioSeat:'document'};
  const peer=await page.context().newPage();
  await peer.goto(base);
  // A second browser tab acts as an independent editor through the real API.
  const change=async(type,data)=>peer.evaluate(async({type,data})=>{
    const current=await fetch('/api/snapshot').then(r=>r.json());
    const response=await fetch('/api/board',{method:'POST',headers:{'Content-Type':'application/json','X-Office-Intent':'manual'},body:JSON.stringify({type,data,revision:current.board.revision})});
    const result=await response.json();if(!response.ok)throw new Error(result.error);return result;
  },{type,data});
  try{
    let task=(await change('task.save',input)).tasks[0];
    await page.getByRole('heading',{name:task.title,exact:true}).waitFor();
    await page.getByRole('button',{name:'수정',exact:true}).click();
    const title=page.getByRole('textbox',{name:'작업 제목',exact:true});
    const criteria=page.getByRole('textbox',{name:'완료 기준'});
    const note=page.getByRole('textbox',{name:'완료 근거 · 차단 사유',exact:true});
    const save=page.getByRole('button',{name:'작업 저장',exact:true});
    await title.fill('내 제목 초안');await criteria.fill('내 기준 1\n내 기준 2');await note.fill('내 메모 초안');
    const checkDraft=async()=>{
      assert(await title.inputValue()==='내 제목 초안','title draft lost');
      assert(await criteria.inputValue()==='내 기준 1\n내 기준 2','criteria draft lost');
      assert(await note.inputValue()==='내 메모 초안','note draft lost');
    };
    const unrelated=(await change('task.save',{...input,title:'다른 작업'})).tasks.at(-1);
    await page.getByRole('heading',{name:'다른 작업',exact:true}).waitFor();
    await checkDraft();assert(await save.isEnabled(),'unrelated edits must not block this task');
    task=(await change('task.save',{...task,title:'다른 창에서 수정'})).tasks.find(t=>t.id===task.id);
    const reload=page.getByRole('button',{name:'내 입력을 버리고 최신 내용 열기',exact:true});
    await reload.waitFor();await checkDraft();assert(await save.isDisabled(),'conflicting edit must block saving');
    await page.screenshot({path:'output/board-review/draft-conflict.png',fullPage:true});
    await reload.click();assert(await title.inputValue()===task.title,'explicit reload must open latest values');
    await title.fill('충돌 해소 후 저장');await save.click();
    await page.getByRole('heading',{name:'충돌 해소 후 저장',exact:true}).waitFor();
    task=(await snapshot()).board.tasks.find(t=>t.id===task.id);
    await change('task.delete',{id:unrelated.id});
    await page.getByRole('heading',{name:'다른 작업',exact:true}).waitFor({state:'detached'});
    await page.getByRole('button',{name:'수정',exact:true}).click();
    await title.fill('내 제목 초안');await criteria.fill('내 기준 1\n내 기준 2');await note.fill('내 메모 초안');
    // Change the task after submit but before POST reaches the server: the
    // board revision must still reject the race, and the 409 refresh keeps drafts.
    let raced=false;
    const intercept=async route=>{
      await change('task.save',{...task,title:'저장 직전 변경'});raced=true;
      await route.continue();
    };
    await page.route('**/api/board',intercept,{times:1});
    const conflictResponse=page.waitForResponse(r=>r.url()===`${base}/api/board`&&r.request().method()==='POST'&&r.status()===409);
    await save.click();await conflictResponse;await reload.waitFor();
    assert(raced,'race hook did not execute');await checkDraft();assert(await save.isDisabled(),'409 conflict must block retry');
    await change('task.delete',{id:task.id});
    await page.getByText('다른 창에서 이 작업을 삭제했습니다. 작성 중인 입력은 유지됩니다.',{exact:true}).waitFor();
    await checkDraft();assert(await save.isDisabled(),'deleted task must not be recreated by save');
    await page.getByRole('button',{name:'취소',exact:true}).click();
    await page.getByRole('button',{name:'작업 추가',exact:true}).click();
    assert(await title.inputValue()==='','a new editor must start empty');
    await title.fill('새 작업 저장 확인');await save.click();
    await page.getByRole('heading',{name:'새 작업 저장 확인',exact:true}).waitFor();
    const created=(await snapshot()).board.tasks[0];
    await change('task.delete',{id:created.id});
    assert((await snapshot()).board.tasks.length===0,'verification must clean up its tasks');
    console.log('PASS: unrelated updates, SSE conflicts, explicit reload, normal save, 409 race, deletion, cancel and new task');
  }finally{await peer.close();}
}
