async page=>{
 if(!/^(file:|http:\/\/127\.0\.0\.1:\d+\/)/.test(page.url())||!page.url().endsWith('/action-cycles/index.html'))throw Error('Open the generated local action-cycles/index.html gallery first');
 await page.setViewportSize({width:1600,height:1100});await page.reload();
 const keys=['shelf','rack','search','board','bench','monitor','coffee'],report=[];
 for(const [i,key]of keys.entries()){
  const video=page.locator('video').nth(i);await video.scrollIntoViewIfNeeded();await video.evaluate(v=>{v.pause();v.controls=false;});
  const duration=await video.evaluate(async v=>{if(v.readyState<1)await new Promise(r=>v.addEventListener('loadedmetadata',r,{once:true}));return v.duration;});if(duration<9)throw Error('Short video '+key);
  for(const [j,time]of [.5,1.7,3.3,5.1,7.1,9.1].entries()){await video.evaluate(async(v,time)=>{v.currentTime=time;await new Promise(r=>v.addEventListener('seeked',r,{once:true}));},time);await video.screenshot({path:'output/playwright/action-cycles/frames/'+key+'-'+j+'.png'});}
  report.push({key,duration,frames:6});
 }
 return report;
}
