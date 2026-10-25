// Playwright CLI against the labelled, isolated fixture on 4316.
async page=>{
 const assert=(v,m)=>{if(!v)throw Error(m);},report={scope:'camera, stable raster updates and widened circulation',checks:[],errors:[]};let navigations=0;
 page.on('pageerror',e=>report.errors.push(e.message));page.on('framenavigated',f=>{if(f===page.mainFrame())navigations++;});
 await page.goto('http://127.0.0.1:4316');await page.setViewportSize({width:1440,height:1000});
 const scenario=async name=>page.evaluate(async name=>{const r=await fetch('/__probe/scenario?name='+name);if(!r.ok)throw Error(name);},name);
 const ready=async()=>page.locator('.office-renderer[data-asset-status=ready]').waitFor();
 const canvas=page.locator('canvas.office-canvas'),focus=page.getByRole('combobox',{name:'확대할 방'});
 await scenario('reset');await ready();await canvas.scrollIntoViewIfNeeded();
 await page.getByRole('button',{name:'사무실 확대',exact:true}).click();assert(await page.locator('.office-camera output').innerText()==='125%','zoom');
 await canvas.focus();await page.keyboard.press('+');assert(await page.locator('.office-camera output').innerText()==='150%','keyboard zoom');
 const box=await canvas.boundingBox();assert(box,'canvas bounds');
 const beforePan=await canvas.getAttribute('data-actors').then(s=>JSON.parse(s)[0]);
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width/2+70,box.y+box.height/2+35,{steps:6});await page.mouse.up();
 await page.waitForFunction(a=>JSON.parse(document.querySelector('canvas').dataset.actors||'[]').some(b=>b.id===a.id&&Math.abs(b.rect.x-a.rect.x-70)<2),beforePan,{timeout:15000});
 await page.getByRole('button',{name:'화면 맞춤',exact:true}).click();assert(await page.locator('.office-camera output').innerText()==='100%','reset');
 await page.keyboard.down('Control');await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.wheel(0,-100);await page.keyboard.up('Control');
 await page.waitForFunction(()=>document.querySelector('.office-camera output')?.textContent==='110%');
 await scenario('reverse');await ready();assert(await page.locator('.office-camera output').innerText()==='110%','SSE preserves camera');
 await page.getByRole('button',{name:'화면 맞춤',exact:true}).click();
 await page.screenshot({path:'output/playwright/camera-desktop.png'});
 await scenario('development');await ready();await focus.selectOption('editing');await ready();
 await page.getByRole('button',{name:'사무실 확대',exact:true}).click();await canvas.scrollIntoViewIfNeeded();
 await page.waitForFunction(()=>JSON.parse(document.querySelector('canvas').dataset.actors||'[]').some(a=>a.seated));
 const actor=await canvas.getAttribute('data-actors').then(s=>JSON.parse(s).find(a=>a.seated));const rect=await canvas.boundingBox();
 await page.mouse.click(rect.x+actor.rect.x+actor.rect.width/2,rect.y+actor.rect.y+actor.rect.height/3);
 await page.waitForFunction(id=>document.querySelector('.session-row.chosen')?.textContent?.includes(id),actor.id.slice(-4),{timeout:15000});
 report.checks.push('buttons, keyboard, Ctrl+wheel zoom; drag; reset; scaled actor selection; SSE camera persistence');
 await scenario('move');await ready();assert(navigations===1,'SSE triggered navigation');report.checks.push({documentNavigations:navigations,expectedInitialNavigation:1});
 await scenario('server');await focus.selectOption('executing');await ready();await canvas.scrollIntoViewIfNeeded();await page.screenshot({path:'output/playwright/camera-server.png'});
 await scenario('floor-24');await ready();await focus.selectOption('');await ready();await page.screenshot({path:'output/playwright/camera-floor.png'});
 await page.setViewportSize({width:390,height:844});await focus.selectOption('editing');await ready();await canvas.scrollIntoViewIfNeeded();
 await page.getByRole('button',{name:'사무실 확대',exact:true}).click();
 const mobile=await page.evaluate(()=>({page:document.documentElement.scrollWidth,viewport:innerWidth,canvas:document.querySelector('canvas').getBoundingClientRect().width}));assert(mobile.page<=mobile.viewport+1,'mobile overflow');
 await page.locator('.office-stage').screenshot({path:'output/playwright/camera-mobile-zoom.png'});
 await page.getByRole('button',{name:'화면 맞춤',exact:true}).click();await page.locator('.office-stage').screenshot({path:'output/playwright/camera-mobile.png'});report.checks.push({mobile});
 assert(!report.errors.length,'page errors');return report;
}
