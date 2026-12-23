// Only coarse, enumerated labels leave the page. No cookies or persistent IDs.
(() => {
  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
  const page = document.body.dataset.page;
  const tag = new URLSearchParams(location.search).get('src');
  const source = ['gbp','google','bing','other'].includes(tag) ? tag :
    /^https:\/\/(www\.)?google\.com\//.test(document.referrer) ? 'google' :
    /^https:\/\/(www\.)?bing\.com\//.test(document.referrer) ? 'bing' : 'other';

  function count(event) {
    fetch('/api/metrics', {
      method: 'POST', credentials: 'omit', keepalive: true, referrerPolicy: 'no-referrer',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({ event, source, page })
    }).catch(() => {}); // Measurement must never block a contact.
  }
  count('view');
  document.addEventListener('click', e => {
    const link = e.target.closest('a');
    if (link?.protocol === 'tel:') count('phone');
    if (link?.protocol === 'mailto:') count('email');
  });
  // Carry only the category across internal pages, never arbitrary query strings.
  if (source !== 'other') {
    for (const link of document.links) {
      if (link.origin === location.origin && link.pathname !== location.pathname) {
        const url = new URL(link.href);
        url.searchParams.set('src', source);
        link.href = url.href;
      }
    }
  }
  const form = document.getElementById('f');
  if (form) form.dataset.source = source;
})();
