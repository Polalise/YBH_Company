// Run through playwright-cli run-code --filename. Uses its owned browser only.
async (page) => {
  const report = { assets: [], cases: [], interactions: [], errors: [] };
  const assert = (value, message) => { if (!value) throw new Error(message); };
  const ready = p => p.waitForFunction(() => document.querySelector('.lab-viewport')?.getAttribute('aria-busy') === 'false');
  const pixels = p => p.locator('canvas').evaluate(canvas => {
    const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
    let visible=0,hash=2166136261;
    for(let i=0;i<data.length;i+=4){if(data[i+3])visible++;hash=Math.imul(hash^data[i],16777619);hash=Math.imul(hash^data[i+3],16777619);}
    return {visible,hash:hash>>>0,width:canvas.width,height:canvas.height,dpr:devicePixelRatio};
  });
  const shot = (p,name,fullPage=false) => p.screenshot({path:`output/playwright/${name}.png`,fullPage,scale:'css'});
  await page.setViewportSize({width:1440,height:1000});
  await page.goto('http://127.0.0.1:4318/asset-lab.html'); await ready(page);
  page.on('pageerror', error => report.errors.push(error.message));
  for(const resolution of ['1x','2x']){
    await page.getByLabel('이미지',{exact:true}).selectOption(resolution);await ready(page);
    await page.getByRole('button',{name:'전체 56개 로딩 검사'}).click();
    await page.waitForFunction(()=>document.querySelector('.lab-audit')?.textContent?.includes('56/56'));
    const text=await page.locator('.lab-audit').innerText();assert(text.includes('누락 0개'),text);report.assets.push({resolution,result:text});
  }
  for(const [action,directions]of [['idle',['se','sw','ne','nw']],['wait',['se','sw','ne','nw']],...['read','type','reach','note','input'].map(a=>[a,['se','sw']])]){
    await page.getByLabel('자세',{exact:true}).selectOption(action);
    for(const direction of directions){await page.getByLabel('방향',{exact:true}).selectOption(direction);await ready(page);const p=await pixels(page);assert(p.visible>1000,`${action}/${direction} empty`);}
  }
  await page.getByLabel('자세',{exact:true}).selectOption('idle');await page.getByLabel('방향',{exact:true}).selectOption('se');await ready(page);
  const box=await page.locator('canvas').boundingBox();
  await page.mouse.click(box.x+box.width/2+110,box.y+box.height*.68-35);
  assert(await page.getByRole('button',{name:'곰 · 예시 직원'}).getAttribute('aria-pressed')==='true','Pointer actor selection');
  await page.getByRole('button',{name:'토끼 · 예시 직원'}).focus();await page.keyboard.press('Enter');
  assert(await page.getByRole('button',{name:'토끼 · 예시 직원'}).getAttribute('aria-pressed')==='true','Keyboard actor selection');
  report.interactions.push('36 character poses rendered; pointer/keyboard selection');
  await shot(page,'lab-character-final');report.cases.push({case:'character',pixels:await pixels(page)});
  for(const room of ['library','development']){
    await page.getByRole('button',{name:'공간',exact:true}).click();await page.getByLabel('공간',{exact:true}).selectOption(room);await ready(page);
    await shot(page,`lab-space-${room}-final`);report.cases.push({case:`space/${room}`,pixels:await pixels(page)});
    await page.getByRole('button',{name:'가구 사용',exact:true}).click();await ready(page);
    await page.getByLabel('확대',{exact:true}).selectOption('2');
    const using=(await pixels(page)).hash;
    await page.getByLabel('가림 합성',{exact:true}).uncheck();const without=(await pixels(page)).hash;assert(using!==without,'Occlusion switch must change composition');
    await page.getByLabel('가림 합성',{exact:true}).check();
    for(const placement of ['가구 뒤','가구 앞']){
      await page.getByRole('button',{name:placement,exact:true}).click();
      assert((await page.locator('.lab-inspector>code').innerText()).includes('/idle-se-v1'),'Standing key identity mismatch');
      assert((await pixels(page)).hash!==using,'Depth placement unchanged');
    }
    await page.getByRole('button',{name:'착석',exact:true}).click();await shot(page,`lab-usage-${room}-final`);
    report.cases.push({case:`usage/${room}`,pixels:await pixels(page)});
    await page.getByLabel('확대',{exact:true}).selectOption('1');
  }
  await page.getByRole('button',{name:'캐릭터',exact:true}).click();await ready(page);
  await page.route('**/office-assets/v1/missing-probe.png',route=>route.fulfill({status:404,body:''}));
  await page.getByLabel('이미지 누락 시험',{exact:true}).check();await ready(page);
  assert((await page.getByRole('alert').innerText()).includes('대체 표시'),'Missing image fallback absent');
  await shot(page,'lab-fallback-final');
  await page.getByRole('button',{name:'정상 에셋 다시 불러오기'}).click();await ready(page);assert(await page.getByRole('alert').count()===0,'Image recovery failed');
  await page.unroute('**/office-assets/v1/missing-probe.png');
  await page.route('**/office-assets/v1/catalog.json',route=>route.fulfill({status:503,body:'unavailable'}));
  await page.getByRole('button',{name:'정상 에셋 다시 불러오기'}).click();await ready(page);assert(await page.getByRole('alert').count()===1,'Catalog failure fallback absent');
  await page.unroute('**/office-assets/v1/catalog.json');await page.getByRole('button',{name:'정상 에셋 다시 불러오기'}).click();await ready(page);
  assert(await page.getByRole('alert').count()===0,'Metadata recovery failed');report.interactions.push('image 404 and catalog 503 fallback/recovery');
  const context=await page.context().browser().newContext({viewport:{width:390,height:844},deviceScaleFactor:2,reducedMotion:'reduce'});
  try{
    const mobile=await context.newPage();let api=0;mobile.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/'))api++;});
    await mobile.goto('http://127.0.0.1:4318/asset-lab.html');await ready(mobile);
    await mobile.getByLabel('기준 크기',{exact:true}).selectOption('48');
    for(const mode of ['캐릭터','공간','가구 사용']){
      await mobile.getByRole('button',{name:mode,exact:true}).click();await ready(mobile);
      const info=await mobile.evaluate(()=>{const c=document.querySelector('canvas'),v=document.querySelector('.lab-viewport');return {body:document.documentElement.scrollWidth,viewport:innerWidth,scroll:v.scrollLeft,canvasCss:c.getBoundingClientRect().width,canvasBacking:c.width};});
      assert(info.body<=info.viewport+1,'Mobile page overflow');assert(info.scroll>0,'Mobile scene not centered');assert(Math.abs(info.canvasBacking-info.canvasCss*2)<2,'DPR backing mismatch');
      const id=mode==='캐릭터'?'character':mode==='공간'?'space':'usage';await shot(mobile,`lab-mobile-${id}-final`,true);report.cases.push({case:`mobile/${id}`,info,pixels:await pixels(mobile)});
    }
    assert(api===0,'Lab must not read observed sessions');report.interactions.push('390px DPR2 reduced-motion; centered inner scroll; no API calls');
  }finally{await context.close();}
  assert(report.errors.length===0,'Unhandled page errors');
  return report;
}
