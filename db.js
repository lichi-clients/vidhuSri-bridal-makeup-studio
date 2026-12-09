// SQLite database: schema + first-run seed data for VidhuSri Bridal Makeup Studio, Bhavanipuram, Vijayawada.
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');

// Vercel's filesystem is read-only except /tmp (and /tmp is wiped between instances).
const DATA_DIR = process.env.DATA_DIR || (process.env.VERCEL ? '/tmp/vidhusri-data' : path.join(__dirname, 'data'));
fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new Database(path.join(DATA_DIR, 'vidhusri.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, slug TEXT UNIQUE NOT NULL, category TEXT DEFAULT '', icon TEXT DEFAULT 'sparkle',
  summary TEXT DEFAULT '', description TEXT DEFAULT '', points TEXT DEFAULT '', price TEXT DEFAULT '', duration TEXT DEFAULT '',
  image TEXT DEFAULT '', is_featured INTEGER DEFAULT 1, active INTEGER DEFAULT 1, sort INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS courses (
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, slug TEXT UNIQUE NOT NULL, badge TEXT DEFAULT '', duration TEXT DEFAULT '',
  schedule TEXT DEFAULT '', summary TEXT DEFAULT '', description TEXT DEFAULT '', syllabus TEXT DEFAULT '', plan TEXT DEFAULT '',
  best_for TEXT DEFAULT '', fee TEXT DEFAULT '', certificate TEXT DEFAULT '', image TEXT DEFAULT '',
  is_featured INTEGER DEFAULT 1, active INTEGER DEFAULT 1, sort INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS offers (
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, badge TEXT DEFAULT '', price TEXT DEFAULT '', old_price TEXT DEFAULT '',
  details TEXT DEFAULT '', valid_till TEXT DEFAULT '', image TEXT DEFAULT '', active INTEGER DEFAULT 1, sort INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS team (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, role TEXT DEFAULT '', bio TEXT DEFAULT '', specialties TEXT DEFAULT '',
  photo TEXT DEFAULT '', bookable INTEGER DEFAULT 1, active INTEGER DEFAULT 1, sort INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS gallery (
  id INTEGER PRIMARY KEY, image TEXT NOT NULL DEFAULT '', caption TEXT DEFAULT '', category TEXT DEFAULT 'Bridal',
  is_featured INTEGER DEFAULT 1, active INTEGER DEFAULT 1, sort INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS reels (
  id INTEGER PRIMARY KEY, title TEXT DEFAULT '', video TEXT NOT NULL DEFAULT '', poster TEXT DEFAULT '',
  is_featured INTEGER DEFAULT 1, active INTEGER DEFAULT 1, sort INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, rating INTEGER DEFAULT 5, text TEXT NOT NULL, tag TEXT DEFAULT '', active INTEGER DEFAULT 1, sort INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS appointments (
  id INTEGER PRIMARY KEY, kind TEXT DEFAULT 'appointment', source TEXT DEFAULT 'website',
  name TEXT NOT NULL, phone TEXT NOT NULL, email TEXT DEFAULT '',
  service TEXT DEFAULT '', course TEXT DEFAULT '', appt_date TEXT DEFAULT '', appt_time TEXT DEFAULT '',
  artist_pref TEXT DEFAULT '', people TEXT DEFAULT '', location TEXT DEFAULT '', address TEXT DEFAULT '', message TEXT DEFAULT '',
  status TEXT DEFAULT 'new', price_quoted TEXT DEFAULT '', advance TEXT DEFAULT '',
  artist_id INTEGER REFERENCES team(id) ON DELETE SET NULL, notes TEXT DEFAULT '',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS appt_date_idx ON appointments (appt_date, appt_time);
`);

const DEFAULT_SETTINGS = {
  business_name: 'VidhuSri Bridal Makeup Studio',
  tagline: 'Bridal, Party & HD Makeup Artist in Bhavanipuram, Vijayawada',
  slogan: 'Let your inner beauty shine',
  ladies_note: '15+ years in beauty & makeup',
  hero_title: 'Your big day. Your best look.',
  hero_subtitle: 'Bridal, reception and party makeup, HD makeup, bridal hairstyles with flower jada, mehendi, saree draping and rental bridal jewellery — by Yamuna and team, with more than 15 years in beauty and makeup. At our studio in Bhavanipuram or at your venue.',
  hero_image: '/media/photos/bride-yellow-saree.jpg',
  hero_image2: '/media/photos/bride-red-saree.jpg',
  hero_image3: '/media/photos/bridal-jada-orange.jpg',
  about_title: 'Meet Yamuna — 15+ years of making brides shine',
  about_text: 'VidhuSri Bridal Makeup Studio is a bridal makeup and hairstyling studio on Manav Mandir Road, Bhavanipuram, Vijayawada, led by makeup artist Yamuna Vulli. With more than 15 years in beauty and makeup, Yamuna creates bridal, reception, HD and party looks that suit each client’s skin, saree and jewellery — and stay fresh all day.\n\nFrom the muhurtham look and flower jada to the reception gown, half-saree functions and family events, every client gets patient, personal attention, quality products and honest prices. Rental bridal jewellery and hair accessories are available at the studio, so your whole look comes together in one place.',
  phone: '+91 95155 25502',
  phone2: '',
  whatsapp: '919515525502',
  email: '',
  address: 'Manav Mandir Road, opposite Narayana Junior College, Bhavanipuram, V D Puram, Vijayawada, Andhra Pradesh 520012',
  hours: '',
  map_link: 'https://www.google.com/maps/search/?api=1&query=VidhuSri+bridal+Makeup+Studio+Bhavanipuram+Vijayawada',
  map_embed: 'VidhuSri bridal Makeup Studio, Bhavanipuram, Vijayawada',
  google_rating: '4.9',
  google_reviews: '66',
  instagram: 'https://www.instagram.com/vidhusribridalmakeupstudio/',
  facebook: 'https://www.facebook.com/p/Vidhu-Sri-Bridal-Make-up-61594313614148/',
  youtube: '',
  announcement: 'Now booking brides for the wedding season · Rental bridal jewellery available',
  open_time: '10:00',
  close_time: '20:00',
  slot_minutes: '30',
  slot_capacity: '2',
  closed_days: '',
  home_service: '1',
};

function seed() {
  const ins = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) ins.run(k, v);

  if (!db.prepare('SELECT 1 FROM users').get()) {
    db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)')
      .run(process.env.ADMIN_USER || 'admin', bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'vidhusri@123', 10));
  }
  if (db.prepare('SELECT COUNT(*) c FROM services').get().c) return;

  const P = (n) => `/media/photos/${n}.jpg`;
  // Services from the studio's Instagram bio, Google reviews and photos. Prices are left empty until the client confirms them.
  const services = [
    ['Bridal Makeup', 'Bridal & Makeup', 'crown', 'Your wedding-day look — flawless, long-lasting and photo-ready.',
      'Your big day deserves a look that is unmistakably you. Yamuna plans your bridal makeup with you — skin preparation, base, eyes and lips matched to your saree and jewellery — so it stays fresh from the muhurtham to the last photo.',
      'Look consultation before the wedding\nSkin prep and long-wear base\nBridal hairstyle and jewellery setting\nSaree draping included on request', P('bride-pink-silk'), 1],
    ['HD Makeup', 'Bridal & Makeup', 'camera', 'Light, natural, camera-ready makeup for photos and video.',
      'HD makeup gives a smooth, natural finish that looks beautiful in person and on camera — ideal for brides, receptions and pre-wedding shoots where every close-up counts.',
      'Lightweight, natural finish\nPerfect for photos and video\nLong-lasting and sweat-resistant\nFor brides and guests', P('green-saree-studio'), 1],
    ['Reception & Engagement Makeup', 'Bridal & Makeup', 'sparkle', 'Glamorous looks for receptions, engagements and sangeet.',
      'Make an entrance at your reception, engagement or sangeet with a glamorous look and hairstyle to match your gown or lehenga.',
      'Reception and engagement looks\nGown and lehenga styling\nSoft glam or full glam\nHairstyle to match the outfit', P('reception-gown'), 1],
    ['Party & Function Makeup', 'Bridal & Makeup', 'star', 'Haldi, baby shower, birthdays and family functions.',
      'A polished look for every family occasion — haldi, mehendi night, baby shower, house warming, birthdays and parties. Makeup for the bride’s family is available too.',
      'Haldi, mehendi and baby shower\nBirthdays and parties\nMakeup for the bride’s family\nAt the studio or at your venue', P('family-function'), 1],
    ['Half-Saree & Kids’ Function Looks', 'Bridal & Makeup', 'heart', 'Gentle makeup, hairstyles and draping for young girls.',
      'Half-saree (langa voni) ceremonies and kids’ functions call for a soft, age-appropriate look. We take care of light makeup, a pretty braid with flowers and neat draping.',
      'Soft, gentle makeup\nBraids with flowers and accessories\nHalf-saree draping\nPatient with little ones', P('kids-half-saree'), 1],
    ['Bridal Hairstyles & Flower Jada', 'Hair & Jada', 'flower', 'Traditional jada, flower braids, buns and modern styles.',
      'From the traditional South Indian bridal jada with fresh flowers and gold accessories to jasmine buns, side braids and soft curls — we style your hair to complete your bridal look and hold all day.',
      'Bridal flower jada\nJasmine buns and braids\nCurls and modern hairstyles\nAccessory and flower setting', P('bridal-braid-flowers'), 1],
    ['Hair Accessories & Jada Setting', 'Hair & Jada', 'crown', 'Gold-finish jada billalu, choti and bridal hair jewellery.',
      'Complete your bridal braid with jada billalu, choti, papidi billa and other hair jewellery — set neatly and securely by us. Accessories are available on rent at the studio.',
      'Jada billalu and choti\nPapidi billa and hair pins\nAccessories on rent\nSet securely for the whole day', P('jada-gold'), 0],
    ['Hair Extensions', 'Hair & Jada', 'comb', 'Extra length and volume for a fuller bridal braid or bun.',
      'Hair extensions blended with your own hair for a long, full bridal braid or a bigger bun — natural-looking and secure.',
      'Length and volume for braids\nFuller buns\nColour-matched and blended\nSecure for the whole day', '', 0],
    ['Rental Bridal Jewellery', 'Jewellery Rental', 'gift', 'Temple and bridal jewellery sets on rent — no need to buy.',
      'Why buy jewellery you will wear once? Choose from bridal and temple jewellery on rent at the studio — necklaces, haarams, vaddanam, jhumkas and hair accessories — matched to your saree and set as part of your look.',
      'Temple and bridal jewellery sets\nNecklaces, haarams and vaddanam\nJhumkas, maang tikka and hair jewellery\nMatched to your saree and look', P('temple-jewellery'), 1],
    ['Mehendi', 'Mehendi & Draping', 'flower', 'Bridal, Arabic and function mehendi designs.',
      'Rich, dark-staining mehendi for brides, family and guests — from detailed bridal full-hand designs to quick Arabic patterns.',
      'Bridal full-hand and feet\nArabic and simple designs\nMehendi for family and guests\nAt the studio or at your venue', '', 0],
    ['Saree Draping & Pre-pleating', 'Mehendi & Draping', 'saree', 'Perfect drapes for brides and guests — pattu, half-saree and more.',
      'Look elegant without the struggle. We drape your pattu saree, half-saree or dupatta neatly so it stays in place through every ritual and photo.',
      'Pattu and silk saree draping\nHalf-saree and dupatta setting\nPre-pleating on request\nFor brides and guests', P('half-saree-red'), 1],
    ['Facials & Pre-bridal Skin Care', 'Skin & Beauty', 'leaf', 'Glow facials and skin prep before the wedding.',
      'Healthy skin makes makeup look its best. Facials and clean-ups suited to your skin type — as a regular treat or as a pre-bridal plan in the weeks before your wedding.',
      'Glow facials and clean-ups\nTan removal\nPre-bridal skin plans\nSkin-type product advice', '', 0],
    ['Eyebrows, Threading & Waxing', 'Skin & Beauty', 'brow', 'Neat brow shaping, threading and waxing.',
      'Brows that frame your face and smooth skin before your function — precise threading and clean, hygienic waxing.',
      'Eyebrow shaping\nUpper lip and face threading\nArms, legs and full-body waxing\nClean and hygienic', '', 0],
  ];
  const sIns = db.prepare('INSERT INTO services (title, slug, category, icon, summary, description, points, image, is_featured, sort) VALUES (?,?,?,?,?,?,?,?,?,?)');
  services.forEach((s, i) => sIns.run(s[0], slugify(s[0]), s[1], s[2], s[3], s[4], s[5], s[6], s[7], i));

  // The studio's Instagram has an "Academy" highlight. Course details are general until the client confirms them.
  const courses = [
    ['Professional Makeup & Hairstyling Course', 'Enquire now', 'Learn bridal, party and HD makeup with bridal hairstyles from Yamuna.',
      'A practical course for anyone who wants to work as a makeup artist or start their own bridal business. Learn skin preparation, base matching, eye makeup, bridal, HD and party looks, bridal hairstyles with jada and saree draping — with demonstrations, hands-on practice and real product knowledge from an artist with 15+ years of experience.',
      'Skin types and preparation\nProduct knowledge and kit building\nBase, contour and highlight\nEye makeup and lashes\nBridal, HD and party looks\nBridal hairstyles and jada setting\nSaree and half-saree draping\nClient handling and pricing',
      'Learn: step-by-step demonstrations\nPractise: on models with guidance\nPortfolio: photos of your own work\nCertificate: on completion',
      'Beginners, beauty enthusiasts and parlour owners', P('hairstyling-in-progress')],
  ];
  const cIns = db.prepare('INSERT INTO courses (title, slug, badge, summary, description, syllabus, plan, best_for, image, certificate, sort) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
  courses.forEach((c, i) => cIns.run(c[0], slugify(c[0]), c[1], c[2], c[3], c[4], c[5], c[6], c[7], 'Certificate of completion from VidhuSri Makeup Studio & Academy', i));

  db.prepare('INSERT INTO team (name, role, bio, specialties, photo, sort) VALUES (?,?,?,?,?,?)').run(
    'Yamuna Vulli', 'Founder · Bridal makeup artist',
    'Yamuna does every bridal look herself. Clients talk about her patience, her knowledge of every skin and hair type, and how she can style anything they ask for.',
    'Bridal & HD makeup\nBridal hairstyles & flower jada\nReception & party looks\nRental bridal jewellery', P('makeup-in-progress'), 0);

  const gIns = db.prepare('INSERT INTO gallery (image, caption, category, sort) VALUES (?,?,?,?)');
  [
    [P('bride-yellow-saree'), 'Bridal look in a mustard pattu saree', 'Bridal'],
    [P('bride-red-saree'), 'Traditional bridal look', 'Bridal'],
    [P('bridal-jada-orange'), 'Bridal braid with flowers and jada', 'Hair & Jada'],
    [P('reception-couple'), 'Reception look on stage', 'Bridal'],
    [P('green-saree-smile'), 'Pattu saree look at the studio', 'Bridal'],
    [P('bride-pink-silk'), 'Bride getting ready', 'Bridal'],
    [P('jasmine-bun'), 'Jasmine bridal bun', 'Hair & Jada'],
    [P('bridal-braid-flowers'), 'Flower braid for a half-saree function', 'Hair & Jada'],
    [P('jasmine-braid'), 'Jasmine braid', 'Hair & Jada'],
    [P('jada-accessories'), 'Bridal jada with flowers and accessories', 'Hair & Jada'],
    [P('temple-jewellery'), 'Temple jewellery — available on rent', 'Jewellery'],
    [P('reception-gown'), 'Reception gown look', 'Bridal'],
    [P('kids-half-saree'), 'Half-saree looks for sisters', 'Functions'],
    [P('twin-braids'), 'Matching flower braids', 'Functions'],
    [P('half-saree-braid'), 'Half-saree side braid', 'Functions'],
    [P('family-function'), 'Family function looks', 'Functions'],
    [P('bride-gold-saree'), 'Evening bridal look', 'Bridal'],
    [P('hairstyling-in-progress'), 'Hairstyling at the studio', 'Studio'],
  ].forEach((g, i) => gIns.run(g[0], g[1], g[2], i));

  const rIns = db.prepare('INSERT INTO reels (title, video, poster, sort) VALUES (?,?,?,?)');
  [
    ['Bridal flower braid', '/media/reels/flower-braid.mp4', '/media/reels/flower-braid.jpg'],
    ['Pattu saree bridal look', '/media/reels/pattu-look.mp4', '/media/reels/pattu-look.jpg'],
    ['Bridal jada setting', '/media/reels/bridal-jada.mp4', '/media/reels/bridal-jada.jpg'],
    ['Soft curls & party look', '/media/reels/party-curls.mp4', '/media/reels/party-curls.jpg'],
    ['Silk saree look', '/media/reels/silk-saree.mp4', '/media/reels/silk-saree.jpg'],
  ].forEach((r, i) => rIns.run(r[0], r[1], r[2], i));

  // Genuine Google reviews, copied from the screenshots the client provided.
  const rev = db.prepare('INSERT INTO reviews (name, rating, text, tag, sort) VALUES (?,?,?,?,?)');
  [
    ['Vani Savatham', 5, 'Amazing work! The makeup was flawless and suited me perfectly. I felt confident and got so many compliments. Highly recommended!', 'Makeup'],
    ['tejaswini yanamandra', 5, 'Yamuna garu work is very good all services like make up , facial and hairstyle everything is on point', 'Makeup & hair'],
    ['Mahalakshmi Thadepalli', 5, 'Service is too good, have lot of patience. Can style anything asked by client.', 'Bridal'],
    ['Jaya Sri', 5, 'Excellent work and makeup was to good thank you mam', 'Makeup'],
    ['sree kanth', 5, 'Best service with affordable prices 👍', 'Wedding & event'],
  ].forEach((r, i) => rev.run(r[0], r[1], r[2], r[3], i));
}

function slugify(s) {
  return String(s).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim()
    .replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '') || 'item';
}
function uniqueSlug(table, base, excludeId) {
  let slug = slugify(base), n = 1;
  const q = db.prepare(`SELECT id FROM ${table} WHERE slug = ? AND id != ?`);
  while (q.get(slug, excludeId || 0)) slug = `${slugify(base)}-${++n}`;
  return slug;
}
function getSettings() {
  const out = {};
  for (const r of db.prepare('SELECT key, value FROM settings').all()) out[r.key] = r.value;
  return out;
}

seed();
module.exports = { db, getSettings, slugify, uniqueSlug, DEFAULT_SETTINGS };
