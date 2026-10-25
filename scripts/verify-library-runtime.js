// playwright-cli run-code --filename, against library-runtime-probe.ts only.
async page=>{
  const assert=(value,message)=>{if(!value)throw Error(message);};
  const report={scope:'built production entry and HTTP/SSE handler with isolated fixtures',checks:[],screens:[],errors:[]};
  const origin='http://127.0.0.1:4316';assert(new URL(page.url()).origin===origin,'Use isolated fixture port');
  const scenario=async(name,p=page)=>p.evaluate(async name=>{const r=await fetch('/__probe/scenario?name='+name);if(!r.ok)throw Error('Probe failed');return r.json();},name);
  const ready=async p=>{await p.locator('.connection.connected').waitFor();await p.locator('.office-renderer[data-asset-status=ready]').waitFor();};
  const identities=p=>p.locator('.session-row').evaluateAll(rows=>Object.fromEntries(rows.map(r=>[r.textContent.match(/검증 예시 (cat|dog|bear|rabbit)/)?.[1]||r.textContent,r.getAttribute('data-species')])));
  const pixels=p=>p.locator('.office-canvas').evaluate(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let h=2166136261;for(let i=0;i<d.length;i+=4)h=Math.imul(h^d[i]^d[i+3],16777619);return h>>>0;});
  const settle=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const captionClear=async p=>{const a=await p.locator('.office-selection-note').boundingBox(),b=await p.locator('.scene-footer').boundingBox();assert(a&&b&&a.y+a.height<=b.y,'Selected caption overlaps scene legend');};
  await scenario('reset');await page.setViewportSize({width:1440,height:1000});await page.reload();await ready(page);
  page.on('pageerror',e=>report.errors.push(e.message));
  await page.getByRole('checkbox',{name:'움직임 줄이기'}).check();
  assert(await page.locator('.session-row').count()===4,'Expected four real fixture records');
  const original=await identities(page);assert(new Set(Object.values(original)).size===4,'Four distinct species missing');
  await page.locator('.office-section').screenshot({path:'output/playwright/runtime-overview-final.png'});report.screens.push('overview');
  await page.getByRole('button',{name:'자료실',exact:true}).click();
  await page.locator('.scene-label').filter({hasText:'화면 4명'}).waitFor();
  const canvas=page.locator('.office-canvas');
  // Camera uses the same fixed 64px unit and safe standing slots in library focus.
  const rect=await canvas.boundingBox(),unit=36*Math.min(64/36,(rect.width-40)/(8.6*Math.cos(Math.PI/6)*36),(rect.height-100)/(8.6*18+70)),originY=(rect.height-4.9*unit)/2+.9*unit;
  const snapshot=await page.evaluate(async()=> (await fetch('/api/snapshot')).json());
  const sorted=[...snapshot.sessions].sort((a,b)=>a.id.localeCompare(b.id));
  const rows=page.locator('.session-row');
  for(const [i,s]of sorted.entries()){
    const x=.55+i*.95,y=3.2;
    await page.mouse.click(rect.x+rect.width/2+(x-y)*Math.cos(Math.PI/6)*unit,rect.y+originY+(x+y)/2*unit-30);
    await page.waitForFunction(id=>document.querySelector('.session-row.chosen')?.textContent?.includes(id),s.id.slice(-4));
    const species=await rows.filter({hasText:s.title}).getAttribute('data-species');
    assert((await page.locator('.session-facts').innerText()).includes({cat:'고양이',dog:'강아지',bear:'곰',rabbit:'토끼'}[species]),'Canvas/list/inspector identity mismatch');
  }
  await captionClear(page);await page.locator('.office-section').screenshot({path:'output/playwright/runtime-library-final.png'});report.screens.push('library/4species');
  await settle(page);
  const staticResult=await page.evaluate(async()=>{
    const c=document.querySelector('.office-canvas'),ctx=c.getContext('2d'),a=ctx.getImageData(0,0,c.width,c.height).data;
    await new Promise(r=>setTimeout(r,200));const b=ctx.getImageData(0,0,c.width,c.height).data;
    let count=0,left=c.width,top=c.height,right=0,bottom=0,maxDelta=0;
    for(let p=0;p<a.length;p+=4){let delta=0;for(let k=0;k<4;k++)delta=Math.max(delta,Math.abs(a[p+k]-b[p+k]));if(delta){count++;const x=p/4%c.width,y=Math.floor(p/4/c.width);left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);maxDelta=Math.max(maxDelta,delta);}}
    return {count,left,top,right,bottom,maxDelta,reduced:document.querySelector('.motion-toggle input').checked};
  });
  // Chrome's accelerated/readback paths may round antialiased image edges by 1/255.
  // Actual pose displacement produces larger differences and fails this bound.
  assert(staticResult.maxDelta<=1&&staticResult.count<500,'Reduced motion changed: '+JSON.stringify(staticResult));
  report.checks.push({reducedStatic:staticResult,channelTolerance:1});
  await scenario('reverse');await page.waitForFunction(()=>document.querySelector('.session-row')?.textContent?.includes('rabbit'));
  assert(JSON.stringify(Object.entries(await identities(page)).sort())===JSON.stringify(Object.entries(original).sort()),'SSE reorder changed appearance');
  await page.getByRole('textbox',{name:'세션 검색'}).fill('고양이');
  assert(await rows.count()===1&&await rows.first().getAttribute('data-species')==='cat','Appearance search failed');
  await page.getByRole('textbox',{name:'세션 검색'}).fill('');
  await scenario('other-project');await page.locator('.sidebar').getByRole('button',{name:/1F 검증 예시/}).click();
  assert(await rows.count()===3,'Project filter failed');
  await page.getByRole('button',{name:'전체 관제 2',exact:true}).click();assert(await rows.count()===4,'All-project restore failed');
  await scenario('reset');await scenario('overflow');await page.waitForFunction(()=>document.querySelectorAll('.session-row').length===5);
  assert((await page.locator('.scene-label').innerText()).includes('화면 4명'),'Library capacity count mismatch');
  await rows.filter({hasText:'세션 flow'}).first().click();
  assert((await page.locator('.scene-label').innerText()).includes('화면 4명'),'Selected overflow exceeded capacity');
  report.checks.push('4 species; Canvas/list/inspector selection; ID stability across SSE ordering, search and project filtering; 4-place focus');
  await scenario('reset');await scenario('processing');
  const first=snapshot.sessions[0];await rows.filter({hasText:first.title}).first().click();
  await page.locator('.identity .state-pill').filter({hasText:'요청 처리 중'}).waitFor();
  await page.route('**/api/events*',route=>route.abort());await page.reload();
  await page.locator('.connection.error').waitFor();await page.locator('.identity .state-pill').filter({hasText:'활동 확인 대기'}).waitFor();
  await page.unroute('**/api/events*');await page.getByRole('button',{name:'다시 연결',exact:true}).click();await ready(page);
  await scenario('returned');await page.locator('.identity .state-pill').filter({hasText:'응답 반환'}).waitFor();
  report.checks.push('observable processing, disconnected-unconfirmed and returned states; reconnect preserves real records');
  await page.route('**/office-assets/runtime-v1/atlases/*.png',route=>route.fulfill({status:404,body:''}));
  await page.reload();await page.locator('.office-renderer[data-asset-status=degraded]').waitFor();
  assert(await page.getByRole('button',{name:'이미지 다시 불러오기'}).count()===1,'No image recovery control');
  assert(await rows.count()===4,'Image failure lost records');
  await page.unroute('**/office-assets/runtime-v1/atlases/*.png');await page.getByRole('button',{name:'이미지 다시 불러오기'}).click();await ready(page);
  report.checks.push('partial image404 fallback/retry without losing session records');
  const context=await page.context().browser().newContext({viewport:{width:390,height:844},deviceScaleFactor:2,reducedMotion:'reduce'});
  try{
    const mobile=await context.newPage();await mobile.goto(origin);await scenario('reset',mobile);await mobile.reload();await ready(mobile);
    await mobile.getByRole('button',{name:'자료실',exact:true}).click();
    await mobile.locator('.office-canvas').scrollIntoViewIfNeeded();await settle(mobile);
    const size=await mobile.evaluate(()=>{const c=document.querySelector('.office-canvas'),v=document.querySelector('.office-renderer');return {page:document.documentElement.scrollWidth,viewport:innerWidth,canvas:c.width,css:c.getBoundingClientRect().width,scroll:v.scrollLeft};});
    assert(size.page<=size.viewport+1&&size.scroll===0&&size.css<=size.viewport&&Math.abs(size.canvas-size.css*2)<2,'Mobile fit or DPR failed');
    await settle(mobile);const before=await pixels(mobile);await mobile.waitForTimeout(200);const after=await pixels(mobile);
    await captionClear(mobile);await mobile.locator('.office-section').screenshot({path:'output/playwright/runtime-mobile-final.png'});report.screens.push('mobile/DPR2');
    await scenario('empty',mobile);await mobile.getByText('관측된 세션이 없습니다',{exact:true}).waitFor();
    assert(await mobile.locator('.session-row').count()===0,'Empty data fabricated a record');
    report.checks.push({mobile:size,mobileHashes:[before,after],emptyNoDemo:true});
  }finally{await context.close();}
  await scenario('reset');assert(report.errors.length===0,'Unhandled page error');
  return report;
}
