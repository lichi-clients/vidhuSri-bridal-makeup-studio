# VidhuSri Bridal Makeup Studio — website + admin panel

Bridal makeup and hairstyling studio, Manav Mandir Road, Bhavanipuram, Vijayawada (artist: Yamuna Vulli).
Node 20 · Express 5 · SQLite (better-sqlite3) · EJS templates. No build step.

## Run locally

```bash
npm install
npm start            # http://localhost:3000   admin: http://localhost:3000/admin
```

Default admin login: **admin / vidhusri@123** — change it after the first login (Admin → Change password),
or set `ADMIN_USER` / `ADMIN_PASSWORD` before the first start.
Data lives in `data/vidhusri.db` (set `DATA_DIR` to move it). Uploaded photos and videos go to `public/uploads/`.

## What's included

**Website**
- Home page:
  - Ivory hero with the bride photo in a gold-ringed medallion (echoing the studio logo).
  - Rating (4.9 from 66 Google reviews), "15+ years" and "rental jewellery" highlights.
  - "Book in a minute" bar, service categories and most-booked services.
  - Meet Yamuna, the academy, video reels, gallery, Google reviews, visit us with a map, and a call-to-action banner.
- Services & Prices: 13 services in 5 groups (Bridal & Makeup, Hair & Jada, Jewellery Rental, Mehendi & Draping, Skin & Beauty), each with its own page.
- Academy: Professional Makeup & Hairstyling Course, with an enquiry form.
- Gallery: 18 photos with filters, plus 5 short videos.
- About page.
- Book an Appointment:
  - Live free time slots (2 bookings per slot, 10 AM–8 PM, changeable in the admin).
  - At the studio or at home / venue.
  - Academy enquiries and general questions.
  - Spam trap and rate limit.
- WhatsApp and call buttons everywhere, plus a sticky bottom bar on mobile.
- SEO: page titles and descriptions, BeautySalon structured data, sitemap.xml and robots.txt.

**Admin panel (`/admin`)**
- Dashboard: today, tomorrow, new requests, academy enquiries and the status pipeline.
- Appointments:
  - Filters, search, CSV export and adding phone bookings.
  - Clash warnings when a slot is double-booked.
  - Status, price quoted, advance received, assigned artist and private notes.
  - One-tap WhatsApp messages: reply, confirmation, reminder and course details.
- Edit everything on the site: services and prices, courses, offers and packages, team, gallery, videos, reviews,
  and website content (phone, address, hours, booking times, closed days, hero text and photos, about text, rating, social links, announcement).

## To confirm with the client

1. **Logo.** The real logo (gold ring with bride figure) is only visible partly hidden on the studio wall.
   A placeholder emblem is used. Ask for the original logo file and replace `public/img/logo-badge*.png` and the favicons.
2. **Prices** for every service and the course. All show "Ask for price" now.
3. **Academy:** Instagram has an "Academy" highlight. Is the course real? We need the duration, fee, timings and what it covers.
4. **Opening hours and closed days.** Booking times default to 10 AM–8 PM every day.
5. **Rental jewellery:** what is available (sets, hair jewellery) and the rent price. Any photos of the collection?
6. **Services list:** are facials, threading, waxing, hair extensions and mehendi all offered? (They are taken from Google review tags.)
7. **Reviews:** 5 genuine Google reviews are shown. The review by "Revathi Vulli" was left out because she appears to be family (same surname as the owner) and is the contact who shared the details.
8. **Photos and videos:** permission to show the clients (including children) in the photos and reels.
9. **Phone numbers:** the site uses 95155 25502 (WhatsApp from Instagram). Revathi's number (83092 34299) is not shown. Confirm.
10. The Google Maps listing name ("VidhuSri bridal Makeup Studio") vs Justdial ("Vidhu Sri Professional Makeup Studio"). Keep the names consistent.

## Deploying on Vercel

Set the environment variables `SESSION_SECRET` (a long random string), `ADMIN_PASSWORD` and `NODE_ENV=production`.

**Note:** Vercel's file system is temporary. Appointments, admin edits and uploads are stored in `/tmp` and **will be lost**
when the server restarts. For real use, host it on a VPS or Render/Railway with a persistent disk, or move the
database to a hosted service (e.g. Turso) and uploads to cloud storage.
