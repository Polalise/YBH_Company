// Isolated Vite 4316, synthetic snapshot/EventSource; no operational DB.
async page=>{
 const assert=(ok,message)=>{if(!ok)throw Error(message);};
 const now=new Date().toISOString();
 let sessions=['a','b','c','d','e','z'].map(id=>({id,projectId:'fixture',checkout:'F:/fixture',version:'fixture',phase:'active',activity:'executing',summary:'명령 실행',lastEventAt:now,lastObservedAt:now,activeTools:{tool:'executing'}}));
 const snapshot=()=>({workspaceRoot:'F:/fixture',projects:[{id:'fixture',name:'상태점 검증',floor:1,color:'#336ab1',enabled:true,exists:true,root:'F:/fixture',sessionCount:6}],sessions,events:[],lastSeq:0,observer:{status:'watching',mode:'rollout',files:0,parseErrors:0,unsupported:0,codexHome:'fixture',scope:'fixture'},board:{tasks:[],collaborations:[],revision:0}});
 await page.route('**/api/snapshot',route=>route.fulfill({json:snapshot()}));
 await page.addInitScript(()=>{window.EventSource=class extends EventTarget{constructor(){super();window.fixtureEvents=this;fetch('/api/snapshot').then(r=>r.json()).then(data=>this.dispatchEvent(new MessageEvent('snapshot',{data:JSON.stringify(data)})));}close(){}};});
 const update=async()=>{await page.evaluate(data=>window.fixtureEvents.dispatchEvent(new MessageEvent('snapshot',{data:JSON.stringify(data)})),snapshot());await page.waitForTimeout(180);};
 await page.setViewportSize({width:1440,height:1000});await page.emulateMedia({reducedMotion:'no-preference'});await page.goto('http://127.0.0.1:4316');await page.locator('.connection.connected').waitFor();await page.getByLabel('확대할 방').selectOption('executing');
 await page.locator('.office-renderer[data-asset-status=ready]').waitFor();await page.waitForTimeout(300);
 const canvas=page.locator('.office-canvas');
 const overlays=()=>canvas.evaluate(c=>JSON.parse(c.dataset.overlays));
 const dot=async id=>(await overlays()).find(o=>o.kind==='status-dot'&&o.id===id)?.rect;
 const same=(a,b,message)=>assert(JSON.stringify(a)===JSON.stringify(b),message);
 const first=await dot('z');assert(first,'Missing non-bubble status dot');assert((await overlays()).filter(o=>o.kind==='status-dot').length===6,'Expected one independent dot per actor');
 sessions=sessions.map(s=>({...s,activeTools:{}}));await update();same(first,await dot('z'),'Tool/processing state moved dot');assert(!(await overlays()).some(o=>o.kind==='status'&&o.id==='z'),'Fourth-plus actor unexpectedly has bubble');
 await page.locator('.session-row').filter({hasText:'세션 z'}).click();await canvas.scrollIntoViewIfNeeded();await page.waitForTimeout(180);same(first,await dot('z'),'Selected bubble ownership moved dot');assert((await overlays()).some(o=>o.kind==='status'&&o.id==='z'),'Selected processing actor needs bubble');
 for(let i=0;i<5;i++){await page.waitForTimeout(120);same(first,await dot('z'),'Pose animation moved dot');}
 sessions=sessions.map(s=>s.id==='a'?{...s,activity:'reading',activeTools:{tool:'reading'}}:s);await update();same(first,await dot('z'),'Neighbour movement moved dot');
 sessions=sessions.map(s=>s.id==='z'?{...s,lastOutcome:'failed',activeTools:{tool:'executing'}}:s);await update();same(first,await dot('z'),'Color/state change moved dot');assert(!(await overlays()).some(o=>o.kind==='status'&&o.id==='z'),'Bubble did not disappear with active tool');
 await canvas.focus();await page.keyboard.press('ArrowLeft');await page.waitForTimeout(100);const panned=await dot('z');assert(Math.abs(panned.x-first.x-40)<.01&&panned.y===first.y,'Dot detached from camera pan');await page.getByRole('button',{name:'화면 맞춤'}).click();await page.waitForTimeout(100);
 await page.locator('.office-renderer').screenshot({path:'output/playwright/status-dots-desktop.png'});
 await page.setViewportSize({width:390,height:844});await page.getByRole('checkbox',{name:'움직임 줄이기'}).check();await page.waitForTimeout(250);const mobile=await dot('z');assert(mobile,'Missing mobile status dot');
 sessions=sessions.map(s=>s.id==='z'?{...s,lastOutcome:undefined,activeTools:{}}:s);await update();same(mobile,await dot('z'),'Mobile bubble switch moved dot');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Mobile overflow');await page.locator('.office-renderer').screenshot({path:'output/playwright/status-dots-mobile.png'});
 return {oneDotPerActor:true,toolProcessingTransition:true,bubbleSelection:true,poseStable:true,neighbourIndependent:true,colorStable:true,cameraAttached:true,mobileStable:true,noOverflow:true};
}
