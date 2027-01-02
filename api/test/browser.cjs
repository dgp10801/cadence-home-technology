const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN || '/usr/bin/google-chrome'});
 try{
 for(const width of [320,390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:844},isMobile:width<=390,hasTouch:width<=390,reducedMotion:'reduce'});
  const errors=[], posts=[], events=[];
  const config=JSON.parse(fs.readFileSync('staticwebapp.config.json'));
  const routes=config.routes.filter(r=>r.rewrite);
  const pages=new Map([['/','index.html'],['/privacy.html','privacy.html'],['/terms.html','terms.html'],
    ...routes.map(r=>[r.route,r.rewrite.slice(1)])]);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*', route=>{
    const req=route.request();
    const url=new URL(req.url()), path=url.pathname;
    if(url.origin!=='https://preview.invalid') return route.abort();
    if(pages.has(path)) return route.fulfill({headers:config.globalHeaders,contentType:'text/html',body:fs.readFileSync(pages.get(path))});
    if(['/metrics.js','/analytics.js','/analytics.css','/home.js','/pages.css'].includes(path))
      return route.fulfill({contentType:path.endsWith('.css')?'text/css':'text/javascript',body:fs.readFileSync(path.slice(1))});
    if(path==='/api/metrics'){
      events.push(req.postDataJSON());
      return route.fulfill({status:204});
    }
    if(req.url()==='https://preview.invalid/api/contact'){
      posts.push(req.postDataJSON());
      return route.fulfill({json:{ok:posts.length>1},status:posts.length>1?200:503});
    }
    return route.abort();
  });
  page.setDefaultTimeout(4500);
  await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>{throw Error(e.blockedURI)}));
  for(const [path] of pages){
    await page.goto('https://preview.invalid'+path+'?src=gbp&private=excluded');
    assert.equal(await page.locator('h1').count(),1);
    assert.equal(await page.locator('main h1').count(),1);
    await page.keyboard.press('Tab');
    assert.ok(await page.locator('.skip-link:focus').count(),path);
    await page.keyboard.press('Enter');
    await page.waitForSelector('main:focus');
    assert.equal(await page.getByRole('link',{name:'Cadence Home Technology home',exact:true}).count(),1);
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'),'https://cadencehometech.com'+path);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,path);
    assert.equal(await page.evaluate(()=>document.cookie+localStorage.length+sessionStorage.length),'00');
    if(path!=='/' && path!=='/thank-you') assert.equal(await page.locator('nav a').last().getAttribute('href'),'https://preview.invalid/?src=gbp#contact');
  }
  await page.goto('https://preview.invalid/?src=gbp');
  await page.evaluate(()=>{
    for(const a of document.querySelectorAll('footer a[href^="tel:"],footer a[href^="mailto:"]')){
      a.addEventListener('click',e=>e.preventDefault());
      a.click();
    }
  });
  await page.locator('.ctas .pri').click();
  const focused = () => page.evaluate(()=>document.activeElement.id);
  const submit = page.locator('[type=submit]');
  await submit.click();
  assert.equal(await focused(),'nm');
  for (const id of ['nm','em']) {
    const field=page.locator('#'+id);
    assert.ok(await field.evaluate(e=>e.required && e.labels[0].textContent.includes('(required)')));
    assert.equal(await field.getAttribute('aria-invalid'),'true');
    assert.equal(await field.getAttribute('aria-describedby'),id+'-error');
    assert.ok(await page.locator('#'+id+'-error').isVisible());
  }
  await page.locator('#nm').fill('Test');
  await page.locator('#em').fill('invalid');
  await submit.click();
  assert.equal(await focused(),'em');
  assert.equal(await page.locator('[aria-invalid=true]').count(),1);
  assert.equal(posts.length,0);
  await page.locator('#em').fill('test@example.invalid');
  assert.equal(await page.locator('[aria-invalid], #f [aria-describedby], .field-error:visible').count(),0);
  await page.getByLabel('Whole-home audio',{exact:true}).check();
  await page.locator('#ms').fill('Test only');
  await page.locator('[type=submit]').click();
  await page.waitForFunction(()=>document.querySelector('#msg').textContent.includes('confirm'));
  assert.equal(await focused(),'msg');
  assert.equal(await page.locator('#ms').inputValue(),'Test only');
  await page.locator('[type=submit]').click();
  await page.waitForURL('https://preview.invalid/thank-you');
  assert.equal(await page.locator('.kicker').innerText().then(t=>t.toLowerCase()),'walkthrough request received');
  assert.equal(await page.locator('#analytics-choice').count(),0);
  assert.equal(posts.length,2);
  assert.equal(posts[1].source,'gbp');
  assert.equal(events.length,pages.size+2);
  assert.deepEqual(events.slice(-2).map(x=>x.event),['phone','email']);
  assert.ok(events.every(x=>x.source==='gbp' && Object.keys(x).length===3));
  assert.doesNotMatch(JSON.stringify(events),/excluded|Test|example/);
  await page.addInitScript(()=>Object.defineProperty(navigator,'globalPrivacyControl',{value:true}));
  await page.goto('https://preview.invalid/');
  assert.equal(await page.locator('#f').getAttribute('data-source'),null);
  assert.equal(events.length,pages.size+2);
  assert.equal(await page.locator('button[type=submit]').isEnabled(),true);
  assert.deepEqual(posts[1].interests,['Whole-home audio']);
  // Keep service pages in the menu and the neighborhood guide in the footer.
  const toggle=page.locator('#site-menu summary');
  const panel=page.locator('.menu-panel');
  await page.goto('https://preview.invalid/');
  assert.equal(await toggle.innerText(),width<=940?'Menu':'Services');
  await toggle.press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Escape');
  assert.equal(await panel.isVisible(),false);
  assert.ok(await toggle.evaluate(e=>document.activeElement===e));
  await toggle.click();
  const box=await panel.boundingBox();
  assert.ok(box.x>=0 && box.x+box.width<=width && box.y+box.height<=844);
  for(const id of ['gallery','services','process','about','contact'])
    assert.equal(await page.locator('nav a[href="#'+id+'"]:visible').count(),1,id);
  await panel.locator('[href="#services"]').click();
  await page.waitForURL('**/#services');
  assert.equal(await panel.isVisible(),false);
  for(const {route} of routes){
    if(route==='/thank-you') continue;
    await page.goto('https://preview.invalid/');
    if(route==='/bridgeland'){
      assert.equal(await page.locator('nav a[href="/bridgeland"]').count(),0);
      await page.locator('footer a[href="/bridgeland"]').click();
    }else{
      await toggle.click();
      await panel.locator('a[href="'+route+'"]').click();
    }
    await page.waitForURL('https://preview.invalid'+route);
    if(route.endsWith('-cypress-tx'))
      assert.match(await page.locator('h1').textContent(),/in Cypress, Texas and the surrounding area$/);
    assert.equal(await page.locator('h1').count(),1);
  }
  assert.deepEqual(errors,[]);
  const overflow=await page.locator('h1, h2, article, summary, .btn, .mail, label, .contact, footer, input:not([tabindex])').evaluateAll(nodes=>nodes.filter(e=>!e.closest('.hp')&&e.getBoundingClientRect().right>window.innerWidth+1).map(e=>e.outerHTML.slice(0,100)));
  console.log(width,{overflow},'rejected and accepted form OK');
  assert.deepEqual(overflow,[]);
  await page.close();
 }
 await require('./analytics.cjs')(browser);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
