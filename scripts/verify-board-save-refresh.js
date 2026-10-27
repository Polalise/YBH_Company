// Playwright CLI: open an isolated scripts/mobile-runtime-probe.ts server first.
async page=>{
  const url=new URL(page.url()),base=url.origin,assert=(ok,message)=>{if(!ok)throw Error(message);};
  assert(['127.0.0.1','localhost'].includes(url.hostname)&&url.port&&url.port!=='4310','Use an isolated loopback fixture, never operating port 4310');
  const stats=await page.request.get(base+'/__mobile/scenario?name=stats').then(r=>r.json());
  assert(stats.ids?.cat&&stats.ids?.dog&&Object.values(stats.ids).every(id=>/^mobile-/.test(id)),'Synthetic fixture identity required');
  const browser=page.context().browser(),results=[],errors=[];await page.goto('about:blank');
  for(const [name,width,height]of [['desktop',1280,900],['mobile',390,844]]){
    const context=await browser.newContext({viewport:{width,height}}),p=await context.newPage();let posts=0;
    p.on('pageerror',error=>errors.push(error.message));p.on('request',request=>{if(request.url()===base+'/api/board'&&request.method()==='POST')posts++;});
    const snapshot=()=>p.request.get(base+'/api/snapshot').then(r=>r.json());
    try{
      await p.request.get(base+'/__mobile/scenario?name=reset');await p.goto(base);
      const surface=p.locator(name==='desktop'?'.app':'.mobile-office');
      if(name==='mobile'){await surface.locator('.mo-connection').filter({hasText:'관찰기 연결됨'}).waitFor();await surface.getByRole('combobox',{name:'프로젝트 선택'}).selectOption('mobile-fixture');await surface.getByRole('navigation',{name:'모바일 화면'}).getByRole('button',{name:'작업',exact:true}).click();}
      else await surface.locator('.connection.connected').waitFor();
      const board=surface.locator('.task-board'),warning=board.locator(':scope > .error-banner');
      await p.route('**/api/snapshot',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Synthetic refresh failure'})}));
      const save=async button=>{const response=p.waitForResponse(r=>r.url()===base+'/api/board'&&r.request().method()==='POST'&&r.status()===200);await button.click();await response;await warning.waitFor();assert((await warning.textContent()).includes('변경사항은 저장됐습니다.'),'Acknowledged mutation was reported as a failed save');};
      await board.getByRole('button',{name:'작업 추가',exact:true}).click();await board.getByLabel('작업 제목',{exact:true}).fill('저장 확인 · '+name);
      await board.getByLabel('산출물 ID',{exact:true}).fill('refresh-fixture');await board.getByLabel('산출물 이름',{exact:true}).fill('합성 산출물');await board.getByLabel('산출물 버전',{exact:true}).fill('v1');
      await save(board.getByRole('button',{name:'작업 저장',exact:true}));assert(await board.locator('input[name=title]').count()===0,'Successful create form stayed open for duplicate retry');
      let data=await snapshot(),task=data.board.tasks[0];assert(data.board.tasks.length===1&&posts===1,'Create was duplicated');
      await board.locator('.task-row').getByRole('button',{name:'수정',exact:true}).click();await board.getByLabel('작업 제목',{exact:true}).fill('수정 확인 · '+name);await save(board.getByRole('button',{name:'작업 저장',exact:true}));assert(await board.locator('input[name=title]').count()===0,'Successful edit stayed open');
      data=await snapshot();assert(data.board.tasks.length===1&&data.board.tasks[0].id===task.id&&data.board.tasks[0].revision===2&&data.board.tasks[0].title==='수정 확인 · '+name,'Edit lost identity or was duplicated');
      const create=board.locator('.handoff-create');await create.locator('summary').click();await create.locator('select[name=taskId]').selectOption(task.id);await create.locator('select[name=requesterSessionId]').selectOption(stats.ids.cat);await create.locator('select[name=reviewerSessionId]').selectOption(stats.ids.dog);await create.locator('textarea[name=note]').fill('합성 의뢰 준비');await save(create.getByRole('button',{name:'의뢰 준비 기록',exact:true}));
      data=await snapshot();assert(data.board.collaborations.length===1&&await create.locator('select[name=taskId]').inputValue()===''&&await create.locator('textarea[name=note]').inputValue()==='','Acknowledged link creation did not reset');
      const link=data.board.collaborations[0],editor=board.getByRole('form',{name:'검토 연결 편집'});await editor.getByRole('combobox',{name:'인계 상태'}).selectOption('delivered');await editor.getByRole('textbox',{name:'직접 확인한 근거 메모'}).fill('합성 전달 확인');await save(editor.getByRole('button',{name:'상태 기록',exact:true}));
      data=await snapshot();const saved=data.board.collaborations[0];assert(saved.id===link.id&&saved.state==='delivered'&&saved.history.length===2&&await editor.getByRole('textbox',{name:'직접 확인한 근거 메모'}).inputValue()==='합성 전달 확인','Link acknowledgment lost its result or duplicated history');
      await p.screenshot({path:`output/playwright/board-save-refresh/${name}-acknowledged.png`,fullPage:true});
      await board.getByRole('button',{name:'작업 추가',exact:true}).click();await board.getByLabel('작업 제목',{exact:true}).fill('보존할 미저장 초안');await p.route('**/api/board',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'합성 저장 거절'})}));await board.getByRole('button',{name:'작업 저장',exact:true}).click();await warning.filter({hasText:'합성 저장 거절'}).waitFor();
      assert(await board.getByLabel('작업 제목',{exact:true}).inputValue()==='보존할 미저장 초안','Failed POST lost its draft');data=await snapshot();assert(data.board.tasks.length===1&&data.board.collaborations[0].history.length===2&&posts===5,'Failed POST changed data or an acknowledged operation retried');
      await p.screenshot({path:`output/playwright/board-save-refresh/${name}-rejected-draft.png`,fullPage:true});results.push({name,checks:5,acknowledgedCreate:1,acknowledgedEdit:1,linkCreate:1,linkUpdate:1,rejectedDraftPreserved:true,posts,taskCount:1,linkCount:1});
    }finally{await context.close();}
  }
  assert(errors.length===0,'Page errors: '+errors.join('; '));await page.request.get(base+'/__mobile/scenario?name=reset');return {fixtureOnly:true,operatingWrites:false,checks:10,results,errors};
}
