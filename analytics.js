// The supplied Google tag initializes its linked GA4 destination automatically.
// Keep a single loader. The G- ID scopes event routing, opt-out and cookie cleanup.
(() => {
  const tagId = 'GTM-5CS3C9VT';
  const id = 'G-PQZM5KK91P';
  if (!/^G-[A-Z0-9]{10}$/.test(id) || location.origin !== 'https://cadencehometech.com') return;

  const key = 'cadence.analytics.v1';
  const lifetime = 180 * 86400;
  const disabled = 'ga-disable-' + id;
  const blocked = () => navigator.globalPrivacyControl || navigator.doNotTrack === '1';
  function preference() {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved?.until > Date.now() && typeof saved.allow === 'boolean') return saved.allow;
    } catch { /* Storage unavailable or invalid. Default to off. */ }
    return null;
  }

  function clearCookies() {
    let cookies;
    try { cookies = document.cookie.split('; '); } catch { return; }
    for (const name of ['_ga', '_ga_' + id.slice(2)]) {
      if (!cookies.some(item => item.startsWith(name + '='))) continue;
      document.cookie = name + '=; Path=/; Max-Age=0; Secure; SameSite=Lax';
      document.cookie = name + '=; Path=/; Domain=cadencehometech.com; Max-Age=0; Secure; SameSite=Lax';
    }
  }
  if (blocked()) {
    window[disabled] = true;
    try { localStorage.removeItem(key); } catch {}
    clearCookies();
    return;
  }

  // Use the canonical page and known campaign labels only. Never forward arbitrary
  // URLs, search strings, form values, link destinations or referrer paths.
  function attribution() {
    const query = new URLSearchParams(location.search);
    const params = { page_location: document.querySelector('link[rel=canonical]').href, page_referrer: '' };
    if (document.referrer) {
      const ref = new URL(document.referrer);
      if (['www.google.com','www.bing.com','www.facebook.com','m.facebook.com',
           'l.facebook.com','l.instagram.com','www.instagram.com','nextdoor.com'].includes(ref.hostname)) {
        params.page_referrer = 'https://' + ref.hostname + '/';
      }
    }
    if (query.get('src') === 'gbp') {
      return { ...params, campaign_source:'google', campaign_medium:'organic', campaign_name:'business_profile' };
    }
    const source = query.get('utm_source'), medium = query.get('utm_medium');
    const campaign = query.get('utm_campaign');
    if (['google','bing','facebook','instagram','nextdoor','newsletter','referral'].includes(source) &&
        ['organic','social','cpc','paid_social','email','referral'].includes(medium)) {
      params.campaign_source = source;
      params.campaign_medium = medium;
      if (['launch','home_theater','whole_home_audio','wifi','bridgeland','cypress','hockley'].includes(campaign))
        params.campaign_name = campaign;
    }
    return params;
  }

  // Carry only an expiry across the successful redirect. A shared link or
  // refresh must not load the conversion tag. No contact details are stored.
  const receiptKey = 'cadence.walkthrough.until';
  const confirmation = document.body.dataset.page === 'thank-you';
  let accepted = false;
  if (confirmation) {
    try {
      accepted = Number(sessionStorage.getItem(receiptKey)) > Date.now();
      sessionStorage.removeItem(receiptKey);
    } catch { accepted = false; }
  }

  let loaded = false;
  function gtag() { window.dataLayer.push(arguments); }
  function enable() {
    if (blocked() || preference() !== true || (confirmation && !accepted)) return;
    // Enhanced measurement reads search terms directly from location, even
    // with a canonical page_location. Cadence has no search page.
    const names = [...new URLSearchParams(location.search).keys()];
    if (names.some(name => /^(q|s|search|query|keyword)$/i.test(name))) return;
    window[disabled] = false;
    if (loaded) {
      gtag('consent','update',{ analytics_storage:'granted' });
      return;
    }
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    gtag('consent','default',{
      analytics_storage:'granted', ad_storage:'denied', ad_user_data:'denied', ad_personalization:'denied'
    });
    // Set before js so the container's automatic initialization sees these values.
    gtag('set', {
      ...attribution(), allow_google_signals:false, allow_ad_personalization_signals:false,
      cookie_expires:lifetime, cookie_update:false, cookie_flags:'SameSite=Lax;Secure',
      send_page_view:false
    });
    gtag('js', new Date());
    track('page_view');
    if (accepted) track('generate_lead');
    const tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + tagId;
    document.head.append(tag);
    listen();
  }
  function disable() {
    window[disabled] = true;
    if (loaded) gtag('consent','update',{ analytics_storage:'denied' });
    clearCookies();
  }
  function track(name, detail = {}) {
    if (window[disabled] || blocked() || preference() !== true) return;
    gtag('event', name, { send_to:id, ...detail });
  }

  function listen() {
    document.addEventListener('click', event => {
      const link = event.target.closest('a');
      if (!link) return;
      if (link.protocol === 'tel:') track('click_to_call');
      else if (link.protocol === 'mailto:') track('click_to_email');
      else if (link.origin === location.origin && link.hash === '#contact') track('walkthrough_cta_click');
    });
    const form = document.getElementById('f');
    if (form) {
      // The web stream already emits form_start. Only confirmed requests are leads.
      const services = new Map([['c0','wifi'],['c1','whole_home_audio'],['c2','media_room'],
        ['c3','dedicated_theater'],['c4','patio_av'],['c5','pre_drywall']]);
      form.addEventListener('input', ({target}) => {
        if (target.name === 'website') return;
        if (target.checked && services.has(target.id))
          track('select_service', { service:services.get(target.id) });
      });
      form.addEventListener('walkthrough-accepted', () => {
        if (blocked() || preference() !== true) return;
        try { sessionStorage.setItem(receiptKey, String(Date.now() + 60000)); }
        catch { track('generate_lead'); }
      });
    }
    const gallery = document.getElementById('gallery');
    if (gallery && 'IntersectionObserver' in window) {
      new IntersectionObserver(([entry], observer) => {
        if (entry.isIntersecting) { track('view_gallery'); observer.disconnect(); }
      }).observe(gallery);
    }
  }

  const settings = document.createElement('button');
  settings.type = 'button';
  settings.id = 'analytics-settings';
  settings.textContent = 'Analytics settings';
  document.querySelector('footer a[href*="/privacy.html"]').parentElement.append(' · ', settings);
  const panel = document.createElement('aside');
  panel.id = 'analytics-choice';
  panel.setAttribute('aria-labelledby','analytics-title');
  panel.innerHTML = `<section><strong id="analytics-title">Optional analytics cookies</strong>
    <p>May we use Google Analytics to see how visitors find us and request walkthroughs?
    <a href="/privacy.html" target="_blank" rel="noopener">Privacy policy</a></p></section>
    <div><button type="button">Decline</button><button type="button">Allow</button></div>`;
  document.querySelector('nav').before(panel);
  const [decline, allow] = panel.querySelectorAll('button');
  function sync() {
    const choice = preference();
    panel.hidden = choice !== null;
    if (choice && !blocked()) enable();
    else disable();
  }
  let openedBySettings = false;
  function choose(value) {
    try {
      localStorage.setItem(key, JSON.stringify({allow:value, until:Date.now() + lifetime * 1000}));
      sync();
    } catch {
      // Never enable tracking without a saved opt-in, even if an older choice exists.
      try { localStorage.removeItem(key); } catch {}
      disable();
      panel.hidden = true;
    }
    if (openedBySettings) settings.focus();
    else document.querySelector('.brand').focus();
    openedBySettings = false;
  }
  settings.onclick = () => {
    openedBySettings = true;
    panel.hidden = false;
    (preference() ? allow : decline).focus();
  };
  decline.onclick = () => choose(false);
  allow.onclick = () => choose(true);
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) sync();
  });
  window.addEventListener('pageshow', event => { if (event.persisted) sync(); });
  sync();
})();
