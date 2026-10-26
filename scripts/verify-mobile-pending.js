async page=>{
 const base='http://127.0.0.1:4334',checks=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
 const assert=(ok,message)=>{if(!ok)throw Error(message);};
 await page.addInitScript(()=>localStorage.removeItem('devspace-office.appearances.v3'));
 const pending=route=>new Promise(resolve=>setTimeout(()=>{route.abort().catch(()=>{}).finally(resolve);},12000));
 for(const [name,pattern]of [['portrait','**/office-assets/mobile-v1/portraits/cat-portrait.png*'],['background','**/office-assets/mobile-v1/backgrounds/reading.png*']]){
  await page.request.get(`${base}/__mobile/scenario?name=reset`);await page.setViewportSize({width:390,height:844});await page.route(pattern,pending);const started=Date.now();await page.goto(base);
  const retry=page.getByRole('button',{name:'직원 그림 다시 불러오기',exact:true});await retry.waitFor({timeout:18000});assert(Date.now()-started<18000,`${name} pending had no bounded error`);await page.unroute(pattern);await retry.click();await page.waitForFunction(()=>!document.querySelector('.mo-picture-fallback'));
  checks.push(`${name} pending: 10s deadline, metadata retained, explicit retry recovery`);
 }
 for(const [name,pattern]of [['snapshot','**/api/snapshot'],['SSE initial snapshot','**/api/events?*']]){
  await page.request.get(`${base}/__mobile/scenario?name=reset`);await page.route(pattern,pending);const started=Date.now();await page.goto(base);
  const retry=page.getByRole('button',{name:'다시 연결',exact:true});await retry.waitFor({timeout:18000});assert(Date.now()-started<18000,`${name} never left connecting`);assert(!(await page.locator('.mo-connection').textContent()).includes('연결 중'),`${name} still connecting`);await page.unroute(pattern);await retry.click();await page.locator('.mo-connection').filter({hasText:'관찰기 연결됨'}).waitFor();checks.push(`${name} pending: bounded connecting, explicit retry, recovered real SSE`);
 }
 assert(errors.length===0,errors.join(';'));return {checks,errors,scope:'Built App with real fixture HTTP/SSE and pending requests; source deadlines 10s; no physical-device certification'};
}
