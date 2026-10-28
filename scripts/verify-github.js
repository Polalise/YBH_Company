// Playwright CLI run-code; use the isolated mobile-runtime-probe fixture.
async page=>{
 const address=new URL(page.url()),base=address.origin,browser=page.context().browser(),results=[],errors=[];
 const assert=(ok,message)=>{if(!ok)throw Error(message);};
 assert(['127.0.0.1','localhost'].includes(address.hostname)&&address.port!=='4310','Isolated fixture required');
 const scenario=async(p,name)=>p.request.get(base+'/__mobile/scenario?name='+name).then(r=>r.json());
 assert((await scenario(page,'stats')).ids?.cat?.startsWith('mobile-'),'Synthetic fixture required');
 for(const mobile of [false,true]){
  const context=await browser.newContext({hasTouch:mobile,viewport:{width:mobile?390:1360,height:mobile?844:950}}),p=await context.newPage();let queries=0;
  try{
   p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(new URL(r.url()).pathname==='/api/github')queries++;});
   await p.addInitScript(()=>{const timers=new Map(),interval=window.setInterval,clear=window.clearInterval;window.__githubHidden=false;Object.defineProperty(document,'hidden',{configurable:true,get:()=>window.__githubHidden});window.setInterval=(fn,ms,...args)=>{const id=interval(fn,ms,...args);if(ms===60000)timers.set(id,()=>fn(...args));return id;};window.clearInterval=id=>{timers.delete(id);clear(id);};window.__tickGithub=()=>timers.forEach(fn=>fn());});
   await scenario(p,'reset');await p.goto(base);const surface=p.locator(mobile?'.mobile-office':'.app');
   await surface.locator(mobile?'.mo-connection[aria-label="관찰기 연결됨"]':'.connection.connected').waitFor();
   if(mobile)await surface.getByRole('navigation',{name:'모바일 화면'}).getByRole('button',{name:'작업',exact:true}).click();
   const board=surface.locator('.task-board');await board.getByRole('button',{name:'작업 추가',exact:true}).click();
   await board.getByLabel('작업 제목',{exact:true}).fill('합성 PR 검증 카드');await board.locator('select[name=state]').selectOption('completed');
   await board.getByLabel(/완료 기준/).fill('수동 완료 기준');await board.getByLabel('완료 근거 · 차단 사유',{exact:true}).fill('사용자 수동 완료 기록 유지');
   const field=board.getByRole('textbox',{name:/GitHub PR URL/});await field.fill('https://github.com/other/wrong/pull/12');await board.getByRole('button',{name:'작업 저장',exact:true}).click();await board.getByRole('alert').filter({hasText:'origin과 다릅니다'}).waitFor();
   assert((await p.request.get(base+'/api/snapshot').then(r=>r.json())).board.tasks.length===0,'invalid repository was persisted');
   await field.fill('https://github.com/fixture/office/pull/12?tab=checks#old');await board.getByRole('button',{name:'작업 저장',exact:true}).click();
   const card=board.locator('.task-row').filter({hasText:'합성 PR 검증 카드'}),panel=card.getByRole('region',{name:'GitHub PR 관측'});await panel.waitFor();
   const baseline=await p.request.get(base+'/api/snapshot').then(r=>r.json());assert(baseline.board.tasks[0].pullRequestUrl==='https://github.com/fixture/office/pull/12','noncanonical URL');assert(queries===0,'query should be opt-in');
   const refresh=async()=>{const response=p.waitForResponse(r=>new URL(r.url()).pathname==='/api/github'&&r.request().method()==='GET');await panel.getByRole('button',{name:'GitHub 상태 새로고침',exact:true}).click();const result=await (await response).json();await panel.getByRole('button',{name:'GitHub 상태 새로고침',exact:true}).waitFor();return result;};
   let result=await refresh();assert(result.data.checksState==='passed','first check');await panel.getByText('수집한 검사 통과',{exact:true}).waitFor();
   await scenario(p,'github-head-change');result=await refresh();assert(result.data.headSha==='c'.repeat(40)&&result.data.checksState==='none','old passing check survived new head');await panel.getByText('검사 없음',{exact:true}).waitFor();
   const checkedAt=result.checkedAt;await scenario(p,'github-error');result=await refresh();assert(result.state==='error'&&result.stale&&result.checkedAt===checkedAt,'stale provenance missing');await panel.getByText(/마지막 확인 결과 · 최신 상태 미확인/).waitFor();
   await scenario(p,'github-restore');result=await refresh();assert(!result.stale&&result.data.checksState==='passed','read recovery');
   await scenario(p,'github-review-changes');await refresh();await panel.getByText('GitHub 변경 요청',{exact:true}).waitFor();
   await scenario(p,'github-review-approved');await refresh();await panel.getByText('GitHub 승인 판정',{exact:true}).waitFor();assert(!(await panel.getByText('GitHub 변경 요청',{exact:true}).count()),'old change request still displayed');
   await scenario(p,'github-old-review');await refresh();await panel.getByText(/현재 head 승인 0건 · 이전 커밋 승인 1건/).waitFor();
   await scenario(p,'github-closed');await refresh();await panel.getByText('머지 없이 닫힘',{exact:true}).waitFor();
   await scenario(p,'github-merged');await refresh();await panel.getByText('연동 없음 · 머지와 별도',{exact:true}).waitFor();
   const after=await p.request.get(base+'/api/snapshot').then(r=>r.json());assert(JSON.stringify(after.board)===JSON.stringify(baseline.board),'observations overwrote manual completion or revision');
   const automatic=p.waitForResponse(r=>new URL(r.url()).pathname==='/api/github');await panel.getByRole('checkbox',{name:'화면이 보일 때 60초마다 조회',exact:true}).check();await automatic;const count=queries;
   await p.evaluate(()=>{window.__githubHidden=true;document.dispatchEvent(new Event('visibilitychange'));window.__tickGithub();});await p.waitForTimeout(100);assert(queries===count,'hidden polling');
   const resumed=p.waitForResponse(r=>new URL(r.url()).pathname==='/api/github');await p.evaluate(()=>{window.__githubHidden=false;document.dispatchEvent(new Event('visibilitychange'));});await resumed;await panel.getByRole('checkbox',{name:'화면이 보일 때 60초마다 조회',exact:true}).uncheck();
   await panel.getByText('검사별 결론과 검증 SHA',{exact:true}).click();await panel.getByRole('heading',{name:'GitHub PR · 관측 결과'}).scrollIntoViewIfNeeded();
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
   await p.screenshot({path:`output/playwright/github-${mobile?'mobile':'desktop'}.png`,fullPage:false});
   if(mobile){await p.setViewportSize({width:740,height:390});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'landscape overflow');await panel.getByRole('heading',{name:'GitHub PR · 관측 결과'}).scrollIntoViewIfNeeded();await p.screenshot({path:'output/playwright/github-landscape.png',fullPage:false});}
   results.push({mobile,urlValidation:true,headReplacement:true,staleRecovery:true,reviewReapproval:true,reviewSha:true,closedVsMerged:true,manualStateUnchanged:true,foregroundPolling:true});
  }finally{await context.close();}
 }
 assert(!errors.length,'Page errors: '+errors.join('; '));return {results,errors,scope:'Real built App/HTTP/SSE/board, synthetic GitHub query boundary and advanced cache clock; foreground/interval callbacks controlled in browser'};
}
