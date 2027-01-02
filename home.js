{
  // Play the gallery video only while it is on screen, and never for visitors who prefer reduced motion
  const film = document.getElementById('film');
  if (film && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
    let byUs = false, stopped = false;
    film.addEventListener('pause', () => { if (!byUs) stopped = true; byUs = false; });
    film.addEventListener('play', () => { stopped = false; });
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !stopped) film.play().catch(() => {});
      else if (!e.isIntersecting && !film.paused) { byUs = true; film.pause(); }
    }, { threshold: .35 }).observe(film);
  }
}
{
  const g = document.getElementById('stars');
  let s = 7;
  const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  let h = '';
  for (let n = 0; n < 60; n++) { const x = r()*1200, y = r()*200; if (x > 240 && x < 1060 && y > 80) continue; h += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(r()*1.3+.4).toFixed(1)}" opacity="${(r()*.6+.3).toFixed(2)}"/>`; }
  g.innerHTML = h;

  document.getElementById('yr').textContent = new Date().getFullYear();

  const f = document.getElementById('f'), msg = document.getElementById('msg');
  const btn = f.querySelector('button[type=submit]');
  btn.disabled = false;
  const say = (text, bad) => { msg.textContent = text; msg.classList.toggle('err', !!bad); };
  const rules = [
    ['nm', value => value.trim() ? '' : 'Enter your name.'],
    ['em', value => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim())
      ? '' : 'Enter an email address in the format name@example.com.']
  ];
  function validate([id, check]) {
    const field = document.getElementById(id);
    const error = document.getElementById(id + '-error');
    const message = check(field.value);
    error.textContent = message;
    error.hidden = !message;
    if (message) {
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', error.id);
      return field;
    }
    field.removeAttribute('aria-invalid');
    field.removeAttribute('aria-describedby');
  }
  f.addEventListener('input', ({target}) => {
    const rule = rules.find(([id]) => id === target.id);
    if (rule && target.hasAttribute('aria-invalid')) validate(rule);
  });
  f.addEventListener('submit', async e => {
    e.preventDefault();
    if (btn.disabled) return;
    const firstError = rules.map(validate).find(Boolean);
    if (firstError) {
      say('');
      firstError.focus();
      return;
    }
    const d = new FormData(f);
    const name = (d.get('name') || '').trim(), email = (d.get('email') || '').trim();
    const payload = {
      name, email, source: f.dataset?.source,
      phone: d.get('phone') || '',
      neighborhood: d.get('neighborhood') || '',
      interests: d.getAll('interest'),
      message: d.get('message') || '',
      website: d.get('website') || ''
    };
    btn.disabled = true; btn.textContent = 'Sending…'; say('');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    try {
      const res = await fetch('/api/contact', { signal: controller.signal, method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.ok) throw new Error(out.error || 'Send failed');
    } catch (err) {
      say('We couldn’t confirm your request. Please call (832) 987-2187 or email hello@cadencehometech.com.', true);
      msg.focus();
      return;
    } finally {
      clearTimeout(timeout);
      btn.disabled = false; btn.textContent = 'Request a walkthrough';
    }
    f.reset();
    say(`Thanks, ${name.split(' ')[0]}. Your request is in, and we'll reply by email to set up a walkthrough.`);
    f.dispatchEvent(new Event('walkthrough-accepted'));
    location.assign('/thank-you');
  });
}

{
  const menu = document.getElementById('site-menu');
  if (menu) {
    const closeOutside = e => {
      if (menu.open && !menu.contains(e.target)) menu.open = false;
    };
    document.addEventListener('click', closeOutside);
    document.addEventListener('focusin', closeOutside);
    menu.addEventListener('click', e => {
      if (e.target.closest('a')) menu.open = false;
    });
    document.addEventListener('keydown', e => {
      if (menu.open && e.key === 'Escape') {
        menu.open = false;
        menu.querySelector('summary').focus();
      }
    });
  }
}
