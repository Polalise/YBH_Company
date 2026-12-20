// Real built app + synthetic in-memory ledger, no provider calls or production data.
async page=>{
 const base=new URL(page.url()).origin,browser=page.context().browser(),errors=[],results=[];
 if(new URL(base).hostname!=='127.0.0.1'||['4310','4311'].includes(new URL(base).port))throw Error('Isolated loopback required');
 const assert=(value,message)=>{if(!value)throw Error(message);};
 for(const mobile of [false,true]){
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:1000},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'}),p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));
  try{
   await p.request.get(base+'/__mobile/scenario?name=reset');await p.request.get(base+'/__mobile/scenario?name=usage-ledger');await p.goto(base);
   if(mobile){await p.getByRole('navigation',{name:'모바일 화면'}).getByRole('button',{name:'직원',exact:true}).click();await p.locator('.mo-employee').first().click();}
   const surface=p.locator(mobile?'.mobile-office':'.app'),details=surface.locator('.usage-ledger');await details.locator('summary').click();
   await details.getByRole('button',{name:'명시 범위 조회',exact:true}).click();const report=details.getByRole('region',{name:'기간별 사용량 보고서'});await report.waitFor();assert((await report.innerText()).includes('입력 200 / 그중 캐시 100'),'delta counts once');assert((await report.innerText()).includes('미배분 표본 1개'),'baseline unknown');
   await details.getByRole('checkbox',{name:/명시적인 버전 요율/}).check();await details.locator('[name=version]').fill('synthetic-v1');await details.locator('[name=source]').fill('synthetic fixture, not a provider rate');await details.locator('[name=input]').fill('2');await details.locator('[name=cached]').fill('1');await details.locator('[name=output]').fill('4');await details.locator('[name=budget]').fill('0');await details.getByRole('button',{name:'명시 범위 조회',exact:true}).click();await report.getByText(/입력 예산 초과/).waitFor();
   const download=p.waitForEvent('download');await report.getByRole('button',{name:'받은 보고서 JSON 저장',exact:true}).click();const file=await download;assert(file.suggestedFilename()==='usage-ledger-report.json','json download');
   assert(!await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),'no horizontal overflow');await p.screenshot({path:'output/completion-control/usage-ledger-'+(mobile?'mobile':'desktop')+'.png',fullPage:true});results.push({mobile,delta:true,baselineUnknown:true,manualPrice:true,budgetWarning:true,download:true});
  }finally{await context.close();}
 }
 assert(!errors.length,errors.join(';'));return {results,errors};
}
