async page=>{
 const url=new URL(page.url()),base=url.origin,browser=page.context().browser(),errors=[],results={},baseline=url.searchParams.get('baseline')==='1',failures=[];
 const assert=(ok,message)=>{if(!ok){if(baseline)failures.push(message);else throw Error(message);}};
 if(!['localhost','127.0.0.1'].includes(url.hostname)||!url.port||url.port==='4310')throw Error('Isolated loopback only');
 const scenario=(p,name)=>p.request.get(base+'/__mobile/scenario?name='+name).then(r=>{assert(r.ok(),'Scenario '+name);return r.json();});
 if(!(await scenario(page,'stats')).ids?.cat?.startsWith('mobile-'))throw Error('Synthetic fixture required');await page.goto('about:blank');
 const make=async()=>{const context=await browser.newContext({viewport:{width:1280,height:900}}),p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>{window.__draws=0;window.__foxDraws=0;const clear=CanvasRenderingContext2D.prototype.clearRect,draw=CanvasRenderingContext2D.prototype.drawImage;CanvasRenderingContext2D.prototype.clearRect=function(...args){if(this.canvas.isConnected)window.__draws++;return clear.apply(this,args);};CanvasRenderingContext2D.prototype.drawImage=function(...args){if(this.canvas.isConnected&&args[0]?.src?.includes('/characters/fox/'))window.__foxDraws++;return draw.apply(this,args);};});return{context,p};};
 let current=await make();
 try{
  const p=current.p;await scenario(p,'reset');await p.goto(base);const renderer=p.locator('.office-renderer');await renderer.locator('canvas').waitFor();await p.locator('.office-renderer[data-asset-status=ready]').waitFor();
  await p.waitForTimeout(300);let start=await p.evaluate(()=>window.__draws);await p.waitForTimeout(1000);const connectedDraws=await p.evaluate(n=>window.__draws-n,start);assert(connectedDraws>2,'Connected fixture is not actively animating');
  await scenario(p,'disconnect');await p.locator('.connection.error').waitFor();await p.waitForTimeout(400);start=await p.evaluate(()=>window.__draws);await p.waitForTimeout(1000);const disconnectedDraws=await p.evaluate(n=>window.__draws-n,start);assert(disconnectedDraws<=2,'Disconnected animation keeps scheduling frames');
  const canvas=renderer.locator('canvas');await canvas.focus();start=await p.evaluate(()=>window.__draws);await p.keyboard.press('ArrowRight');await p.waitForTimeout(300);const manualDraws=await p.evaluate(n=>window.__draws-n,start);assert(manualDraws>0,'Disconnected camera input no longer invalidates the canvas');
  await scenario(p,'restore');await p.locator('.connection.connected').waitFor({timeout:12000});await p.waitForTimeout(400);start=await p.evaluate(()=>window.__draws);await p.waitForTimeout(1000);const restoredDraws=await p.evaluate(n=>window.__draws-n,start);assert(restoredDraws>2,'Reconnect did not resume animation');
  results.connection={connectedDraws,disconnectedDraws,manualDraws,restoredDraws};
 }finally{await current.context.close();}
 current=await make();
 try{
  const p=current.p;let failedRequests=0,foxRequests=0;const failed='**/office-assets/full-v3/characters/cat/read-0@*.png';
  await p.route(failed,route=>{failedRequests++;return route.fulfill({status:404,body:'Synthetic missing image'});});p.on('request',r=>{if(r.url().includes('/characters/fox/'))foxRequests++;});
  await scenario(p,'reset');await p.goto(base);await p.locator('.office-renderer[data-asset-status=degraded]').waitFor();await p.locator('.session-row').filter({hasText:'검증 고양이 · 자료 확인'}).click();
  const appearance=p.locator('#employee-appearance');const failedBefore=failedRequests;await appearance.selectOption('fox');await p.locator('.office-renderer canvas').scrollIntoViewIfNeeded();if(baseline)await p.waitForTimeout(1000);else await p.waitForFunction(()=>window.__foxDraws>0).catch(async error=>{throw Error(JSON.stringify({message:error.message,foxRequests,status:await p.locator('.office-renderer').getAttribute('data-asset-status'),canvas:await p.locator('.office-renderer canvas').boundingBox(),draws:await p.evaluate(()=>({all:window.__draws,fox:window.__foxDraws}))}));});assert(foxRequests>0,'Healthy fox images were never requested');
  const healthyDraws=await p.evaluate(()=>window.__foxDraws);await appearance.selectOption('cat');await p.waitForTimeout(500);await scenario(p,'move');await p.waitForTimeout(500);await appearance.selectOption('fox');await p.waitForTimeout(500);await appearance.selectOption('cat');await p.waitForTimeout(500);
  assert(failedRequests===failedBefore,'Key/appearance/SSE churn automatically retried a failed asset');await p.getByRole('button',{name:'이미지 다시 불러오기',exact:true}).waitFor();
  await p.unroute(failed);await p.getByRole('button',{name:'이미지 다시 불러오기',exact:true}).click();await p.locator('.office-renderer[data-asset-status=ready]').waitFor();
  results.assets={failedBefore,failedAfterChurn:failedRequests,foxRequests,healthyDraws,healthyImageActuallyDrawn:healthyDraws>0,explicitRetryRestoredReady:true};
 }finally{await current.context.close();}
 await scenario(page,'reset');assert(errors.length===0,'Page errors: '+errors.join('; '));
 return {fixtureOnly:true,baseline,failures,results,errors,scope:'Independent actual built-App check; synthetic memory HTTP/SSE fixture, isolated browser. Error-key churn and unrelated healthy draw, disconnected frame scheduling/manual invalidation/reconnect. No operating DB/model.'};
}
