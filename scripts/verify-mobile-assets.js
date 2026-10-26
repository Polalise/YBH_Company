// Playwright CLI: run-code --filename scripts/verify-mobile-assets.js
async page=>{
 const assert=(condition,message)=>{if(!condition)throw Error(message);};
 const errors=[],badRequests=[],checks=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)badRequests.push(`${r.status()} ${r.url()}`);});
 await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'no-preference'});
 await page.goto('http://127.0.0.1:4327/mobile-proof.html');
 await page.waitForFunction(()=>document.querySelector('canvas')?.dataset.ready==='true');
 const canvas=page.locator('canvas');const first=await canvas.evaluate(c=>c.toDataURL());
 await page.waitForFunction(first=>document.querySelector('canvas').toDataURL()!==first,first);
 checks.push('Native read/type frame pixels change');
 await page.screenshot({path:'docs/design/mobile-v1/compact-390.png',fullPage:true});
 await page.getByRole('button',{name:'루나 · 서버실 상세 보기',exact:true}).click();
 assert(await page.getByRole('button',{name:'상세 보기',exact:true}).getAttribute('aria-pressed')==='true','actor click did not open details');
 assert(await page.locator('.employee[aria-pressed=true]').getAttribute('data-species')==='rabbit','actor/card identity mismatch');
 await page.waitForFunction(()=>Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0));
 assert(await page.locator('.employee').count()===4,'expected four employee cards');
 assert(await page.locator('.bottom-nav .active').textContent()==='직원','detail mode bottom navigation mismatch');
 assert((await page.locator('.selected-work').textContent()).includes('서버실 · 빌드 실행'),'selected location/work mismatch');
 checks.push('Actor click opens same employee and location');
 await page.screenshot({path:'docs/design/mobile-v1/detail-390.png',fullPage:true});
 for(const width of [320,390,430,768]){
  await page.setViewportSize({width,height:900});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${width}px page overflows`);
  assert(await page.evaluate(()=>Array.from(document.querySelectorAll('.employee')).every(el=>el.scrollWidth<=el.clientWidth+1)),`${width}px card content overflows`);
  assert(await page.locator('.employee .location').first().evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=13),`${width}px location text too small`);
  checks.push(`${width}px no page/card overflow`);
 }
 await page.screenshot({path:'docs/design/mobile-v1/detail-768.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});
 await page.getByText('조합 검증 도구',{exact:true}).click();
 await page.getByRole('button',{name:'코코 작업실 변경',exact:true}).click();
 const cat=page.locator('.employee[data-species=cat]');
 assert((await cat.textContent()).includes('서버실에서 작업 중'),'roomId update did not reach card');
 await cat.click();assert((await page.locator('.selected-work').textContent()).includes('서버실 · 빌드 실행'),'selected detail did not track location');
 await page.getByRole('button',{name:'연결 끊김 예시',exact:true}).click();
 assert(await page.locator('.employee .waiting').count()===4,'disconnected employees incorrectly active');
 assert((await page.locator('h1').textContent()).includes('확인'),'disconnected headline still claims active workers');
 await page.getByRole('button',{name:'간략 보기',exact:true}).click();await page.locator('canvas[data-ready=true]').waitFor();
 assert(await page.locator('canvas').getAttribute('data-animated')==='false','disconnection did not stop motion');
 await page.getByRole('button',{name:'연결 복구 예시',exact:true}).click();
 await page.getByRole('button',{name:'초기화',exact:true}).click();await page.evaluate(()=>scrollTo(0,0));
 await page.emulateMedia({reducedMotion:'reduce'});await page.locator('canvas[data-animated=false]').waitFor();
 const paused=await page.locator('canvas').evaluate(c=>c.toDataURL());await page.waitForTimeout(550);
 assert(paused===await page.locator('canvas').evaluate(c=>c.toDataURL()),'reduced motion canvas changed');
 checks.push('Location change, disconnection, reconnection, reduced motion');
 await page.getByRole('button',{name:'빈 화면 예시',exact:true}).click();assert(await page.getByText('관측된 직원이 없습니다',{exact:true}).count()===1,'empty view missing');
 assert((await page.locator('h1').textContent()).includes('없어요'),'empty headline still claims active workers');
 await page.getByRole('button',{name:'직원 복원',exact:true}).click();
 await page.route('**/office-assets/mobile-v1/catalog.json',route=>route.fulfill({status:503,body:'asset unavailable'}));
 await page.reload();await page.getByRole('alert').waitFor();
 assert(await page.getByRole('button',{name:'다시 불러오기',exact:true}).count()===1,'asset failure retry missing');
 await page.unroute('**/office-assets/mobile-v1/catalog.json');await page.getByRole('button',{name:'다시 불러오기',exact:true}).click();await page.locator('canvas[data-ready=true]').waitFor();
 checks.push('Empty data, catalog503, explicit retry recovery');
 assert(errors.length===0,`page errors: ${errors.join(';')}`);
 assert(badRequests.every(r=>r.startsWith('503 ')),`unexpected request failures: ${badRequests.join(';')}`);
 const result={checks,errors,expectedFailureRequests:badRequests,scope:'Synthetic mobile composition, Chromium only; no production DB/server or actual device performance claim'};
 return result;
}
