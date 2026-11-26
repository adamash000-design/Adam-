import { openLock } from './vault.js';

const app = document.getElementById('app');
const CUSTOM_KEY = 'tube.custom';
const SECRET_TAPS = 3;
const TAP_GAP_MS = 1500;

const CHIPS = [
  ['all', 'הכול'], ['tech', 'טכנולוגיה'], ['apple', 'אפל'], ['samsung', 'סמסונג'], ['science', 'מדע'],
  ['learn', 'למידה'], ['fun', 'בידור'], ['music', 'מוזיקה'], ['mine', 'הסרטונים שלי'], ['new', 'הועלו לאחרונה'],
];
const ROUTE_CAT = { music: 'music', tech: 'tech', science: 'science', learn: 'learn', shorts: 'fun' };

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function loadCustom() {
  try {
    return JSON.parse(localStorage.getItem(CUSTOM_KEY)) || [];
  } catch {
    return [];
  }
}
function saveCustom(list) {
  try {
    localStorage.setItem(CUSTOM_KEY, JSON.stringify(list));
  } catch {}
}
const allVideos = () => [...loadCustom(), ...window.VIDEOS];

export function videoIdFrom(text) {
  const s = String(text || '').trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s.startsWith('http') ? s : `https://${s}`);
    if (/(^|\.)youtu\.be$/.test(u.hostname)) return u.pathname.slice(1, 12) || null;
    if (/(^|\.)(youtube|youtube-nocookie)\.com$/.test(u.hostname)) {
      const v = u.searchParams.get('v');
      if (v) return v.slice(0, 11);
      const m = u.pathname.match(/\/(embed|shorts|live|v)\/([\w-]{11})/);
      if (m) return m[2];
    }
  } catch {}
  return null;
}

const thumb = (id) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
function avatarColor(name) {
  let h = 0;
  for (const c of String(name)) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `hsl(${h} 45% 38%)`;
}
const avatar = (name) =>
  `<span class="ch-av" style="background:${avatarColor(name)}">${esc(String(name).trim()[0]?.toUpperCase() || '?')}</span>`;
const lenBadge = (v) => (v.len ? `<span class="len">${esc(v.len)}</span>` : '');

function card(v) {
  return `<a class="card" href="#/watch/${v.id}">
    <div class="thumb"><img loading="lazy" src="${thumb(v.id)}" alt="">${lenBadge(v)}</div>
    <div class="meta">${avatar(v.channel)}<div>
      <h3 title="${esc(v.title)}">${esc(v.title)}</h3>
      <p>${esc(v.channel)}</p><p>${esc(v.views)} צפיות • ${esc(v.age)}</p>
    </div></div></a>`;
}

function renderHome(cat = 'all') {
  let list = allVideos();
  if (cat === 'mine') list = loadCustom();
  else if (cat === 'new') list = [...loadCustom(), ...window.VIDEOS.slice().reverse()];
  else if (cat !== 'all') list = list.filter((v) => v.cat === cat);
  app.innerHTML = `
    <div class="chips">${CHIPS.map(([k, label]) => `<button class="chip${k === cat ? ' on' : ''}" data-cat="${k}">${label}</button>`).join('')}</div>
    ${list.length ? `<div class="grid">${list.map(card).join('')}</div>` : `<p class="empty">${cat === 'mine' ? 'עוד לא הוספת סרטונים. לחץ על "יצירה" כדי להוסיף סרטון מקישור.' : 'אין סרטונים בקטגוריה הזו כרגע.'}</p>`}`;
  app.querySelectorAll('.chip').forEach((b) => (b.onclick = () => renderHome(b.dataset.cat)));
}

function renderResults(q) {
  const id = videoIdFrom(q);
  if (id) {
    location.hash = `#/watch/${id}`;
    return;
  }
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = allVideos().filter((v) => words.every((w) => `${v.title} ${v.channel}`.toLowerCase().includes(w)));
  app.innerHTML = list.length
    ? `<div class="results">${list
        .map(
          (v) => `<a class="result" href="#/watch/${v.id}">
        <div class="thumb"><img loading="lazy" src="${thumb(v.id)}" alt="">${lenBadge(v)}</div>
        <div><h3>${esc(v.title)}</h3><p>${esc(v.views)} צפיות • ${esc(v.age)}</p>
        <div class="r-ch">${avatar(v.channel)}<p style="margin:0">${esc(v.channel)}</p></div></div></a>`
        )
        .join('')}</div>`
    : `<p class="empty">לא נמצאו תוצאות עבור "${esc(q)}".<br>אפשר גם להדביק כאן קישור של סרטון כדי לצפות בו.</p>`;
}

function renderWatch(id) {
  const v = allVideos().find((x) => x.id === id) || { id, title: 'סרטון', channel: 'YouTube', views: '', age: '' };
  const related = allVideos().filter((x) => x.id !== id);
  const subs = Math.abs([...v.channel].reduce((a, c) => a * 7 + c.charCodeAt(0), 3) % 900) / 10 + 1;
  app.innerHTML = `<div class="watch">
    <div class="primary">
      <div class="player"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0&playsinline=1"
        title="${esc(v.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>
      <h1 class="w-title">${esc(v.title)}</h1>
      <div class="w-row">
        <div class="owner">${avatar(v.channel)}<div><b>${esc(v.channel)}</b><small>${subs.toFixed(1)} מיליון מנויים</small></div>
          <button class="sub-btn" id="subBtn">הרשמה</button></div>
        <div class="actions">
          <button class="pill" id="likeBtn"><svg viewBox="0 0 24 24"><path d="M18.77 11h-4.23l1.52-4.94C16.38 5.03 15.54 4 14.38 4c-.58 0-1.14.24-1.52.65L7 11H3v10h14.43c1.06 0 1.98-.67 2.19-1.61l1.34-6c.27-1.25-.76-2.39-2.19-2.39zM7 20H4v-8h3zm12.98-6.83l-1.34 6c-.1.48-.61.83-1.21.83H8v-8.61l5.6-6.06a1.06 1.06 0 011.77 1.15L13.85 12h4.92c.98 0 1.39.66 1.21 1.17z"/></svg>אהבתי</button>
          <button class="pill" id="shareBtn"><svg viewBox="0 0 24 24"><path d="M15 5.63L20.66 12 15 18.37V14h-1c-3.96 0-7.14 1-9.75 3.09 1.84-4.07 5.11-6.4 9.89-7.1l.86-.13V5.63M14 3v6C6.22 10.13 3.11 15.33 2 21c2.78-3.97 6.44-6 12-6v6l8-9-8-9z"/></svg>שיתוף</button>
        </div>
      </div>
      <div class="desc"><b>${esc(v.views ? `${v.views} צפיות  ${v.age}` : '')}</b><br>${esc(v.title)}</div>
    </div>
    <aside class="secondary">${related
      .map(
        (r) => `<a class="mini" href="#/watch/${r.id}"><div class="thumb"><img loading="lazy" src="${thumb(r.id)}" alt="">${lenBadge(r)}</div>
        <div><h4>${esc(r.title)}</h4><p>${esc(r.channel)}</p><p>${esc(r.views)} צפיות • ${esc(r.age)}</p></div></a>`
      )
      .join('')}</aside></div>`;
  const toggle = (el, on, off) => (el.onclick = () => { el.classList.toggle('on'); if (on) el.textContent = el.classList.contains('on') ? on : off; });
  toggle(document.getElementById('subBtn'), 'רשום/ה', 'הרשמה');
  toggle(document.getElementById('likeBtn'));
  document.getElementById('shareBtn').onclick = async () => {
    const url = `https://youtu.be/${id}`;
    try {
      if (navigator.share) await navigator.share({ url });
      else await navigator.clipboard.writeText(url);
    } catch {}
  };
  window.scrollTo(0, 0);
}

function route() {
  const h = decodeURIComponent(location.hash.slice(1) || '/');
  document.body.classList.remove('guide-open');
  let active = 'home';
  if (h.startsWith('/watch/')) {
    renderWatch(h.slice(7, 18));
    active = '';
  } else if (h.startsWith('/results')) {
    const q = new URLSearchParams(h.split('?')[1] || '').get('q') || '';
    document.getElementById('searchInput').value = q;
    renderResults(q);
    active = '';
  } else if (h.startsWith('/c/')) {
    active = h.slice(3);
    renderHome(ROUTE_CAT[active] || 'all');
  } else {
    renderHome();
  }
  document.querySelectorAll('.guide-item').forEach((a) => a.classList.toggle('active', a.dataset.route === active));
}

export function goHome() {
  document.getElementById('searchInput').value = '';
  if (location.hash && location.hash !== '#/') location.hash = '#/';
  else route();
}

// Search: a normal tap searches; three quick taps in a row open the passcode screen.
let taps = 0;
let lastTap = 0;
document.getElementById('searchBtn').addEventListener('click', (e) => {
  e.preventDefault();
  const now = Date.now();
  taps = now - lastTap < TAP_GAP_MS ? taps + 1 : 1;
  lastTap = now;
  if (taps >= SECRET_TAPS) {
    taps = 0;
    document.getElementById('searchInput').blur();
    openLock();
    return;
  }
  const q = document.getElementById('searchInput').value.trim();
  if (q) location.hash = `#/results?q=${encodeURIComponent(q)}`;
});
document.getElementById('searchForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = document.getElementById('searchInput').value.trim();
  if (q) location.hash = `#/results?q=${encodeURIComponent(q)}`;
});

document.getElementById('menuBtn').onclick = () => {
  if (matchMedia('(max-width: 1312px)').matches) document.body.classList.toggle('guide-open');
  else document.body.classList.toggle('guide-hidden');
};
document.getElementById('scrim').onclick = () => document.body.classList.remove('guide-open');

// "Create": add any video by its link; it is kept in this browser.
document.getElementById('addVideoBtn').onclick = () => {
  const back = document.createElement('div');
  back.className = 'dialog-back';
  back.innerHTML = `<form class="dialog">
      <h2>הוספת סרטון מקישור</h2>
      <input name="url" placeholder="https://www.youtube.com/watch?v=..." required>
      <input name="title" class="rtl" placeholder="שם הסרטון (לא חובה)">
      <p class="note">הסרטון נשמר בדפדפן הזה ויופיע ב"הסרטונים שלי".</p>
      <div class="row"><button type="button" class="txt-btn" data-x>ביטול</button><button class="txt-btn solid">הוספה</button></div>
    </form>`;
  document.body.append(back);
  const form = back.querySelector('form');
  form.url.focus();
  const close = () => back.remove();
  back.querySelector('[data-x]').onclick = close;
  back.onclick = (e) => e.target === back && close();
  form.onsubmit = async (e) => {
    e.preventDefault();
    const id = videoIdFrom(form.url.value);
    if (!id) {
      form.url.setCustomValidity('זה לא נראה כמו קישור של סרטון');
      form.url.reportValidity();
      form.url.oninput = () => form.url.setCustomValidity('');
      return;
    }
    let title = form.title.value.trim();
    let channel = 'הסרטונים שלי';
    try {
      const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`);
      if (r.ok) {
        const o = await r.json();
        title ||= o.title;
        channel = o.author_name || channel;
      }
    } catch {}
    const list = loadCustom().filter((v) => v.id !== id);
    list.unshift({ id, title: title || 'סרטון', channel, views: 'חדש', age: 'עכשיו', len: '', cat: 'mine' });
    saveCustom(list);
    close();
    location.hash = `#/watch/${id}`;
  };
};

window.addEventListener('hashchange', route);
route();
