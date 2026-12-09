(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // mobile menu (the header has no backdrop-filter, and the menu is placed right under it)
  const burger = $('.burger'), menu = $('.menu'), header = $('.site-header');
  const setMenu = (open) => {
    if (open && header) menu.style.top = Math.max(0, header.getBoundingClientRect().bottom) + 'px';
    menu.classList.toggle('open', open);
    document.body.classList.toggle('menu-open', open);
    document.body.style.overflow = open ? 'hidden' : '';
    burger.setAttribute('aria-expanded', open);
  };
  burger?.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu?.classList.contains('open')) setMenu(false); });
  menu?.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });

  // reveal on scroll
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
    $$('.reveal').forEach((el) => io.observe(el));
  } else $$('.reveal').forEach((el) => el.classList.add('in'));

  // gallery filter chips
  const list = $('[data-filter-list]');
  $$('button.fchip').forEach((c) => c.addEventListener('click', () => {
    $$('button.fchip').forEach((x) => x.classList.toggle('on', x === c));
    $$('[data-cat]', list).forEach((el) => {
      const hide = c.dataset.filter && el.dataset.cat !== c.dataset.filter;
      el.classList.toggle('is-hidden', hide);
      if (!hide) el.classList.add('in');
    });
  }));

  // lightbox for photos and videos
  const lb = document.createElement('div');
  lb.className = 'lightbox';
  lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Viewer');
  lb.innerHTML = '<button class="close" aria-label="Close">×</button><div class="lb-content"></div>';
  document.body.appendChild(lb);
  const content = $('.lb-content', lb);
  let lastFocus = null, group = [], idx = 0;
  const open = () => { lb.classList.add('open'); document.body.style.overflow = 'hidden'; $('.close', lb).focus(); };
  const close = () => { lb.classList.remove('open'); content.innerHTML = ''; document.body.style.overflow = ''; lastFocus?.focus(); };
  const show = (t) => { const img = document.createElement('img'); img.src = t.dataset.lightbox; img.alt = t.dataset.alt || ''; content.replaceChildren(img); };
  const step = (d) => { idx = (idx + d + group.length) % group.length; show(group[idx]); };
  lb.addEventListener('click', (e) => {
    if (e.target === lb || e.target.classList.contains('close')) close();
    else if (e.target.tagName === 'IMG' && group.length > 1) step(1);
  });
  addEventListener('keydown', (e) => {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') close();
    if (group.length > 1 && e.key === 'ArrowRight') step(1);
    if (group.length > 1 && e.key === 'ArrowLeft') step(-1);
  });
  document.addEventListener('click', (e) => {
    const v = e.target.closest('[data-video]');
    if (v) {
      e.preventDefault(); lastFocus = v; group = [];
      const vid = document.createElement('video');
      vid.src = v.dataset.video; vid.controls = true; vid.autoplay = true; vid.playsInline = true;
      content.replaceChildren(vid); open(); vid.play().catch(() => {});
      return;
    }
    const t = e.target.closest('[data-lightbox]');
    if (!t) return;
    e.preventDefault();
    lastFocus = t;
    group = t.dataset.group ? $$(`[data-group="${t.dataset.group}"]`).filter((x) => !x.classList.contains('is-hidden')) : [t];
    idx = Math.max(0, group.indexOf(t));
    show(t); open();
  });

  // booking form
  const form = $('.bform');
  if (!form) return;
  const kindBoxes = { appointment: $('.k-appointment', form), course: $('.k-course', form) };
  const addr = $('#addr-row');
  const sync = () => {
    const kind = $('input[name="kind"]:checked', form)?.value || 'appointment';
    Object.entries(kindBoxes).forEach(([k, el]) => { if (el) el.hidden = k !== kind; });
    $$('.k-enquiry-only', form).forEach((el) => { el.hidden = kind !== 'enquiry'; });
    if (addr) addr.hidden = $('input[name="location"]:checked', form)?.value !== 'At my home / venue';
  };
  form.addEventListener('change', sync); sync();

  const date = $('#f-date'), box = $('#slots');
  const fmt = (t) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  const loadSlots = async () => {
    if (!date || !box) return;
    const chosen = $('input[name="appt_time"]:checked', box)?.value || box.dataset.selected || '';
    if (!date.value) { box.innerHTML = '<p class="slot-msg">Choose a date to see the free time slots.</p>'; return; }
    box.innerHTML = '<p class="slot-msg">Checking free times…</p>';
    try {
      const r = await fetch('/api/slots?date=' + encodeURIComponent(date.value)); const d = await r.json();
      if (d.closed) { box.innerHTML = '<p class="slot-msg">We are closed on this day. Please choose another date.</p>'; return; }
      const free = d.slots.filter((x) => !x.full && !x.past);
      if (!free.length) { box.innerHTML = '<p class="slot-msg">No free times left on this day. Please choose another date or WhatsApp us.</p>'; return; }
      box.innerHTML = d.slots.map((x) => {
        const off = x.full || x.past;
        return `<label class="slot${off ? ' off' : ''}"><input type="radio" name="appt_time" value="${x.t}"${off ? ' disabled' : ''}${!off && x.t === chosen ? ' checked' : ''}><span>${fmt(x.t)}${x.full ? '<small>Full</small>' : ''}</span></label>`;
      }).join('');
    } catch { box.innerHTML = '<p class="slot-msg">Could not load times. Please try again or WhatsApp us.</p>'; }
  };
  date?.addEventListener('change', loadSlots);
  if (date?.value) loadSlots();
})();
