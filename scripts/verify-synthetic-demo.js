async page=>{
 const base=new URL(page.url()).origin,browser=page.context().browser(),errors=[],results=[];
 if(new URL(base).hostname!=='127.0.0.1'||['4310','4311'].includes(new URL(base).port))throw Error('Isolated synthetic fixture required');
 const marker=await page.request.get(base+'/__demo/identity').then(r=>r.json());if(marker.schema!=='ybh-synthetic-demo-probe/v1'||!marker.synthetic||marker.models||marker.database)throw Error('Fixture identity mismatch');
 const assert=(value,message)=>{if(!value)throw Error(message);};
 for(const mobile of [false,true]){
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:1000},deviceScaleFactor:1,hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce',locale:'ko-KR',timezoneId:'UTC',serviceWorkers:'block'}),p=await context.newPage(),api=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/'))api.push(r.url());});
  try{
   await context.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
   await p.clock.setFixedTime(new Date('2026-11-01T00:00:00.000Z'));await p.goto(base+'/demo.html?sessionId=CANARY_PRIVATE_SOURCE');
   const canvas=p.locator('canvas.office-canvas');await p.locator('.office-renderer[data-asset-status=ready]').waitFor();
   const scenes=p.getByRole('combobox',{name:'시연 장면',exact:true});assert(await scenes.locator('option').count()===12,'twelve demo scenes');
   for(const position of [0,5,9,11]){await scenes.selectOption(String(position));await p.locator('.office-renderer[data-asset-status=ready]').waitFor();await p.waitForFunction(n=>JSON.parse(document.querySelector('canvas.office-canvas')?.dataset.actors||'[]').length===n,position===5?6:4);assert((await p.locator('.demo-canvas-card').innerText()).includes('합성 시연'),'canvas always marked');}
   await p.getByRole('combobox',{name:'합성 사원 선택',exact:true}).selectOption({index:1});
   const downloaded=p.waitForEvent('download');await p.getByRole('button',{name:'합성 brief JSON 저장',exact:true}).click();const download=await downloaded,stream=await download.createReadStream();let json='';for await(const chunk of stream){json+=chunk.toString('utf8');assert(json.length<16384,'bounded brief');}const brief=JSON.parse(json);assert(brief.synthetic&&brief.notice.includes('합성 시연')&&brief.modelCalls===0&&brief.toolCalls===0,'marked no-model brief');assert(brief.session.id.startsWith('synthetic-')&&!json.includes('CANARY_PRIVATE_SOURCE')&&!json.includes('checkout'),'no source injection or paths');
   await p.getByRole('combobox',{name:'시간 압축',exact:true}).selectOption('4');await p.getByRole('button',{name:'고정 간격 시연',exact:true}).click();await p.getByRole('button',{name:'시연 일시정지',exact:true}).click();await p.getByRole('checkbox',{name:'합성 연결 끊김 표시',exact:true}).check();
   assert(api.length===0,'no data API/SSE requests');assert(!await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),'no horizontal overflow');assert(!(await p.locator('body').innerText()).includes('CANARY_PRIVATE_SOURCE'),'query never becomes source');
   await p.screenshot({path:'output/completion-control/demo371-'+(mobile?'mobile':'desktop')+'.png',fullPage:true});results.push({mobile,twelveRooms:true,selectedBrief:true,compression:true,disconnected:true,apiRequests:api.length});
  }finally{await context.close();}
 }
 assert(!errors.length,errors.join(';'));return {fixtureId:marker.id,results,errors};
}
