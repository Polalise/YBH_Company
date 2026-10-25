// Playwright CLI run-code, against the isolated production-entry fixture on 4316.
async page=>{
 const assert=(v,m)=>{if(!v)throw Error(m);},origin='http://127.0.0.1:4316',report={scope:'full artwork, seating and walking; production App with labelled synthetic HTTP/SSE',checks:[],errors:[]};
 const species=['cat','dog','bear','rabbit','fox','red-panda','deer','sheep','penguin','wolf','tiger','hamster','pig','hedgehog','otter','raccoon-dog'];
 const rooms=['reading','editing','input','planning','searching','executing','review','testing','meeting','production','lounge','quota'];
 page.on('pageerror',e=>report.errors.push(e.message));
 const scenario=async(name,p=page)=>p.evaluate(async name=>{const r=await fetch('/__probe/scenario?name='+name);if(!r.ok)throw Error('scenario');},name);
 const ready=async p=>{await p.locator('.connection.connected').waitFor();await p.locator('.office-renderer[data-asset-status=ready]').waitFor();};
 const actors=async p=>JSON.parse(await p.locator('canvas.office-canvas').getAttribute('data-actors')||'[]');
 const settle=async p=>{await p.locator('canvas').first().scrollIntoViewIfNeeded();await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));};
 await page.goto(origin);await scenario('reset');await page.evaluate(()=>localStorage.removeItem('devspace-office.appearances.v3'));await page.reload();await page.setViewportSize({width:1440,height:1000});await ready(page);
 await page.locator('.sidebar').getByRole('button',{name:/1F 검증 예시/}).click();await page.getByRole('combobox',{name:'확대할 방'}).selectOption('reading');await page.getByRole('checkbox',{name:'움직임 줄이기'}).check();await settle(page);
 let shown=await actors(page);assert(shown.length===4&&new Set(shown.map(a=>a.species)).size===4,'Four migrated identities');assert(shown.filter(a=>a.seated).length===1,'Seat reservation');
 for(const a of shown){const box=await page.locator('canvas').boundingBox();await page.mouse.click(box.x+a.rect.x+a.rect.width/2,box.y+a.rect.y+10);await page.waitForFunction(id=>document.querySelector('canvas').dataset.actors&&document.querySelector('.session-row.chosen')?.textContent?.includes(id),a.id.slice(-4));assert(await page.getByRole('combobox',{name:'직원 외형'}).inputValue()===a.species,'Canvas/list/appearance mismatch');}
 const owner=shown.find(a=>a.seated),ownerTitle=await page.evaluate(async id=>(await(await fetch('/api/snapshot')).json()).sessions.find(s=>s.id===id).title,owner.id);await page.locator('.session-row').filter({hasText:ownerTitle}).click();
 for(const s of species){await page.getByRole('combobox',{name:'직원 외형'}).selectOption(s);await ready(page);await page.waitForFunction(({id,s})=>JSON.parse(document.querySelector('canvas').dataset.actors||'[]').some(a=>a.id===id&&a.species===s&&a.seated&&a.pose.startsWith('read')),{id:owner.id,s});}
 await page.reload();await ready(page);assert(await page.locator('.session-row').filter({hasText:ownerTitle}).getAttribute('data-species')==='raccoon-dog','Appearance reload persistence');
 await scenario('reverse');await page.waitForFunction(()=>document.querySelector('.session-row')?.textContent?.includes('rabbit'));assert(await page.locator('.session-row').filter({hasText:ownerTitle}).getAttribute('data-species')==='raccoon-dog','SSE changed saved species');
 await page.getByRole('textbox',{name:'세션 검색'}).fill('너구리');assert(await page.locator('.session-row').count()===1,'Saved species search');await page.getByRole('textbox',{name:'세션 검색'}).fill('');
 report.checks.push('16 species in real App; legacy migration, Canvas/list/inspector identity, saved choice/reload/search/SSE ordering');
 await page.getByRole('combobox',{name:'확대할 방'}).selectOption('');await page.getByRole('checkbox',{name:'움직임 줄이기'}).uncheck();await settle(page);await scenario('reset');await scenario('move');
 await page.waitForFunction(()=>JSON.parse(document.querySelector('canvas').dataset.actors||'[]').some(a=>a.pose.startsWith('walk-')));
 const walked=new Set();for(let i=0;i<9;i++){for(const a of await actors(page))if(a.pose.startsWith('walk-'))walked.add(a.pose);await page.waitForTimeout(100);}assert(walked.size>=3,'Walk is not using distinct rendered frames');
 await page.getByRole('checkbox',{name:'움직임 줄이기'}).check();await scenario('development');await page.waitForFunction(()=>document.querySelectorAll('.session-row').length===4);await page.getByRole('combobox',{name:'확대할 방'}).selectOption('editing');await ready(page);await settle(page);
 assert((await actors(page)).some(a=>a.seated&&a.pose.startsWith('type')),'Development seated typing absent');
 await page.locator('.sidebar').getByRole('button',{name:/1F 검증 예시/}).click();await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:'output/playwright/full-desktop.png',scale:'css'});report.checks.push({renderedWalkingFrames:[...walked],reducedFinalPlacement:true,seatedTyping:true});
 for(const r of rooms){await page.getByRole('combobox',{name:'확대할 방'}).selectOption(r);await ready(page);await settle(page);if(['lounge','quota','meeting'].includes(r))assert((await actors(page)).length===0,'Invented attendance/rest/quota');}
 await page.getByRole('combobox',{name:'확대할 방'}).selectOption('reading');await scenario('reset');await ready(page);
 await page.route('**/office-assets/full-v3/characters/**/*.png',route=>route.fulfill({status:404,body:''}));await page.reload();await page.locator('.office-renderer[data-asset-status=degraded]').waitFor();assert(await page.locator('.session-row').count()===4,'Image error lost records');await page.unroute('**/office-assets/full-v3/characters/**/*.png');await page.getByRole('button',{name:'이미지 다시 불러오기'}).click();await ready(page);
 report.checks.push('12 rooms rendered; no invented lounge/quota/meeting occupants; 404 fallback/retry preserves records');
 await scenario('processing');await page.route('**/api/events*',route=>route.abort());await page.reload();await page.locator('.connection.error').waitFor();await page.locator('.identity .state-pill').filter({hasText:'활동 확인 대기'}).waitFor();
 await page.unroute('**/api/events*');await page.getByRole('button',{name:'다시 연결',exact:true}).click();await ready(page);await scenario('returned');await page.locator('.identity .state-pill').filter({hasText:'응답 반환'}).waitFor();
 await page.route('**/office-assets/full-v3/catalog.json',route=>route.fulfill({status:503,body:''}));await page.reload();await page.locator('.office-renderer[data-asset-status=degraded]').waitFor();await page.unroute('**/office-assets/full-v3/catalog.json');await page.getByRole('button',{name:'이미지 다시 불러오기'}).click();await ready(page);await scenario('reset');
 report.checks.push('SSE disconnect becomes unconfirmed; reconnect/returned and metadata 503 retry preserve record state');
 const mobileContext=await page.context().browser().newContext({viewport:{width:390,height:844},deviceScaleFactor:2,reducedMotion:'reduce'});
 try{const m=await mobileContext.newPage();await m.goto(origin);await ready(m);await m.getByRole('combobox',{name:'확대할 방'}).selectOption('reading');await settle(m);const size=await m.evaluate(()=>({page:document.documentElement.scrollWidth,viewport:innerWidth,canvas:document.querySelector('canvas').width,css:document.querySelector('canvas').getBoundingClientRect().width}));assert(size.page<=size.viewport+1&&Math.abs(size.canvas-size.css*2)<2,'Mobile fit/DPR');
  await m.locator('.office-section').screenshot({path:'output/playwright/full-mobile.png'});report.checks.push({mobile:size});await scenario('empty',m);await m.getByText('관측된 세션이 없습니다',{exact:true}).waitFor();assert(await m.locator('.session-row').count()===0,'Demo actor leaked into empty input');
 }finally{await mobileContext.close();}
 // Explicitly synthetic proof covers poses for rooms with no observation contract.
 await page.goto(origin+'/design-proof.html');await page.getByRole('checkbox',{name:'프레임 재생'}).check();
 for(const s of species){await page.getByRole('combobox',{name:'직원',exact:true}).selectOption(s);await page.locator('.proof-preview[data-status=ready]').waitFor();for(const side of ['front','back']){await page.getByRole('combobox',{name:'자세'}).selectOption('walk-'+side);await page.waitForFunction(side=>document.querySelector('canvas').dataset.frame?.startsWith('walk-'+side),side);const frames=new Set();for(let i=0;i<8;i++){frames.add(await page.locator('canvas').getAttribute('data-frame'));await page.waitForTimeout(90);}assert(frames.size===4,`${s} ${side} cycle incomplete`);}}
 report.checks.push('16 species x front/back 4-frame cycles; opposite horizontal directions use rendering reflection');
 await page.goto(origin+'/design-proof.html?grid=rooms');await page.locator('.proof-preview[data-status=ready]').nth(11).waitFor();await page.screenshot({path:'output/playwright/full-rooms.png',fullPage:true,scale:'css'});
 await page.goto(origin+'/design-proof.html?grid=species');await page.locator('.proof-preview[data-status=ready]').nth(15).waitFor();await page.screenshot({path:'output/playwright/full-species.png',fullPage:true,scale:'css'});
 await page.goto(origin);await scenario('reset');assert(report.errors.length===0,JSON.stringify(report.errors));return report;
}
