// Existing Office camera acceptance; captures require the owned staging adapter.
async(ownedPage,options={})=>{
 if(options.adapter!=='ybh-office-camera-capture/v1'||typeof options.writeOutput!=='function'||typeof options.fixtureId!=='string'||!/^[a-f0-9-]{36}$/.test(options.fixtureId)||typeof options.fixtureToken!=='string'||!/^[a-f0-9]{64}$/.test(options.fixtureToken))throw Error('Use node --import tsx scripts/run-office-camera-capture.mjs --root <linked-worktree> --cli <existing-playwright-cli.js>; direct fixed-path capture is disabled');
 const url=new URL(options.base);if(url.protocol!=='http:'||url.hostname!=='127.0.0.1'||!url.port||['4310','4311'].includes(url.port)||url.pathname!=='/'||url.username||url.password||url.search||url.hash)throw Error('Owned camera fixture required');const base=url.origin,auth={Authorization:'Bearer '+options.fixtureToken};
 const response=await ownedPage.request.get(base+'/__probe/capture-identity',{headers:auth,maxRedirects:0}),identified=await response.json();if(!response.ok()||identified.id!==options.fixtureId||identified.kind!=='ybh-contact-capture-fixture/v1'||identified.synthetic!==true||identified.captureMode!=='office-camera/v1'||identified.state!=='memory'||identified.database!==false||identified.modelCalls!==0)throw Error('Owned camera identity refused');
 const report={schema:'ybh-office-camera-result/v1',fixtureId:options.fixtureId,synthetic:true,step:'bootstrap',failureKind:'none',scope:'camera, stable raster updates and widened circulation',checks:[],errors:[],images:[],browserVersion:ownedPage.context().browser().version()};let context;
 try{
 context=await ownedPage.context().browser().newContext({viewport:{width:1440,height:1000},deviceScaleFactor:1,serviceWorkers:'block',extraHTTPHeaders:auth});await context.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());const page=await context.newPage();
 const assert=(v,m)=>{if(!v)throw Error(m);};let navigations=0;
 const shot=async(target,name)=>{const bounds=target===page?page.viewportSize():await target.boundingBox();if(!bounds)throw Error('Capture bounds unavailable');const image=await options.writeOutput('images/'+name,await target.screenshot({scale:'css'}));if(Math.abs(image.width-bounds.width)>1||Math.abs(image.height-bounds.height)>1)throw Error('Capture bounds mismatch');report.images.push({...image,boundsWidth:Math.round(bounds.width*100)/100,boundsHeight:Math.round(bounds.height*100)/100});};
 page.on('pageerror',()=>report.errors.push('page-error'));page.on('framenavigated',f=>{if(f===page.mainFrame())navigations++;});
 await page.goto(base);await page.setViewportSize({width:1440,height:1000});await page.getByLabel('사무실 표시',{exact:true}).selectOption('full');
 const scenario=async name=>page.evaluate(async name=>{const r=await fetch('/__probe/scenario?name='+name);if(!r.ok)throw Error(name);},name);
 const ready=async()=>page.locator('.office-renderer[data-asset-status=ready]').waitFor();
 const canvas=page.locator('canvas.office-canvas'),focus=page.getByRole('combobox',{name:'확대할 방'});
 report.step='reset';await scenario('reset');await ready();await canvas.scrollIntoViewIfNeeded();report.step='zoom';
 await page.getByRole('button',{name:'사무실 확대',exact:true}).click();assert(await page.locator('.office-camera output').innerText()==='125%','zoom');
 await canvas.focus();await page.keyboard.press('+');assert(await page.locator('.office-camera output').innerText()==='150%','keyboard zoom');
 const box=await canvas.boundingBox();assert(box,'canvas bounds');
 report.step='pan';await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 const drag=await canvas.evaluate(element=>{const b=element.getBoundingClientRect(),v={width:innerWidth,height:innerHeight},left=Math.max(0,b.left)+8,top=Math.max(0,b.top)+8,right=Math.min(v.width,b.right)-78,bottom=Math.min(v.height,b.bottom)-43;
 const center={x:b.x+b.width/2,y:b.y+b.height/2},candidates=[center,{x:(left+right)/2,y:(top+bottom)/2},{x:left,y:top},{x:right,y:bottom}];const hit=p=>document.elementFromPoint(p.x,p.y)===element;
 const index=candidates.findIndex(p=>p.x>=left&&p.x<=right&&p.y>=top&&p.y<=bottom&&hit(p)&&hit({x:p.x+70,y:p.y+35}));const p=candidates[index];return {rafBarrier:true,pointSelection:index===0?'center':index>0?'visible':'unavailable',startHit:!!p&&hit(p),endHit:!!p&&hit({x:p.x+70,y:p.y+35}),viewportWidth:v.width,viewportHeight:v.height,canvasX:b.x,canvasY:b.y,canvasWidth:b.width,canvasHeight:b.height,startX:p?.x??0,startY:p?.y??0,deltaX:70,deltaY:35,zoom:150,actorCount:JSON.parse(element.dataset.actors||'[]').length,actorDeltaX:null,actorDeltaY:null};});report.pan=drag;
 if(!drag.startHit||!drag.endHit)throw Error('Visible owned canvas drag unavailable');const beforePan=await canvas.getAttribute('data-actors').then(s=>JSON.parse(s)[0]);
 await page.mouse.move(drag.startX,drag.startY);await page.mouse.down();await page.mouse.move(drag.startX+70,drag.startY+35,{steps:6});await page.mouse.up();
 try{await page.waitForFunction(a=>JSON.parse(document.querySelector('canvas').dataset.actors||'[]').some(b=>b.id===a.id&&Math.abs(b.rect.x-a.rect.x-70)<2),beforePan,{timeout:15000});}finally{const after=await canvas.getAttribute('data-actors').then(s=>JSON.parse(s).find(a=>a.id===beforePan.id));if(after){report.pan.actorDeltaX=after.rect.x-beforePan.rect.x;report.pan.actorDeltaY=after.rect.y-beforePan.rect.y;}}
 await page.getByRole('button',{name:'화면 맞춤',exact:true}).click();assert(await page.locator('.office-camera output').innerText()==='100%','reset');
 report.step='wheel';await page.keyboard.down('Control');await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.wheel(0,-100);await page.keyboard.up('Control');
 await page.waitForFunction(()=>document.querySelector('.office-camera output')?.textContent==='110%');
 report.step='sse';await scenario('reverse');await ready();assert(await page.locator('.office-camera output').innerText()==='110%','SSE preserves camera');
 await page.getByRole('button',{name:'화면 맞춤',exact:true}).click();
 await shot(page,'camera-desktop.png');
 report.step='selection';await scenario('development');await ready();await focus.selectOption('editing');await ready();
 await page.getByRole('button',{name:'사무실 확대',exact:true}).click();await canvas.scrollIntoViewIfNeeded();
 await page.waitForFunction(()=>JSON.parse(document.querySelector('canvas').dataset.actors||'[]').some(a=>a.seated));
 const actor=await canvas.getAttribute('data-actors').then(s=>JSON.parse(s).find(a=>a.seated));const rect=await canvas.boundingBox();
 await page.mouse.click(rect.x+actor.rect.x+actor.rect.width/2,rect.y+actor.rect.y+actor.rect.height/3);
 await page.waitForFunction(id=>document.querySelector('.session-row.chosen')?.textContent?.includes(id),actor.id.slice(-4),{timeout:15000});
 report.checks.push('buttons, keyboard, Ctrl+wheel zoom; drag; reset; scaled actor selection; SSE camera persistence');
 report.step='navigation';await scenario('move');await ready();assert(navigations===1,'SSE triggered navigation');report.checks.push({documentNavigations:navigations,expectedInitialNavigation:1});
 report.step='server';await scenario('server');await focus.selectOption('executing');await ready();await canvas.scrollIntoViewIfNeeded();await shot(page,'camera-server.png');
 report.step='floor';await scenario('floor-24');await ready();await focus.selectOption('');await ready();await shot(page,'camera-floor.png');
 report.step='mobile';await page.setViewportSize({width:390,height:844});await page.locator('.mobile-office').waitFor();await page.getByRole('navigation',{name:'모바일 화면',exact:true}).getByRole('button',{name:'오피스',exact:true}).click();await page.getByRole('combobox',{name:'둘러볼 방',exact:true}).selectOption('editing');await ready();await canvas.scrollIntoViewIfNeeded();
 await page.getByRole('button',{name:'사무실 확대',exact:true}).click();
 const mobile=await page.evaluate(()=>({page:document.documentElement.scrollWidth,viewport:innerWidth,canvas:document.querySelector('canvas').getBoundingClientRect().width}));assert(mobile.page<=mobile.viewport+1,'mobile overflow');
 await shot(page.locator('.mo-scene .office-renderer'),'camera-mobile-zoom.png');
 await page.getByRole('button',{name:'화면 맞춤',exact:true}).click();await shot(page.locator('.mo-scene .office-renderer'),'camera-mobile.png');report.checks.push({mobile});
 assert(!report.errors.length,'page errors');report.step='completed';
 }catch(error){report.failureKind=error?.name==='TimeoutError'?'timeout':'verification';report.errors.push('verification-failed');}
 finally{if(context)try{await context.close();}catch{report.failureKind='verification';report.errors.push('context-close-failed');}}
 return {report};
}
