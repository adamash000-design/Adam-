import { handleUpload } from '@vercel/blob/client';
import { FILE_PATH, json, verifyToken } from '../lib/auth.js';

export async function POST(request) {
  try {
    const body = await request.json();
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        if (!verifyToken(clientPayload)) throw new Error('unauthorized');
        if (!FILE_PATH.test(pathname)) throw new Error('bad-path');
        return {
          addRandomSuffix: false,
          allowOverwrite: false,
          maximumSizeInBytes: 500 * 1024 * 1024,
        };
      },
      onUploadCompleted: async () => {},
    });
    return Response.json(result);
  } catch (err) {
    return json({ error: String(err?.message || err) }, 400);
  }
}
