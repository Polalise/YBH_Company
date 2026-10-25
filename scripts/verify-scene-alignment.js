// Isolated HTTP/SSE fixture on 4316. No observed sessions are mutated.
async page=>{
 const assert=(ok,message)=>{if(!ok)throw Error(message);};
 await page.setViewportSize({width:1440,height:1000});await page.goto('http://127.0.0.1:4316');
 const scenario=name=>page.evaluate(name=>fetch('/__probe/scenario?name='+name),name);
 await scenario('floor-1');await page.getByRole('combobox',{name:'확대할 방'}).selectOption('');
 const canvas=page.locator('canvas.office-canvas');await canvas.scrollIntoViewIfNeeded();await page.locator('.office-renderer[data-asset-status=ready]').waitFor();
 const labels=()=>canvas.getAttribute('data-overlays').then(s=>JSON.parse(s).filter(o=>o.kind==='room'));
 const baseline=new Map((await labels()).map(o=>[o.id,o.rect]));assert(baseline.size>3,'Missing floor captions');
 await scenario('move');let compared=0;
 for(let frame=0;frame<25;frame++){
  for(const l of await labels()){const before=baseline.get(l.id);if(!before)continue;assert(Math.abs(before.x-l.rect.x)<.01&&Math.abs(before.y-l.rect.y)<.01,'Walking moved '+l.id);compared++;}
  await page.waitForTimeout(45);
 }
 assert(compared>50,'Insufficient moving caption samples');
 const box=await canvas.boundingBox(),before=new Map((await labels()).map(o=>[o.id,o.rect]));
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width/2+70,box.y+box.height/2+35,{steps:5});await page.mouse.up();
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 let panned=0;for(const l of await labels()){const old=before.get(l.id);if(!old)continue;assert(Math.abs(l.rect.x-old.x-70)<1&&Math.abs(l.rect.y-old.y-35)<1,'Caption followed screen instead of floor');panned++;}assert(panned>2,'Insufficient pan samples');
 await page.getByRole('button',{name:'화면 맞춤',exact:true}).click();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const fit=new Map((await labels()).map(o=>[o.id,o.rect]));for(let i=0;i<8;i++)await page.getByRole('button',{name:'사무실 확대',exact:true}).click();
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 let zoomed=0;for(const l of await labels()){const old=fit.get(l.id);if(!old)continue;assert(Math.abs((l.rect.x+l.rect.width/2)-(box.width/2+3*(old.x+old.width/2-box.width/2)))<1,'Zoomed caption detached from room');assert(Math.abs((l.rect.y+l.rect.height/2)-(box.height/2+3*(old.y+old.height/2-box.height/2)))<1,'Zoomed caption stuck to screen edge');zoomed++;}assert(zoomed>0,'No zoomed labels tested');
 return {walkingCaptionSamples:compared,pannedLabels:panned,zoomedLabels:zoomed,zoom:'300%',scope:'production App, isolated synthetic SSE'};
}
