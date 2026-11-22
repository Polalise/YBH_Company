// Explicit owned board-maintenance editing capture only. Original two-tab/manual mutation oracle is preserved.
async (ownedPage,options={})=>{
 if(options.adapter!=='ybh-board-maintenance-capture/v1'||options.caseName!=='editing'||typeof options.writeOutput!=='function'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(options.fixtureId)||!/^[a-f0-9]{64}$/.test(options.fixtureToken))throw Error('Use explicit board-maintenance editing runner');
 const address=new URL(options.base),base=address.origin,browser=ownedPage.context().browser(),auth={Authorization:'Bearer '+options.fixtureToken},errors=[],report={schema:'ybh-board-maintenance-capture/v1',caseName:'editing',fixtureId:options.fixtureId,synthetic:true,browserVersion:browser.version(),step:'bootstrap',failureKind:'none',checks:[],before:null,after:null,image:null,raced:false,peerClosed:false,contextClosed:false,logicalPosts:[],responses:[],errors,viewport:{width:1440,height:1000,deviceScaleFactor:1},viewportBasis:'explicit-current-selection; legacy-unspecified'};let context,p,peer;const error=code=>{if(errors.length<8)errors.push(code);},assert=(v,m)=>{if(!v)throw Error(m);},observe=(page,sender)=>{page.on('pageerror',()=>error('page-error'));page.on('download',()=>error('native-download'));page.on('request',r=>{if(new URL(r.url()).pathname!=='/api/board'||r.method()!=='POST')return;if(report.logicalPosts.length>=128){error('request-budget');return;}let data;try{const text=r.postData();if(text.length>32768)throw Error();data=JSON.parse(text);}catch{error('request-shape');return;}report.logicalPosts.push({sender,type:['task.save','task.delete'].includes(data.type)?data.type:'other',revision:Number.isSafeInteger(data.revision)?data.revision:null});});page.on('response',r=>{if(new URL(r.url()).pathname==='/api/board'&&r.request().method()==='POST'){if(report.responses.length>=128){error('request-budget');return;}report.responses.push({sender,status:r.status()});}});};
 assert(address.protocol==='http:'&&address.hostname==='127.0.0.1'&&Number(address.port)>=1024&&!['4310','4311'].includes(address.port)&&address.href===base+'/','Owned loopback required');
 try{const identity=await ownedPage.request.get(base+'/__fixture/identity',{headers:auth,maxRedirects:0}).then(r=>r.json());assert(identity.schema==='ybh-board-receipt-fixture/v1'&&identity.id===options.fixtureId&&identity.synthetic===true&&identity.modelCalls===0&&identity.database==='fresh-sqlite','Owned receipt identity');context=await browser.newContext({viewport:{width:1440,height:1000},deviceScaleFactor:1,serviceWorkers:'block',acceptDownloads:false,extraHTTPHeaders:auth});await context.route('**/*',route=>{if(new URL(route.request().url()).origin!==base){error('external-request-blocked');return route.abort();}return route.continue();});p=await context.newPage();p.setDefaultTimeout(12000);observe(p,'primary');await p.goto(base);await p.locator('.connection.connected').waitFor();report.step='editing';
  const snapshot=async()=>{const r=await p.request.get(`${base}/api/snapshot`);assert(r.ok(),'snapshot failed');return r.json();};
  const initial=await snapshot();report.before=await options.writeOutput('proof/initial.json',Buffer.from(JSON.stringify(initial)));
  assert(initial.board.tasks.length===0&&initial.board.collaborations.length===0,'Use an empty isolated verification DB.');
  const projectId=initial.projects[0].id;
  const input={projectId,title:'동시 편집 검증',dependsOn:[],acceptanceCriteria:['기존 기준'],completionNote:'',stage:'review',state:'pending',studioSeat:'document'};
  peer=await context.newPage();observe(peer,'peer');
  await peer.goto(base);
  // A second browser tab acts as an independent editor through the real API.
  const change=async(type,data)=>peer.evaluate(async({type,data})=>{
    const current=await fetch('/api/snapshot').then(r=>r.json());
    const response=await fetch('/api/board',{method:'POST',headers:{'Content-Type':'application/json','X-Office-Intent':'manual'},body:JSON.stringify({type,data,revision:current.board.revision})});
    const result=await response.json();if(!response.ok)throw new Error(result.error);return result;
  },{type,data});
  try{
    let task=(await change('task.save',input)).tasks[0];
    await p.getByRole('heading',{name:task.title,exact:true}).waitFor();
    await p.getByRole('button',{name:'수정',exact:true}).click();
    const title=p.getByRole('textbox',{name:'작업 제목',exact:true});
    const criteria=p.getByRole('textbox',{name:'완료 기준'});
    const note=p.getByRole('textbox',{name:'완료 근거 · 차단 사유',exact:true});
    const save=p.getByRole('button',{name:'작업 저장',exact:true});
    await title.fill('내 제목 초안');await criteria.fill('내 기준 1\n내 기준 2');await note.fill('내 메모 초안');
    const checkDraft=async()=>{
      assert(await title.inputValue()==='내 제목 초안','title draft lost');
      assert(await criteria.inputValue()==='내 기준 1\n내 기준 2','criteria draft lost');
      assert(await note.inputValue()==='내 메모 초안','note draft lost');
    };
    const unrelated=(await change('task.save',{...input,title:'다른 작업'})).tasks.at(-1);
    await p.getByRole('heading',{name:'다른 작업',exact:true}).waitFor();
    await checkDraft();assert(await save.isEnabled(),'unrelated edits must not block this task');report.checks.push('unrelated-draft-preserved');
    task=(await change('task.save',{...task,title:'다른 창에서 수정'})).tasks.find(t=>t.id===task.id);
    const reload=p.getByRole('button',{name:'내 입력을 버리고 최신 내용 열기',exact:true});
    await reload.waitFor();await checkDraft();assert(await save.isDisabled(),'conflicting edit must block saving');report.checks.push('same-card-conflict-blocked');
    const dimensions=await p.evaluate(()=>({width:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth,innerWidth),height:Math.max(document.documentElement.scrollHeight,document.body.scrollHeight,innerHeight)}));assert(Number.isSafeInteger(dimensions.width)&&Number.isSafeInteger(dimensions.height)&&dimensions.width===1440&&dimensions.height>=1000&&dimensions.height<=16000&&dimensions.width*dimensions.height<=16*1024*1024,'Full page resource bound');await options.writeOutput('images/editing-draft-conflict.png',await p.screenshot({fullPage:true}));report.image={name:'images/editing-draft-conflict.png',stage:'same-card-conflict-before-explicit-reload',fullPage:true,width:dimensions.width,height:dimensions.height};
    await reload.click();assert(await title.inputValue()===task.title,'explicit reload must open latest values');
    await title.fill('충돌 해소 후 저장');await save.click();
    await p.getByRole('heading',{name:'충돌 해소 후 저장',exact:true}).waitFor();report.checks.push('explicit-reload-and-save');
    task=(await snapshot()).board.tasks.find(t=>t.id===task.id);
    await change('task.delete',{id:unrelated.id});
    await p.getByRole('heading',{name:'다른 작업',exact:true}).waitFor({state:'detached'});
    await p.getByRole('button',{name:'수정',exact:true}).click();
    await title.fill('내 제목 초안');await criteria.fill('내 기준 1\n내 기준 2');await note.fill('내 메모 초안');
    // Change the task after submit but before POST reaches the server: the
    // board revision must still reject the race, and the 409 refresh keeps drafts.
    let raced=false;
    const intercept=async route=>{
      await change('task.save',{...task,title:'저장 직전 변경'});raced=true;
      await route.continue();
    };
    await p.route('**/api/board',intercept,{times:1});
    const conflictResponse=p.waitForResponse(r=>r.url()===`${base}/api/board`&&r.request().method()==='POST'&&r.status()===409);
    await save.click();await conflictResponse;await reload.waitFor();
    assert(raced,'race hook did not execute');await checkDraft();assert(await save.isDisabled(),'409 conflict must block retry');report.raced=raced;report.checks.push('submit-race-409-draft-preserved');
    await change('task.delete',{id:task.id});
    await p.getByText('다른 창에서 이 작업을 삭제했습니다. 작성 중인 입력은 유지됩니다.',{exact:true}).waitFor();
    await checkDraft();assert(await save.isDisabled(),'deleted task must not be recreated by save');report.checks.push('peer-deletion-draft-preserved');
    await p.getByRole('button',{name:'취소',exact:true}).click();
    await p.getByRole('button',{name:'작업 추가',exact:true}).click();
    assert(await title.inputValue()==='','a new editor must start empty');report.checks.push('cancel-and-new-editor-empty');
    await title.fill('새 작업 저장 확인');await save.click();
    await p.getByRole('heading',{name:'새 작업 저장 확인',exact:true}).waitFor();
    const created=(await snapshot()).board.tasks[0];
    await change('task.delete',{id:created.id});
    const final=await snapshot();assert(final.board.tasks.length===0,'verification must clean up its tasks');report.after=await options.writeOutput('proof/final.json',Buffer.from(JSON.stringify(final)));report.checks.push('new-save-and-final-task-cleanup');

  }finally{await peer.close();report.peerClosed=true;}
 assert(errors.length===0,'No page or external errors');report.step='completed';
 }catch(e){report.failureKind=e?.name==='TimeoutError'?'timeout':String(e?.message||'').includes('strict mode violation')?'selector-strict':'verification';error('verification-failed');}
 finally{if(peer&&!peer.isClosed())try{await peer.close();report.peerClosed=true;}catch{error('peer-close-failed');}if(context)try{await context.close();report.contextClosed=true;}catch{error('context-close-failed');}}
 return {report};
}
