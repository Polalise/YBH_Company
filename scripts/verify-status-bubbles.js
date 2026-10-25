// Run with Playwright CLI against the isolated Vite server on 4316.
async page=>{
 const assert=(ok,message)=>{if(!ok)throw new Error(message);};
 const now=new Date().toISOString();
 const session=(id,activity='reading')=>({id,projectId:'fixture',checkout:'F:/fixture',version:'fixture',phase:'active',activity,summary:'관측된 활동',lastEventAt:now,lastObservedAt:now,activeTools:{}});
 let sessions=[session('owner'),session('neighbour')];
 const snapshot=()=>({workspaceRoot:'F:/fixture',projects:[{id:'fixture',name:'검증 데이터',floor:1,color:'#336ab1',enabled:true,exists:true,root:'F:/fixture',sessionCount:sessions.length}],sessions,events:[],lastSeq:0,observer:{status:'watching',mode:'rollout',files:0,parseErrors:0,unsupported:0,codexHome:'fixture',scope:'fixture'},board:{tasks:[],collaborations:[],revision:0}});
 await page.route('**/api/snapshot',route=>route.fulfill({json:snapshot()}));
 await page.addInitScript(()=>{window.EventSource=class extends EventTarget{constructor(){super();window.fixtureEvents=this;fetch('/api/snapshot').then(r=>r.json()).then(data=>this.dispatchEvent(new MessageEvent('snapshot',{data:JSON.stringify(data)})));}close(){}};});
 await page.setViewportSize({width:1440,height:1000});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('http://127.0.0.1:4316');
 await page.locator('.connection.connected').waitFor();
 await page.getByLabel('확대할 방').selectOption('reading');await page.waitForTimeout(300);
 const canvas=page.locator('.office-canvas');
 const bubble=async id=>{await page.waitForFunction(id=>JSON.parse(document.querySelector('canvas').dataset.overlays||'[]').some(o=>o.id===id&&o.kind==='status'&&o.rect.width>15),id,{timeout:15000});return canvas.evaluate((c,id)=>JSON.parse(c.dataset.overlays).find(o=>o.id===id&&o.kind==='status').rect,id);};
 const first=await bubble('owner');
 // Deliver a new observed state without rebuilding the navigation scene.
 sessions=[session('owner'),session('neighbour','editing')];
 await page.evaluate(data=>window.fixtureEvents.dispatchEvent(new MessageEvent('snapshot',{data:JSON.stringify(data)})),snapshot());await page.waitForTimeout(300);
 const next=await bubble('owner');assert(JSON.stringify(first)===JSON.stringify(next),'Neighbour changed bubble anchor');
 await page.getByRole('button',{name:'상세 패널 접기'}).click();await page.waitForTimeout(300);
 const dragRect=await bubble('owner'),canvasBox=await canvas.boundingBox();
 await page.mouse.move(canvasBox.x+dragRect.x+dragRect.width/2,canvasBox.y+dragRect.y+dragRect.height/2);await page.mouse.down();await page.mouse.move(canvasBox.x+dragRect.x+dragRect.width/2+30,canvasBox.y+dragRect.y+dragRect.height/2+15,{steps:4});await page.mouse.up();
 assert(!await page.locator('.inspector').count(),'Dragging a bubble opened details');
 await page.getByRole('button',{name:'화면 맞춤'}).click();await page.waitForTimeout(150);
 const clickRect=await bubble('owner');await canvas.click({position:{x:clickRect.x+clickRect.width/2,y:clickRect.y+clickRect.height/2}});
 await page.getByRole('complementary',{name:'선택 세션 상세'}).waitFor();
 assert(await page.locator('#thought-details').evaluate(e=>e===document.activeElement),'Inspector did not receive focus');
 assert(await page.locator('.technical').textContent().then(t=>t.includes('owner')),'Wrong bubble owner selected');
 await page.locator('.office-section').screenshot({path:'output/playwright/status-bubbles-desktop.png'});
 await page.setViewportSize({width:390,height:844});await page.getByLabel('확대할 방').selectOption('reading');await page.waitForTimeout(300);
 await bubble('owner');
 await page.getByRole('button',{name:'생각·활동 상세 보기'}).focus();await page.keyboard.press('Enter');
 assert(await page.locator('#thought-details').evaluate(e=>e===document.activeElement),'Keyboard detail did not focus inspector');
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Mobile overflow');
 await page.locator('.office-section').screenshot({path:'output/playwright/status-bubbles-mobile.png'});
 return {neighbourIndependent:true,bubbleClick:true,inspectorReopened:true,keyboardDetails:true,dragSuppressed:true,mobileNoOverflow:true};
}
