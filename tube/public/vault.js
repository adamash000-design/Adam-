import { esc, goHome } from './app.js';

const lockEl = document.getElementById('lock');
const vaultEl = document.getElementById('vault');
const KEYS = [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['0', '']];
const IMAGE = /\.(png|jpe?g|gif|webp|avif|bmp|svg|heic)$/i;
const VIDEO = /\.(mp4|webm|mov|m4v)$/i;


/* ---------- Passcode screen (text in French, like an iPhone) ---------- */

let code = '';
let busy = false;

export function openLock() {
  code = '';
  busy = false;
  lockEl.innerHTML = `
    <svg class="lock-icon" viewBox="0 0 24 24" fill="#fff"><path d="M17 9V7A5 5 0 007 7v2H5v13h14V9zm-8-2a3 3 0 016 0v2H9z"/></svg>
    <h2 class="lock-title">Saisissez le code</h2>
    <p class="lock-sub" id="lockSub">Code requis pour accéder au coffre</p>
    <div class="dots" id="dots">${'<span></span>'.repeat(4)}</div>
    <div class="keypad">${KEYS.map(([d, l]) => `<button class="key${d === '0' ? ' zero' : ''}" data-d="${d}" aria-label="${d}"><b>${d}</b><small>${l}</small></button>`).join('')}</div>
    <div class="lock-foot"><button id="lockEmergency">Urgence</button><button id="lockCancel">Annuler</button></div>`;
  lockEl.hidden = false;
  lockEl.classList.remove('busy');
  lockEl.querySelectorAll('.key').forEach((k) => k.addEventListener('click', () => press(k.dataset.d)));
  lockEl.querySelector('#lockCancel').onclick = () => (code ? (code = code.slice(0, -1), paint()) : closeLock(true));
  lockEl.querySelector('#lockEmergency').onclick = () => closeLock(true);
  document.addEventListener('keydown', onKey);
  paint();
}

function closeLock(toHome) {
  lockEl.hidden = true;
  lockEl.innerHTML = '';
  document.removeEventListener('keydown', onKey);
  if (toHome) goHome();
}

function onKey(e) {
  if (/^\d$/.test(e.key)) {
    const k = lockEl.querySelector(`.key[data-d="${e.key}"]`);
    k?.classList.add('pressed');
    setTimeout(() => k?.classList.remove('pressed'), 120);
    press(e.key);
  } else if (e.key === 'Backspace') {
    code = code.slice(0, -1);
    paint();
  } else if (e.key === 'Escape') {
    closeLock(true);
  }
}

function paint() {
  lockEl.querySelectorAll('.dots span').forEach((s, i) => s.classList.toggle('on', i < code.length));
  const cancel = lockEl.querySelector('#lockCancel');
  if (cancel) cancel.textContent = code ? 'Supprimer' : 'Annuler';
}

async function press(d) {
  if (busy || code.length >= 4) return;
  code += d;
  paint();
  if (code.length < 4) return;

  busy = true;
  lockEl.classList.add('busy');
  let res = null;
  try {
    res = await fetch('/api/unlock', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ pin: code }),
    });
  } catch {}
  code = '';

  if (res?.ok) {
    const { token } = await res.json();
    closeLock(false);
    openVault(token);
    return;
  }

  // Wrong code (or any failure): shake, then leave back to the video site.
  const sub = lockEl.querySelector('#lockSub');
  if (sub) {
    sub.textContent =
      res?.status === 429 ? 'Trop de tentatives. Réessayez plus tard.'
      : res?.status === 401 ? 'Code incorrect'
      : 'Service indisponible';
  }
  lockEl.querySelector('#dots')?.classList.add('shake');
  if (navigator.vibrate) navigator.vibrate(200);
  setTimeout(() => closeLock(true), 650);
}

/* ---------- Vault (Adam Glass design system) ---------- */

// Line glyphs drawn like the design system's: 24px grid, 2px stroke, round caps.
const g = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  lock: g('<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  upload: g('<path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/>'),
  link: g('<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>'),
  note: g('<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>'),
  file: g('<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>'),
  photo: g('<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/>'),
  copy: g('<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
  open: g('<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>'),
  down: g('<path d="M12 4v11M8 11l4 4 4-4"/><path d="M5 20h14"/>'),
  trash: g('<path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  close: g('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
  check: g('<path d="M5 12.5l4.5 4.5L19 7"/>'),
};

const KINDS = [['all', 'הכול'], ['links', 'קישורים'], ['media', 'תמונות'], ['files', 'קבצים'], ['notes', 'פתקים']];
let token = '';
let filter = 'all';

const fileUrl = (path, dl) => `/api/file?path=${encodeURIComponent(path)}&t=${encodeURIComponent(token)}${dl ? '&dl=1' : ''}`;

function fmtSize(n) {
  const u = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  while (n >= 1024 && i < u.length - 1) (n /= 1024), i++;
  return `${n.toFixed(i ? 1 : 0)} ${u[i]}`;
}
const fmtDate = (t) => new Date(t).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' });
const hostOf = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

async function api(path, opts = {}) {
  const res = await fetch(path, { ...opts, headers: { ...(opts.headers || {}), authorization: `Bearer ${token}` } });
  if (res.status === 401) {
    lockVault();
    throw new Error('unauthorized');
  }
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `HTTP ${res.status}`);
  return res.json();
}

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'vault-toast ag-glass ag-rise';
  t.textContent = msg;
  vaultEl.append(t);
  setTimeout(() => t.remove(), 2200);
}

function lockVault() {
  token = '';
  vaultEl.hidden = true;
  vaultEl.innerHTML = '';
  document.body.style.overflow = '';
  goHome();
}

function openVault(t) {
  token = t;
  filter = 'all';
  document.body.style.overflow = 'hidden';
  vaultEl.className = 'vault ag-page ag-scope';
  vaultEl.dir = 'rtl';
  vaultEl.hidden = false;
  vaultEl.innerHTML = `
    <div class="vault-wall ag-wallpaper" aria-hidden="true"></div>
    <header class="ag-toolbar vault-bar">
      <div class="ag-toolbar-group"><button class="ag-btn ag-btn--icon" id="vLock" type="button" aria-label="נעילה">${ICON.lock}</button></div>
      <div class="ag-toolbar-title">המחסן</div>
      <div class="ag-toolbar-group">
        <button class="ag-btn ag-btn--icon" id="vAddNote" type="button" aria-label="פתק חדש">${ICON.note}</button>
        <button class="ag-btn ag-btn--icon" id="vAddLink" type="button" aria-label="קישור חדש">${ICON.link}</button>
        <button class="ag-btn ag-btn--icon" id="vUploadTop" type="button" aria-label="העלאת קבצים">${ICON.upload}</button>
      </div>
    </header>
    <main class="vault-main">
      <h1 class="ag-largetitle">המחסן שלי</h1>
      <div class="vault-seg-wrap"><div class="ag-seg" id="vSeg" role="group" aria-label="סינון">
        ${KINDS.map(([k, label]) => `<button type="button" value="${k}" aria-pressed="${k === filter}">${label}</button>`).join('')}
      </div></div>
      <article class="ag-tile ag-glass vault-drop" id="vDrop">
        <div class="ag-tile-eyebrow">העלאה</div>
        <h2 class="ag-tile-title">גוררים לכאן קבצים, תמונות וסרטונים.</h2>
        <p class="ag-tile-body">הכול נשמר באחסון פרטי ונפתח מכל מחשב אחרי הקוד.</p>
        <div class="ag-tile-actions">
          <button class="ag-btn ag-btn--prominent" id="vUpload" type="button">${ICON.upload} העלאת קבצים</button>
          <button class="ag-btn" id="vAddLink2" type="button">${ICON.link} קישור חדש</button>
          <button class="ag-btn" id="vAddNote2" type="button">${ICON.note} פתק חדש</button>
        </div>
        <input type="file" id="vFile" multiple hidden>
      </article>
      <ul class="ag-list vault-progress" id="vProgress" hidden></ul>
      <div id="vContent" class="vault-content"><p class="vault-empty">טוען…</p></div>
    </main>`;

  const $ = (s) => vaultEl.querySelector(s);
  $('#vLock').onclick = lockVault;
  const input = $('#vFile');
  $('#vUpload').onclick = $('#vUploadTop').onclick = () => input.click();
  input.onchange = () => {
    uploadFiles([...input.files]);
    input.value = '';
  };
  for (const id of ['#vAddLink', '#vAddLink2']) $(id).onclick = (e) => itemSheet('link', e.currentTarget);
  for (const id of ['#vAddNote', '#vAddNote2']) $(id).onclick = (e) => itemSheet('note', e.currentTarget);
  $('#vSeg').addEventListener('ag-change', (e) => {
    filter = e.detail.value;
    applyFilter();
  });

  const drop = $('#vDrop');
  vaultEl.ondragover = (e) => {
    e.preventDefault();
    drop.classList.add('is-over');
  };
  vaultEl.ondragleave = (e) => !vaultEl.contains(e.relatedTarget) && drop.classList.remove('is-over');
  vaultEl.ondrop = (e) => {
    e.preventDefault();
    drop.classList.remove('is-over');
    if (e.dataTransfer.files.length) uploadFiles([...e.dataTransfer.files]);
  };
  window.AdamGlass?.init(vaultEl);
  refresh();
}

function applyFilter() {
  vaultEl.querySelectorAll('[data-kind]').forEach((s) => (s.hidden = filter !== 'all' && s.dataset.kind !== filter));
  const drop = vaultEl.querySelector('#vDrop');
  if (drop) drop.hidden = filter !== 'all';
}

const btn = (icon, label, attrs = '', cls = '') =>
  `<button class="ag-btn ag-btn--icon ag-btn--sm ag-btn--bare ${cls}" type="button" aria-label="${label}" title="${label}" ${attrs}>${icon}</button>`;
const linkBtn = (icon, label, href, extra = '') =>
  `<a class="ag-btn ag-btn--icon ag-btn--sm ag-btn--bare" href="${href}" aria-label="${label}" title="${label}" ${extra}>${icon}</a>`;
const del = (path, name) => btn(ICON.trash, 'מחיקה', `data-del="${esc(path)}" data-name="${esc(name)}"`, 'ag-btn--destructive');

function section(kind, title, count, body) {
  return `<section class="ag-list-section" data-kind="${kind}">
    <div class="ag-list-header">${title} · ${count}</div>
    ${count ? body : '<ul class="ag-list"><li><div class="ag-row"><span class="ag-row-body"><span class="ag-row-subtitle">אין עדיין.</span></span></div></li></ul>'}
  </section>`;
}

async function refresh() {
  const box = vaultEl.querySelector('#vContent');
  if (!box) return;
  let data;
  try {
    data = await api('/api/vault');
  } catch (e) {
    if (token) box.innerHTML = `<p class="vault-empty">${/BLOB|token|store/i.test(e.message) || e.message.startsWith('HTTP 5') ? 'האחסון עוד לא מחובר ב-Vercel, אז אי אפשר לשמור כאן כלום עדיין.' : `לא ניתן לטעון את המחסן (${esc(e.message)}).`}</p>`;
    return;
  }
  const media = data.files.filter((f) => IMAGE.test(f.name) || VIDEO.test(f.name));
  const others = data.files.filter((f) => !media.includes(f));
  const links = data.items.filter((i) => i.type === 'link');
  const notes = data.items.filter((i) => i.type === 'note');

  box.innerHTML = [
    section('links', 'קישורים', links.length, `<ul class="ag-list">${links.map((l) => `
      <li><div class="ag-row">
        <span class="ag-row-icon" style="--ag-tile:var(--blue)">${ICON.link}</span>
        <a class="ag-row-body" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">
          <span class="ag-row-title">${esc(l.title || hostOf(l.url))}</span><span class="ag-row-subtitle ltr">${esc(l.url)}</span></a>
        ${btn(ICON.copy, 'העתקה', `data-copy="${esc(l.url)}"`)}${del(l.path, l.title || hostOf(l.url))}
      </div></li>`).join('')}</ul>`),
    section('media', 'תמונות וסרטונים', media.length, `<div class="vault-gallery">${media.map((f) => `
      <figure class="vault-shot">${VIDEO.test(f.name)
        ? `<video src="${fileUrl(f.path)}#t=0.1" preload="metadata" muted playsinline data-view="${esc(f.path)}"></video>`
        : `<img src="${fileUrl(f.path)}" loading="lazy" alt="${esc(f.name)}" data-view="${esc(f.path)}">`}
        <figcaption>${linkBtn(ICON.down, 'הורדה', fileUrl(f.path, 1))}${del(f.path, f.name)}</figcaption></figure>`).join('')}</div>`),
    section('files', 'קבצים', others.length, `<ul class="ag-list">${others.map((f) => `
      <li><div class="ag-row">
        <span class="ag-row-icon" style="--ag-tile:var(--orange)">${ICON.file}</span>
        <a class="ag-row-body" href="${fileUrl(f.path)}" target="_blank" rel="noopener">
          <span class="ag-row-title">${esc(f.name)}</span><span class="ag-row-subtitle">${fmtSize(f.size)} · ${fmtDate(f.uploadedAt)}</span></a>
        ${linkBtn(ICON.down, 'הורדה', fileUrl(f.path, 1))}${del(f.path, f.name)}
      </div></li>`).join('')}</ul>`),
    section('notes', 'פתקים', notes.length, `<ul class="ag-list">${notes.map((n) => `
      <li><div class="ag-row vault-note">
        <span class="ag-row-icon" style="--ag-tile:var(--indigo)">${ICON.note}</span>
        <span class="ag-row-body">${n.title ? `<span class="ag-row-title">${esc(n.title)}</span>` : ''}
          <span class="vault-note-text">${esc(n.text)}</span><span class="ag-row-subtitle">${fmtDate(n.createdAt)}</span></span>
        ${btn(ICON.copy, 'העתקה', `data-copy="${esc(n.text)}"`)}${del(n.path, n.title || 'הפתק')}
      </div></li>`).join('')}</ul>`),
  ].join('');
  applyFilter();

  box.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => confirmDelete(b.dataset.del, b.dataset.name)));
  box.querySelectorAll('[data-copy]').forEach((b) => (b.onclick = async () => {
    try {
      await navigator.clipboard.writeText(b.dataset.copy);
      toast('הועתק');
    } catch {}
  }));
  box.querySelectorAll('[data-view]').forEach((m) => (m.onclick = () => {
    const v = document.createElement('div');
    v.className = 'ag-scrim vault-viewer';
    v.innerHTML = m.tagName === 'VIDEO'
      ? `<video src="${fileUrl(m.dataset.view)}" controls autoplay playsinline></video>`
      : `<img src="${fileUrl(m.dataset.view)}" alt="">`;
    v.onclick = (e) => e.target === v && v.remove();
    vaultEl.append(v);
  }));
}

// Modal layer: a scrim plus a sheet or alert, closed by the scrim, Escape or its own buttons.
function modal(html, from) {
  const scrim = document.createElement('div');
  scrim.className = 'ag-scrim';
  const wrap = document.createElement('div');
  wrap.innerHTML = html;
  const el = wrap.firstElementChild;
  vaultEl.append(scrim, el);
  window.AdamGlass?.morph(el, from, false);
  const onKey = (e) => e.key === 'Escape' && close();
  function close() {
    document.removeEventListener('keydown', onKey);
    scrim.remove();
    window.AdamGlass?.morph(el, from, true, () => el.remove());
    if (!window.AdamGlass) el.remove();
  }
  scrim.onclick = close;
  document.addEventListener('keydown', onKey);
  return { el, close };
}

function confirmDelete(path, name) {
  const { el, close } = modal(`<div class="ag-alert vault-alert ag-rise" role="alertdialog" aria-labelledby="vAlertT" dir="rtl">
      <div><h2 class="ag-alert-title" id="vAlertT">למחוק את "${esc(name)}"?</h2>
      <p class="ag-alert-message">אי אפשר לבטל את המחיקה.</p></div>
      <div class="ag-alert-actions">
        <button class="ag-btn" type="button" data-x>ביטול</button>
        <button class="ag-btn ag-btn--prominent ag-btn--destructive" type="button" data-ok>מחיקה</button>
      </div></div>`);
  el.querySelector('[data-x]').onclick = close;
  el.querySelector('[data-ok]').onclick = async () => {
    close();
    try {
      await api(`/api/vault?path=${encodeURIComponent(path)}`, { method: 'DELETE' });
      refresh();
    } catch (e) {
      toast(`המחיקה נכשלה: ${e.message}`);
    }
  };
  el.querySelector('[data-ok]').focus();
}

function itemSheet(type, from) {
  const isLink = type === 'link';
  const { el, close } = modal(`<form class="ag-sheet ag-sheet-docked vault-sheet" role="dialog" aria-labelledby="vSheetT" dir="rtl">
      <div class="ag-grabber"></div>
      <div class="ag-sheet-header">
        <button class="ag-btn ag-btn--icon" type="button" aria-label="ביטול" data-x>${ICON.close}</button>
        <h2 class="ag-sheet-title" id="vSheetT">${isLink ? 'קישור חדש' : 'פתק חדש'}</h2>
        <button class="ag-btn ag-btn--icon ag-btn--prominent" type="submit" aria-label="שמירה">${ICON.check}</button>
      </div>
      ${isLink
        ? `<label class="vault-field">כתובת<input class="ag-field ltr" name="url" type="url" placeholder="https://" required></label>
           <label class="vault-field">שם (לא חובה)<input class="ag-field" name="title" placeholder="למשל: מסמכים לבית הספר"></label>`
        : `<label class="vault-field">כותרת (לא חובה)<input class="ag-field" name="title"></label>
           <label class="vault-field">פתק<textarea class="ag-field" name="text" required></textarea></label>`}
    </form>`, from);
  el.querySelector('[data-x]').onclick = close;
  el.querySelector('input,textarea').focus();
  el.onsubmit = async (e) => {
    e.preventDefault();
    const body = isLink
      ? { type, url: el.url.value.trim(), title: el.title.value.trim() }
      : { type, text: el.text.value, title: el.title.value.trim() };
    try {
      await api('/api/vault', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      close();
      refresh();
    } catch (err) {
      toast(`השמירה נכשלה: ${err.message}`);
    }
  };
}

let uploader;
async function uploadFiles(files) {
  uploader ||= (await import('./vendor/blob-client.js')).upload;
  const box = vaultEl.querySelector('#vProgress');
  box.hidden = false;
  await Promise.all(files.map(async (file) => {
    const row = document.createElement('li');
    row.innerHTML = `<div class="ag-row"><span class="ag-row-icon" style="--ag-tile:var(--teal)">${ICON.upload}</span>
      <span class="ag-row-body"><span class="ag-row-title">${esc(file.name)}</span>
      <span class="vault-bar-track"><i></i></span></span></div>`;
    box.append(row);
    const bar = row.querySelector('i');
    const name = file.name.replace(/[\/\\\u0000-\u001f]/g, '_').slice(-150) || 'file';
    const folder = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    try {
      await uploader(`vault/files/${folder}/${name}`, file, {
        access: 'private',
        handleUploadUrl: '/api/upload',
        clientPayload: token,
        contentType: file.type || undefined,
        multipart: file.size > 50 * 1024 * 1024,
        onUploadProgress: ({ percentage }) => (bar.style.width = `${percentage}%`),
      });
      row.remove();
    } catch (e) {
      row.querySelector('.ag-row-title').textContent = `${file.name}: ההעלאה נכשלה (${e.message})`;
      row.querySelector('.ag-row-icon').style.setProperty('--ag-tile', 'var(--red)');
      setTimeout(() => row.remove(), 8000);
    }
  }));
  if (!box.children.length) box.hidden = true;
  refresh();
}
