import { del, put } from '@vercel/blob';
import { randomUUID } from 'node:crypto';
import { FILE_PATH, json, tokenFrom, verifyToken } from '../lib/auth.js';
import { listAll, readJson } from '../lib/blob.js';

const ITEM_PATH = /^vault\/items\/[\w-]+\.json$/;

export async function GET(request) {
  if (!verifyToken(tokenFrom(request))) return json({ error: 'unauthorized' }, 401);

  const [itemBlobs, fileBlobs] = await Promise.all([listAll('vault/items/'), listAll('vault/files/')]);
  const items = (
    await Promise.all(
      itemBlobs.map(async (b) => {
        try {
          const item = await readJson(b.pathname);
          return item && { ...item, path: b.pathname };
        } catch {
          return null;
        }
      })
    )
  )
    .filter(Boolean)
    .sort((a, b) => b.createdAt - a.createdAt);

  const files = fileBlobs
    .filter((b) => FILE_PATH.test(b.pathname))
    .map((b) => ({
      path: b.pathname,
      name: b.pathname.split('/').pop(),
      size: b.size,
      uploadedAt: new Date(b.uploadedAt).getTime(),
    }))
    .sort((a, b) => b.uploadedAt - a.uploadedAt);

  return json({ items, files });
}

export async function POST(request) {
  if (!verifyToken(tokenFrom(request))) return json({ error: 'unauthorized' }, 401);

  let body = {};
  try {
    body = await request.json();
  } catch {}

  let item;
  if (body.type === 'link') {
    let url;
    try {
      url = new URL(String(body.url));
    } catch {
      return json({ error: 'bad-url' }, 400);
    }
    if (!/^https?:$/.test(url.protocol)) return json({ error: 'bad-url' }, 400);
    item = { type: 'link', url: url.href, title: String(body.title || '').slice(0, 200) };
  } else if (body.type === 'note') {
    const text = String(body.text || '').trim();
    if (!text) return json({ error: 'empty' }, 400);
    item = { type: 'note', text: text.slice(0, 20000), title: String(body.title || '').slice(0, 200) };
  } else {
    return json({ error: 'bad-type' }, 400);
  }

  item.createdAt = Date.now();
  const pathname = `vault/items/${item.createdAt}-${randomUUID()}.json`;
  await put(pathname, JSON.stringify(item), {
    access: 'private',
    addRandomSuffix: false,
    contentType: 'application/json',
  });
  return json({ ...item, path: pathname });
}

export async function DELETE(request) {
  if (!verifyToken(tokenFrom(request))) return json({ error: 'unauthorized' }, 401);
  const path = new URL(request.url).searchParams.get('path') || '';
  if (!ITEM_PATH.test(path) && !FILE_PATH.test(path)) return json({ error: 'bad-path' }, 400);
  await del(path);
  return json({ ok: true });
}
