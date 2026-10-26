async page=>{
 const base='http://127.0.0.1:4334',checks=[],errors=[];
 const assert=(ok,message)=>{if(!ok)throw Error(message);};
 const context=await page.context().browser().newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 const phone=await context.newPage();phone.on('pageerror',e=>errors.push(e.message));
 try{
  await phone.request.get(`${base}/__mobile/scenario?name=reset`);await phone.goto(base);await phone.locator('.mobile-office').waitFor();await phone.locator('.mo-scene canvas[data-ready=true]').waitFor();
  assert(await phone.evaluate(()=>matchMedia('(pointer: coarse)').matches),'touch emulation missing');
  await phone.getByRole('button',{name:'상세 보기',exact:true}).click();const card=phone.locator('.mo-employee').first(),id=await card.getAttribute('data-session-id');await card.click();
  await phone.setViewportSize({width:844,height:390});await phone.locator('.mobile-office').waitFor();assert(await phone.locator('.app').count()===0,'phone rotation switched to desktop');assert(await phone.locator('.mo-selected-work').getAttribute('data-session-id')===id,'rotation lost selection');assert(await phone.locator('.mobile-office').getAttribute('data-mobile-view')==='employees','rotation lost detailed view');assert(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'landscape overflow');
  await phone.evaluate(()=>scrollTo(0,0));await phone.screenshot({path:'docs/design/mobile-runtime/phone-landscape.png',fullPage:true});checks.push('Touch390 portrait→844 landscape retains mobile mode, selection and detailed view');
  await phone.setViewportSize({width:390,height:844});assert(await phone.locator('.mobile-office').getAttribute('data-mobile-view')==='employees','return to portrait lost detailed view');await phone.request.get(`${base}/__mobile/scenario?name=many`);await phone.waitForFunction(()=>document.querySelector('.mo-title p')?.textContent.includes('30개'));assert(await phone.getByRole('button',{name:/직원 더 보기/}).count()===1,`employee paging control missing: ${JSON.stringify(await phone.evaluate(()=>({mode:document.querySelector('.mobile-office')?.getAttribute('data-mobile-view'),cards:document.querySelectorAll('.mo-employee').length,more:document.querySelector('.mo-more')?.textContent,hidden:document.querySelector('[aria-label="직원별 상세 보기"]')?.hidden})))}`);
  await phone.getByRole('button',{name:/직원 더 보기/}).click();assert(await phone.locator('.mo-employee').count()===16,'more employees failed');await phone.getByRole('button',{name:/직원 더 보기/}).click();assert(await phone.locator('.mo-employee').count()===24,'second employee page failed');
  assert(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'long session titles overflow');
  await phone.getByRole('combobox',{name:'직원 외형',exact:true}).focus();assert(await phone.getByRole('combobox',{name:'직원 외형',exact:true}).evaluate(el=>el===document.activeElement),'keyboard focus missing');
  checks.push('30-session long-name case; bounded card pages; keyboard focus and no overflow');
  await phone.getByRole('button',{name:'간략 보기',exact:true}).click();await phone.locator('.mo-scene canvas[data-ready=true]').waitFor();await phone.waitForFunction(()=>document.querySelector('.mo-scene canvas')?.dataset.animated==='true');
  await phone.locator('.mo-observation-note').scrollIntoViewIfNeeded();assert(await phone.locator('.mo-scene canvas').evaluate(el=>el.getBoundingClientRect().bottom<0),'offscreen fixture did not move canvas outside viewport');await phone.waitForFunction(()=>document.querySelector('.mo-scene canvas')?.dataset.animated==='false');await phone.waitForTimeout(150);const before=Number(await phone.locator('.mo-scene canvas').getAttribute('data-draw-count'));await phone.waitForTimeout(650);assert(Number(await phone.locator('.mo-scene canvas').getAttribute('data-draw-count'))===before,'offscreen canvas still redraws');checks.push('Offscreen compact scene stops drawing');
  assert(errors.length===0,errors.join(';'));return {checks,errors,scope:'Chromium touch/DPR2 emulation, not a physical Android/iPhone certification'};
 }finally{await context.close();}
}
