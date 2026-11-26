import { put } from '@vercel/blob';
import { issueToken, json, pinMatches } from '../lib/auth.js';
import { readJson } from '../lib/blob.js';

// Wrong codes are counted in the store so a 4-digit PIN can't be brute-forced.
const LOCK_PATH = 'system/lock.json';
const MAX_FAILS = 10;
const WINDOW_MS = 60 * 60 * 1000;

export async function POST(request) {
  if (!process.env.VAULT_PIN) return json({ error: 'not-configured' }, 503);

  let pin = '';
  try {
    ({ pin } = await request.json());
  } catch {}

  const now = Date.now();
  let lock = null;
  try {
    lock = await readJson(LOCK_PATH);
  } catch {}
  const fails = (lock?.fails || []).filter((t) => now - t < WINDOW_MS);
  if (fails.length >= MAX_FAILS) return json({ error: 'locked' }, 429);

  if (/^\d{4}$/.test(String(pin)) && pinMatches(pin)) {
    return json({ token: issueToken() });
  }

  fails.push(now);
  await put(LOCK_PATH, JSON.stringify({ fails }), {
    access: 'private',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json',
  });
  await new Promise((r) => setTimeout(r, 700));
  return json({ error: 'wrong' }, 401);
}
