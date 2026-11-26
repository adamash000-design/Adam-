import { createHmac, timingSafeEqual } from 'node:crypto';

const TOKEN_TTL_MS = 6 * 60 * 60 * 1000;

function secret() {
  const s = process.env.VAULT_SECRET || process.env.BLOB_READ_WRITE_TOKEN;
  if (!s) throw new Error('VAULT_SECRET or BLOB_READ_WRITE_TOKEN must be set');
  return s;
}

function sign(data) {
  return createHmac('sha256', secret()).update(data).digest('base64url');
}

function safeEqual(a, b) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function issueToken() {
  const data = `v1.${Date.now() + TOKEN_TTL_MS}`;
  return `${data}.${sign(data)}`;
}

export function verifyToken(token) {
  if (typeof token !== 'string') return false;
  const cut = token.lastIndexOf('.');
  if (cut < 0) return false;
  const data = token.slice(0, cut);
  const [version, exp] = data.split('.');
  if (version !== 'v1' || !(Number(exp) > Date.now())) return false;
  return safeEqual(token.slice(cut + 1), sign(data));
}

export function tokenFrom(request) {
  const header = request.headers.get('authorization') || '';
  if (header.startsWith('Bearer ')) return header.slice(7);
  return new URL(request.url).searchParams.get('t');
}

export function pinMatches(pin) {
  const real = process.env.VAULT_PIN;
  if (!real) return false;
  const digest = (v) => createHmac('sha256', 'pin').update(String(v)).digest('hex');
  return safeEqual(digest(pin), digest(real));
}

export function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
}

export const FILE_PATH = /^vault\/files\/[\w-]{6,64}\/[^/]{1,200}$/;
