import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const TOKEN_TTL_MS = 6 * 60 * 60 * 1000;
// The vault code is 1809 unless VAULT_PIN overrides it. Only its hash is kept here.
const DEFAULT_PIN_SHA256 = '4fc779c823fd37ed61f66a6ae37c9dffed06bb295f3902d2fa9d485aa741a724';
const FALLBACK_SECRET = '1f274266887773c0407906d0b11bbb05b41f3425bd25195c';

function secret() {
  return process.env.VAULT_SECRET || process.env.BLOB_READ_WRITE_TOKEN || FALLBACK_SECRET;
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
  const sha = (v) => createHash('sha256').update(String(v)).digest('hex');
  const real = process.env.VAULT_PIN ? sha(process.env.VAULT_PIN) : DEFAULT_PIN_SHA256;
  return safeEqual(sha(pin), real);
}

export function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
}

export const FILE_PATH = /^vault\/files\/[\w-]{6,64}\/[^/]{1,200}$/;
