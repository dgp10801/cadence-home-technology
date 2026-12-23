// Public checks only. Never post lead data or send email.
const { performance } = require('node:perf_hooks');
const origin = 'https://cadencehometech.com';
function verify(condition, message) {
  if (!condition) throw new Error(message);
}

function checkHome(html, robotsHeader = '') {
  verify(!/\b(noindex|none)\b/i.test(robotsHeader) &&
    !/<meta\b(?=[^>]*name=["'](?:robots|googlebot|bingbot|oai-searchbot)["'])(?=[^>]*content=["'][^"']*\b(?:noindex|none)\b)/i.test(html),
    'Search indexing is disabled');
  verify(html.includes('rel="canonical" href="' + origin + '/"'), 'Canonical URL changed');
  verify(html.includes('action="/api/contact"') && html.includes('type="submit"') &&
    html.includes('name="email"') && html.includes('name="name"'), 'Consultation form missing');
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/i)?.[1] || '{}');
  verify(schema.url === origin + '/' && schema.telephone === '+18329872187' &&
    schema.email === 'hello@cadencehometech.com' && html.includes('tel:' + schema.telephone) &&
    html.includes('mailto:' + schema.email), 'Check public contact details');
  const links = schema.hasOfferCatalog?.itemListElement?.map(o => o.itemOffered?.url) || [];
  verify(new Set(links).size >= 6 && links.every(url => url?.startsWith(origin + '/#') &&
    html.includes('id="' + url.split('#')[1] + '"')), 'Service links or descriptions are missing');
  return links.length + ' service links, canonical URL, contact form and contact details';
}

function checkRobots(body) {
  const lines = body.split(/\r?\n/).map(x => x.split('#')[0].trim()).filter(Boolean);
  // Require review if the policy changes, even when only a named bot is blocked.
  verify(lines.length === 4 && lines.includes('User-agent: *') && lines.includes('Allow: /') &&
    lines.includes('Disallow: /api/') && lines.includes('Sitemap: ' + origin + '/sitemap.xml'),
    'Review crawler policy or sitemap reference');
  return 'Public crawling allowed and sitemap advertised';
}

function checkMap(body) {
  const urls = Array.from(body.matchAll(/<loc>([^<]+)<\/loc>/g), m => m[1].trim());
  const expected = ["/", "/home-theater-cypress-tx", "/whole-home-audio-cypress-tx", "/home-networking-cypress-tx", "/bridgeland"];
  verify(/<urlset\b/.test(body) && body.includes('</urlset>') && urls.length === expected.length &&
    expected.every(path => urls.includes(origin + path)), 'Review sitemap URLs');
  return urls.length + ' canonical pages listed';
}

async function monitor(request = fetch, log = console.log) {
  const checks = [
    ['/', 200, 'text/html', checkHome],
    ['/robots.txt', 200, 'text/plain', checkRobots],
    ['/sitemap.xml', 200, 'xml', checkMap],
    // Deliberately invalid. The handler validates name and email before touching Graph.
    ['/api/contact', 400, 'application/json', body => {
      const data = JSON.parse(body);
      verify(data.ok === false && /valid email/.test(data.error), 'Unexpected form validation response');
      return 'Contact validation responded without mail';
    }]
  ];
  const failures = [];
  for (const [path, expected, type, check] of checks) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      const start = performance.now();
      try {
        const opts = path === '/api/contact' ? { method: 'POST', body: '{}',
          headers: { 'content-type': 'application/json' } } : {};
        const r = await request(origin + path, { ...opts, redirect: 'error', signal: AbortSignal.timeout(18000) });
        verify(r.status === expected, 'Expected ' + expected + ', received ' + r.status);
        verify(r.headers.get('content-type')?.includes(type), 'Unexpected content type');
        const result = check(await r.text(), r.headers.get('x-robots-tag') || '');
        log(path + '  HTTP ' + r.status + '  ' + Math.round(performance.now() - start) + ' ms  ' + result);
        break;
      } catch (e) {
        if (attempt === 2) failures.push(path + '  ' + e.message);
      }
    }
  }
  if (failures.length) throw new Error(failures.join('\n'));
}
module.exports = { monitor, checkHome, checkRobots, checkMap };
if (require.main === module) monitor().catch(e => { console.error(e.message); process.exitCode = 1; });
