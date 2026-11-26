import { get } from '@vercel/blob';
import { FILE_PATH, json, tokenFrom, verifyToken } from '../lib/auth.js';

export async function GET(request) {
  if (!verifyToken(tokenFrom(request))) return json({ error: 'unauthorized' }, 401);
  const params = new URL(request.url).searchParams;
  const path = params.get('path') || '';
  if (!FILE_PATH.test(path)) return json({ error: 'bad-path' }, 400);

  const res = await get(path, { access: 'private' });
  if (!res || res.statusCode !== 200) return json({ error: 'not-found' }, 404);

  const name = encodeURIComponent(path.split('/').pop());
  return new Response(res.stream, {
    headers: {
      'content-type': res.blob.contentType || 'application/octet-stream',
      'content-disposition': `${params.get('dl') ? 'attachment' : 'inline'}; filename*=UTF-8''${name}`,
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}
