// Files go from the browser straight to Vercel Blob (functions cannot take bodies over about 4.5 MB).
// This route only checks that the visitor is signed in, then hands out a short-lived upload token.
import { handleUpload } from '@vercel/blob/client';
import { send, methodOnly, verifyToken, configured, notConfigured } from '../_lib.js';

export default async function handler(req, res) {
  if (!methodOnly(req, res, 'POST')) return;
  if (!configured()) return notConfigured(res);
  try {
    const out = await handleUpload({
      body: req.body,
      request: req,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        if (!verifyToken(clientPayload)) throw new Error('Not signed in');
        if (!pathname.startsWith('uploads/')) throw new Error('Bad upload path');
        return { allowedContentTypes: ['image/*', 'video/*'], maximumSizeInBytes: 1024 * 1024 * 1024, addRandomSuffix: true };
      },
      onUploadCompleted: async () => {},
    });
    send(res, 200, out);
  } catch (e) { send(res, e.message === 'Not signed in' ? 401 : 400, { error: e.message }); }
}
