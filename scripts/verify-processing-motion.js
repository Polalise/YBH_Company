// Playwright CLI run-code, against the isolated server at 4313 with a fresh active fixture session.
async page=>{
  const assert=(value,message)=>{if(!value)throw new Error(message);};
  assert(new URL(page.url()).origin==='http://127.0.0.1:4313','Use the isolated motion server');
  await page.setViewportSize({width:1440,height:1000});await page.emulateMedia({reducedMotion:'no-preference'});await page.reload();
  await page.locator('.connection.connected').waitFor();await page.locator('.session-row').filter({hasText:'요청 처리 중'}).waitFor();
  const canvas=page.locator('.office-canvas'),reduced=page.getByRole('checkbox',{name:'움직임 줄이기'});
  assert(!await reduced.isChecked(),'Normal mode unexpectedly reduced');
  await page.waitForTimeout(150);const first=await canvas.screenshot();await page.waitForTimeout(350);const next=await canvas.screenshot();assert(!first.equals(next),'Processing pose or thought dots did not animate');
  await page.locator('.office-section').screenshot({path:'output/playwright/processing-desktop.png'});
  await reduced.check();await page.waitForTimeout(100);const still=await canvas.screenshot();await page.waitForTimeout(350);assert(still.equals(await canvas.screenshot()),'Reduced motion still animated');
  assert(await page.locator('.identity .state-pill').innerText()==='요청 처리 중','Static feedback lost its accessible text');
  await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});await page.reload();await page.locator('.connection.connected').waitFor();
  assert(await reduced.isChecked(),'System reduced-motion preference was ignored');await page.waitForTimeout(100);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Mobile layout overflowed');
  const mobile=await canvas.screenshot();await page.waitForTimeout(200);assert(mobile.equals(await canvas.screenshot()),'Mobile reduced mode animated');
  await page.locator('.office-section').screenshot({path:'output/playwright/processing-mobile.png'});
  // A loss of observation changes the label and leaves only a static indicator.
  await page.route('**/api/events*',route=>route.abort());await page.reload();await page.locator('.connection.error').waitFor();
  await page.locator('.session-row').filter({hasText:'활동 확인 대기'}).waitFor();
  assert(!await page.locator('.session-row').filter({hasText:'요청 처리 중'}).count(),'Disconnected records claimed current processing');
  await page.unroute('**/api/events*');
  return {desktopMotion:true,reducedStatic:true,mobileNoOverflow:true,mobileReducedStatic:true,disconnectedUnconfirmed:true};
}
