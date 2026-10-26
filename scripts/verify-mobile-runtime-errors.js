async page=>{
 const base='http://127.0.0.1:4334',checks=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
 const assert=(ok,message)=>{if(!ok)throw Error(message);};
 await page.addInitScript(()=>localStorage.removeItem('devspace-office.appearances.v3'));
 const scenario=async name=>page.request.get(`${base}/__mobile/scenario?name=${name}`);
 const start=async()=>{await scenario('reset');await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'no-preference'});await page.goto(base);await page.locator('.mo-connection').filter({hasText:'관찰기 연결됨'}).waitFor();await page.getByRole('combobox',{name:'프로젝트 선택'}).selectOption('mobile-fixture');};
 for(const [name,pattern,response]of [
  ['required image404','**/office-assets/mobile-v1/workstations/shared-chair.png*',{status:404,body:'missing',headers:{'Cache-Control':'no-store'}}],
  ['image decode failure','**/office-assets/mobile-v1/workstations/shared-chair.png*',{status:200,contentType:'image/png',body:'this is not PNG',headers:{'Cache-Control':'no-store'}}],
  ['architecture metadata503','**/office-assets/v1/catalog.json*',{status:503,body:'unavailable',headers:{'Cache-Control':'no-store'}}],
  ['pending image timeout','**/office-assets/mobile-v1/workstations/shared-chair.png*','pending']
 ]){
  let attempts=0;await page.route(pattern,route=>{attempts++;return response==='pending'?new Promise(resolve=>setTimeout(()=>{route.abort().catch(()=>{}).finally(resolve);},12000)):route.fulfill(response);});await start();
  const retry=page.getByRole('button',{name:'오피스 그림 다시 불러오기',exact:true});await retry.waitFor();assert(await page.locator('.mo-scene-message').count()===0,`${name}: spinner persisted`);
  const before=attempts;await scenario('move');await page.getByRole('combobox',{name:'프로젝트 선택'}).selectOption('empty');assert(await page.locator('.mo-scene canvas').count()===0,'empty project did not unmount scene');await page.getByRole('combobox',{name:'프로젝트 선택'}).selectOption('other');await page.getByRole('combobox',{name:'프로젝트 선택'}).selectOption('mobile-fixture');await retry.waitFor();await page.waitForTimeout(200);assert(attempts===before,`${name}: snapshot/empty-project roundtrip retried failed images without user action`);
  await page.screenshot({path:`docs/design/mobile-runtime/error-${name.startsWith('required')?'image':name.startsWith('image')?'decode':name.startsWith('pending')?'timeout':'architecture'}.png`,fullPage:true});
  await page.unroute(pattern);await retry.click();await page.locator('.mo-scene canvas[data-ready=true]').waitFor();assert(await page.locator('.mo-scene-error').count()===0,`${name}: retry did not recover`);checks.push(`${name}: explicit error, no infinite loading or SSE retry storm, retry recovery`);
 }
 const portrait='**/office-assets/mobile-v1/portraits/cat-portrait.png*';await page.route(portrait,route=>route.fulfill({status:404,body:'missing'}));await start();await page.getByRole('button',{name:'직원 그림 다시 불러오기',exact:true}).waitFor();await page.unroute(portrait);await page.getByRole('button',{name:'직원 그림 다시 불러오기',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('.mo-portrait.mo-picture-fallback'));checks.push('Card portrait404: readable text fallback and explicit retry');
 await scenario('disconnect');await page.reload();await page.getByRole('button',{name:'다시 연결',exact:true}).waitFor();assert((await page.locator('h1').textContent()).includes('연결하지 못'),'initial snapshot failure was presented as endless loading');await scenario('restore');await page.getByRole('button',{name:'다시 연결',exact:true}).click();await page.locator('.mo-connection').filter({hasText:'관찰기 연결됨'}).waitFor();checks.push('Initial snapshot503: truthful error and reconnect recovery');
 assert(errors.length===0,errors.join(';'));return {checks,errors,scope:'Built App, real HTTP/SSE handler; injected404, invalid PNG, metadata503 and snapshot503; synthetic records only'};
}
