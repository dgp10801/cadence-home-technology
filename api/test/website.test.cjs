const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const read = file => readFileSync(join(__dirname, '..', '..', file), 'utf8');
const html = read('index.html');
const source = read('api/src/functions/contact.js');
const customer = { name: 'Test <Visitor>', email: 'test@example.invalid', message: 'TV & Wi-Fi' };
const mailbox = 'inbox@example.invalid';

function fixture({ token = 'mock', status = 202, offline = false, configured = true } = {}) {
  const calls = [], logs = [];
  let handler;
  const app = { http(name, options) { assert.equal(name, 'contact'); handler = options.handler; } };
  const env = { TENANT_ID: 'example', CLIENT_ID: 'fake', CLIENT_SECRET: 'fake', MAILBOX: mailbox };
  vm.runInNewContext(source, {
    require: mod => { assert.equal(mod, '@azure/functions'); return { app }; },
    process: { env: configured ? env : {} }, AbortSignal, URLSearchParams,
    fetch: async (url, options) => {
      if (offline) throw new Error('offline');
      if (url.endsWith('/token')) return { ok: true, json: () => ({ access_token: token }) };
      calls.push({ url, body: JSON.parse(options.body) });
      return { status };
    }
  });
  const submit = data => handler({ json: async () => data }, { error: msg => logs.push(msg) });
  return { calls, logs, submit };
}

test('fast, slow, skewed and missing timestamps each request mail exactly once', async () => {
  for (const t of [Date.now(), Date.now() - 2000, Date.now() - 6000, Date.now() + 5000, undefined]) {
    const { calls, submit } = fixture();
    const response = await submit({ ...customer, t });
    assert.equal(response.jsonBody.ok, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://graph.microsoft.com/v1.0/users/inbox%40example.invalid/sendMail');
    const { message } = calls[0].body;
    assert.equal(message.replyTo[0].emailAddress.address, customer.email);
    assert.equal(message.toRecipients[0].emailAddress.address, mailbox);
    assert.match(message.body.content, /TV &amp; Wi-Fi/);
    assert.doesNotMatch(message.body.content, /<Visitor>/);
  }
});

test('invalid, empty and trapped requests cannot show success or send mail', async () => {
  const { calls, submit } = fixture();
  for (const data of [null, [], {}, { ...customer, email: 'bad' }, { ...customer, website: 'filled' }]) {
    const response = await submit(data);
    assert.equal(response.status, 400);
    assert.equal(response.jsonBody.ok, false);
  }
  assert.equal(calls.length, 0);
});

test('missing configuration, unavailable auth and unaccepted mail return failure', async () => {
  for (const options of [{ configured: false }, { offline: true }, { token: '' }, { status: 200 }, { status: 429 }, { status: 503 }]) {
    const { calls, logs, submit } = fixture(options);
    const response = await submit(customer);
    assert.equal(response.jsonBody.ok, false);
    assert.ok(response.status >= 500);
    assert.equal(calls.length, options.status ? 1 : 0);
    assert.ok(logs.length);
    assert.doesNotMatch(logs.join(' '), /Visitor|test@example/);
  }
});

test('inline form clears only on acceptance and ignores duplicate submits in flight', async () => {
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  for (const status of [202, 503]) {
    const { calls, submit } = fixture({ status });
    let listener, resets = 0;
    const button = { disabled: true };
    const msg = { classList: { toggle() {} } };
    const f = {
      addEventListener: (event, cb) => { if (event === 'submit') listener = cb; },
      querySelector: () => button, reset: () => resets++
    };
    const elements = { f, msg, yr: {}, stars: {} };
    vm.runInNewContext(script, {
      document: { getElementById: id => elements[id] },
      FormData: class { get(k) { return customer[k]; } getAll() { return ['Whole-home audio']; } },
      AbortController, setTimeout, clearTimeout,
      fetch: async (url, options) => {
        assert.equal(url, '/api/contact');
        const res = await submit(JSON.parse(options.body));
        return { ok: res.status === 200, json: async () => res.jsonBody };
      }
    });
    const send = () => listener({ preventDefault() {} });
    await Promise.all([send(), send()]);
    assert.equal(calls.length, 1);
    assert.equal(button.disabled, false);
    assert.equal(resets, status === 202 ? 1 : 0);
    assert.match(msg.textContent, status === 202 ? /Your request is in/ : /couldn’t confirm/);
  }
});

test('canonical, sitemap, service links and business information match the static page', () => {
  const home = 'https://cadencehometech.com/';
  const data = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(data.url, home);
  assert.ok(html.includes('rel="canonical" href="' + home + '"'));
  assert.ok(read('sitemap.xml').includes('<loc>' + home + '</loc>'));
  assert.ok(read('robots.txt').includes('Sitemap: ' + home + 'sitemap.xml'));
  assert.ok(read('robots.txt').includes('User-agent: *\nAllow: /'));
  const visible = html.split('<body>')[1].split('<script>')[0];
  for (const field of [data.telephone, data.email, ...data.areaServed.map(x => x.split(',')[0])]) {
    assert.ok(visible.toLowerCase().includes(field.toLowerCase()), field);
  }
  const offers = data.hasOfferCatalog.itemListElement;
  assert.equal(offers.length, 6);
  for (const { itemOffered } of offers) {
    const id = new URL(itemOffered.url).hash.slice(1);
    assert.ok(visible.includes('id="' + id + '"'));
    assert.ok(visible.includes('<h3>' + itemOffered.name + '</h3>'));
  }
});

test('every visible service checkbox survives the API allowlist', async () => {
  const interests = [...html.matchAll(/name="interest" value="([^"]+)"/g)].map(m => m[1]);
  assert.equal(interests.length, 6);
  const { calls, submit } = fixture();
  await submit({ ...customer, interests: [...interests, 'not offered'] });
  const content = calls[0].body.message.body.content;
  assert.ok(content.includes(interests.join(', ')));
  assert.ok(!content.includes('not offered'));
});
