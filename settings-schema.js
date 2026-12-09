// Groups of editable settings shown on Admin → Website Content.
module.exports = [
  { title: 'Business details', fields: [
    { key: 'business_name', label: 'Business name' },
    { key: 'tagline', label: 'Tagline', help: 'Shown in the browser tab and Google results.' },
    { key: 'slogan', label: 'Slogan', help: 'The handwritten line, e.g. "Pride of a Princess".' },
    { key: 'ladies_note', label: 'Highlight note', help: 'A short highlight, e.g. "15+ years in beauty & makeup". Shown on the home page and in Visit us. Leave empty to hide.' },
    { key: 'phone', label: 'Phone number' },
    { key: 'phone2', label: 'Second phone (optional)' },
    { key: 'whatsapp', label: 'WhatsApp number', help: 'Country code + number, digits only. e.g. 919515525502' },
    { key: 'email', label: 'Email (optional)' },
    { key: 'address', label: 'Address', type: 'textarea' },
    { key: 'hours', label: 'Opening hours (optional)', type: 'textarea', help: 'One line per row, e.g. "Mon–Sat: 10 AM – 8 PM". Leave empty to hide.' },
    { key: 'map_link', label: 'Google Maps link', help: 'Used for the "Get directions" buttons.' },
    { key: 'map_embed', label: 'Map location for the contact page', help: 'Latitude,longitude (e.g. 16.4931333,80.6746569) or a search text.' },
  ] },
  { title: 'Appointment booking', fields: [
    { key: 'open_time', label: 'First appointment time', help: '24-hour format, e.g. 10:00' },
    { key: 'close_time', label: 'Closing time', help: '24-hour format, e.g. 20:00. The last slot starts before this time.' },
    { key: 'slot_minutes', label: 'Gap between time slots (minutes)', help: 'e.g. 30 or 60' },
    { key: 'slot_capacity', label: 'Appointments per time slot', help: 'How many clients you can take at the same time. A slot shows as "Full" once this many are booked.' },
    { key: 'closed_days', label: 'Weekly holiday (optional)', help: 'e.g. "Tuesday" or "Tuesday, Friday". Customers cannot book on these days.' },
    { key: 'home_service', label: 'Offer makeup at home / venue', help: 'Type 1 to show the "At my home / venue" option on the booking form, or 0 to hide it.' },
  ] },
  { title: 'Home page', fields: [
    { key: 'announcement', label: 'Top announcement bar', help: 'Leave empty to hide.' },
    { key: 'hero_title', label: 'Headline', help: 'Text after the first full stop is shown in gold handwriting style.' },
    { key: 'hero_subtitle', label: 'Text below the headline', type: 'textarea' },
    { key: 'hero_image', label: 'Main photo', type: 'image' },
    { key: 'hero_image2', label: 'Second photo', type: 'image' },
    { key: 'hero_image3', label: 'Third photo', type: 'image' },
  ] },
  { title: 'About section', fields: [
    { key: 'about_title', label: 'Headline' },
    { key: 'about_text', label: 'About text', type: 'textarea', help: 'Blank line = new paragraph.' },
  ] },
  { title: 'Ratings & social links', fields: [
    { key: 'google_rating', label: 'Google rating (optional)', help: 'e.g. 5.0 — leave empty to hide the rating badge.' },
    { key: 'google_reviews', label: 'Number of Google reviews (optional)' },
    { key: 'instagram', label: 'Instagram link' },
    { key: 'facebook', label: 'Facebook link' },
    { key: 'youtube', label: 'YouTube link' },
  ] },
];
