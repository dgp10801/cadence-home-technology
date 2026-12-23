const { app } = require('@azure/functions');
const pages = ['home','privacy','terms',
  'home-theater-cypress-tx',
  'whole-home-audio-cypress-tx',
  'home-networking-cypress-tx',
  'bridgeland'];
app.http('metrics', {
  methods: ['POST'], authLevel: 'anonymous',
  handler: async (request, context) => {
    const invalid = { status: 400 };
    if (request.headers.get('sec-fetch-site') === 'cross-site' ||
        !/^application\/json(?:;|$)/i.test(request.headers.get('content-type') || '') ||
        Number(request.headers.get('content-length')) > 150) return invalid;
    let d;
    try {
      const body = await request.text();
      if (body.length > 150) return invalid;
      d = JSON.parse(body);
    } catch { return invalid; }
    if (!d || Object.keys(d).length !== 3 || !pages.includes(d.page) ||
        !['view','phone','email'].includes(d.event) ||
        !['gbp','google','bing','other'].includes(d.source)) return invalid;
    context.log('cadence.web ' + d.event + ' ' + d.page + ' ' + d.source);
    return { status: 204 };
  }
});
