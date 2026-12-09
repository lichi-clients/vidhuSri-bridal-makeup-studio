// VidhuSri Bridal Makeup Studio, Bhavanipuram, Vijayawada — website + admin panel
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const { db, getSettings, uniqueSlug } = require('./db');
const resources = require('./resources');
const ICONS = require('./icons');

const app = express();
const PORT = process.env.PORT || 3000;
const UPLOAD_DIR = process.env.VERCEL ? '/tmp/vidhusri-uploads' : path.join(__dirname, 'public', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'strict-origin-when-cross-origin' });
  next();
});
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '7d' }));
if (process.env.VERCEL) app.use('/uploads', express.static(UPLOAD_DIR));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(session({
  name: 'vidhusri.sid',
  secret: process.env.SESSION_SECRET || getOrCreateSecret(),
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 1000 * 60 * 60 * 8 },
}));

function getOrCreateSecret() {
  const row = db.prepare("SELECT value FROM settings WHERE key='_session_secret'").get();
  if (row) return row.value;
  const s = crypto.randomBytes(32).toString('hex');
  db.prepare("INSERT INTO settings (key, value) VALUES ('_session_secret', ?)").run(s);
  return s;
}

// ---------- helpers ----------
const digitsOnly = (p) => String(p || '').replace(/\D/g, '');
const waNumber = (p) => { const d = digitsOnly(p); return d.length === 10 ? '91' + d : d; };
const waLink = (num, text) => `https://wa.me/${digitsOnly(num)}${text ? '?text=' + encodeURIComponent(text) : ''}`;
const parseList = (j) => { try { const a = JSON.parse(j || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
const nowIST = () => new Date(Date.now() + 5.5 * 3600 * 1000);
const todayIST = () => nowIST().toISOString().slice(0, 10);
const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !Number.isNaN(Date.parse(d + 'T00:00:00Z'));
const fmtDate = (d) => {
  if (!isDate(d)) return d || '';
  const dt = new Date(d + 'T00:00:00Z');
  const p = (o) => dt.toLocaleDateString('en-IN', { timeZone: 'UTC', ...o });
  return `${p({ weekday: 'short' })}, ${p({ day: 'numeric' })} ${p({ month: 'short' })} ${p({ year: 'numeric' })}`;
};
const fmtTime = (t) => {
  if (!/^\d{2}:\d{2}$/.test(t || '')) return t || '';
  const [h, m] = t.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
const lines = (t) => String(t || '').split(/\n+/).map((x) => x.trim()).filter(Boolean);
// "Day 3: Eyebrow shaping" → { when: "Day 3", what: "Eyebrow shaping" }
const step = (l) => { const m = /^([^:]{2,22}):\s*(.+)$/.exec(l); return m ? { when: m[1], what: m[2] } : { when: '', what: l }; };

// ---------- appointment time slots ----------
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const toMin = (t, dflt) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '').trim()); return m ? Math.min(24 * 60, +m[1] * 60 + +m[2]) : dflt; };
const hhmm = (n) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
const closedDays = (s) => String(s.closed_days || '').toLowerCase().split(/[,\s/&]+/).map((d) => DAYS.find((x) => d && x.startsWith(d.slice(0, 3)))).filter(Boolean);
const isClosed = (date, s) => isDate(date) && closedDays(s).includes(DAYS[new Date(date + 'T00:00:00Z').getUTCDay()]);
const ACTIVE = "('new','contacted','confirmed')";
function slotsFor(date, s, excludeId = 0) {
  if (!isDate(date)) return { closed: false, slots: [] };
  if (isClosed(date, s)) return { closed: true, slots: [] };
  const open = toMin(s.open_time, 600), close = toMin(s.close_time, 1200);
  const stepMin = Math.max(10, Math.min(240, Number(s.slot_minutes) || 30));
  const cap = Math.max(1, Number(s.slot_capacity) || 1);
  const counts = Object.fromEntries(db.prepare(`SELECT appt_time t, COUNT(*) c FROM appointments WHERE kind='appointment' AND appt_date=? AND status IN ${ACTIVE} AND id!=? GROUP BY appt_time`)
    .all(date, excludeId).map((r) => [r.t, r.c]));
  const now = nowIST(); const today = todayIST();
  const nowMin = now.getUTCHours() * 60 + now.getUTCMinutes();
  const slots = [];
  for (let m = open; m < close && slots.length < 96; m += stepMin) {
    const t = hhmm(m);
    slots.push({ t, label: fmtTime(t), full: (counts[t] || 0) >= cap, past: date < today || (date === today && m <= nowMin + 30) });
  }
  return { closed: false, slots };
}

app.use((req, res, next) => {
  const s = getSettings();
  res.locals.s = s;
  res.locals.path = req.path;
  res.locals.wa = (text) => waLink(s.whatsapp, text);
  res.locals.lines = lines;
  res.locals.step = step;
  res.locals.navCourses = db.prepare('SELECT title, slug FROM courses WHERE active=1 ORDER BY sort, id').all();
  res.locals.navCats = db.prepare('SELECT DISTINCT category FROM services WHERE active=1').all().map((r) => r.category)
    .sort((a, b) => resources.SERVICE_CATEGORIES.indexOf(a) - resources.SERVICE_CATEGORIES.indexOf(b));
  res.locals.hasOffers = !!db.prepare('SELECT 1 FROM offers WHERE active=1').get();
  res.locals.year = new Date().getFullYear();
  res.locals.icon = (n) => ICONS[n] || ICONS.sparkle;
  res.locals.isVideo = (f) => /\.(mp4|webm|mov)$/i.test(f || '');
  res.locals.initial = (n) => String(n || '?').trim().charAt(0).toUpperCase();
  res.locals.catId = (c) => 'cat-' + String(c || '').toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
  res.locals.parseList = parseList;
  res.locals.tel = (p) => String(p || '').replace(/[^\d+]/g, '');
  res.locals.mapsUrl = s.map_link || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.address || '')}`;
  res.locals.fmtDate = fmtDate;
  res.locals.fmtTime = fmtTime;
  res.locals.ist = (d) => d ? new Date(d.replace(' ', 'T') + 'Z').toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  next();
});

// ---------- public site ----------
const all = (table, where = '') => db.prepare(`SELECT * FROM ${table} WHERE active=1 ${where} ORDER BY sort, id`).all();
const servicesActive = () => all('services');
const coursesActive = () => all('courses');
const teamActive = () => all('team');
const reviewsActive = (n = 20) => all('reviews').slice(0, n);
const byCategory = (list) => {
  const cats = [...new Set(list.map((x) => x.category || 'Other'))]
    .sort((a, b) => (resources.SERVICE_CATEGORIES.indexOf(a) + 1 || 99) - (resources.SERVICE_CATEGORIES.indexOf(b) + 1 || 99));
  return cats.map((c) => ({ name: c, items: list.filter((x) => (x.category || 'Other') === c) }));
};

app.get('/', (req, res) => {
  const services = servicesActive();
  res.render('site/home', {
    title: null, today: todayIST(),
    featured: services.filter((x) => x.is_featured).slice(0, 8), groups: byCategory(services), allServices: services,
    courses: all('courses', 'AND is_featured=1').slice(0, 3), offers: all('offers').slice(0, 3),
    team: teamActive(), reels: all('reels', "AND is_featured=1 AND video!=''").slice(0, 4),
    gallery: all('gallery', "AND is_featured=1 AND image!=''").slice(0, 6), reviews: reviewsActive(),
  });
});

app.get('/services', (req, res) => res.render('site/services', {
  title: 'Services & Prices', groups: byCategory(servicesActive()),
  metaDesc: 'Bridal, HD, reception and party makeup, bridal hairstyles and flower jada, rental bridal jewellery, mehendi, saree draping, facials and threading — VidhuSri Bridal Makeup Studio, Bhavanipuram, Vijayawada.',
}));
app.get('/services/:slug', (req, res, next) => {
  const svc = db.prepare('SELECT * FROM services WHERE slug=? AND active=1').get(req.params.slug);
  if (!svc) return next();
  res.render('site/service', {
    title: svc.title, svc, metaDesc: svc.summary, ogImage: svc.image || undefined,
    related: db.prepare('SELECT * FROM services WHERE active=1 AND id!=? ORDER BY (category=?) DESC, sort, id LIMIT 3').all(svc.id, svc.category),
  });
});

app.get('/academy', (req, res) => res.render('site/academy', {
  title: 'Academy — Makeup & Hairstyling Course', courses: coursesActive(), reviews: all('reviews', "AND tag='Academy'"),
  photos: all('gallery', "AND category='Academy' AND image!=''").slice(0, 4),
  metaDesc: 'Professional makeup and bridal hairstyling course in Vijayawada with hands-on practice and a certificate — VidhuSri Makeup Studio & Academy, Bhavanipuram.',
}));
app.get('/academy/:slug', (req, res, next) => {
  const c = db.prepare('SELECT * FROM courses WHERE slug=? AND active=1').get(req.params.slug);
  if (!c) return next();
  res.render('site/course', {
    title: c.title, c, metaDesc: c.summary, ogImage: c.image || undefined,
    more: db.prepare('SELECT * FROM courses WHERE active=1 AND id!=? ORDER BY sort, id LIMIT 3').all(c.id),
  });
});

app.get('/offers', (req, res) => res.render('site/offers', { title: 'Offers & Packages', offers: all('offers') }));

app.get('/gallery', (req, res) => {
  const photos = all('gallery', "AND image!=''");
  res.render('site/gallery', { title: 'Gallery', photos, cats: [...new Set(photos.map((p) => p.category).filter(Boolean))], reels: all('reels', "AND video!=''") });
});

app.get('/about', (req, res) => res.render('site/about', {
  title: 'About Us', team: teamActive(), reviews: reviewsActive(), services: servicesActive().length, courses: coursesActive().length,
}));

app.get('/api/slots', (req, res) => {
  const date = String(req.query.date || '');
  res.set('Cache-Control', 'no-store').json(slotsFor(date, res.locals.s));
});

const KINDS = { appointment: 'Appointment', course: 'Academy enquiry', enquiry: 'General enquiry' };
const LOCATIONS = ['At the studio', 'At my home / venue'];
const bookLocals = (res, form, extra = {}) => ({
  title: 'Book an Appointment', today: todayIST(), maxDate: addDays(todayIST(), 120), groups: byCategory(servicesActive()), courses: coursesActive(),
  artists: all('team', 'AND bookable=1'), LOCATIONS, sent: null, error: null, form,
  slots: form.kind === 'appointment' && form.appt_date ? slotsFor(form.appt_date, res.locals.s) : null, ...extra,
});
app.get(['/book', '/contact'], (req, res) => {
  const q = req.query;
  const form = { kind: KINDS[q.kind] ? q.kind : (q.course ? 'course' : 'appointment') };
  if (q.service) { const v = db.prepare('SELECT title FROM services WHERE slug=?').get(String(q.service)); if (v) form.service = v.title; }
  if (q.course) { const c = db.prepare('SELECT title FROM courses WHERE slug=?').get(String(q.course)); if (c) form.course = c.title; }
  if (q.offer) { const o = db.prepare('SELECT title FROM offers WHERE id=?').get(Number(q.offer) || 0); if (o) form.service = 'Offer: ' + o.title; }
  if (isDate(q.date) && q.date >= todayIST()) form.appt_date = q.date;
  const sent = /^\d+$/.test(q.sent || '') ? Number(q.sent) : null;
  const done = sent ? db.prepare('SELECT id, kind, name, service, course, appt_date, appt_time FROM appointments WHERE id=?').get(sent) : null;
  res.render('site/book', bookLocals(res, form, { sent, done }));
});

const hits = new Map();
const clean = (v, n) => String(v || '').trim().slice(0, n);
function readForm(f) {
  const kind = KINDS[f.kind] ? f.kind : 'appointment';
  const appt = kind === 'appointment';
  return {
    kind, name: clean(f.name, 100), phone: clean(f.phone, 20), email: clean(f.email, 120),
    service: appt || kind === 'enquiry' ? clean(f.service, 160) : '',
    course: kind === 'course' ? clean(f.course, 160) : '',
    appt_date: isDate(f.appt_date) ? f.appt_date : '',
    appt_time: /^\d{2}:\d{2}$/.test(f.appt_time || '') ? f.appt_time : '',
    artist_pref: appt ? clean(f.artist_pref, 100) : '',
    people: clean(f.people, 6).replace(/[^\d]/g, ''),
    location: appt && LOCATIONS.includes(f.location) ? f.location : (appt ? LOCATIONS[0] : ''),
    address: appt && f.location === LOCATIONS[1] ? clean(f.address, 300) : '',
    message: clean(f.message, 2000),
  };
}
function validate(form, s, { admin = false, excludeId = 0 } = {}) {
  if (!form.name || !/^[+\d\s-]{7,20}$/.test(form.phone) || digitsOnly(form.phone).length < 10) return 'Please enter your name and a valid 10-digit mobile number.';
  if (form.kind === 'appointment') {
    if (!form.service) return 'Please choose the service you would like.';
    if (!form.appt_date) return 'Please choose a date for your appointment.';
    if (admin) return null;
    if (form.appt_date < todayIST()) return 'The appointment date cannot be in the past.';
    if (form.appt_date > addDays(todayIST(), 365)) return 'Please choose a date within the next year.';
    if (isClosed(form.appt_date, s)) return `We are closed on ${fmtDate(form.appt_date).split(',')[0]}s. Please choose another day.`;
    if (!form.appt_time) return 'Please choose a time slot.';
    const slot = slotsFor(form.appt_date, s, excludeId).slots.find((x) => x.t === form.appt_time);
    if (!slot || slot.past) return 'Please choose one of the available time slots.';
    if (slot.full) return `Sorry, ${slot.label} on ${fmtDate(form.appt_date)} was just booked. Please choose another time.`;
    if (form.location === LOCATIONS[1] && !form.address) return 'Please enter the address for makeup at your home or venue.';
  }
  if (form.kind === 'course' && !form.course) return 'Please choose the course you are interested in.';
  return null;
}
const insertAppt = db.prepare(`INSERT INTO appointments (kind, source, name, phone, email, service, course, appt_date, appt_time, artist_pref, people, location, address, message)
  VALUES (@kind, @source, @name, @phone, @email, @service, @course, @appt_date, @appt_time, @artist_pref, @people, @location, @address, @message)`);

app.post(['/book', '/contact'], (req, res) => {
  const ip = req.ip; const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  const f = req.body || {};
  if (f.website) return res.redirect('/book?sent=0'); // honeypot
  const form = readForm(f);
  let error = validate(form, res.locals.s);
  if (!error && recent.length >= 5) error = 'Too many requests. Please try again later or message us on WhatsApp.';
  if (error) return res.status(400).render('site/book', bookLocals(res, form, { error }));
  recent.push(now); hits.set(ip, recent);
  const id = db.transaction(() => {
    // re-check the slot inside the transaction so two people cannot take the last place at once
    if (form.kind === 'appointment' && slotsFor(form.appt_date, res.locals.s).slots.find((x) => x.t === form.appt_time)?.full) return null;
    return insertAppt.run({ ...form, source: 'website' }).lastInsertRowid;
  })();
  if (!id) return res.status(409).render('site/book', bookLocals(res, form, { error: 'Sorry, that time was just booked. Please choose another time.' }));
  res.redirect(`/book?sent=${id}#form`);
});

app.get('/robots.txt', (req, res) => res.type('text/plain').send(`User-agent: *\nDisallow: /admin\nSitemap: ${req.protocol}://${req.get('host')}/sitemap.xml\n`));
app.get('/sitemap.xml', (req, res) => {
  const base = `${req.protocol}://${req.get('host')}`;
  const urls = ['/', '/services', '/academy', '/gallery', '/about', '/book', ...(res.locals.hasOffers ? ['/offers'] : []),
    ...servicesActive().map((x) => `/services/${x.slug}`), ...coursesActive().map((x) => `/academy/${x.slug}`)];
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${base}${u}</loc></url>`).join('')}</urlset>`);
});

// ---------- admin ----------
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 60 * 1024 * 1024, files: 20 },
  fileFilter: (req, file, cb) => {
    const img = /^image\/(jpeg|png|webp|gif|avif)$/.test(file.mimetype) && /\.(jpe?g|png|webp|gif|avif)$/i.test(file.originalname);
    const vid = file.fieldname === 'video' && /^video\/(mp4|webm|quicktime)$/.test(file.mimetype) && /\.(mp4|webm|mov)$/i.test(file.originalname);
    const ok = img || vid;
    cb(ok ? null : new Error(file.fieldname === 'video' ? 'Only MP4, WEBM or MOV videos are allowed.' : 'Only photos (jpg, png, webp) are allowed.'), ok);
  },
});

const admin = express.Router();
admin.use((req, res, next) => {
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(24).toString('hex');
  res.locals.csrf = req.session.csrf;
  res.locals.user = req.session.user;
  res.locals.path = req.path;
  res.locals.flash = req.session.flash; delete req.session.flash;
  res.locals.resources = resources;
  res.locals.newCount = db.prepare("SELECT COUNT(*) c FROM appointments WHERE status='new'").get().c;
  next();
});
const back = (req) => {
  try { const u = new URL(req.get('Referer') || ''); if (u.host === req.get('host')) return u.pathname + u.search; } catch {}
  return '/admin';
};
const flash = (req, type, msg) => { req.session.flash = { type, msg }; };
const checkCsrf = (req, res, next) => {
  if (req.method === 'POST' && (req.body || {})._csrf !== req.session.csrf) return res.status(403).send('Invalid form token. Go back, refresh and try again.');
  next();
};
const requireAuth = (req, res, next) => (req.session.user ? next() : res.redirect('/admin/login'));

admin.get('/login', (req, res) => res.render('admin/login', { error: null }));
const loginFails = new Map();
admin.post('/login', checkCsrf, (req, res) => {
  const key = req.ip; const fails = (loginFails.get(key) || []).filter((t) => Date.now() - t < 15 * 60 * 1000);
  if (fails.length >= 8) return res.status(429).render('admin/login', { error: 'Too many attempts. Try again in 15 minutes.' });
  const u = db.prepare('SELECT * FROM users WHERE username=?').get(String(req.body.username || '').trim());
  if (!u || !bcrypt.compareSync(String(req.body.password || ''), u.password_hash)) {
    fails.push(Date.now()); loginFails.set(key, fails);
    return res.status(401).render('admin/login', { error: 'Incorrect username or password.' });
  }
  req.session.regenerate(() => { req.session.user = { id: u.id, username: u.username }; res.redirect('/admin'); });
});
admin.post('/logout', checkCsrf, (req, res) => req.session.destroy(() => res.redirect('/admin/login')));

admin.use(requireAuth);
admin.use((req, res, next) => {
  if (req.method !== 'POST') return next();
  if (req.is('multipart/form-data')) {
    return upload.any()(req, res, (err) => {
      if (err) { flash(req, 'error', err.code === 'LIMIT_FILE_SIZE' ? 'That file is too large (max 60 MB).' : err.message); return res.redirect(back(req)); }
      checkCsrf(req, res, next);
    });
  }
  checkCsrf(req, res, next);
});

const STATUSES = ['new', 'contacted', 'confirmed', 'completed', 'cancelled'];
const apptSql = 'SELECT a.*, t.name artist_name FROM appointments a LEFT JOIN team t ON t.id=a.artist_id';
const whatLabel = (a) => (a.kind === 'course' ? a.course : a.service) || (a.kind === 'enquiry' ? 'General enquiry' : '—');

admin.get('/', (req, res) => {
  const t = todayIST();
  const count = (w, ...a) => db.prepare(`SELECT COUNT(*) c FROM appointments WHERE ${w}`).get(...a).c;
  const pipeline = Object.fromEntries(STATUSES.map((st) => [st, count('status=?', st)]));
  res.render('admin/dashboard', {
    stats: {
      newReq: pipeline.new,
      today: count(`kind='appointment' AND appt_date=? AND status IN ${ACTIVE}`, t),
      tomorrow: count(`kind='appointment' AND appt_date=? AND status IN ${ACTIVE}`, addDays(t, 1)),
      upcoming: count(`kind='appointment' AND status='confirmed' AND appt_date >= ?`, t),
      academy: count("kind='course' AND status IN ('new','contacted')"),
      month: count("created_at >= date('now','start of month')"),
      total: count('1=1'),
    },
    pipeline, STATUSES, KINDS, t, whatLabel,
    todayList: db.prepare(`${apptSql} WHERE a.kind='appointment' AND a.appt_date=? AND a.status IN ${ACTIVE} ORDER BY a.appt_time`).all(t),
    upcoming: db.prepare(`${apptSql} WHERE a.kind='appointment' AND a.status IN ${ACTIVE} AND a.appt_date > ? ORDER BY a.appt_date, a.appt_time LIMIT 8`).all(t),
    recent: db.prepare(`${apptSql} ORDER BY a.id DESC LIMIT 8`).all(),
  });
});

admin.get('/appointments', (req, res) => {
  const { status = '', when = '', q = '', kind = '' } = req.query; const t = todayIST();
  const day = isDate(req.query.date) ? req.query.date : '';
  let sql = `${apptSql} WHERE 1=1`; const a = [];
  if (STATUSES.includes(status)) { sql += ' AND a.status=?'; a.push(status); }
  if (KINDS[kind]) { sql += ' AND a.kind=?'; a.push(kind); }
  if (day) { sql += ' AND a.appt_date=?'; a.push(day); }
  else if (when === 'upcoming') { sql += ' AND a.appt_date >= ?'; a.push(t); }
  else if (when === 'today') { sql += ' AND a.appt_date = ?'; a.push(t); }
  else if (when === 'past') { sql += " AND a.appt_date != '' AND a.appt_date < ?"; a.push(t); }
  if (q) { sql += ' AND (a.name LIKE ? OR a.phone LIKE ? OR a.service LIKE ? OR a.course LIKE ? OR a.message LIKE ? OR t.name LIKE ?)'; a.push(...Array(6).fill(`%${q}%`)); }
  sql += day || when === 'upcoming' || when === 'today' ? ' ORDER BY a.appt_date, a.appt_time' : ' ORDER BY a.id DESC';
  res.render('admin/appointments', {
    rows: db.prepare(sql + ' LIMIT 500').all(...a), STATUSES, KINDS, f: { status, when, q, kind, date: day }, t, whatLabel,
    prevDay: day ? addDays(day, -1) : '', nextDay: day ? addDays(day, 1) : '',
  });
});
admin.get('/appointments.csv', (req, res) => {
  const rows = db.prepare(`${apptSql} ORDER BY a.id DESC`).all();
  const cols = ['id', 'created_at', 'kind', 'source', 'status', 'name', 'phone', 'email', 'service', 'course', 'appt_date', 'appt_time', 'artist_pref', 'artist_name',
    'people', 'location', 'address', 'price_quoted', 'advance', 'message', 'notes'];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}"`;
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="vidhusri-appointments.csv"' });
  res.send('﻿' + [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n'));
});

const apptForm = (res, form, extra = {}) => res.render('admin/appointment-form', {
  form, KINDS, LOCATIONS, groups: byCategory(db.prepare('SELECT title, category FROM services ORDER BY sort, id').all()),
  courses: db.prepare('SELECT title FROM courses ORDER BY sort, id').all(), artists: db.prepare('SELECT name FROM team ORDER BY sort, id').all(),
  error: null, warning: null, ...extra,
});
const slotWarning = (form, s, excludeId) => {
  if (form.kind !== 'appointment' || !form.appt_date || !form.appt_time) return null;
  if (isClosed(form.appt_date, s)) return `Note: ${fmtDate(form.appt_date)} is your weekly holiday.`;
  const slot = slotsFor(form.appt_date, s, excludeId).slots.find((x) => x.t === form.appt_time);
  return slot && slot.full ? `Note: ${fmtTime(form.appt_time)} on ${fmtDate(form.appt_date)} already had the maximum number of appointments.` : null;
};
admin.get('/appointments/new', (req, res) => apptForm(res, { kind: KINDS[req.query.kind] ? req.query.kind : 'appointment', appt_date: isDate(req.query.date) ? req.query.date : todayIST(), location: LOCATIONS[0] }));
admin.post('/appointments/new', (req, res) => {
  const form = readForm(req.body);
  const error = validate(form, res.locals.s, { admin: true });
  if (error) return apptForm(res, form, { error });
  const warn = slotWarning(form, res.locals.s, 0);
  const id = insertAppt.run({ ...form, source: 'phone / walk-in' }).lastInsertRowid;
  flash(req, warn ? 'error' : 'ok', `${KINDS[form.kind]} #${id} created.${warn ? ' ' + warn : ' Now confirm it and assign the artist.'}`);
  res.redirect(`/admin/appointments/${id}`);
});

function messages(a, s) {
  const when = [fmtDate(a.appt_date), fmtTime(a.appt_time)].filter(Boolean).join(' at ');
  const L = (k, v) => (v ? `${k}: ${v}` : null);
  const join = (arr) => arr.filter((x) => x !== null).join('\n');
  const where = a.location === LOCATIONS[1] ? `At your place — ${a.address}` : `${s.business_name}, ${s.address}`;
  return {
    reply: `Hi ${a.name}, thank you for contacting ${s.business_name}! 💐`,
    confirm: join([`Appointment confirmed ✅ — ${s.business_name}`, `Booking #${a.id}`, '',
      L('Service', a.service), L('Date & time', when), L('Artist', a.artist_name), L('People', a.people), L('Price', a.price_quoted), L('Advance received', a.advance),
      L('Where', where), a.location === LOCATIONS[1] ? null : L('Map', s.map_link), '',
      `${a.location === LOCATIONS[1] ? 'Our artist will reach your place on time.' : 'Please arrive 10 minutes early.'} To change your appointment, call or WhatsApp ${s.phone}.`, s.slogan ? `— ${s.slogan} 👑` : null]),
    reminder: join([`Hi ${a.name}, a friendly reminder from ${s.business_name} 🌸`, '',
      L('Service', a.service), L('Date & time', when), L('Where', where), '', 'See you soon! Reply if you need to change the time.']),
    course: join([`Hi ${a.name}, thank you for your interest in the ${a.course || 'academy course'} at ${s.business_name} 🎓`, '',
      L('Fee', a.price_quoted), L('Batch', fmtDate(a.appt_date) && `starts ${fmtDate(a.appt_date)}${a.appt_time ? ' at ' + fmtTime(a.appt_time) : ''}`), '',
      'You will get hands-on practice and a certificate on completion. Reply here or call us to reserve your seat.']),
  };
}

admin.get('/appointments/:id', (req, res, next) => {
  const a = db.prepare(`${apptSql} WHERE a.id=?`).get(req.params.id);
  if (!a) return next();
  const m = messages(a, res.locals.s); const to = waNumber(a.phone);
  const clash = a.kind === 'appointment' && a.appt_date && a.appt_time
    ? db.prepare(`SELECT COUNT(*) c FROM appointments WHERE kind='appointment' AND appt_date=? AND appt_time=? AND status IN ${ACTIVE} AND id!=?`).get(a.appt_date, a.appt_time, a.id).c : 0;
  res.render('admin/appointment', {
    a, STATUSES, KINDS, today: todayIST(), clash, team: db.prepare('SELECT id, name FROM team ORDER BY sort, id').all(),
    wa: { reply: waLink(to, m.reply), confirm: waLink(to, m.confirm), reminder: waLink(to, m.reminder), course: waLink(to, m.course) },
  });
});
admin.post('/appointments/:id', (req, res) => {
  const f = req.body;
  const status = STATUSES.includes(f.status) ? f.status : 'new';
  const tid = Number(f.artist_id) || null;
  const artistId = tid && db.prepare('SELECT 1 FROM team WHERE id=?').get(tid) ? tid : null;
  db.prepare('UPDATE appointments SET status=?, price_quoted=?, advance=?, artist_id=?, notes=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')
    .run(status, clean(f.price_quoted, 60), clean(f.advance, 60), artistId, clean(f.notes, 5000), req.params.id);
  flash(req, 'ok', status === 'confirmed' ? 'Saved. Now send the confirmation to the client on WhatsApp.' : 'Saved.');
  res.redirect(`/admin/appointments/${req.params.id}`);
});
admin.get('/appointments/:id/edit', (req, res, next) => {
  const a = db.prepare('SELECT * FROM appointments WHERE id=?').get(req.params.id);
  if (!a) return next();
  apptForm(res, a, { id: a.id });
});
admin.post('/appointments/:id/edit', (req, res) => {
  const form = readForm(req.body);
  const error = validate(form, res.locals.s, { admin: true });
  if (error) return apptForm(res, form, { error, id: req.params.id });
  const warn = slotWarning(form, res.locals.s, Number(req.params.id));
  db.prepare(`UPDATE appointments SET kind=@kind, name=@name, phone=@phone, email=@email, service=@service, course=@course, appt_date=@appt_date, appt_time=@appt_time,
    artist_pref=@artist_pref, people=@people, location=@location, address=@address, message=@message, updated_at=CURRENT_TIMESTAMP WHERE id=@id`).run({ ...form, id: req.params.id });
  flash(req, warn ? 'error' : 'ok', 'Details updated.' + (warn ? ' ' + warn : ''));
  res.redirect(`/admin/appointments/${req.params.id}`);
});
admin.post('/appointments/:id/delete', (req, res) => {
  db.prepare('DELETE FROM appointments WHERE id=?').run(req.params.id);
  flash(req, 'ok', 'Deleted.');
  res.redirect('/admin/appointments');
});

const SETTINGS_GROUPS = require('./settings-schema');
admin.get('/settings', (req, res) => res.render('admin/settings', { groups: SETTINGS_GROUPS }));
admin.post('/settings', (req, res) => {
  const up = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
  const files = Object.fromEntries((req.files || []).map((f) => [f.fieldname, '/uploads/' + f.filename]));
  db.transaction(() => {
    for (const g of SETTINGS_GROUPS) for (const fld of g.fields) {
      if (files[fld.key]) up.run(fld.key, files[fld.key]);
      else if (req.body[`${fld.key}__clear`]) up.run(fld.key, '');
      else if (req.body[fld.key] !== undefined) up.run(fld.key, String(req.body[fld.key]).slice(0, 10000));
    }
  })();
  flash(req, 'ok', 'Website content saved.');
  res.redirect('/admin/settings');
});

admin.get('/password', (req, res) => res.render('admin/password', { error: null }));
admin.post('/password', (req, res) => {
  const u = db.prepare('SELECT * FROM users WHERE id=?').get(req.session.user.id);
  const { current, next: nw, confirm } = req.body;
  let error = null;
  if (!bcrypt.compareSync(String(current || ''), u.password_hash)) error = 'Current password is incorrect.';
  else if (String(nw || '').length < 8) error = 'New password must be at least 8 characters.';
  else if (nw !== confirm) error = 'New passwords do not match.';
  if (error) return res.render('admin/password', { error });
  db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(bcrypt.hashSync(nw, 10), u.id);
  flash(req, 'ok', 'Password changed.');
  res.redirect('/admin');
});

// generic CRUD
for (const [key, R] of Object.entries(resources)) {
  const optionsFor = () => {
    const o = {};
    for (const f of R.fields) if (f.type === 'select') o[f.name] = (f.options || []).map((x) => ({ value: x, label: x }));
    return o;
  };
  admin.get(`/${key}`, (req, res) => res.render('admin/list', { key, R, rows: db.prepare(R.listSql).all() }));
  admin.get(`/${key}/new`, (req, res) => res.render('admin/form', { key, R, row: { ...R.defaults }, options: optionsFor() }));
  admin.get(`/${key}/:id`, (req, res, next) => {
    const row = db.prepare(`SELECT * FROM ${R.table} WHERE id=?`).get(req.params.id);
    if (!row) return next();
    res.render('admin/form', { key, R, row, options: optionsFor() });
  });
  admin.post(`/${key}{/:id}`, (req, res) => {
    const id = req.params.id ? Number(req.params.id) : null;
    const existing = id ? db.prepare(`SELECT * FROM ${R.table} WHERE id=?`).get(id) : {};
    if (id && !existing) return res.redirect(`/admin/${key}`);
    const byField = {};
    for (const f of req.files || []) (byField[f.fieldname] ||= []).push(f);
    const asArray = (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
    const data = {};
    for (const f of R.fields) {
      const v = req.body[f.name];
      if (f.type === 'checkbox') data[f.name] = v ? 1 : 0;
      else if (f.type === 'number') data[f.name] = Number(v) || 0;
      else if (f.type === 'select') data[f.name] = (f.options || []).includes(v) ? v : (f.options || [''])[0];
      else if (f.type === 'file') {
        const up = byField[f.name] && byField[f.name][0];
        const okType = up && (f.name === 'video' ? /\.(mp4|webm|mov)$/i.test(up.filename) : /\.(jpe?g|png|webp|gif|avif)$/i.test(up.filename));
        if (okType) data[f.name] = '/uploads/' + up.filename;
        else if (req.body[`${f.name}__clear`]) data[f.name] = '';
        else data[f.name] = existing[f.name] ?? '';
      } else if (f.type === 'files') {
        const remove = new Set(asArray(req.body[`${f.name}__remove`]));
        const kept = parseList(existing[f.name]).filter((p) => !remove.has(p));
        data[f.name] = JSON.stringify([...kept, ...(byField[f.name] || []).map((x) => '/uploads/' + x.filename)]);
      } else data[f.name] = String(v ?? '').slice(0, 10000);
    }
    if (R.required) for (const r of R.required) if (!data[r]) {
      flash(req, 'error', `${R.fields.find((x) => x.name === r).label} is required.`);
      return res.redirect(back(req));
    }
    if (key === 'reviews') data.rating = Math.max(1, Math.min(5, data.rating || 5));
    if (R.slugFrom) data.slug = uniqueSlug(R.table, data[R.slugFrom], id);
    const cols = Object.keys(data);
    if (id) db.prepare(`UPDATE ${R.table} SET ${cols.map((c) => `${c}=@${c}`).join(', ')} WHERE id=@__id`).run({ ...data, __id: id });
    else db.prepare(`INSERT INTO ${R.table} (${cols.join(',')}) VALUES (${cols.map((c) => '@' + c).join(',')})`).run(data);
    flash(req, 'ok', `${R.singular} saved.`);
    res.redirect(`/admin/${key}`);
  });
  admin.post(`/${key}/:id/delete`, (req, res) => {
    db.prepare(`DELETE FROM ${R.table} WHERE id=?`).run(req.params.id);
    flash(req, 'ok', `${R.singular} deleted.`);
    res.redirect(`/admin/${key}`);
  });
  admin.post(`/${key}/:id/toggle`, (req, res) => {
    db.prepare(`UPDATE ${R.table} SET active = 1 - active WHERE id=?`).run(req.params.id);
    res.redirect(`/admin/${key}`);
  });
}

app.use('/admin', admin);
app.use((req, res) => res.status(404).render('site/404', { title: 'Page not found' }));
app.use((err, req, res, next) => { console.error(err); res.status(500).send('Something went wrong.'); });

if (!process.env.VERCEL) {
  app.listen(PORT, () => console.log(`VidhuSri Bridal Makeup Studio running on http://localhost:${PORT}  (admin: /admin)`));
}
module.exports = app;
