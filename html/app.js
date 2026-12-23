// HEADKNOCKA Phone Lite: the page. One screen at a time, drawn from S (what the server and the game sent).
// Keys: in the hand the game sends {action:'nav', data:'up'|'down'|'left'|'right'|'enter'|'back'|'home'} and the
// typed text, and a controller's other buttons as {action:'pad'} and {action:'scroll'} (pad.luau); over the game (F1)
// the mouse and the real keyboard work as usual.
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const PH = $('#phone');
const VIEW = $('#view'), HOME = $('#home'), LOCK = $('#lock'), SHADE = $('#shade'), TOAST = $('#toast');
const post = (name, body) => fetch(`/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
  .then((r) => r.json()).catch(() => null);
const ask = (op, a) => post('do', { op, a: a || {} });
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// A key's name, and the controller's button for it: the one in use shows (style.css, #phone.pad).
const KEY = (key, button) => `<i class="ky">${key}</i><i class="pd">${button}</i>`;
const arr = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);
// ---------- languages (locales.js) ----------
const L10N = window.LITE_LOCALES || { en: { name: 'English', tag: 'en-US', words: {} } };
let lang = 'en';
const T = (text, v) => {
  let out = (L10N[lang] && L10N[lang].words[text]) || text;
  if (v) out = out.replace(/\{(\w+)\}/g, (m, k) => (v[k] === undefined ? m : String(v[k])));
  return out;
};
const locale = () => (L10N[lang] && L10N[lang].tag) || 'en-US';
// The player's pick (Settings > Language), else the server's (Config.Language), else the PC's own.
function pickLang() {
  const os = (S.me && S.me.os) || {};
  for (const want of [S.prefs.lang, os.lang, ...(navigator.languages || []), navigator.language]) {
    const k = String(want || '').toLowerCase().split(/[-_]/)[0];
    if (k && k !== 'auto' && L10N[k]) return k;
  }
  return 'en';
}
let langTold = null;
function useLang() {
  lang = pickLang();
  document.documentElement.lang = lang;
  if (langTold !== lang) { langTold = lang; post('lang', { lang }); }
}
const money = (n) => { n = Math.round(+n || 0); return (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US'); };
const fmtNum = (d) => { d = String(d || '').replace(/\D/g, ''); if (d.length <= 3) return d; if (d.length <= 6) return `(${d.slice(0, 3)}) ${d.slice(3)}`; return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6, 10)}`; };

// ---------- icons (24 x 24) ----------
const P = {
  call: 'M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z',
  end: 'M12 9c-1.6 0-3.2.3-4.6.7v3.1c0 .4-.2.7-.6.9-1 .5-1.9 1.1-2.7 1.8-.2.2-.4.3-.7.3s-.5-.1-.7-.3L.3 13.1c-.2-.2-.3-.4-.3-.7s.1-.5.3-.7A16.9 16.9 0 0 1 12 7c4.5 0 8.6 1.8 11.7 4.7.2.2.3.4.3.7s-.1.5-.3.7l-2.5 2.5c-.2.2-.4.3-.7.3s-.5-.1-.7-.3c-.8-.7-1.7-1.3-2.7-1.8-.3-.2-.6-.5-.6-.9V9.7C15.2 9.3 13.6 9 12 9z',
  chat: 'M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zM6 9h12v2H6zm8 5H6v-2h8zm4-6H6V6h12z',
  person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-2.7 0-8 1.3-8 4v2h16v-2c0-2.7-5.3-4-8-4z',
  people: 'M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm-8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm0 2c-2.3 0-7 1.2-7 3.5V19h14v-2.5C15 14.2 10.3 13 8 13zm8 0c-.3 0-.6 0-1 .1 1.2.8 2 2 2 3.4V19h6v-2.5c0-2.3-4.7-3.5-7-3.5z',
  wallet: 'M21 18v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1h-9a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2zm-9-2h10V8H12zm4-2.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z',
  house: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
  car: 'M18.9 6c-.2-.6-.8-1-1.4-1h-11c-.7 0-1.2.4-1.4 1L3 12v8c0 .6.4 1 1 1h1c.6 0 1-.4 1-1v-1h12v1c0 .6.4 1 1 1h1c.6 0 1-.4 1-1v-8zM6.5 16a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm11 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM5 11l1.5-4.5h11L19 11z',
  gear: 'M19.4 13a7.8 7.8 0 0 0 0-2l2.1-1.6c.2-.2.2-.4.1-.6l-2-3.5c-.1-.2-.4-.3-.6-.2l-2.5 1a7.3 7.3 0 0 0-1.7-1l-.4-2.6c0-.3-.2-.5-.5-.5h-4c-.3 0-.5.2-.5.4l-.4 2.7a7.3 7.3 0 0 0-1.7 1l-2.5-1c-.2-.1-.5 0-.6.2l-2 3.5c-.1.2-.1.5.1.6L4.6 11a7.8 7.8 0 0 0 0 2l-2.1 1.6c-.2.2-.2.4-.1.6l2 3.5c.1.2.4.3.6.2l2.5-1c.5.4 1.1.7 1.7 1l.4 2.7c0 .2.2.4.5.4h4c.3 0 .5-.2.5-.4l.4-2.7c.6-.3 1.2-.6 1.7-1l2.5 1c.2.1.5 0 .6-.2l2-3.5c.1-.2.1-.4-.1-.6zM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z',
  back: 'M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z',
  add: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z',
  send: 'M2 21 23 12 2 3v7l15 2-15 2z',
  edit: 'M3 17.2V21h3.8L17.8 9.9 14 6.2zM20.7 7a1 1 0 0 0 0-1.4l-2.3-2.3a1 1 0 0 0-1.4 0l-1.8 1.8L19 8.8z',
  del: 'M6 19c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V7H6zM19 4h-3.5l-1-1h-5l-1 1H5v2h14z',
  pin: 'M12 2a7 7 0 0 0-7 7c0 5.3 7 13 7 13s7-7.7 7-13a7 7 0 0 0-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z',
  lock: 'M18 8h-1V6a5 5 0 0 0-10 0v2H6a2 2 0 0 0-2 2v10c0 1.1.9 2 2 2h12a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2zm-6 9a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm3.1-9H8.9V6a3.1 3.1 0 0 1 6.2 0z',
  unlock: 'M12 17a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm6-9h-1V6a5 5 0 0 0-9.9-1l1.9.4A3.1 3.1 0 0 1 15.1 6v2H6a2 2 0 0 0-2 2v10c0 1.1.9 2 2 2h12a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2z',
  key: 'M12.6 10A6 6 0 1 0 7 18a6 6 0 0 0 5.6-4H17v4h4v-4h2v-4zM7 14a2 2 0 1 1 0-4 2 2 0 0 1 0 4z',
  dial: 'M12 19a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM6 1a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm12-8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm-6 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0-6a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm-6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0-6a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.2 14.2L11 13V7h1.5v5.2l4.5 2.7z',
  go: 'M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z',
  backsp: 'M22 3H7c-.7 0-1.2.4-1.6.9L0 12l5.4 8.1c.4.5.9.9 1.6.9h15a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm-3 12.6L17.6 17 14 13.4 10.4 17 9 15.6 12.6 12 9 8.4 10.4 7 14 10.6 17.6 7 19 8.4 15.4 12z',
  callin: 'M20 5.4 18.6 4 7 15.6V9H5v10h10v-2H8.4z',
  callout: 'M9 5v2h6.6L4 18.6 5.4 20 17 8.4V15h2V5z',
  missed: 'M19.6 7.4 12 15 5.4 8.4V13H3.5V5h8v1.9H6.8L12 12.2l6.2-6.2z',
  moon: 'M12 3a9 9 0 1 0 9 9c0-.5 0-1-.1-1.4A5.4 5.4 0 0 1 12 3z',
  bell: 'M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6v-5c0-3.1-1.6-5.6-4.5-6.3V4a1.5 1.5 0 0 0-3 0v.7C7.6 5.4 6 7.9 6 11v5l-2 2v1h16v-1z',
  dnd: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm5 11H7v-2h10z',
  star: 'M12 17.3 18.2 21l-1.6-7 5.4-4.7-7.2-.6L12 2 9.2 8.7l-7.2.6 5.4 4.7-1.6 7z',
  share: 'M18 16c-.8 0-1.4.3-2 .8l-7.1-4.2c.1-.2.1-.4.1-.6s0-.4-.1-.6l7-4.1c.6.5 1.3.8 2.1.8a3 3 0 1 0-3-3l.1.6-7 4.1A3 3 0 0 0 6 9a3 3 0 1 0 2.1 5.2l7.1 4.2-.1.6a3 3 0 1 0 3-3z',
  search: 'M15.5 14h-.8l-.3-.3a6.5 6.5 0 1 0-.7.7l.3.3v.8l5 5 1.5-1.5zm-6 0a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z',
  check: 'M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z',
  info: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-6h2zm0-8h-2V7h2z',
  chev: 'M10 6 8.6 7.4 13.2 12l-4.6 4.6L10 18l6-6z',
  palette: 'M12 3a9 9 0 0 0 0 18c.8 0 1.5-.7 1.5-1.5 0-.4-.2-.7-.4-1-.2-.3-.4-.6-.4-1 0-.8.7-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4.4-4-8-9-8zm-5.5 9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3-4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3 4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z',
  image: 'M21 19V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h14a2 2 0 0 0 2-2zM8.5 13.5l2.5 3 3.5-4.5 4.5 6H5z',
  phoneic: 'M16 1H8a2.5 2.5 0 0 0-2.5 2.5v17A2.5 2.5 0 0 0 8 23h8a2.5 2.5 0 0 0 2.5-2.5v-17A2.5 2.5 0 0 0 16 1zm-4 21a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm4.5-4h-9V4h9z',
  game: 'M21 6H3a2 2 0 0 0-2 2v8c0 1.1.9 2 2 2h18a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2zm-10 7H8v3H6v-3H3v-2h3V8h2v3h3zm4.5 2a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm4-3a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z',
  heart: 'm12 21.4-1.5-1.3C5.4 15.4 2 12.3 2 8.5A5.5 5.5 0 0 1 7.5 3c1.7 0 3.4.8 4.5 2.1A6 6 0 0 1 16.5 3 5.5 5.5 0 0 1 22 8.5c0 3.8-3.4 6.9-8.5 11.5z',
  bag: 'M18 6h-2a4 4 0 0 0-8 0H6a2 2 0 0 0-2 2v12c0 1.1.9 2 2 2h12a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2zm-6-2a2 2 0 0 1 2 2h-4a2 2 0 0 1 2-2z',
  map: 'm20.5 3-.2.1L15 5.1 9 3 3.4 4.9c-.2.1-.4.3-.4.5v15.1c0 .3.2.5.5.5h.2L9 18.9l6 2.1 5.6-1.9c.2-.1.4-.3.4-.5V3.5c0-.3-.2-.5-.5-.5zM15 19l-6-2.1V5l6 2.1z',
  bolt: 'M7 2v11h3v9l7-12h-4l4-8z',
  music: 'M12 3v10.6A4 4 0 1 0 14 17V7h4V3z',
  camera: 'M9 3 7.2 5H4a2 2 0 0 0-2 2v12c0 1.1.9 2 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.2L15 3zm3 15a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-2a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
};
const svg = (k, cls) => `<svg viewBox="0 0 24 24"${cls ? ` class="${cls}"` : ''}><path d="${P[k] || P.star}"/></svg>`;

// ---------- apps ----------
const APPS = {
  phone: { label: 'Phone', a: '#34a853', b: '#1e7e34', g: 'call' },
  messages: { label: 'Messages', a: '#4f8cff', b: '#2a5bd7', g: 'chat' },
  contacts: { label: 'Contacts', a: '#ff8a3d', b: '#e8590c', g: 'person' },
  camera: { label: 'Camera', a: '#5f6368', b: '#202124', g: 'camera' },
  photos: { label: 'Photos', a: '#f4b400', b: '#db4437', g: 'image' },
  wallet: { label: 'Wallet', a: '#26a69a', b: '#00796b', g: 'wallet', money: true },
  props: { label: 'Properties', a: '#ff7aa2', b: '#d6336c', g: 'house', housing: true },
  garage: { label: 'Garage', a: '#7c8db5', b: '#3b4a6b', g: 'car', housing: true },
  settings: { label: 'Settings', a: '#8e9aaf', b: '#5c677d', g: 'gear' },
};
const DOCK = ['phone', 'messages', 'contacts', 'settings'];
const WALLS = {
  dusk: 'radial-gradient(120% 60% at 80% 10%, #f08a4b 0, transparent 60%), radial-gradient(90% 50% at 10% 90%, #3b2a8f 0, transparent 70%), linear-gradient(170deg, #4a2c8f, #a43a7a 60%, #e86f54)',
  ocean: 'radial-gradient(100% 55% at 20% 15%, #5fd3c6 0, transparent 60%), linear-gradient(175deg, #0b3d6b, #1186a8 60%, #48c2c0)',
  forest: 'radial-gradient(110% 55% at 85% 20%, #c4d68a 0, transparent 55%), linear-gradient(170deg, #0f3b2e, #2f7a4f 65%, #8bb56a)',
  graphite: 'radial-gradient(90% 50% at 70% 20%, #5b636d 0, transparent 60%), linear-gradient(175deg, #16191d, #2c3137 60%, #4b525a)',
  berry: 'radial-gradient(100% 55% at 15% 20%, #e0567a 0, transparent 55%), linear-gradient(170deg, #2b0f3a, #7b1e5a 60%, #c2405f)',
  sand: 'radial-gradient(100% 55% at 80% 15%, #f3d6a8 0, transparent 60%), linear-gradient(175deg, #c79a6d, #8a5a3d 60%, #3e2a25)',
};
const ACCENTS = ['#3d7bfd', '#1a9e8f', '#7c4dff', '#e8590c', '#d6336c', '#2f9e44'];

// ---------- state ----------
const PREFS = () => ({ lang: 'auto', dark: true, accent: null, wall: 'dusk', wallUrl: '', dnd: false, lock: false, lockWall: 'home', lockUrl: '', clock: 'big' });
const S = {
  me: null, layer: 'home', stack: [], tab: 'keypad', ptab: 'mine',
  house: { state: null, cars: null }, thread: { digits: null, list: null },
  call: false, callStarted: 0, notes: [], draft: {}, dial: '', hist: null, pay: null,
  ext: {}, extApps: {}, web: {}, prefs: PREFS(),
  pics: {}, photos: null, thumbs: {}, camOk: null,
  open: false, inhand: false, locked: false,
};
const tz = () => (S.me && S.me.os && S.me.os.tz) || undefined;
const h24 = () => !!(S.me && S.me.os && S.me.os.h24);
function timeStr(d = new Date()) {
  try { return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: !h24(), timeZone: tz() }).format(d).replace(/\s?[AP]M$/, ''); }
  catch (e) { return d.toTimeString().slice(0, 5); }
}
function dateStr(d = new Date(), opts = { weekday: 'long', month: 'long', day: 'numeric' }) {
  try { return new Intl.DateTimeFormat(locale(), Object.assign({ timeZone: tz() }, opts)).format(d); } catch (e) { return d.toDateString(); }
}
function when(at) {
  if (!at) return '';
  const d = new Date(at * 1000), now = new Date();
  const day = (x) => dateStr(x, { year: 'numeric', month: 'numeric', day: 'numeric' });
  if (day(d) === day(now)) {
    try { return new Intl.DateTimeFormat(locale(), { hour: 'numeric', minute: '2-digit', hour12: !h24(), timeZone: tz() }).format(d); } catch (e) { return ''; }
  }
  const y = new Date(now.getTime() - 86400000);
  if (day(d) === day(y)) return T('Yesterday');
  return dateStr(d, { month: 'short', day: 'numeric' });
}
const hue = (s) => { let h = 0; for (const c of String(s || '')) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
function contactName(digits) {
  const c = arr(S.me && S.me.contacts).find((x) => x.digits === digits);
  return c ? c.name : null;
}
const who = (digits) => contactName(digits) || fmtNum(digits);
function avatar(name, digits, big) {
  const init = name && /\p{L}/u.test(name) ? [...name.trim()][0].toUpperCase() : '';
  return `<span class="av${big ? ' lg' : ''}" style="--h:${hue(digits || name)}">${init ? esc(init) : svg('person')}</span>`;
}
const appOn = (id) => {
  const a = APPS[id];
  if (!a) return !!S.extApps[id];
  const os = (S.me && S.me.os) || {};
  if (arr(os.off).includes(id)) return false;
  if (a.money && os.money === false) return false;
  if (a.housing && !os.housing) return false;
  return true;
};
function icon(id, badge) {
  const a = APPS[id] || S.extApps[id];
  if (!a) return '';
  const inner = a.icon ? `<img src="${esc(a.icon)}" alt="">` : svg(a.g);
  return `<span class="ico" style="--a:${a.a};--b:${a.b}">${inner}${badge ? `<i>${badge > 99 ? '99+' : badge}</i>` : ''}</span>`;
}
function badgeOf(id) {
  if (!S.me) return 0;
  if (id === 'messages') return +S.me.unread || 0;
  if (id === 'phone') return S.missedSeen === undefined ? 0 : arr(S.me.recents).filter((r) => r.kind === 'missed' && r.at > S.missedSeen).length;
  return 0;
}

// ---------- look ----------
// A picture from a link: the server fetches it (the page is offline) and it comes back as data.
function pic(url) {
  if (!url) return null;
  const have = S.pics[url];
  if (have === undefined) { S.pics[url] = 'wait'; ask('pic', { url }); return null; }
  return have === 'wait' || have === 'fail' ? null : have;
}
function wallCss(key, url) {
  if (key === 'custom') {
    const d = pic(url);
    if (d) return `linear-gradient(rgba(0,0,0,.12), rgba(0,0,0,.28)), url('${d}') center / cover no-repeat`;
    return WALLS.graphite;
  }
  return WALLS[key] || WALLS.dusk;
}
function applyLook() {
  const p = S.prefs;
  PH.classList.toggle('dark', p.dark !== false);
  PH.style.setProperty('--p', p.accent || (S.me && S.me.os && S.me.os.accent) || '#3d7bfd');
  const lockKey = p.lockWall && p.lockWall !== 'home' ? p.lockWall : null;
  const bg = S.layer === 'lock' && lockKey ? wallCss(lockKey, p.lockUrl) : wallCss(p.wall, p.wallUrl);
  const w = $('#wall');
  if (w.dataset.bg !== bg) { w.style.background = bg; w.dataset.bg = bg; }
  const r = route();
  PH.classList.toggle('onwall', !SHADE.classList.contains('on') && (S.layer !== 'app' || (r && r.v === 'call')));
}
function savePrefs() { ask('prefs', S.prefs); applyLook(); }

// ---------- layers and routes ----------
function layer(name) {
  S.layer = name;
  for (const [n, el] of [['lock', LOCK], ['home', HOME], ['app', VIEW]]) el.classList.toggle('on', n === name);
  applyLook();
  if (name === 'home') renderHome();
  if (name === 'lock') renderLock();
}
const route = () => S.stack[S.stack.length - 1] || null;
function go(v, arg) {
  leaveWeb();
  S.stack.push({ v, arg });
  onEnter(v, arg);
  layer('app');
  render(true);
}
function replace(v, arg) {
  leaveWeb();
  S.stack[S.stack.length - 1] = { v, arg };
  onEnter(v, arg);
  render(true);
}
function back() {
  if (KB.on) return kbClose(true);
  if (SHADE.classList.contains('on')) return shade(false);
  if (S.typing) return typingOff();
  const r = route();
  if (r && r.v === 'ext') {
    const e = S.ext[r.arg];
    if (e && e.stack.length > 1) { e.stack.pop(); return render(true); }
    post('extapp', { id: r.arg, ev: 'closed' });
  }
  if (r && r.v === 'call' && S.call) return; // the call screen stays while there's a call
  leaveWeb();
  S.stack.pop();
  if (!S.stack.length) return goHome();
  render(true);
}
function goHome() {
  leaveWeb();
  typingOff();
  const r = route();
  if (r && r.v === 'ext') post('extapp', { id: r.arg, ev: 'closed' });
  S.stack = S.call ? [{ v: 'call' }] : [];
  if (S.stack.length) { layer('app'); return render(true); }
  layer('home');
  focusFirst();
}
function onEnter(v, arg) {
  S.draft = {};
  if (v === 'chat') { S.thread = { digits: arg, list: null }; ask('thread', { digits: arg }); }
  if (v === 'props') post('house', { what: 'open' });
  if (v === 'garage') { S.house.cars = null; post('house', { what: 'cars' }); }
  if (v === 'wallet') { S.hist = null; ask('history'); }
  if (v === 'phone' && S.tab === 'recents') seenMissed();
  if (v === 'camera') { camArm(true); post('camera', { check: true }).then((r) => { S.camOk = !!(r && r.ok); const rr = route(); if (rr && rr.v === 'camera') render(true); }); }
  if (v === 'photos') ask('photos');
  if (v === 'ext') { if (!S.ext[arg] || !S.ext[arg].stack.length) S.ext[arg] = { stack: [] }; post('extapp', { id: arg, ev: 'open' }); }
  if (v === 'web') setTimeout(() => enterWeb(arg), 0);
}
function seenMissed() {
  S.missedSeen = Math.max(0, ...arr(S.me && S.me.recents).map((r) => +r.at || 0));
}
function openApp(id) {
  if (!appOn(id)) return;
  if (S.extApps[id]) return go(S.extApps[id].web ? 'web' : 'ext', id);
  go(id === 'props' ? 'props' : id);
}

// ---------- drawing ----------
const top = (title, opts = {}) => `<div class="top${opts.big ? ' big' : ''}">${opts.noBack ? '' : `<button class="ib" data-back aria-label="${T('Back')}">${svg('back')}</button>`}<h1>${esc(title)}</h1>${opts.right || ''}</div>`;
const loading = () => `<div class="empty">${T('Loading…')}</div>`;
const V = {};

let camArmed = false;
function camArm(on) {
  if (on === camArmed) return;
  camArmed = on;
  post('camera', on ? {} : { off: true });
}
function render(fresh) {
  const r = route();
  if (camArmed && (!r || r.v !== 'camera' || S.layer !== 'app')) camArm(false);
  if (S.layer !== 'app' || !r) return;
  const keep = fresh ? -1 : where();
  const typingId = S.typing && S.typing.id;
  const ae = document.activeElement;
  const nativeId = !S.inhand && ae && ae.tagName === 'INPUT' && VIEW.contains(ae) ? ae.id : null;
  const fn = V[r.v];
  VIEW.innerHTML = fn ? fn(r.arg) : `${top('')}<div class="body"><div class="empty">${T('Not here.')}</div></div>`;
  const chat = $('.chat', VIEW);
  if (chat) chat.scrollTop = chat.scrollHeight;
  if (typingId) {
    const el = document.getElementById(typingId);
    if (el) { S.typing = el; el.classList.add('typing'); if (KB.on) return kbShow(); mark(el); if (!S.inhand) el.focus(); return; }
    typingOff();
  }
  if (nativeId) {
    const el = document.getElementById(nativeId);
    if (el) { el.focus(); const n = el.value.length; try { el.setSelectionRange(n, n); } catch (e) { /* */ } mark(el); return; }
  }
  if (keep >= 0) restore(keep); else focusFirst();
}

function renderHome() {
  const now = new Date();
  const grid = [...Object.keys(APPS).filter((id) => !DOCK.includes(id)), ...Object.keys(S.extApps)].filter(appOn);
  const app = (id) => `<button class="app" data-app="${esc(id)}">${icon(id, badgeOf(id))}<span>${esc(APPS[id] ? T(APPS[id].label) : S.extApps[id].label)}</span></button>`;
  HOME.innerHTML = `<div class="glance"><b>${esc(dateStr(now))}</b><span>${esc((S.me && S.me.number) || '')}</span></div>
    <div class="grid">${grid.map(app).join('')}</div>
    <div class="dock"><div class="search" aria-hidden="true">${svg('search')}<b>${esc((S.me && S.me.os && S.me.os.brand) || 'HEADKNOCKA Lite')}</b></div>
    <div class="drow">${DOCK.filter(appOn).map(app).join('')}</div></div>`;
}
function noteHtml(n) {
  const a = APPS[n.app] || S.extApps[n.app] || APPS[String(n.app || '').replace(/^x_/, '')] || S.extApps[String(n.app || '').replace(/^x_/, '')];
  const ic = a ? icon(APPS[n.app] ? n.app : S.extApps[n.app] ? n.app : String(n.app).replace(/^x_/, '')) : `<span class="ico" style="--a:#5f6368;--b:#3c4043">${svg('bell')}</span>`;
  return `<button class="note" data-note="${esc(n.id)}">${ic}<span class="mid"><b>${esc(n.title)}</b><span>${esc(n.text)}</span></span></button>`;
}
const clockInner = (t) => (S.prefs.clock === 'stack' ? `${esc(t.split(':')[0].padStart(2, '0'))}<br>${esc(t.split(':')[1] || '')}` : esc(t));
function renderLock() {
  const now = new Date();
  const t = timeStr(now);
  const style = S.prefs.clock || 'big';
  const clock = `<div class="ltime ${style}">${clockInner(t)}</div>`;
  LOCK.innerHTML = `${clock}<div class="ldate">${esc(dateStr(now))}</div>
    <div class="lnotes">${S.notes.slice(0, 3).map(noteHtml).join('')}</div>
    <button class="unlock" data-unlock>${svg('unlock')}<span>${T('Press {key} to unlock', { key: KEY('Enter', 'A') })}</span></button>`;
}
function shade(on) {
  SHADE.classList.toggle('on', on);
  if (on) {
    const p = S.prefs;
    SHADE.innerHTML = `<div class="qs"><button class="${p.dark !== false ? 'on' : ''}" data-qs="dark">${svg('moon')}${T('Dark theme')}</button><button class="${p.dnd ? 'on' : ''}" data-qs="dnd">${svg('dnd')}${T('Do not disturb')}</button></div>
      <div class="notes">${S.notes.length ? S.notes.map(noteHtml).join('') : `<div class="empty">${svg('bell')}${T('No notifications')}</div>`}</div>
      ${S.notes.length ? `<button class="btn tonal" data-qs="clear">${T('Clear all')}</button>` : ''}`;
    focusFirst();
  } else if (S.layer === 'home') focusFirst();
  applyLook();
}
function tick() {
  $('#clock').textContent = timeStr();
  if (S.layer === 'lock') { const t = $('.ltime', LOCK); if (t) t.innerHTML = clockInner(timeStr()); }
  const live = $('#callTime');
  if (live && S.call && S.call.state === 'live') live.textContent = dur(Math.floor(Date.now() / 1000 - S.callStarted));
  $('#barNotes').innerHTML = S.notes.slice(0, 3).map((n) => svg((APPS[n.app] && APPS[n.app].g) || 'bell')).join('');
}
setInterval(tick, 1000);
const dur = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

// ---------- notifications ----------
let noteSeq = 0, toastTimer = null;
function notify(app, title, text) {
  const n = { id: ++noteSeq, app, title: String(title || '').slice(0, 60), text: String(text || '').slice(0, 160), at: Date.now() };
  S.notes.unshift(n);
  S.notes.length = Math.min(S.notes.length, 30);
  tick();
  if (S.layer === 'lock') renderLock();
  if (S.prefs.dnd) return;
  TOAST.innerHTML = noteHtml(n);
  TOAST.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => TOAST.classList.remove('on'), 3500);
}
function openNote(id) {
  const n = S.notes.find((x) => String(x.id) === String(id));
  S.notes = S.notes.filter((x) => x !== n);
  shade(false);
  if (!n) return;
  if (n.digits) return go('chat', n.digits);
  const id2 = String(n.app || '').replace(/^x_/, '');
  if (APPS[n.app] || S.extApps[id2]) openApp(APPS[n.app] ? n.app : id2);
}

// ---------- the screens ----------
// Phone
V.phone = () => {
  const tabs = [['keypad', T('Keypad'), 'dial'], ['recents', T('Recents'), 'clock'], ['contacts', T('Contacts'), 'people']];
  let body = '';
  if (S.tab === 'keypad') {
    const keys = [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['', ''], ['0', '+'], ['', '']];
    const shown = S.dial ? fmtNum(S.dial) : '';
    const named = S.dial.length === 10 ? contactName(S.dial) : null;
    body = `<div class="dialed${shown ? '' : ' none'}">${shown ? esc(shown) : T('Enter a number')}</div>
      <div class="amtto" style="min-height:24px">${named ? esc(named) : ''}</div>
      <div class="keys">${keys.map(([k, l], i) => k ? `<button class="key" data-dial="${k}">${k}<small>${l || '&nbsp;'}</small></button>` : i === 11 ? `<button class="key" data-dial="del" aria-label="${T('Delete')}" style="background:none">${svg('backsp')}</button>` : '<span></span>').join('')}</div>
      <div class="callrow"><button class="round" data-call-dial aria-label="${T('Call')}" ${S.dial.length >= 7 ? '' : 'disabled'}>${svg('call')}</button></div>`;
  } else if (S.tab === 'recents') {
    const list = arr(S.me && S.me.recents);
    body = list.length ? `<div class="list">${list.map((r) => `<button class="row" data-call="${esc(r.digits)}">${avatar(r.name, r.digits)}<span class="mid"><b style="${r.kind === 'missed' ? 'color:var(--bad)' : ''}">${esc(r.name || r.number)}</b><span>${svg(r.kind === 'missed' ? 'missed' : r.kind === 'in' ? 'callin' : 'callout')} ${T(r.kind === 'missed' ? 'Missed' : r.kind === 'in' ? 'Incoming' : 'Outgoing')}${r.secs ? ' · ' + dur(r.secs) : ''}</span></span><span class="end">${esc(when(r.at))}</span></button>`).join('')}</div>`
      : `<div class="empty">${svg('clock')}${T('No recent calls')}</div>`;
  } else {
    body = contactList('call');
  }
  return `${top(S.tab === 'keypad' ? '' : tabs.find((t) => t[0] === S.tab)[1], { noBack: false })}<div class="body">${body}</div>
    <div class="tabs">${tabs.map(([k, l, g]) => `<button class="${S.tab === k ? 'on' : ''}" data-tab="${k}"><span class="c">${svg(g)}</span>${l}</button>`).join('')}</div>`;
};
V.call = () => {
  const c = S.call;
  if (!c) return `${top('')}<div class="body"><div class="empty">${T('Call ended')}</div></div>`;
  const name = who(c.digits);
  const st = c.state === 'ringing' ? T('Incoming call') : c.state === 'calling' ? T('Calling…') : '';
  return `<div class="callpg">${avatar(contactName(c.digits), c.digits, true)}<div class="who">${esc(name)}</div>
    <div class="st">${c.state === 'live' ? `<span id="callTime">${dur(Math.floor(Date.now() / 1000 - S.callStarted))}</span>` : esc(st)}</div>
    ${contactName(c.digits) ? `<div class="st">${esc(fmtNum(c.digits))}</div>` : ''}
    <div class="callrow">${c.state === 'ringing' ? `<button class="round red" data-hangup aria-label="${T('Decline')}">${svg('end')}</button><button class="round" data-answer aria-label="${T('Answer')}">${svg('call')}</button>` : `<button class="round red" data-hangup aria-label="${T('End call')}">${svg('end')}</button>`}</div>
    <div class="hint">${T(c.state === 'ringing' ? 'Answer or decline · or /hangup' : 'End the call · or /hangup')}</div></div>`;
};

// Contacts
function contactList(action) {
  const q = (S.draft.q || '').toLowerCase();
  const list = arr(S.me && S.me.contacts).filter((c) => !q || c.name.toLowerCase().includes(q) || c.digits.includes(q.replace(/\D/g, '') || '\u0000'));
  let letter = '';
  const rows = list.map((c) => {
    const L = ([...c.name][0] || '#').toUpperCase();
    const head = L !== letter ? `<div class="sub">${esc((letter = L))}</div>` : '';
    return `${head}<button class="row" ${action === 'call' ? `data-call="${esc(c.digits)}"` : action === 'pick' ? `data-pick="${esc(c.digits)}"` : action === 'text' ? `data-chat="${esc(c.digits)}"` : `data-go="contact" data-arg="${esc(c.digits)}"`}>${avatar(c.name, c.digits)}<span class="mid"><b>${esc(c.name)}</b><span>${esc(c.number)}</span></span></button>`;
  }).join('');
  return `<input class="fld" id="fQ" data-d="q" data-live placeholder="${T('Search contacts')}" value="${esc(S.draft.q || '')}" maxlength="30">
    ${rows || `<div class="empty">${svg('people')}${T(q ? 'No one by that name' : 'No contacts yet')}</div>`}`;
}
V.contacts = () => `${top(T('Contacts'), { right: `<button class="ib" data-go="editc" data-arg="" aria-label="${T('New contact')}">${svg('add')}</button>` })}<div class="body">
  <button class="row" data-go="mycard" style="border-radius:24px;margin-bottom:6px">${avatar(S.me && S.me.name, S.me && S.me.digits)}<span class="mid"><b>${esc((S.me && S.me.name) || T('Me'))}</b><span>${T('My number')} · ${esc((S.me && S.me.number) || '')}</span></span>${svg('chev', 'lead')}</button>
  ${contactList('open')}</div>`;
V.mycard = () => `${top('')}<div class="body"><div class="hero">${avatar(S.me && S.me.name, S.me && S.me.digits, true)}<b>${esc((S.me && S.me.name) || '')}</b><span>${esc((S.me && S.me.number) || '')}</span></div>
  <button class="btn" data-share>${svg('share')} ${T('Share my number')}</button><div class="foot">${T('Gives your number to the closest person within a few steps.')}</div></div>`;
V.contact = (digits) => {
  const name = contactName(digits);
  if (!name) return `${top('')}<div class="body"><div class="empty">${T('That contact is gone.')}</div></div>`;
  const pay = appOn('wallet') ? `<button class="act" data-paystart="${esc(digits)}"><span class="c">${svg('wallet')}</span>${T('Pay')}</button>` : '';
  return `${top('', { right: `<button class="ib" data-go="editc" data-arg="${esc(digits)}" aria-label="${T('Edit')}">${svg('edit')}</button>` })}<div class="body">
    <div class="hero">${avatar(name, digits, true)}<b>${esc(name)}</b><span>${esc(fmtNum(digits))}</span></div>
    <div class="acts"><button class="act" data-call="${esc(digits)}"><span class="c">${svg('call')}</span>${T('Call')}</button><button class="act" data-chat="${esc(digits)}"><span class="c">${svg('chat')}</span>${T('Text')}</button>${pay}</div>
    <div class="list"><button class="row danger" data-delc="${esc(digits)}">${T(S.draft.sure === digits ? 'Press again to delete' : 'Delete contact')}</button></div></div>`;
};
V.editc = (digits) => {
  if (S.draft.name === undefined) { S.draft.name = digits ? contactName(digits) || '' : ''; S.draft.num = digits ? fmtNum(digits) : (S.draft.num || ''); }
  return `${top(T(digits ? 'Edit contact' : 'New contact'))}<div class="body">
    <div class="lbl">${T('Name')}</div><input class="fld" id="fName" data-d="name" data-enter="next" maxlength="32" value="${esc(S.draft.name)}" placeholder="${T('Name')}">
    <div class="lbl">${T('Phone number')}</div><input class="fld" id="fNum" inputmode="numeric" data-d="num" data-enter="saveContact" maxlength="20" value="${esc(S.draft.num)}" placeholder="(305) 555-0123">
    <button class="btn" data-do="saveContact">${svg('check')} ${T('Save')}</button></div>`;
};

// Messages
// The server keeps "You: ..." for the last text you sent.
const lastText = (t) => String(t || '').replace(/^You: /, T('You: '));
V.messages = () => {
  const list = arr(S.me && S.me.chats);
  return `${top(T('Messages'), { big: true, noBack: false })}<div class="body">${list.length ? `<div class="list">${list.map((c) => `<button class="row${c.unread > 0 ? ' unread' : ''}" data-chat="${esc(c.digits)}">${avatar(c.name, c.digits)}<span class="mid"><b>${esc(c.name || c.number)}</b><span>${esc(lastText(c.last))}</span></span><span class="end">${esc(when(c.at))}${c.unread > 0 ? `<span class="dot">${c.unread}</span>` : ''}</span></button>`).join('')}</div>`
    : `<div class="empty">${svg('chat')}${T('No conversations yet')}</div>`}</div>
    <button class="fab" data-go="newchat">${svg('chat')}${T('Start chat')}</button>`;
};
V.newchat = () => `${top(T('New conversation'))}<div class="body">
  <div class="lbl">${T('To')}</div><input class="fld" id="fTo" inputmode="numeric" data-d="to" data-enter="startChat" maxlength="20" value="${esc(S.draft.to || '')}" placeholder="${T('Type a number')}">
  <button class="btn tonal" data-do="startChat">${T('Start')}</button>${arr(S.me && S.me.contacts).length ? `<div class="sub">${T('Contacts')}</div>${contactList('text')}` : ''}</div>`;
V.chat = (digits) => {
  const name = contactName(digits);
  const list = S.thread.digits === digits ? S.thread.list : null;
  let lastDay = '', rows = '';
  for (const m of arr(list)) {
    const day = dateStr(new Date(m.at * 1000), { weekday: 'short', month: 'short', day: 'numeric' });
    if (day !== lastDay) { rows += `<div class="day">${esc(day)}</div>`; lastDay = day; }
    rows += `<div class="bub ${m.mine ? 'me' : 'them'}">${esc(m.body)}</div>`;
  }
  const right = `<button class="ib" data-call="${esc(digits)}" aria-label="${T('Call')}">${svg('call')}</button>${name ? '' : `<button class="ib" data-go="editc" data-arg="" data-num="${esc(digits)}" aria-label="${T('Add contact')}">${svg('add')}</button>`}`;
  return `${top(name || fmtNum(digits), { right })}<div class="chat">${list === null ? loading() : rows || `<div class="empty">${T('Say hi.')}</div>`}</div>
    <div class="compose"><input class="fld" id="fMsg" data-d="msg" data-enter="sendMsg" data-stay maxlength="300" value="${esc(S.draft.msg || '')}" placeholder="${T('Text message')}"><button class="ib" data-do="sendMsg" aria-label="${T('Send')}">${svg('send')}</button></div>`;
};

// Wallet
V.wallet = () => {
  const m = S.me || {};
  const h = S.hist;
  const rows = h === null ? loading() : arr(h).length ? `<div class="list">${arr(h).map((t) => `<div class="row"><span class="mid"><b>${esc(t.reason || T('Payment'))}</b><span>${esc(when(t.at))}</span></span><span class="end"><b class="${t.delta >= 0 ? 'plus' : ''}" style="font-size:19px">${t.delta >= 0 ? '+' : ''}${money(t.delta)}</b></span></div>`).join('')}</div>` : `<div class="empty">${T('No payments yet')}</div>`;
  return `${top(T('Wallet'))}<div class="body"><div class="card"><span>${esc((m.os && m.os.bankName && T(m.os.bankName)) || T('Bank'))}</span><b>${m.bank == null ? '—' : money(m.bank)}</b><small>${T('Cash')} ${m.cash == null ? '—' : money(m.cash)}</small></div>
    <button class="btn" data-go="paypick">${svg('send')} ${T('Send money')}</button><div class="sub">${T('Recent activity')}</div>${rows}</div>`;
};
V.paypick = () => `${top(T('Send to'))}<div class="body"><div class="lbl">${T('Phone number')}</div><input class="fld" id="fPayTo" inputmode="numeric" data-d="payto" data-enter="payTo" maxlength="20" value="${esc(S.draft.payto || '')}" placeholder="${T('Type a number')}">
  <button class="btn tonal" data-do="payTo">${T('Next')}</button>${arr(S.me && S.me.contacts).length ? `<div class="sub">${T('Contacts')}</div>${contactList('pick')}` : ''}</div>`;
V.payok = () => {
  const p = S.pay || { amt: '' };
  const amt = +p.amt || 0;
  return `${top(T('Review'))}<div class="body"><div class="amt">${money(amt)}</div><div class="amtto">${T('to {name} · from your bank', { name: esc(who(p.digits)) })}</div>
    <button class="btn" data-do="paySend" ${p.sending ? 'disabled' : ''}>${p.sending ? T('Sending…') : T('Send {amount}', { amount: money(amt) })}</button><button class="btn text" data-back>${T('Change')}</button></div>`;
};
V.pay = () => {
  const p = S.pay || { amt: '' };
  const amt = +p.amt || 0;
  const k = (d) => `<button class="key" data-amt="${d}">${d}</button>`;
  return `${top(T('Amount'))}<div class="body"><div class="amt">${money(amt)}</div><div class="amtto">${T('to {name} · bank {amount}', { name: esc(who(p.digits)), amount: S.me && S.me.bank != null ? money(S.me.bank) : '—' })}</div>
    <div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(k).join('')}<button class="key" data-amt="00">00</button>${k(0)}<button class="key" data-amt="del" style="background:none" aria-label="${T('Delete')}">${svg('backsp')}</button></div>
    <button class="btn" data-do="payReview" ${amt >= 1 ? '' : 'disabled'}>${T('Review')}</button></div>`;
};

// Properties and Garage (HEADKNOCKA-HOUSING)
const house = (what, arg, close) => post('house', { what, arg, close: !!close });
V.props = () => {
  const st = S.house.state;
  const seg = `<div class="seg">${[['mine', T('My places')], ['sale', T('For sale')], ['rent', T('For rent')]].map(([k, l]) => `<button class="${S.ptab === k ? 'on' : ''}" data-ptab="${k}">${l}</button>`).join('')}</div>`;
  if (!st) return `${top(T('Properties'))}<div class="body">${seg}${loading()}</div>`;
  const list = arr(st[S.ptab]).map((p) => {
    const pill = p.mine ? (p.mode === 'rent' ? `<span class="pill warn">${T('Renting')}</span>` : `<span class="pill ok">${T('Owned')}</span>`) : p.key ? `<span class="pill p">${T('Key')}</span>` : '';
    const price = S.ptab === 'rent' ? T('{amount}/wk', { amount: money(p.rent) }) : S.ptab === 'sale' ? money(p.price) : '';
    return `<button class="row" data-go="prop" data-arg="${esc(p.id)}"><span class="ico" style="--a:#ff7aa2;--b:#d6336c;width:54px;height:54px">${svg('house')}</span><span class="mid"><b>${esc(p.name)}</b><span>${esc([p.area, p.kind].filter(Boolean).join(' · '))}</span></span><span class="end">${price ? `<b style="color:var(--fg);font-size:18px">${price}</b>` : pill}</span></button>`;
  }).join('');
  const empty = T({ mine: 'You have no places yet.<br>Look under For sale or For rent.', sale: 'Nothing for sale right now.', rent: 'Nothing for rent right now.' }[S.ptab]);
  return `${top(T('Properties'))}<div class="body">${seg}${list ? `<div class="list">${list}</div>` : `<div class="empty">${svg('house')}${empty}</div>`}</div>`;
};
function findProp(id) { const st = S.house.state || {}; for (const k of ['mine', 'sale', 'rent']) { const p = arr(st[k]).find((x) => String(x.id) === String(id)); if (p) return p; } return null; }
V.prop = (id) => {
  const p = findProp(id);
  if (!p) return `${top('')}<div class="body"><div class="empty">${T('That place is gone.')}</div></div>`;
  const facts = [T(p.doors === 1 ? '1 door' : '{n} doors', { n: p.doors }), T('{n} kg storage', { n: p.storage }), T(p.garage ? 'Garage' : 'No garage')];
  const rows = [`<button class="row" data-house="waypoint" data-arg="${esc(p.id)}">${svg('pin', 'lead')}<span class="mid"><b>${T('Set waypoint')}</b></span></button>`];
  if (p.mine || p.key) {
    rows.push(`<button class="row" data-house="lock" data-arg="${esc(p.id)}">${svg('lock', 'lead')}<span class="mid"><b>${T('Lock all doors')}</b><span>${T('{n} of {all} locked', { n: p.locked, all: p.doors })}</span></span></button>`);
    rows.push(`<button class="row" data-house="unlock" data-arg="${esc(p.id)}">${svg('unlock', 'lead')}<span class="mid"><b>${T('Unlock all doors')}</b></span></button>`);
  }
  let extra = '';
  if (p.mine) {
    const keys = arr(p.keys).map((k) => k.name).join(', ');
    rows.push(`<button class="row" data-house="keys" data-arg="${esc(p.id)}" data-close="1">${svg('key', 'lead')}<span class="mid"><b>${T('Keys')}</b><span>${esc(keys || T('Nobody else has a key'))}</span></span>${svg('chev', 'lead')}</button>`);
    extra = `<div class="list" style="margin-top:14px"><button class="row danger" data-house="sell" data-arg="${esc(p.id)}" data-close="1">${T(p.mode === 'rent' ? 'Move out' : 'Sell (70% back)')}</button></div>`;
  } else if (!p.key) {
    extra = `${p.price > 0 ? `<button class="btn" data-house="buy" data-arg="${esc(p.id)}" data-close="1">${T('Buy for {amount}', { amount: money(p.price) })}</button>` : ''}${p.rent > 0 ? `<button class="btn tonal" data-house="rent" data-arg="${esc(p.id)}" data-close="1">${T('Rent for {amount}/wk', { amount: money(p.rent) })}</button>` : ''}<div class="foot">${T('Bank')}: ${esc((S.house.state || {}).bank || '-')}</div>`;
  }
  const pill = p.mine ? (p.mode === 'rent' ? `<span class="pill warn">${T('Renting')}${p.paidUntil ? ' · ' + T('paid to {date}', { date: esc(p.paidUntil) }) : ''}</span>` : `<span class="pill ok">${T('Owned')}</span>`) : p.key ? `<span class="pill p">${T('You have a key')}</span>` : '';
  return `${top('')}<div class="body"><div class="hero"><span class="ico" style="--a:#ff7aa2;--b:#d6336c;width:120px;height:120px">${svg('house')}</span><b>${esc(p.name)}</b><span>${esc([p.area, p.kind].filter(Boolean).join(' · '))}</span></div>
    <div class="pills">${pill}${facts.map((f) => `<span class="pill">${esc(f)}</span>`).join('')}</div><div class="list">${rows.join('')}</div>${extra}</div>`;
};
const carPill = (c) => c.state === 'out' ? `<span class="pill warn">${T('Out')}</span>` : c.state === 'impound' ? `<span class="pill bad">${T('Impound')}</span>` : `<span class="pill ok">${T('Parked')}</span>`;
V.garage = () => {
  const cars = S.house.cars;
  const rows = cars === null ? '' : arr(cars).map((c) => `<button class="row" data-go="car" data-arg="${esc(c.id)}"><span class="ico" style="--a:#7c8db5;--b:#3b4a6b;width:54px;height:54px">${svg('car')}</span><span class="mid"><b>${esc(c.label)}</b><span>${esc(c.plate)} · ${esc(c.where)}</span></span><span class="end">${carPill(c)}</span></button>`).join('');
  return `${top(T('Garage'))}<div class="body">${cars === null ? loading() : rows ? `<div class="list">${rows}</div>` : `<div class="empty">${svg('car')}${T('You have no vehicles yet')}</div>`}</div>`;
};
V.car = (id) => {
  const c = arr(S.house.cars).find((x) => String(x.id) === String(id));
  if (!c) return `${top('')}<div class="body"><div class="empty">${T('That vehicle is gone.')}</div></div>`;
  return `${top('')}<div class="body"><div class="hero"><span class="ico" style="--a:#7c8db5;--b:#3b4a6b;width:120px;height:120px">${svg('car')}</span><b>${esc(c.label)}</b><span>${esc(c.plate)}</span></div>
    <div class="pills">${carPill(c)}${c.state === 'out' ? '' : `<span class="pill">${esc(c.where)}</span>`}</div>
    <div class="list"><button class="row" data-house="carwaypoint" data-num="${esc(c.id)}">${svg('pin', 'lead')}<span class="mid"><b>${T('Set waypoint')}</b></span></button></div>
    ${c.state === 'out' ? `<button class="btn" data-house="recall" data-num="${esc(c.id)}" data-close="1">${T('Bring it back to the garage')} · $250</button>` : ''}</div>`;
};

// Settings
V.settings = () => {
  const p = S.prefs, os = (S.me && S.me.os) || {};
  return `${top(T('Settings'), { big: true })}<div class="body">
    <div class="sub">${T('Display')}</div><div class="list">
      <button class="row" data-set="dark">${svg('moon', 'lead')}<span class="mid"><b>${T('Dark theme')}</b></span><span class="sw${p.dark !== false ? ' on' : ''}"></span></button>
      <button class="row" data-set="dnd">${svg('dnd', 'lead')}<span class="mid"><b>${T('Do not disturb')}</b><span>${T('No pop-ups; notifications still wait in the shade')}</span></span><span class="sw${p.dnd ? ' on' : ''}"></span></button></div>
    <div class="sub">${T('Colour')}</div><div class="swatches">${ACCENTS.map((c) => `<button style="background:${c}" data-accent="${c}" aria-label="${T('Colour')}">${(p.accent || os.accent) === c ? svg('check') : ''}</button>`).join('')}</div>
    <div class="sub">${T('Wallpaper')}</div><div class="walls">${Object.keys(WALLS).map((w) => `<button style="background:${WALLS[w]}" data-wall="${w}" aria-label="${w}">${p.wall === w ? svg('check') : ''}</button>`).join('')}
      <button class="custom" style="background:${p.wallUrl ? wallCss('custom', p.wallUrl) : 'var(--s2)'}" data-go="picurl" data-arg="wall">${p.wall === 'custom' ? svg('check') : svg('image')}<span>${T('Your picture')}</span></button></div>
    <div class="sub">${T('Lock screen')}</div><div class="list">
      <button class="row" data-set="lock">${svg('lock', 'lead')}<span class="mid"><b>${T('Show the lock screen')}</b><span>${T('Each time the phone comes out')}</span></span><span class="sw${p.lock ? ' on' : ''}"></span></button>
      <button class="row" data-go="lockpg">${svg('image', 'lead')}<span class="mid"><b>${T('Lock screen picture and clock')}</b><span>${esc(lockLabel())}</span></span>${svg('chev', 'lead')}</button></div>
    <div class="sub">${T('Language')}</div><div class="list">
      <button class="row" data-go="langpg">${svg('chat', 'lead')}<span class="mid"><b>${T('Language')}</b><span>${esc(p.lang && L10N[p.lang] ? L10N[p.lang].name : `${T('Automatic')} · ${L10N[lang].name}`)}</span></span>${svg('chev', 'lead')}</button></div>
    <div class="sub">${T('About')}</div><div class="list">
      <div class="row">${svg('phoneic', 'lead')}<span class="mid"><b>${esc(os.brand || 'HEADKNOCKA Lite')}</b><span>${T('My number')} · ${esc((S.me && S.me.number) || '')}</span></span></div>
      <div class="row">${svg('info', 'lead')}<span class="mid"><b>HEADKNOCKA Phone Lite 1.3.2</b><span>${T('Made by {name}', { name: 'HEADKNOCKA Scripts' })}</span></span></div></div></div>`;
};

V.langpg = () => {
  const now = S.prefs.lang && L10N[S.prefs.lang] ? S.prefs.lang : 'auto';
  const row = (k, name, sub) => `<button class="row" data-lang="${k}"><span class="mid"><b>${esc(name)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</span>${now === k ? svg('check', 'lead') : ''}</button>`;
  return `${top(T('Language'))}<div class="body"><div class="list">${row('auto', T('Automatic'), T("Your PC's language"))}${Object.keys(L10N).map((k) => row(k, L10N[k].name)).join('')}</div></div>`;
};
const CLOCKS = [['big', 'Big'], ['stack', 'Stacked'], ['slim', 'Slim']]; // named through T
function lockLabel() {
  const p = S.prefs;
  const pic = !p.lockWall || p.lockWall === 'home' ? T('Same as home') : p.lockWall === 'custom' ? T('Your picture') : p.lockWall[0].toUpperCase() + p.lockWall.slice(1);
  return `${pic} · ${T('{style} clock', { style: T((CLOCKS.find((c) => c[0] === (p.clock || 'big')) || CLOCKS[0])[1]) })}`;
}
V.lockpg = () => {
  const p = S.prefs, cur = p.lockWall || 'home';
  return `${top(T('Lock screen'))}<div class="body">
    <div class="sub">${T('Picture')}</div><div class="walls">
      <button style="background:${wallCss(p.wall, p.wallUrl)}" data-lockwall="home">${cur === 'home' ? svg('check') : ''}<span>${T('Same as home')}</span></button>
      ${Object.keys(WALLS).map((w) => `<button style="background:${WALLS[w]}" data-lockwall="${w}" aria-label="${w}">${cur === w ? svg('check') : ''}</button>`).join('')}
      <button class="custom" style="background:${p.lockUrl ? wallCss('custom', p.lockUrl) : 'var(--s2)'}" data-go="picurl" data-arg="lock">${cur === 'custom' ? svg('check') : svg('image')}<span>${T('Your picture')}</span></button></div>
    <div class="sub">${T('Clock')}</div><div class="seg">${CLOCKS.map(([k, l]) => `<button class="${(p.clock || 'big') === k ? 'on' : ''}" data-clock="${k}">${T(l)}</button>`).join('')}</div>
    <button class="btn tonal" data-preview>${svg('lock')} ${T('Preview')}</button></div>`;
};
V.picurl = (which) => {
  const p = S.prefs, url = which === 'lock' ? p.lockUrl : p.wallUrl;
  if (S.draft.url === undefined) S.draft.url = url || '';
  const st = url ? S.pics[url] : undefined;
  const note = st === 'wait' ? T('Loading the picture…') : st === 'fail' ? T("That link didn't load. Use a direct link to a picture (PNG, JPG, WebP).") : '';
  return `${top(T(which === 'lock' ? 'Lock screen picture' : 'Wallpaper picture'))}<div class="body">
    <div class="lbl">${T('Picture link (https)')}</div><input class="fld" id="fUrl" data-d="url" data-enter="picSave" maxlength="500" value="${esc(S.draft.url)}" placeholder="https://i.imgur.com/....png">
    <button class="btn" data-do="picSave">${svg('check')} ${T('Use this picture')}</button>
    ${url ? `<button class="btn red" data-do="picClear">${T('Remove my picture')}</button>` : ''}
    <div class="foot">${esc(note || T('Paste any picture link. It fills the screen.'))}</div>
    ${url && pic(url) ? `<div class="picprev" style="background:${wallCss('custom', url)}"></div>` : ''}</div>`;
};

// Camera: the game's own camera, under the phone; Enter takes the photo, Backspace comes back
V.camera = () => {
  const ok = S.camOk;
  const body = ok === false
    ? `<div class="empty">${svg('camera')}${T("The camera needs the phone in your hand (FasterMP's phone camera).")}</div>`
    : `<div class="camhint">${svg('camera')}<b>${T('Press {key} to open the camera', { key: KEY('Enter', 'A') })}</b><span>${T('{a} takes a photo · {b} comes back', { a: KEY('Enter', 'A'), b: KEY('Backspace', 'B') })}</span></div>`;
  return `<div class="campg">${top(T('Camera'), { right: `<button class="ib" data-go="photos" aria-label="${T('Photos')}">${svg('image')}</button>` })}<div class="body">${body}</div>
    ${ok === false ? '' : `<button class="shutter" data-shutter aria-label="${T('Open the camera')}"><i></i></button>`}</div>`;
};
// A photo from the game (PNG): a JPEG for Photos and a small one for the grid, up in parts
function gotShot(png) {
  const img = new Image();
  img.onload = () => {
    const w = Math.min(960, img.width), h = Math.round(img.height * w / img.width);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(img, 0, 0, w, h);
    const jpg = c.toDataURL('image/jpeg', 0.82).replace(/^data:image\/jpeg;base64,/, '');
    const t = document.createElement('canvas'); t.width = 240; t.height = Math.round(h * 240 / w);
    t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
    const thumb = t.toDataURL('image/jpeg', 0.7);
    const id = String(Date.now()), PART = 48000, n = Math.ceil(jpg.length / PART);
    for (let i = 0; i < n; i++) post('upload', { id, i: i + 1, n, s: jpg.slice(i * PART, (i + 1) * PART), thumb: i === 0 ? thumb : undefined });
    S.lastShot = thumb;
    notify('photos', T('Photo taken'), T('Saving it to Photos…'));
  };
  img.src = 'data:image/png;base64,' + png;
}
V.photos = () => {
  const list = S.photos;
  if (list === null) return `${top(T('Photos'))}<div class="body">${loading()}</div>`;
  const want = list.filter((p) => !S.thumbs[p.id]).slice(0, 12).map((p) => p.id);
  if (want.length && !S.thumbAsked) { S.thumbAsked = true; ask('thumbs', { ids: want }); setTimeout(() => { S.thumbAsked = false; }, 3000); }
  const tiles = list.map((p) => `<button class="ph" data-go="photo" data-arg="${p.id}" style="${S.thumbs[p.id] ? `background-image:url('${S.thumbs[p.id]}')` : ''}" aria-label="${T('Photo')}"></button>`).join('');
  return `${top(T('Photos'), { right: appOn('camera') ? `<button class="ib" data-app="camera" aria-label="${T('Camera')}">${svg('camera')}</button>` : '' })}<div class="body">
    ${list.length ? `<div class="phgrid">${tiles}</div><div class="foot">${T(list.length === 1 ? '1 photo' : '{n} photos', { n: list.length })}</div>` : `<div class="empty">${svg('image')}${T('No photos yet.<br>Take one with the Camera.')}</div>`}</div>`;
};
V.photo = (id) => {
  const url = 'photo:' + id, d = pic(url);
  const st = S.pics[url];
  return `<div class="photopg">${top(when((arr(S.photos).find((p) => String(p.id) === String(id)) || {}).at))}
    <div class="photobig">${d ? `<img src="${d}" alt="">` : st === 'fail' ? `<div class="empty">${T('That photo is gone.')}</div>` : loading()}</div>
    <div class="photoacts"><button class="act" data-setwall="${id}"><span class="c">${svg('image')}</span>${T('Wallpaper')}</button><button class="act" data-setlock="${id}"><span class="c">${svg('lock')}</span>${T('Lock screen')}</button><button class="act" data-delphoto="${id}"><span class="c" style="color:var(--bad)">${svg('del')}</span>${S.draft.sure === 'ph' + id ? T('Sure?') : T('Delete')}</button></div></div>`;
};

// Apps from other resources: screens they send
V.ext = (id) => {
  const app = S.extApps[id], e = S.ext[id];
  const sc = e && e.stack[e.stack.length - 1];
  if (!sc) return `${top(app ? app.label : '')}<div class="body">${loading()}</div>`;
  const t = (v, n) => esc(String(v ?? '').slice(0, n));
  const items = arr(sc.items).slice(0, 60).map((it, i) => `<button class="row" ${it.action ? `data-xitem="${i}"` : 'disabled'}><span class="mid"><b>${t(it.title, 80)}</b>${it.sub ? `<span>${t(it.sub, 120)}</span>` : ''}</span>${it.right ? `<span class="end">${t(it.right, 24)}</span>` : ''}${it.action ? svg('chev', 'lead') : ''}</button>`).join('');
  const btns = arr(sc.buttons).slice(0, 6).map((b, i) => `<button class="btn${b.style === 'ghost' ? ' tonal' : b.style === 'red' ? ' red' : ''}" data-xbtn="${i}">${t(b.label, 40)}</button>`).join('');
  const inp = sc.input ? `<input class="fld" id="fX" data-d="xin" data-enter="xInput" maxlength="${Math.min(500, +sc.input.max || 200)}" placeholder="${t(sc.input.placeholder, 60)}" value="${esc(S.draft.xin ?? sc.input.value ?? '')}"><button class="btn" data-do="xInput">${t(sc.input.label || 'OK', 30)}</button>` : '';
  return `${top(String(sc.title || (app && app.label) || '').slice(0, 40))}<div class="body">${sc.text ? `<p class="xtext">${t(sc.text, 1200)}</p>` : ''}${items ? `<div class="list">${items}</div>` : ''}${inp}${btns}</div>`;
};
// Web apps: a whole page, in a sandboxed frame, with the phone's small library (appsdk.js) first
V.web = (id) => {
  const app = S.extApps[id];
  return `<div class="webpg" style="${app && app.bg ? `background:${app.bg}` : ''}"><iframe id="webApp" data-id="${esc(id)}" sandbox="allow-scripts allow-forms" title="${esc(app ? app.label : '')}"></iframe>${S.web[id] && S.web[id].html ? '' : `<div class="empty webwait">${T('Loading…')}</div>`}</div>`;
};
const webFrame = () => { const f = $('#webApp'); const r = route(); return f && r && r.v === 'web' && f.dataset.id === r.arg ? f : null; };
const webPost = (m) => { const f = webFrame(); if (f && f.contentWindow) f.contentWindow.postMessage(Object.assign({ phoneHost: true }, m), '*'); };
function webLoad(id) {
  const f = webFrame(), w = S.web[id];
  if (!f || !w || !w.html) return;
  const sdk = `<script>(${window.APP_SDK.toString()})();<\/script>`;
  const html = String(w.html);
  f.srcdoc = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (h) => h + sdk) : sdk + html;
  const wait = $('.webwait'); if (wait) wait.remove();
}
function enterWeb(id) {
  S.webOn = id;
  post('webapp', { id, name: '__page', have: (S.web[id] && S.web[id].size) || 0 });
  webLoad(id);
}
let webField = null; // a web app's field has the keyboard: { value, hint, num }
function leaveWeb() { if (S.webOn) { S.webOn = null; webField = null; kbClose(false); post('typing', { on: false }); } }
addEventListener('message', (ev) => {
  const f = webFrame();
  if (!f || ev.source !== f.contentWindow || !ev.data || !ev.data.phoneApp) return;
  const m = ev.data, id = f.dataset.id;
  if (m.t === 'ready') { webPost({ t: 'theme', dark: S.prefs.dark !== false, tint: getComputedStyle(PH).getPropertyValue('--p').trim() || '#3d7bfd' }); webPost({ t: 'key', key: 'focus' }); }
  else if (m.t === 'send') post('webapp', { id, name: String(m.name || '').slice(0, 64), data: m.data, re: m.re || 0 }).then((r) => { if (r && r.reply !== undefined && r.reply !== null && m.re) webPost({ t: 'msg', msg: { re: m.re, data: r.reply } }); });
  else if (m.t === 'back' || m.t === 'close') goHome();
  else if (m.t === 'typing') {
    webField = m.on ? { value: String(m.value || ''), hint: String(m.hint || ''), num: !!m.num } : null;
    post('typing', { on: !!m.on });
    if (m.on && S.pad) kbOpen(null); else if (!m.on) kbClose(false);
  } else if (m.t === 'value') { if (webField) { webField.value = String(m.value || ''); kbShow(); } }
  else if (m.t === 'notify') notify(id, String(m.title).slice(0, 60), String(m.text).slice(0, 160));
});

// ---------- what buttons do ----------
function act(el) {
  const d = el.dataset;
  if ('back' in d) return back();
  if ('unlock' in d) { if (S.stack.length) { layer('app'); return render(true); } layer('home'); return focusFirst(); }
  if (d.app) return openApp(d.app);
  if (d.note) return openNote(d.note);
  if (d.qs) {
    if (d.qs === 'clear') { S.notes = []; tick(); return shade(true); }
    S.prefs[d.qs] = d.qs === 'dark' ? S.prefs.dark === false : !S.prefs[d.qs];
    savePrefs(); return shade(true);
  }
  if (d.go) {
    if (d.go === 'editc' && d.num) { S.draft = {}; go('editc', ''); S.draft.num = fmtNum(d.num); return render(true); }
    return go(d.go, d.arg);
  }
  if (d.tab) { S.tab = d.tab; if (d.tab === 'recents') { seenMissed(); } return render(true); }
  if (d.ptab) { S.ptab = d.ptab; return render(); }
  if (d.dial !== undefined) {
    if (d.dial === 'del') S.dial = S.dial.slice(0, -1); else if (S.dial.length < 11) S.dial += d.dial;
    return render();
  }
  if ('callDial' in d) { if (S.dial.length >= 7) { ask('call', { digits: S.dial }); S.dial = ''; } return; }
  if (d.call) return ask('call', { digits: d.call });
  if ('answer' in d) return ask('answer');
  if ('hangup' in d) return ask('hangup');
  if (d.chat) { if (route() && route().v === 'newchat') return replace('chat', d.chat); return go('chat', d.chat); }
  if ('share' in d) return ask('share');
  if (d.delc) {
    if (S.draft.sure !== d.delc) { S.draft.sure = d.delc; return render(); }
    ask('contact', { remove: d.delc }); S.stack.pop(); return render(true);
  }
  if (d.paystart) { S.pay = { digits: d.paystart, amt: '' }; return go('pay'); }
  if (d.pick) { S.pay = { digits: d.pick, amt: '' }; return replace('pay'); }
  if (d.amt !== undefined) {
    const p = S.pay || (S.pay = { amt: '' });
    if (d.amt === 'del') p.amt = p.amt.slice(0, -1); else if ((p.amt + d.amt).replace(/^0+/, '').length <= 7) p.amt = (p.amt + d.amt).replace(/^0+/, '');
    return render();
  }
  if (d.house) return house(d.house, d.num ? Number(d.num) : d.arg, d.close === '1');
  if (d.set) { S.prefs[d.set] = d.set === 'dark' ? S.prefs.dark === false : !S.prefs[d.set]; savePrefs(); return render(); }
  if (d.accent) { S.prefs.accent = d.accent; savePrefs(); return render(); }
  if (d.lang) { S.prefs.lang = d.lang; useLang(); savePrefs(); return render(); }
  if (d.wall) { S.prefs.wall = d.wall; savePrefs(); return render(); }
  if ('shutter' in d) { camArmed = true; return post('camera', {}); } // (re-)arms: Enter opens the game's camera
  if (d.setwall) { S.prefs.wall = 'custom'; S.prefs.wallUrl = 'photo:' + d.setwall; savePrefs(); return notify('photos', T('Wallpaper set'), T('Your photo is your wallpaper.')); }
  if (d.setlock) { S.prefs.lockWall = 'custom'; S.prefs.lockUrl = 'photo:' + d.setlock; savePrefs(); return notify('photos', T('Lock screen set'), T('Your photo is on the lock screen.')); }
  if (d.delphoto) {
    if (S.draft.sure !== 'ph' + d.delphoto) { S.draft.sure = 'ph' + d.delphoto; return render(); }
    ask('photodel', { id: +d.delphoto }); delete S.thumbs[d.delphoto]; S.stack.pop(); return render(true);
  }
  if (d.lockwall) { if (d.lockwall === 'custom' && !S.prefs.lockUrl) return go('picurl', 'lock'); S.prefs.lockWall = d.lockwall; savePrefs(); return render(); }
  if (d.clock) { S.prefs.clock = d.clock; savePrefs(); return render(); }
  if ('preview' in d) { layer('lock'); return focusFirst(); }
  if (d.xitem !== undefined || d.xbtn !== undefined) {
    const id = route().arg, e = S.ext[id], sc = e && e.stack[e.stack.length - 1];
    const it = sc && (d.xitem !== undefined ? arr(sc.items)[+d.xitem] : arr(sc.buttons)[+d.xbtn]);
    if (it && it.action) post('extapp', { id, ev: 'action', action: String(it.action) });
    return;
  }
  if (d.do) return doThing(d.do);
}
function doThing(what) {
  const r = route();
  if (what === 'saveContact') {
    const digits = String(S.draft.num || '').replace(/\D/g, '');
    if (digits.length < 7) return notify('contacts', T('Contacts'), T('That number is too short.'));
    ask('contact', { name: S.draft.name || '', digits, old: r.arg || undefined });
    typingOff();
    S.stack.pop();
    const area = S.me && S.me.digits ? S.me.digits.slice(0, 3) : '';
    const full = digits.length === 7 ? area + digits : digits.length === 11 && digits[0] === '1' ? digits.slice(1) : digits.slice(-10);
    if (r.arg && route() && route().v === 'contact') route().arg = full;
    return render(true);
  }
  if (what === 'next') { const n = $('#fNum'); if (n) { typingOff(); mark(n); if (S.inhand) startTyping(n); else n.focus(); } return; }
  if (what === 'sendMsg') {
    const body = String(S.draft.msg || '').trim();
    if (!body) return;
    ask('send', { digits: r.arg, body });
    S.draft.msg = '';
    const f = $('#fMsg'); if (f) f.value = '';
    return;
  }
  if (what === 'startChat') {
    const d = String(S.draft.to || '').replace(/\D/g, '');
    if (d.length < 7) return;
    typingOff();
    return replace('chat', d.length === 7 ? (S.me && S.me.digits ? S.me.digits.slice(0, 3) : '') + d : d.slice(-10));
  }
  if (what === 'payTo') {
    const d = String(S.draft.payto || '').replace(/\D/g, '');
    if (d.length < 7) return;
    typingOff();
    S.pay = { digits: d.length === 7 ? (S.me && S.me.digits ? S.me.digits.slice(0, 3) : '') + d : d.slice(-10), amt: '' };
    return replace('pay');
  }
  if (what === 'payReview') { if (S.pay && (+S.pay.amt || 0) >= 1) go('payok'); return; }
  if (what === 'paySend') { if (!S.pay || S.pay.sending) return; S.pay.sending = true; ask('pay', { digits: S.pay.digits, amount: +S.pay.amt }); return render(); }
  if (what === 'picSave' || what === 'picClear') {
    const which = r.arg, url = what === 'picClear' ? '' : String(S.draft.url || '').trim();
    if (url && !/^https:\/\/[^\s"'<>]+$/.test(url)) return notify('settings', T('Picture'), T('Use a link that starts with https://'));
    typingOff();
    if (which === 'lock') { S.prefs.lockUrl = url; S.prefs.lockWall = url ? 'custom' : 'home'; }
    else { S.prefs.wallUrl = url; S.prefs.wall = url ? 'custom' : 'dusk'; }
    if (url) { delete S.pics[url]; pic(url); }
    savePrefs();
    return back();
  }
  if (what === 'xInput') {
    const id = r.arg;
    post('extapp', { id, ev: 'action', action: String((((S.ext[id] || {}).stack || []).slice(-1)[0] || {}).input?.action || ''), value: String(S.draft.xin || '') });
    S.draft.xin = '';
    return typingOff();
  }
}

// ---------- keys: a highlight the arrows move ----------
function scope() {
  if (KB.on) return KBD;
  if (SHADE.classList.contains('on')) return SHADE;
  if (S.layer === 'app') return VIEW;
  if (S.layer === 'lock') return LOCK;
  return HOME;
}
const targets = () => [...scope().querySelectorAll('button:not([disabled]),input')].filter((el) => el.getClientRects().length);
let cur = null;
// The box around el that scrolls, and whether el shows in it.
function boxOf(el) {
  let box = el && el.parentElement;
  while (box && box !== PH && !(box.scrollHeight > box.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
  return box && box !== PH ? box : null;
}
function seen(el) {
  const box = boxOf(el);
  if (!box) return true;
  const r = el.getBoundingClientRect(), o = box.getBoundingClientRect();
  return r.bottom > o.top + 6 && r.top < o.bottom - 6;
}
function mark(el) {
  if (cur && cur !== el) cur.classList.remove('kf');
  cur = el || null;
  if (!cur) return;
  if (S.inhand || S.pad) cur.classList.add('kf');
  cur.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function focusFirst() {
  if (KB.on) return mark($('[data-k="g"],[data-k="5"]', KBD) || targets()[0]);
  const list = targets();
  // a fresh screen starts on its content, not on the back button
  mark(list.find((e) => e.hasAttribute('data-answer')) || list.find((e) => !e.hasAttribute('data-back') && !e.closest('.top')) || list[0]);
}
const where = () => (cur ? targets().indexOf(cur) : -1);
function restore(i) {
  const list = targets();
  const el = i >= 0 && list.length ? list[Math.min(i, list.length - 1)] : null;
  // a screen that was only loading had just its back button: start on what came in
  if (!el || (el.hasAttribute('data-back') && list.some((e) => !e.closest('.top')))) return focusFirst();
  mark(el);
}
function move(key) {
  const list = targets();
  if (!cur || !list.includes(cur)) return focusFirst();
  // scrolled away from the highlight (the right stick): the arrows carry on from what's on the screen
  if (!KB.on && !seen(cur)) { const box = boxOf(cur), on = list.filter((e) => boxOf(e) === box && seen(e)); if (on.length) return mark(key === 'up' ? on[on.length - 1] : on[0]); }
  const horizontal = key === 'left' || key === 'right';
  const sign = key === 'left' || key === 'up' ? -1 : 1;
  const c = (el) => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const [x, y] = c(cur);
  let best = null, score = Infinity;
  for (const el of list) {
    if (el === cur) continue;
    const [cx, cy] = c(el);
    const along = sign * (horizontal ? cx - x : cy - y);
    const across = Math.abs(horizontal ? cy - y : cx - x);
    if (along < 2 || (horizontal && across > 50)) continue;
    const cost = along + across * (horizontal ? 3 : 0.4);
    if (cost < score) { best = el; score = cost; }
  }
  if (best) return mark(best);
  if (KB.on) return;
  // nothing further up in the notifications: Up again puts them away
  if (key === 'up' && SHADE.classList.contains('on')) return shade(false);
  // nothing further: up from the top of home opens the notifications
  if (key === 'up' && S.layer === 'home' && !SHADE.classList.contains('on')) return shade(true);
  // a long list scrolls on
  const box = boxOf(cur);
  if (box && !horizontal) box.scrollBy(0, sign * 200);
}

// Typing in the hand: the game hands over what's typed while a field has the keyboard.
function startTyping(el) {
  S.typing = el;
  el.classList.add('typing');
  post('typing', { on: true });
  if (S.pad) kbOpen(el);
}
function typingOff() {
  if (!S.typing) return;
  S.typing.classList.remove('typing');
  const field = S.typing;
  S.typing = null;
  kbClose(false, field);
  post('typing', { on: false });
}
function typed(text) {
  // a web app types into its own fields
  if (webField) { webPost({ t: 'typed', text, keys: [] }); return; }
  const el = S.typing;
  if (!el) return;
  for (const ch of text) {
    if (ch === '\x1b') return typingOff();
    if (ch === '\r' || ch === '\n') { submit(el); if (!('stay' in el.dataset)) typingOff(); continue; }
    if (ch === '\b') { if (!el.value) return typingOff(); el.value = el.value.slice(0, -1); }
    else if (ch >= ' ' && !(el.maxLength > 0 && el.value.length >= el.maxLength)) el.value += ch;
    changed(el);
  }
  kbShow();
}
function changed(el) {
  if (el.dataset.d) S.draft[el.dataset.d] = el.value;
  if ('live' in el.dataset) {
    // search as you type: redraw the list, keep the field
    const at = el.selectionStart;
    render();
    const again = document.getElementById(el.id);
    if (again && !S.inhand) { again.focus(); try { again.setSelectionRange(at, at); } catch (e) { /* */ } }
  }
}
function submit(el) { if (el.dataset.enter) doThing(el.dataset.enter); }

function nav(key) {
  if (!S.open) return;
  const r = route();
  if (KB.on && key !== 'home') {
    if (key === 'back') return kbClose(true);
    if (key === 'enter') return cur && KBD.contains(cur) ? kbKey(cur.dataset.k) : focusFirst();
    return ['up', 'down', 'left', 'right'].includes(key) ? move(key) : undefined;
  }
  // a web app takes the keys itself
  if (S.layer === 'app' && r && r.v === 'web' && webFrame() && !SHADE.classList.contains('on')) {
    if (key === 'home') return goHome();
    return webPost({ t: 'key', key });
  }
  if (key === 'home') { if (SHADE.classList.contains('on')) return shade(false); return S.layer === 'lock' ? null : goHome(); }
  if (S.typing && (key === 'up' || key === 'down')) typingOff();
  if (key === 'back') {
    if (S.layer === 'home' && !SHADE.classList.contains('on')) return;
    return back();
  }
  if (key === 'enter') {
    if (!cur || !targets().includes(cur)) return focusFirst();
    if (cur.tagName === 'INPUT') { if (S.typing === cur) { submit(cur); if (!('stay' in cur.dataset)) typingOff(); } else startTyping(cur); return; }
    const el = cur;
    act(el);
    return;
  }
  if (['up', 'down', 'left', 'right'].includes(key)) move(key);
}

// ---------- the phone's own keyboard: what a controller types on (the real keyboard types straight into the field) ----------
const KBD = $('#kbd');
const KB = { on: false, mode: 'abc', shift: false };
const KROWS = {
  abc: ['qwertyuiop', 'asdfghjkl', ['shift', ...'zxcvbnm', 'del'], ['num', ',', 'space', '.', 'go']],
  num: ['1234567890', '@#$_&-+()/', ['shift', ...'*"\':;!?', 'del'], ['abc', ',', 'space', '.', 'go']],
};
const KTIP = { shift: 'LB', del: 'X', space: 'Y', num: 'RB', abc: 'RB' };
function kbDraw() {
  const face = (k) => k === 'shift' ? '⇧' : k === 'del' ? svg('backsp') : k === 'space' ? T('space') : k === 'num' ? '?123' : k === 'abc' ? 'ABC' : k === 'go' ? svg('go') : esc(KB.shift && k.length === 1 ? k.toUpperCase() : k);
  KBD.innerHTML = `<div class="kv" id="kv"></div>${KROWS[KB.mode].map((row) => `<div class="kr">${[...row].map((k) => `<button class="k${k.length > 1 ? ' w ' + k : ''}${k === 'shift' && KB.shift ? ' down' : ''}" data-k="${esc(k)}">${face(k)}${KTIP[k] ? `<small>${KTIP[k]}</small>` : ''}</button>`).join('')}</div>`).join('')}`;
  kbShow();
}
function kbShow() {
  if (!KB.on) return;
  const f = webField || S.typing;
  if (!f) return;
  const hint = webField ? f.hint : f.placeholder;
  $('#kv').innerHTML = `<span>${f.value ? esc(f.value) : `<em>${esc(hint || '')}</em>`}<i></i></span>`;
}
function kbOpen(el) {
  KB.on = true; KB.shift = false;
  KB.mode = (webField ? webField.num : el && el.inputMode === 'numeric') ? 'num' : 'abc';
  KBD.classList.add('on');
  kbDraw(); focusFirst();
}
// off: the player closes it (the field is let go too)
function kbClose(off, was) {
  if (!KB.on) return;
  KB.on = false;
  KBD.classList.remove('on');
  const field = was || S.typing;
  if (off && webField) return webPost({ t: 'typed', text: '\x1b', keys: [] });
  if (off) { typingOff(); }
  if (field && document.contains(field)) mark(field); else if (S.layer === 'app' && !S.webOn && !(cur && targets().includes(cur))) focusFirst();
}
function kbKey(k) {
  if (!KB.on || !k) return;
  const i = where();
  if (k === 'shift') { KB.shift = !KB.shift; kbDraw(); return restore(i); }
  if (k === 'num' || k === 'abc') { KB.mode = k; KB.shift = false; kbDraw(); return restore(i); }
  typed(k === 'del' ? ((webField || S.typing || {}).value ? '\b' : '') : k === 'space' ? ' ' : k === 'go' ? '\r' : KB.shift ? k.toUpperCase() : k);
  if (!KB.on) return;
  if (KB.shift && k.length === 1) { KB.shift = false; kbDraw(); restore(i); }
}

// ---------- the controller's other buttons ----------
function tabStep(dir) {
  if (S.layer !== 'app' || SHADE.classList.contains('on')) return;
  for (const row of VIEW.querySelectorAll('.tabs, .seg')) {
    const list = [...row.querySelectorAll('button:not([disabled])')];
    const at = list.findIndex((b) => b.classList.contains('on'));
    if (at < 0) continue;
    if (list[at + dir]) { mark(list[at + dir]); act(list[at + dir]); }
    return;
  }
  const box = scrollBox(); // no tabs: a page's height
  if (box) box.scrollTop += dir * box.clientHeight * 0.8;
}
function scrollBox() {
  if (SHADE.classList.contains('on')) return $('.notes', SHADE);
  if (S.layer !== 'app') return null;
  return (cur && document.contains(cur) && boxOf(cur)) || [...VIEW.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)) || null;
}
const inWeb = () => { const r = route(); return S.layer === 'app' && r && r.v === 'web' && webFrame() && !SHADE.classList.contains('on'); };
function padKey(d) {
  const k = d && d.k;
  if (!S.open || !k) return;
  if (KB.on) {
    if (k === 'x') return kbKey('del');
    if (!d.r) kbKey(k === 'y' ? 'space' : k === 'lb' ? 'shift' : KB.mode === 'abc' ? 'num' : 'abc');
    return;
  }
  if (d.r) return;
  if (k === 'x') return nav('home');
  if (S.layer === 'lock') return;
  if (inWeb()) return webPost({ t: 'pad', key: k });
  if (k === 'y') return shade(!SHADE.classList.contains('on'));
  tabStep(k === 'rb' ? 1 : -1);
}
// The game side has to know if this is the first screen (B then puts the phone away) and if the right stick has
// something to scroll. Told only when it changes.
let padTold = '';
function padTell() {
  const up = SHADE.classList.contains('on') || KB.on;
  const root = S.open && !up && (S.layer === 'home' || (S.layer === 'lock' && !S.stack.length));
  const box = KB.on ? null : scrollBox();
  const scroll = S.open && !KB.on && (!!inWeb() || !!(box && box.scrollHeight > box.clientHeight + 4));
  const now = `${root}${scroll}`;
  if (now === padTold) return;
  padTold = now;
  post('padpage', { root, scroll });
}
// Over the game (F1) with a controller: the page reads the pad itself.
let polled = [], polledAt = [];
setInterval(() => {
  if (!S.open || S.inhand || !navigator.getGamepads) return;
  const pad = Array.from(navigator.getGamepads()).find((p) => p && p.mapping === 'standard');
  const down = [12, 13, 14, 15, 0, 1, 2, 3, 4, 5].map((i) => !!(pad && pad.buttons[i] && pad.buttons[i].pressed)), was = polled, t = performance.now();
  polled = down;
  down.forEach((on, i) => {
    if (on && !was[i]) {
      polledAt[i] = t; ON.device('pad');
      if (i === 5 && S.layer === 'home' && !SHADE.classList.contains('on')) return post('close');
      if (i < 6) nav(['up', 'down', 'left', 'right', 'enter', 'back'][i]); else padKey({ k: ['x', 'y', 'lb', 'rb'][i - 6] });
    } else if (on && i < 4 && t - polledAt[i] > 320) nav(['up', 'down', 'left', 'right'][i]);
  });
}, 60);

// Mouse (over the game): clicks do the same.
document.addEventListener('click', (e) => {
  const el = e.target.closest('button');
  if (!el || !PH.contains(el) || el.disabled) return;
  if (KBD.contains(el)) { mark(el); return kbKey(el.dataset.k); }
  mark(el);
  act(el);
});
document.addEventListener('input', (e) => { if (e.target.tagName === 'INPUT') changed(e.target); });
document.addEventListener('keydown', (e) => {
  if (!S.open || S.inhand) return;
  // the game doesn't get the key that opened the phone while the page has the keyboard: the page closes itself
  if (S.openKey && e.key.toLowerCase() === S.openKey && !e.repeat) { e.preventDefault(); return post('close'); }
  const inField = e.target.tagName === 'INPUT';
  if (e.key === 'Enter' && inField) { e.preventDefault(); submit(e.target); return; }
  if (e.key === 'Escape') { e.preventDefault(); if (S.layer === 'home' && !SHADE.classList.contains('on')) post('close'); else back(); }
});

// ---------- from the game ----------
const ON = {};
// Over the game: as tall as the window lets it (the page moves between the phone's screen and the game's).
const fit = () => { if (!S.inhand) PH.style.setProperty('--sc', Math.max(0.3, Math.min(1, (innerHeight - 80) / 1024)).toFixed(3)); };
addEventListener('resize', fit);
ON.open = (d) => {
  if (d && d.again && S.open && S.inhand === !!d.inhand) return; // still up: leave the player where they are
  if (d && d.key) S.openKey = String(d.key).toLowerCase();
  S.open = true;
  S.inhand = !!(d && d.inhand);
  document.body.classList.toggle('over', !S.inhand);
  PH.classList.remove('away');
  fit();
  if (S.call) { S.stack = [{ v: 'call' }]; layer('app'); render(true); }
  else if (S.prefs.lock) layer('lock');
  else if (S.layer === 'lock') layer('home');
  else { layer(S.layer); if (S.layer === 'app' && !VIEW.firstChild) render(true); }
  tick();
  if (S.layer === 'home') focusFirst();
};
ON.close = () => {
  S.open = false;
  typingOff();
  shade(false);
  PH.classList.add('away');
  // Android keeps the app you were in; a call screen, a typed field and the shade don't stay
};
// Another character, or the phone taken away: nothing of the last one stays.
ON.reset = () => { S.me = null; S.prefs = PREFS(); S.missedSeen = undefined; S.notes = []; S.thread = { digits: null, list: null }; S.hist = null; S.photos = null; S.thumbs = {}; S.pics = {}; S.stack = []; S.layer = 'home'; S.call = false; ON.close(); };
ON.nav = (k) => nav(String(k || ''));
ON.home = () => goHome();
ON.device = (d) => { S.pad = d === 'pad'; PH.classList.toggle('pad', S.pad); if (cur && S.pad) cur.classList.add('kf'); };
ON.pad = (d) => padKey(d);
ON.scroll = (dy) => { if (!S.open || KB.on) return; if (inWeb()) return webPost({ t: 'scroll', dy }); const box = scrollBox(); if (box) box.scrollTop += +dy || 0; };
ON.typed = (d) => typed(String((d && d.text) || ''));
ON.state = (s) => {
  if (!s || typeof s !== 'object') return;
  const first = !S.me;
  S.me = s;
  if (first && s.prefs && typeof s.prefs === 'object') Object.assign(S.prefs, s.prefs);
  useLang();
  if (S.missedSeen === undefined) seenMissed();
  applyLook();
  if (S.layer === 'home') { const i = where(); renderHome(); restore(i); }
  else if (S.layer === 'app') {
    const r = route();
    // redraw what shows lists from the state, but never under a field being typed in
    if (r && ['phone', 'contacts', 'contact', 'messages', 'wallet', 'settings', 'mycard'].includes(r.v) && !S.typing) render();
  }
};
ON.thread = (t) => {
  if (!t || S.thread.digits !== t.digits) return;
  S.thread.list = arr(t.list);
  const r = route();
  if (r && r.v === 'chat') render();
};
ON.text = (m) => {
  if (!m || !m.digits) return;
  const r = route();
  const here = S.open && S.layer === 'app' && r && r.v === 'chat' && r.arg === m.digits;
  if (S.thread.digits === m.digits && S.thread.list) {
    S.thread.list.push({ mine: !!m.mine, body: m.body, at: m.at });
    if (here) {
      const chat = $('.chat', VIEW);
      if (chat) {
        const e = $('.empty', chat); if (e) e.remove();
        chat.insertAdjacentHTML('beforeend', `<div class="bub ${m.mine ? 'me' : 'them'}">${esc(m.body)}</div>`);
        chat.scrollTop = chat.scrollHeight;
      }
      if (!m.mine) ask('thread', { digits: m.digits }); // marks it read
    }
  }
  if (!m.mine && !here) {
    const n = { app: 'messages', title: who(m.digits), text: m.body };
    notify(n.app, n.title, n.text);
    S.notes[0].digits = m.digits;
  }
};
ON.call = (c) => {
  const before = S.call;
  S.call = c && typeof c === 'object' ? c : false;
  if (S.call && S.call.state === 'live' && (!before || before.state !== 'live')) S.callStarted = Date.now() / 1000;
  const r = route();
  if (S.call) {
    if (!r || r.v !== 'call') { leaveWeb(); typingOff(); S.stack.push({ v: 'call' }); }
    if (S.open) { layer('app'); render(true); }
    if (S.call.state === 'ringing' && !S.open) notify('phone', T('Incoming call'), who(S.call.digits));
  } else if (r && r.v === 'call') {
    S.stack.pop();
    if (S.open) { if (S.stack.length) render(true); else goHome(); }
  }
};
ON.history = (list) => { S.hist = arr(list); const r = route(); if (r && r.v === 'wallet') render(); };
ON.paid = (ok) => {
  if (!S.pay) return;
  S.pay.sending = false;
  const r = route();
  if (ok) { S.pay = null; while (route() && ['pay', 'payok', 'paypick'].includes(route().v)) S.stack.pop(); if (!S.stack.length) S.stack.push({ v: 'wallet' }); onEnter('wallet'); render(true); }
  else if (r && r.v === 'payok') render();
};
function picArrived() {
  applyLook();
  const r = route();
  if (S.layer === 'app' && r && ['settings', 'lockpg', 'picurl', 'photo'].includes(r.v) && !S.typing) render();
}
ON.picfail = (d) => {
  if (!d || !d.u) return;
  S.pics[d.u] = 'fail';
  picArrived();
  notify('settings', T('Picture'), T("That picture link didn't load."));
};
ON.photos = (list) => {
  S.photos = arr(list);
  const r = route();
  if (r && r.v === 'photos') render();
};
ON.thumb = (t) => {
  if (!t || !t.id) return;
  S.thumbs[t.id] = t.d;
  const el = document.querySelector(`.ph[data-arg="${t.id}"]`);
  if (el) el.style.backgroundImage = `url('${t.d}')`;
};
ON.saved = () => notify('photos', T('Saved to Photos'), T('Your photo is in Photos.'));
ON.cameraClosed = () => {
  const r = route();
  if (r && r.v === 'camera') { S.photos = S.photos || null; replace('photos'); }
};
ON.note = (n) => { if (n && n.title) notify(n.app || 'settings', n.title, n.text); };
ON.house = (d) => {
  if (!d) return;
  if (d.state) S.house.state = d.state;
  if (d.cars !== undefined) S.house.cars = d.cars === false ? null : arr(d.cars);
  const r = route();
  if (r && ['props', 'prop', 'garage', 'car'].includes(r.v)) render();
};
ON.apps = (list) => {
  S.extApps = {};
  for (const a of arr(list)) {
    if (!a || !a.id) continue;
    S.extApps[a.id] = { label: String(a.label || a.id), a: a.a, b: a.b, g: P[a.g] ? a.g : 'star', icon: a.icon || null, desc: a.desc || '', web: !!a.web, dark: !!a.dark, bg: /^#[0-9a-f]{6}$/i.test(a.bg || '') ? a.bg : '' };
  }
  if (S.layer === 'home') { const i = where(); renderHome(); restore(i); }
};
ON.screen = (d) => {
  if (!d || !d.id || !d.screen) return;
  const e = S.ext[d.id] || (S.ext[d.id] = { stack: [] });
  if (d.screen.push && e.stack.length) e.stack.push(d.screen); else e.stack[Math.max(0, e.stack.length - 1)] = d.screen;
  const r = route();
  if (S.layer === 'app' && r && r.v === 'ext' && r.arg === d.id) render(true);
};
// big text in parts: a web app's page, and what its resource pushes to it
const parts = {};
ON.part = (m) => {
  if (!m || !m.id) return;
  const p = parts[m.id] || (parts[m.id] = { n: m.n, got: 0, list: [] });
  if (!p.list[m.i - 1]) { p.list[m.i - 1] = m.s; p.got++; }
  if (p.got < p.n) return;
  delete parts[m.id];
  for (const k of Object.keys(parts)) if (+k < m.id - 20) delete parts[k];
  const text = p.list.join('');
  const k = String(m.k);
  if (k.startsWith('app:')) {
    const id = k.slice(4);
    S.web[id] = { html: text, size: text.length };
    if (webFrame() && webFrame().dataset.id === id) webLoad(id);
  } else if (k === 'shot') {
    gotShot(text);
  } else if (k.startsWith('pic:')) {
    S.pics[k.slice(4)] = text;
    picArrived();
  } else if (k.startsWith('wm:')) {
    const id = k.slice(3);
    let msg = null; try { msg = JSON.parse(text); } catch (e) { msg = null; }
    const f = webFrame();
    if (msg !== null && f && f.dataset.id === id) webPost({ t: 'msg', msg });
  }
};
addEventListener('message', ({ data }) => {
  if (!data || typeof data.action !== 'string' || !ON[data.action]) return;
  try { ON[data.action](data.data); } catch (e) { console.error(e); }
  if (data.action !== 'scroll' && data.action !== 'part') setTimeout(padTell, 0);
});

useLang();
applyLook();
layer('home');
tick();
window.LITE = { S, ON, nav };
})();
