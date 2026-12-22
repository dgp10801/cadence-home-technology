const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { monitor, checkHome, checkRobots, checkMap } = require('../../.github/scripts/monitor.cjs');
const file = p => readFileSync(join(__dirname, '../..', p), 'utf8');
const home = file('index.html'), bots = file('robots.txt'), map = file('sitemap.xml');
test('monitor flags accidental search blocks, missing form, contact changes and broken anchors', () => {
  assert.match(checkHome(home), /6 service/);
  for (const h of [home.replace('<head>', '<head><meta name="robots" content="noindex">'),
    home.replace('action="/api/contact"', ''), home.replaceAll('tel:+18329872187',''),
    home.replace('id="home-wifi"', ''), home.replace('rel="canonical"', '')]) assert.throws(() => checkHome(h));
  assert.throws(() => checkHome(home, 'googlebot: noindex'));
  assert.throws(() => checkRobots(bots + '\nUser-agent: Googlebot\nDisallow: /'));
  assert.throws(() => checkMap(map.replace('.com/', '.com/api/')));
});
test('public probe sends only an empty object and fails on a broken route after a retry', async () => {
  let posts = 0, fail = false;
  async function fake(url, options) {
    const path = new URL(url).pathname;
    if (path === '/api/contact') {
      assert.equal(options.method, 'POST');
      assert.equal(options.body, '{}');
      posts++;
      return Response.json({ ok: false, error: 'Please add your name and a valid email.' }, {status: fail ? 502 : 400});
    }
    const [body, mime] = ({ '/': [home,'text/html'], '/robots.txt': [bots,'text/plain'],
      '/sitemap.xml': [map,'application/xml'] })[path];
    return new Response(body, { headers: {'content-type': mime} });
  }
  await monitor(fake, () => {});
  fail = true;
  await assert.rejects(monitor(fake, () => {}), /contact.*502/);
  assert.equal(posts, 3);
});
