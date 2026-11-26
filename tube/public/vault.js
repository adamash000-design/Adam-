import { esc, goHome } from './app.js';

const lockEl = document.getElementById('lock');
const vaultEl = document.getElementById('vault');
const KEYS = [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['0', '']];
const IMAGE = /\.(png|jpe?g|gif|webp|avif|bmp|svg|heic)$/i;
const VIDEO = /\.(mp4|webm|mov|m4v)$/i;

const ICONS = {
  lock: '<svg viewBox="0 0 24 24"><path d="M17 9V7A5 5 0 007 7v2H5v13h14V9zm-8-2a3 3 0 016 0v2H9zm8 13H7v-9h10z"/></svg>',
  link: '<svg viewBox="0 0 24 24"><path d="M10.6 13.4a1 1 0 010-1.4l3.4-3.4a1 1 0 111.4 1.4L12 13.4a1 1 0 01-1.4 0zm-2.1 6.1a4.5 4.5 0 01-3.2-7.7l2.1-2.1a1 1 0 011.4 1.4l-2.1 2.1a2.5 2.5 0 003.5 3.5l2.1-2.1a1 1 0 011.4 1.4l-2.1 2.1a4.5 4.5 0 01-3.1 1.4zm7.1-5.5a1 1 0 01-.7-1.7l2.1-2.1a2.5 2.5 0 00-3.5-3.5l-2.1 2.1a1 1 0 01-1.4-1.4l2.1-2.1a4.5 4.5 0 016.4 6.4l-2.1 2.1a1 1 0 01-.8.3z"/></svg>',
  note: '<svg viewBox="0 0 24 24"><path d="M5 3h10l4 4v14H5zm2 2v14h10V8h-3V5zm2 6h6v2H9zm0 4h6v2H9z"/></svg>',
  file: '<svg viewBox="0 0 24 24"><path d="M6 2h8l6 6v14H6zm2 2v16h10V9h-5V4z"/></svg>',
  upload: '<svg viewBox="0 0 24 24"><path d="M11 16V7.8l-3.6 3.6L6 10l6-6 6 6-1.4 1.4L13 7.8V16zm-6 4v-4h2v2h10v-2h2v4z"/></svg>',
  open: '<svg viewBox="0 0 24 24"><path d="M14 3h7v7h-2V6.4l-8.3 8.3-1.4-1.4L17.6 5H14zM5 5h6v2H7v10h10v-4h2v6H5z"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M11 4h2v8.2l3.6-3.6L18 10l-6 6-6-6 1.4-1.4 3.6 3.6zM5 18h14v2H5z"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><path d="M8 2h12v14h-2V4H8zM4 6h12v16H4zm2 2v12h8V8z"/></svg>',
  del: '<svg viewBox="0 0 24 24"><path d="M9 3h6l1 2h4v2H4V5h4zM6 9h12l-1 13H7zm2 2l.8 9h6.4l.8-9z"/></svg>',
};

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

/* ---------- Vault ---------- */

let token = '';

const fileUrl = (path, dl) => `/api/file?path=${encodeURIComponent(path)}&t=${encodeURIComponent(token)}${dl ? '&dl=1' : ''}`;

function fmtSize(n) {
  const u = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  while (n >= 1024 && i < u.length - 1) (n /= 1024), i++;
  return `${n.toFixed(i ? 1 : 0)} ${u[i]}`;
}
const fmtDate = (t) => new Date(t).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' });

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
  t.className = 'toast';
  t.textContent = msg;
  document.body.append(t);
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
  document.body.style.overflow = 'hidden';
  vaultEl.hidden = false;
  vaultEl.dir = 'rtl';
  vaultEl.innerHTML = `
    <div class="v-top">
      <h1>${ICONS.lock}המחסן שלי</h1>
      <button class="v-btn" id="vLock">${ICONS.lock}נעילה</button>
    </div>
    <div class="v-body">
      <div class="drop" id="vDrop">
        <div>גוררים לכאן קבצים, תמונות או סרטונים, או בוחרים פעולה:</div>
        <div class="v-actions">
          <button class="v-btn primary" id="vUpload">${ICONS.upload}העלאת קבצים</button>
          <button class="v-btn" id="vAddLink">${ICONS.link}הוספת קישור</button>
          <button class="v-btn" id="vAddNote">${ICONS.note}הוספת פתק</button>
        </div>
        <input type="file" id="vFile" multiple hidden>
      </div>
      <div class="progress" id="vProgress"></div>
      <div id="vContent"><p class="v-empty">טוען…</p></div>
    </div>`;
  vaultEl.querySelector('#vLock').onclick = lockVault;
  const input = vaultEl.querySelector('#vFile');
  vaultEl.querySelector('#vUpload').onclick = () => input.click();
  input.onchange = () => {
    uploadFiles([...input.files]);
    input.value = '';
  };
  vaultEl.querySelector('#vAddLink').onclick = () => itemDialog('link');
  vaultEl.querySelector('#vAddNote').onclick = () => itemDialog('note');

  const drop = vaultEl.querySelector('#vDrop');
  vaultEl.ondragover = (e) => {
    e.preventDefault();
    drop.classList.add('over');
  };
  vaultEl.ondragleave = (e) => e.target === vaultEl && drop.classList.remove('over');
  vaultEl.ondrop = (e) => {
    e.preventDefault();
    drop.classList.remove('over');
    if (e.dataTransfer.files.length) uploadFiles([...e.dataTransfer.files]);
  };
  refresh();
}

async function refresh() {
  const box = vaultEl.querySelector('#vContent');
  if (!box) return;
  let data;
  try {
    data = await api('/api/vault');
  } catch (e) {
    if (token) box.innerHTML = `<p class="v-empty">לא ניתן לטעון את המחסן (${esc(e.message)}).</p>`;
    return;
  }
  const media = data.files.filter((f) => IMAGE.test(f.name) || VIDEO.test(f.name));
  const others = data.files.filter((f) => !media.includes(f));
  const links = data.items.filter((i) => i.type === 'link');
  const notes = data.items.filter((i) => i.type === 'note');
  const sec = (title, count, body) => `<section class="v-sec"><h2>${title}<span>${count}</span></h2>${count ? body : '<p class="v-empty">אין עדיין.</p>'}</section>`;
  const delBtn = (path) => `<button class="mini-btn del" data-del="${esc(path)}" title="מחיקה">${ICONS.del}</button>`;

  box.innerHTML = [
    sec('קישורים', links.length, `<div class="v-list">${links.map((l) => `
      <div class="v-row"><span class="ic">${ICONS.link}</span>
        <a class="tx" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer"><b>${esc(l.title || new URL(l.url).hostname)}</b><small>${esc(l.url)}</small></a>
        <button class="mini-btn" data-copy="${esc(l.url)}" title="העתקה">${ICONS.copy}</button>${delBtn(l.path)}</div>`).join('')}</div>`),
    sec('תמונות וסרטונים', media.length, `<div class="gallery">${media.map((f) => `
      <div class="tile">${VIDEO.test(f.name)
        ? `<video src="${fileUrl(f.path)}#t=0.1" preload="metadata" muted playsinline data-view="${esc(f.path)}"></video>`
        : `<img src="${fileUrl(f.path)}" loading="lazy" alt="${esc(f.name)}" data-view="${esc(f.path)}">`}
        <div class="tile-bar"><a class="mini-btn" href="${fileUrl(f.path, 1)}" title="הורדה">${ICONS.down}</a>${delBtn(f.path)}</div></div>`).join('')}</div>`),
    sec('קבצים', others.length, `<div class="v-list">${others.map((f) => `
      <div class="v-row"><span class="ic">${ICONS.file}</span>
        <div class="tx"><b>${esc(f.name)}</b><small>${fmtSize(f.size)} · ${fmtDate(f.uploadedAt)}</small></div>
        <a class="mini-btn" href="${fileUrl(f.path)}" target="_blank" rel="noopener" title="פתיחה">${ICONS.open}</a>
        <a class="mini-btn" href="${fileUrl(f.path, 1)}" title="הורדה">${ICONS.down}</a>${delBtn(f.path)}</div>`).join('')}</div>`),
    sec('פתקים', notes.length, `<div class="v-list">${notes.map((n) => `
      <div class="v-row note"><span class="ic">${ICONS.note}</span>
        <div class="tx">${n.title ? `<b>${esc(n.title)}</b>` : ''}<div class="note-text">${esc(n.text)}</div><small>${fmtDate(n.createdAt)}</small></div>
        <button class="mini-btn" data-copy="${esc(n.text)}" title="העתקה">${ICONS.copy}</button>${delBtn(n.path)}</div>`).join('')}</div>`),
  ].join('');

  box.querySelectorAll('[data-del]').forEach((b) => (b.onclick = async () => {
    if (!confirm('למחוק את הפריט הזה?')) return;
    try {
      await api(`/api/vault?path=${encodeURIComponent(b.dataset.del)}`, { method: 'DELETE' });
      refresh();
    } catch (e) {
      toast(`המחיקה נכשלה: ${e.message}`);
    }
  }));
  box.querySelectorAll('[data-copy]').forEach((b) => (b.onclick = async () => {
    try {
      await navigator.clipboard.writeText(b.dataset.copy);
      toast('הועתק');
    } catch {}
  }));
  box.querySelectorAll('[data-view]').forEach((m) => (m.onclick = () => {
    const v = document.createElement('div');
    v.className = 'viewer';
    v.innerHTML = m.tagName === 'VIDEO'
      ? `<video src="${fileUrl(m.dataset.view)}" controls autoplay playsinline></video>`
      : `<img src="${fileUrl(m.dataset.view)}" alt="">`;
    v.onclick = (e) => e.target === v && v.remove();
    vaultEl.append(v);
  }));
}

function itemDialog(type) {
  const back = document.createElement('div');
  back.className = 'dialog-back v-dialog';
  back.innerHTML = `<form class="dialog" dir="rtl">
      <h2>${type === 'link' ? 'הוספת קישור' : 'הוספת פתק'}</h2>
      ${type === 'link'
        ? '<input name="url" type="url" placeholder="https://..." required><input name="title" class="rtl" placeholder="שם (לא חובה)">'
        : '<input name="title" class="rtl" placeholder="כותרת (לא חובה)"><textarea name="text" placeholder="כתוב כאן…" required></textarea>'}
      <div class="row"><button type="button" class="txt-btn" data-x>ביטול</button><button class="txt-btn solid">שמירה</button></div>
    </form>`;
  vaultEl.append(back);
  const form = back.querySelector('form');
  form.querySelector('input,textarea').focus();
  const close = () => back.remove();
  back.querySelector('[data-x]').onclick = close;
  back.onclick = (e) => e.target === back && close();
  form.onsubmit = async (e) => {
    e.preventDefault();
    const body = type === 'link'
      ? { type, url: form.url.value.trim(), title: form.title.value.trim() }
      : { type, text: form.text.value, title: form.title.value.trim() };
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
  await Promise.all(files.map(async (file) => {
    const row = document.createElement('div');
    row.className = 'prog';
    row.innerHTML = `<span>${esc(file.name)}</span><div class="bar"><i></i></div>`;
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
      row.classList.add('err');
      row.querySelector('span').textContent = `${file.name}: ההעלאה נכשלה (${e.message})`;
      setTimeout(() => row.remove(), 8000);
    }
  }));
  refresh();
}
