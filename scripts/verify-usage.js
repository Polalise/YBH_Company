// Playwright CLI run-code against mobile-runtime-probe, never production.
async page=>{
 const base=new URL(page.url()).origin,browser=page.context().browser(),errors=[],results=[];
 if(!['127.0.0.1','localhost'].includes(new URL(base).hostname)||['4310','4311'].includes(new URL(base).port))throw Error('Use an isolated fixture');
 const assert=(v,m)=>{if(!v)throw Error(m);};
 const scenario=async(p,name)=>{const r=await p.request.get(base+'/__mobile/scenario?name='+name);assert(r.ok(),name);};
 for(const mobile of [false,true]){
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:1000},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
  const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));
  try{
   await scenario(p,'reset');await scenario(p,'usage-native');await p.goto(base);
   const surface=p.locator(mobile?'.mobile-office':'.app');await surface.getByText('사용량·한도 근거',{exact:true}).waitFor({state:mobile?'attached':'visible'});
   if(mobile){await p.getByRole('navigation',{name:'모바일 화면'}).getByRole('button',{name:'직원',exact:true}).click();await p.locator('.mo-employee').first().click();}
   const panel=surface.getByRole('region',{name:'사용량·한도 근거'});await panel.getByText('기록 당시 사용 25%',{exact:true}).waitFor();
   await panel.getByText('이 세션의 토큰 기록',{exact:true}).click();assert((await panel.innerText()).includes('1,200'),'provider cumulative');assert((await panel.innerText()).includes('계정·모델 적용 범위 미확인'),'unknown scope');
   await scenario(p,'usage-expired');await panel.getByText('예정 시각 지남 · 회복·재개 확인 아님',{exact:true}).waitFor();
   await scenario(p,'reset');await scenario(p,'usage-old');await panel.getByText('오래된 기록 · 현재 잔여량 미확인',{exact:true}).waitFor();
   await scenario(p,'collector-error');await panel.getByText('수집 연결 확인 중 · 마지막 기록',{exact:true}).waitFor();assert((await panel.innerText()).includes('기록 당시 사용 25%'),'failure keeps values');
   await scenario(p,'reset');await scenario(p,'usage-missing');await panel.getByText('최신 기록에 지원되는 값 없음',{exact:true}).waitFor();assert(!(await panel.innerText()).includes('사용 0%'),'null not zero');
   await scenario(p,'usage-error');await panel.getByText('한도 오류 기록 · 계정·모델 적용 범위 미확인으로 충전실 대기 판정 보류',{exact:true}).waitFor();
   await panel.getByText('한도 오류 근거',{exact:true}).click();await panel.getByText('실행 연결 턴 식별자 일치',{exact:true}).waitFor();
   await scenario(p,'usage-resumed');await panel.getByText('한도 오류 기록 · 현재 실행과 연결 미확인',{exact:true}).waitFor();
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
   await panel.scrollIntoViewIfNeeded();await p.screenshot({path:`output/playwright/usage-${mobile?'mobile':'desktop'}.png`});
   results.push({mobile,passed:true});
  }finally{await context.close();}
 }
 assert(!errors.length,errors.join('\n'));console.log(JSON.stringify({results,errors}));
}
