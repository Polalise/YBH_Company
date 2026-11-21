// Playwright CLI run-code, only the explicit task-evidence-probe synthetic fixture.
async page=>{
 const base=new URL(page.url()).origin;if(!['127.0.0.1','localhost'].includes(new URL(base).hostname)||['4310','4311'].includes(new URL(base).port))throw Error('isolated loopback only');
 const results=[],errors=[],assert=(v,m)=>{if(!v)throw Error(m);};
 for(const mobile of [false,true]){
  const context=await page.context().browser().newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:1000},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'}),p=await context.newPage(),calls=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/'))calls.push({path:new URL(r.url()).pathname,method:r.method()});});
  await context.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
  const scenario=async name=>{const response=await p.request.get(base+'/__evidence-fixture?scenario='+name);assert(response.ok()&&(await response.json()).synthetic===true,'identified fixture '+name);};
  try{
   await scenario('reset');await p.goto(base);await p.getByText(mobile?'연결됨':'관찰기 연결됨',{exact:true}).first().waitFor();if(mobile)await p.getByRole('navigation',{name:'모바일 화면'}).getByRole('button',{name:'작업',exact:true}).click();
   const surface=p.locator(mobile?'.mobile-office':'.app'),panel=surface.locator('.task-file-evidence');await panel.locator('summary').first().click();await panel.getByLabel('프로젝트 안 상대 파일 경로 · 한 줄에 하나').fill('sample.txt');await panel.getByRole('button',{name:'선택 파일 근거 확인',exact:true}).click();await panel.getByText('확인 시점의 실행 준비 조건 미충족',{exact:true}).waitFor();
   assert(!(await panel.innerText()).includes('SYNTHETIC_SOURCE_NOT_IN_UI'),'source text stays private');assert((await panel.innerText()).includes('SHA256'),'actual file hash shown');assert((await panel.innerText()).includes('HEAD blob과 같은 바이트'),'commit byte relation');
   await panel.getByRole('button',{name:'이 파일 근거에 검토 반영 기록 연결 · evidence-reviewer'}).click();await panel.getByText('확인 시점의 수집 근거는 실행 준비 조건 충족',{exact:true}).waitFor();await panel.getByLabel('이 작업의 새 소유 실행에 근거 게이트 적용').check();await panel.getByLabel('이 작업의 새 소유 실행에 근거 게이트 적용').waitFor();
   await panel.getByText('선택 파일의 수동 작업 구간',{exact:true}).click();await panel.getByRole('button',{name:'선택 파일 작업 구간 선언 시작'}).click();await panel.getByRole('button',{name:'이 구간 선언 종료'}).waitFor();await panel.getByRole('button',{name:'이 구간 선언 종료'}).click();await panel.getByText('기록상 파일 도구 구간',{exact:true}).click();assert((await panel.innerText()).includes('실제 쓰기·충돌·소유권을 인증하지 않습니다'),'observed scope text');
   await panel.scrollIntoViewIfNeeded();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal overflow');await p.screenshot({path:'output/playwright/evidence-343/'+(mobile?'mobile':'desktop')+'.png',fullPage:false});
   await scenario('change');await panel.getByRole('button',{name:'현재 파일·선행·검토·슬롯 다시 확인'}).click();await panel.getByText('확인한 파일·checkout·HEAD가 바뀌었거나 다시 읽을 수 없습니다.',{exact:true}).waitFor();assert(!(await panel.innerText()).includes('확인 시점의 수집 근거는 실행 준비 조건 충족'),'old success invalidated');
   await scenario('card-change');await p.waitForFunction(()=>[...document.querySelectorAll('[data-task-id="evidence-task"]')].some(el=>el.getAttribute('data-task-revision')==='2'));await panel.getByRole('button',{name:'현재 파일·선행·검토·슬롯 다시 확인'}).click();await panel.getByText('작업 카드 버전이 바뀌었습니다.',{exact:true}).waitFor();assert(!calls.some(r=>r.method==='POST'&&r.path==='/api/execution'),'inspection never starts model');
   results.push({mobile,scope:'synthetic explicit files/review/gate/declarations/changed-file/changed-card',automaticExecution:false});
  }finally{await context.close();}
 }
 assert(!errors.length,errors.join('\n'));return {results,errors,synthetic:true};
}
