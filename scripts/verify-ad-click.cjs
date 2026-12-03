const {chromium}=require(process.env.PMW_PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs/promises'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.PMW_BROWSER_EXECUTABLE?{executablePath:process.env.PMW_BROWSER_EXECUTABLE}:{})});
 try {
  const context=await browser.newContext(),page=await context.newPage();
  await context.route('https://pmw.test/**',route=>route.fulfill({contentType:'text/html',body:`<a id="card" class="wallpaper-card" href="/wallpapers/nature/01/art.html">Artwork</a><button id="downloadButton">Download</button><button id="panelDownload">Panel download</button><a id="toolDownload" href="blob:https://pmw.test/fixture" download="test.png">Tool download</a><a class="converter-file-download" id="converter" href="blob:https://pmw.test/fixture" download="test.png">Converter</a><a id="batch" href="blob:https://pmw.test/fixture" download="test.png">Batch download</a><button id="save" data-save-wallpaper>Save</button><button id="formats" data-wa-action>Formats</button><button id="disabled" disabled>Disabled</button><a id="other" href="/about/">About</a>`}));
  const source=await fs.readFile(require('node:path').join(__dirname,'../js/ad-click-redirect.js'),'utf8');
  const setup=async path=>{
   await page.goto('https://pmw.test'+path);
   await page.evaluate(()=>{
    window.testNow=100000;Date.now=()=>window.testNow;
    window.adCalls=[];window.realClicks=[];window.blockPopup=false;
    window.open=()=>window.blockPopup?null:{opener:window,location:{replace:url=>window.adCalls.push(url)}};
    document.addEventListener('click',event=>{window.realClicks.push(event.target.id);event.preventDefault();});
   });
   await page.addScriptTag({content:source});
  };
  const result=()=>page.evaluate(()=>({ads:window.adCalls.length,real:window.realClicks.slice()}));
  await setup('/');
  await page.locator('#card').click();assert.deepEqual(await result(),{ads:1,real:[]});
  await page.locator('#card').click();assert.deepEqual(await result(),{ads:1,real:['card']});
  await page.locator('#downloadButton').click();assert.equal((await result()).real.at(-1),'downloadButton');
  await page.evaluate(()=>window.testNow+=7999);await page.locator('#panelDownload').click();assert.equal((await result()).ads,1);
  await page.evaluate(()=>window.testNow+=1);await page.locator('#downloadButton').click();assert.equal((await result()).ads,2);
  await page.evaluate(()=>window.testNow+=8000);await page.locator('#save').click();await page.locator('#formats').click();await page.locator('#other').click();assert.equal((await result()).ads,2);
  await page.evaluate(()=>document.querySelector('#card').click());assert.equal((await result()).ads,2,'Scripted clicks must not open ads');
  await page.locator('#card').click({modifiers:['Control']});assert.equal((await result()).ads,2);
  await page.evaluate(()=>{localStorage.clear();window.blockPopup=true;});await page.locator('#card').click();assert.equal((await result()).real.at(-1),'card','Blocked popup must preserve real action');
  await setup('/tools/image-resizer/');
  // The prior page's cooldown is retained across navigation.
  await page.locator('#toolDownload').click();assert.equal((await result()).ads,0);
  await page.evaluate(()=>window.testNow=200000);
  await page.locator('#toolDownload').click();assert.equal((await result()).ads,1);
  await page.locator('#converter').click();await page.locator('#batch').click();assert.deepEqual((await result()).real.slice(-2),['converter','batch']);
  await page.evaluate(()=>window.testNow+=8000);await page.locator('#converter').focus();await page.keyboard.press('Enter');assert.equal((await result()).ads,2);
  await page.evaluate(()=>{window.testNow+=8000;document.querySelector('#toolDownload').removeAttribute('href');});await page.locator('#toolDownload').click();assert.equal((await result()).ads,2,'Unprepared download must not open an ad');
  assert.equal(await page.evaluate(()=>window.adCalls.every(url=>url==='https://uplcm.com/4/12414787')),true);
  console.log('Ad click checks passed: cards, downloads, eight-second boundary, navigation, keyboard, excluded controls, synthetic clicks, and blocked popups.');
 } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
