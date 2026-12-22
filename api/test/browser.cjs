const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN || '/usr/bin/google-chrome'});
 try{
 for(const width of [320,390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:844},isMobile:width<=390,hasTouch:width<=390,reducedMotion:'reduce'});
  const errors=[], posts=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*', route=>{
    const req=route.request();
    if(req.url()==='https://preview.invalid/')return route.fulfill({contentType:'text/html',body:fs.readFileSync('index.html')});
    if(req.url()==='https://preview.invalid/api/contact'){
      posts.push(req.postDataJSON());
      return route.fulfill({json:{ok:posts.length>1},status:posts.length>1?200:503});
    }
    return route.abort();
  });
  page.setDefaultTimeout(4500);
  await page.goto('https://preview.invalid/');
  await page.locator('.ctas .pri').click();
  await page.locator('#nm').fill('Test');
  await page.locator('#em').fill('test@example.invalid');
  await page.getByLabel('Whole-home audio',{exact:true}).check();
  await page.locator('#ms').fill('Test only');
  await page.locator('[type=submit]').click();
  await page.waitForFunction(()=>document.querySelector('#msg').textContent.includes('confirm'));
  assert.equal(await page.locator('#ms').inputValue(),'Test only');
  await page.locator('[type=submit]').click();
  await page.waitForFunction(()=>document.querySelector('#msg').textContent.includes('Your request is in'));
  assert.equal(await page.locator('#ms').inputValue(),'');
  assert.equal(posts.length,2);
  assert.deepEqual(posts[1].interests,['Whole-home audio']);
  assert.deepEqual(errors,[]);
  const overflow=await page.locator('h1, h2, article, summary, .btn, .mail, label, .contact, footer, input:not([tabindex])').evaluateAll(nodes=>nodes.filter(e=>!e.closest('.hp')&&e.getBoundingClientRect().right>window.innerWidth+1).map(e=>e.outerHTML.slice(0,100)));
  console.log(width,{overflow},'rejected and accepted form OK');
  assert.deepEqual(overflow,[]);
  await page.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
