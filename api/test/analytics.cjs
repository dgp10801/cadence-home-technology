const fs = require('node:fs');
const assert = require('node:assert/strict');
const origin = 'https://cadencehometech.com';
const id = 'G-PQZM5KK91P';
const config = JSON.parse(fs.readFileSync('staticwebapp.config.json'));

module.exports = async function checkAnalytics(browser) {
  for (const width of [320, 1440]) {
    const page = await browser.newPage({ viewport:{width,height:800}, reducedMotion:'reduce' });
    page.setDefaultTimeout(6000);
    const tags = [], errors = [];
    let attempts = 0;
    page.on('pageerror', err => errors.push(err.message));
    await page.addInitScript(() => document.addEventListener('securitypolicyviolation', e => { throw Error(e.blockedURI); }));
    // Intercept everything, including requests to the production hostname and Google.
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.hostname === 'www.googletagmanager.com') {
        tags.push(url.href);
        return route.fulfill({contentType:'text/javascript', body:'document.cookie="_ga=test; Path=/; Secure";'});
      }
      if (![origin, 'https://preview.invalid'].includes(url.origin)) return route.abort();
      const path = url.pathname;
      if (['/','/bridgeland','/thank-you'].includes(path)) return route.fulfill({
        headers:config.globalHeaders, contentType:'text/html',
        body:fs.readFileSync(path === '/' ? 'index.html' : path.slice(1) + '.html')
      });
      if (['/analytics.js','/analytics.css','/home.js','/metrics.js','/pages.css'].includes(path))
        return route.fulfill({contentType:path.endsWith('css') ? 'text/css' : 'text/javascript',
          body:fs.readFileSync(path.slice(1))});
      if (path === '/api/contact') return route.fulfill({json:{ok:++attempts > 1}, status:attempts > 1 ? 200 : 503});
      if (path === '/api/metrics') return route.fulfill({status:204});
      return route.abort();
    });
    const panel = page.locator('#analytics-choice');
    const events = () => page.evaluate(() => window.dataLayer.filter(x => x[0] === 'event').map(x => x[1]));
    await page.goto('https://preview.invalid/');
    assert.equal(await panel.count(),0);
    await page.goto(origin + '/?src=gbp&private=excluded');
    assert.ok(await panel.isVisible());
    const rect = await panel.boundingBox();
    assert.ok(rect.x >= 0 && rect.x + rect.width <= width && rect.y + rect.height <= 800);
    assert.ok(await panel.evaluate(e=>getComputedStyle(e).position==='static' &&
      e.getBoundingClientRect().bottom<=document.querySelector('nav').getBoundingClientRect().top));
    // A fresh visitor must be able to reach the form and footer before choosing.
    for (const selector of ['.ctas .pri','#em','#ph','footer a[href^="mailto:"]']) {
      await page.locator(selector).focus();
      assert.ok(await page.locator(selector).evaluate(e=>{
        const r=e.getBoundingClientRect();
        return r.bottom>0 && r.top<innerHeight && r.top>=document.querySelector('#analytics-choice').getBoundingClientRect().bottom;
      }),selector);
    }
    assert.equal(await page.evaluate(() => localStorage.length),0);
    await panel.getByText('Decline').click();
    await page.reload();
    assert.ok(await panel.isHidden());
    assert.deepEqual(tags,[]);
    await page.locator('#analytics-settings').click();
    assert.ok(await panel.getByText('Decline').evaluate(e=>e===document.activeElement));
    await panel.getByText('Allow').click();
    assert.ok(await page.locator('#analytics-settings:focus').evaluate(e=>{
      const r=e.getBoundingClientRect();
      return r.top>=0 && r.bottom<=innerHeight;
    }));
    await page.waitForFunction(() => document.cookie.includes('_ga=test'));
    assert.deepEqual(tags,['https://www.googletagmanager.com/gtag/js?id=GTM-5CS3C9VT']);
    const options = await page.evaluate(() => window.dataLayer.find(x=>x[0]==='set')[1]);
    assert.deepEqual(await page.evaluate(() => window.dataLayer.slice(0,4).map(x=>x[0])),
      ['consent','set','js','event']);
    assert.equal(await page.evaluate(() => window.dataLayer.find(x=>x[0]==='event')[2].send_to),id);
    assert.equal(options.page_location,origin + '/');
    assert.equal(options.campaign_name,'business_profile');
    assert.equal(options.send_page_view,false);
    assert.equal(options.allow_google_signals,false);
    assert.equal(options.allow_ad_personalization_signals,false);
    await page.evaluate(() => {
      for (const a of document.querySelectorAll('footer a[href^="tel:"],footer a[href^="mailto:"],.ctas .pri')) {
        a.addEventListener('click', e => e.preventDefault());
        a.click();
      }
      document.getElementById('gallery').scrollIntoView();
    });
    await page.waitForFunction(() => window.dataLayer.some(x=>x[1]==='view_gallery'));
    await page.locator('#nm').fill('PrivateCustomer');
    await page.locator('#em').fill('test@example.invalid');
    await page.locator('#ms').fill('PrivateNotes');
    await page.locator('#c1').check();
    await page.locator('[type=submit]').click();
    await page.waitForFunction(() => document.querySelector('#msg').textContent.includes('confirm'));
    assert.ok(!(await events()).includes('generate_lead'));
    assert.deepEqual((await events()).sort(),['page_view','click_to_call','click_to_email','walkthrough_cta_click',
      'view_gallery','select_service'].sort());
    assert.doesNotMatch(await page.evaluate(() => JSON.stringify(window.dataLayer)),/excluded|Private|example|mailto:|tel:/);
    await page.locator('[type=submit]').click();
    await page.waitForURL(origin + '/thank-you');
    assert.deepEqual(await events(),['page_view','generate_lead']);
    assert.equal(await page.evaluate(() => window.dataLayer.find(x=>x[0]==='set')[1].page_location),origin+'/thank-you');
    assert.equal(await page.evaluate(() => sessionStorage.length),0);
    assert.doesNotMatch(await page.evaluate(() => JSON.stringify(window.dataLayer)),/excluded|Private|example|mailto:|tel:/);
    for (const visit of [() => page.reload(), () => page.goto(origin + '/thank-you?src=gbp')]) {
      await visit();
      assert.equal(await page.evaluate(() => typeof window.dataLayer),'undefined');
      assert.equal(tags.length,2);
    }
    // The stub does not emit Google's automatic form_start. No duplicate site event.
    await page.goto(origin + '/?q=privateSearch');
    assert.equal(tags.length,2);
    assert.equal(await page.evaluate(() => typeof window.dataLayer),'undefined');
    assert.equal(await page.locator('[type=submit]').isEnabled(),true);
    await page.goto(origin + '/bridgeland?utm_source=facebook&utm_medium=social&utm_campaign=excluded');
    assert.ok(await panel.isHidden());
    assert.deepEqual(await events(),['page_view']);
    const campaign = await page.evaluate(() => window.dataLayer.find(x=>x[0]==='set')[1]);
    assert.equal(campaign.campaign_source,'facebook');
    assert.ok(!JSON.stringify(campaign).includes('excluded'));
    await page.locator('#analytics-settings').click();
    await panel.getByText('Decline').click();
    assert.equal(await page.evaluate(() => document.cookie),'');
    assert.equal(await page.evaluate(id => window['ga-disable-' + id],id),true);
    await page.reload();
    assert.equal(tags.length,3);
    for (const signal of ['doNotTrack','globalPrivacyControl']) {
      await page.addInitScript(name => {
        Object.defineProperty(navigator,'doNotTrack',{value:name === 'doNotTrack' ? '1' : '0',configurable:true});
        Object.defineProperty(navigator,'globalPrivacyControl',{value:name === 'globalPrivacyControl',configurable:true});
        localStorage.setItem('cadence.analytics.v1',JSON.stringify({allow:true,until:Date.now()+60000}));
      }, signal);
      await page.goto(origin + '/');
      assert.equal(await panel.count(),0);
      assert.equal(tags.length,3);
      assert.equal(await page.locator('[type=submit]').isEnabled(),true);
    }
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(width,'Analytics consent, privacy, events and lead checks OK');
  }
};
