// POST /api/contact
// Receives the consult form from index.html and emails it to the shared mailbox
// through Microsoft Graph (app-only auth, client credentials).
//
// App settings required in the Static Web App (Settings > Environment variables):
//   TENANT_ID      Entra tenant ID for ILO Innovations
//   CLIENT_ID      App registration (client) ID
//   CLIENT_SECRET  App registration client secret
//   MAILBOX        Shared mailbox that sends and receives, e.g. hello@cadencehometech.com

const { app } = require('@azure/functions');

const LIMITS = { name: 100, email: 200, phone: 40, neighborhood: 120, message: 4000 };
const INTERESTS = new Set([
  'Network and Wi-Fi', 'Whole-home audio', 'Media room',
  'Dedicated theater', 'Patio AV', 'Pre-drywall design'
]);

const clip = (v, n) => String(v ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, n);
const clipBlock = (v, n) => String(v ?? '').trim().slice(0, n);
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);

async function getToken(env, signal) {
  const res = await fetch(`https://login.microsoftonline.com/${env.TENANT_ID}/oauth2/v2.0/token`, {
    signal,
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.CLIENT_ID,
      client_secret: env.CLIENT_SECRET,
      scope: 'https://graph.microsoft.com/.default',
      grant_type: 'client_credentials'
    })
  });
  if (!res.ok) throw new Error(`Token request failed: ${res.status}`);
  const { access_token } = await res.json();
  if (!access_token) throw new Error('Missing mail access token');
  return access_token;
}

function buildMessage(f, mailbox) {
  const rows = [
    ['Name', f.name], ['Email', f.email], ['Phone', f.phone || '—'],
    ['Neighborhood', f.neighborhood || '—'], ['Interested in', f.interests.join(', ') || '—']
  ].map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#5b5672"><b>${k}</b></td><td style="padding:4px 0">${esc(v)}</td></tr>`).join('');
  const note = f.message ? `<p style="white-space:pre-wrap;margin-top:16px">${esc(f.message)}</p>` : '';
  return {
    message: {
      subject: `Consult request: ${f.name}${f.neighborhood ? ' (' + f.neighborhood + ')' : ''}`,
      body: {
        contentType: 'HTML',
        content: `<div style="font-family:Segoe UI,Arial,sans-serif;font-size:15px"><p>New consult request from cadencehometech.com</p><table>${rows}</table>${note}</div>`
      },
      toRecipients: [{ emailAddress: { address: mailbox } }],
      replyTo: [{ emailAddress: { address: f.email, name: f.name } }]
    },
    saveToSentItems: false
  };
}

// Per-worker burst brake. Never persist addresses or log request bodies.
const attempts = new Map();
setInterval(() => {
  for (const [key, value] of attempts) if (value.until <= Date.now()) attempts.delete(key);
}, 60000).unref();
function throttled(email) {
  const now = Date.now();
  for (const [key, value] of attempts) if (value.until <= now) attempts.delete(key);
  if (attempts.size >= 1000) attempts.delete(attempts.keys().next().value);
  const record = attempts.get(email) || { count: 0, until: now + 60000 };
  attempts.set(email, record);
  return ++record.count > 3;
}

app.http('contact', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: async (request, context) => {
    const invalid = { status: 400, jsonBody: { ok: false, error: 'Invalid request.' } };
    if (request.headers.get('sec-fetch-site') === 'cross-site' ||
        !/^application\/json(?:;|$)/i.test(request.headers.get('content-type') || '') ||
        Number(request.headers.get('content-length')) > 32768) return invalid;
    let d;
    try {
      const body = await request.text();
      if (body.length > 32768) return invalid;
      d = JSON.parse(body);
    } catch { return { status: 400, jsonBody: { ok: false, error: 'Invalid request.' } }; }

    // Autofill and clock skew make elapsed time unreliable. Keep the honeypot,
    // but never tell a visitor that an unsent request succeeded.
    if (!d || typeof d !== 'object' || Array.isArray(d) || d.website ||
        Object.entries(LIMITS).some(([key, max]) => d[key] != null &&
          (typeof d[key] !== 'string' || d[key].length > max)) ||
        (d.interests != null && (!Array.isArray(d.interests) || d.interests.length > 12))) {
      return { status: 400, jsonBody: { ok: false, error: 'Invalid request.' } };
    }

    const f = {
      name: clip(d.name, LIMITS.name),
      email: clip(d.email, LIMITS.email),
      phone: clip(d.phone, LIMITS.phone),
      neighborhood: clip(d.neighborhood, LIMITS.neighborhood),
      interests: Array.isArray(d.interests) ? d.interests.filter((i) => INTERESTS.has(i)) : [],
      message: clipBlock(d.message, LIMITS.message)
    };
    if (!f.name || !isEmail(f.email)) {
      return { status: 400, jsonBody: { ok: false, error: 'Please add your name and a valid email.' } };
    }

    if (throttled(f.email.toLowerCase())) {
      return { status: 429, jsonBody: { ok: false, error: 'Please wait a minute before retrying.' } };
    }
    const env = process.env;
    if (!env.TENANT_ID || !env.CLIENT_ID || !env.CLIENT_SECRET || !env.MAILBOX) {
      context.error('Mail settings are missing.');
      return { status: 500, jsonBody: { ok: false, error: 'Form is not configured yet.' } };
    }

    try {
      const signal = AbortSignal.timeout(18000);
      const token = await getToken(env, signal);
      const res = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(env.MAILBOX)}/sendMail`, {
        signal,
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(buildMessage(f, env.MAILBOX))
      });
      if (res.status !== 202) throw new Error(`sendMail failed: ${res.status}`);
      if (['gbp','google','bing','other'].includes(d.source)) {
        context.log('cadence.web accepted home ' + d.source);
      }
      return { status: 200, jsonBody: { ok: true } };
    } catch (err) {
      context.error('Consultation mail was not confirmed.');
      return { status: 502, jsonBody: { ok: false, error: 'We could not send your request.' } };
    }
  }
});
