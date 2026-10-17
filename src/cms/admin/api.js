const KEY = 'cms-token';
export const getToken = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
export const setToken = (t) => { try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch { /* private mode */ } };

export class AuthError extends Error {}

async function req(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), Authorization: `Bearer ${getToken()}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && url.startsWith('/api/admin')) throw new AuthError(data.error || 'Not signed in');
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  login: (password) => req('POST', '/api/login', { password }),
  content: () => req('GET', '/api/admin/content'),
  save: (set, unset) => req('PUT', '/api/admin/content', { set, unset }),
  media: () => req('GET', '/api/admin/media'),
  deleteMedia: (name) => req('DELETE', `/api/admin/media?name=${encodeURIComponent(name)}`),
  mail: () => req('GET', '/api/admin/mail'),
  saveMail: (body) => req('PUT', '/api/admin/mail', body),
  clearMail: () => req('DELETE', '/api/admin/mail'),
  testMail: () => req('POST', '/api/admin/mail', {}),
  leads: () => req('GET', '/api/admin/leads'),
  deleteLead: (id) => req('DELETE', `/api/admin/leads?id=${encodeURIComponent(id)}`),
  history: () => req('GET', '/api/admin/history'),
  restore: (id) => req('POST', '/api/admin/restore', { id }),
  password: (current, next) => req('POST', '/api/admin/password', { current, next }),
  // On Vercel files go straight from the browser to Vercel Blob; on your own server they go through it (and get converted)
  upload(file, onProgress) { return __ON_VERCEL__ ? uploadToBlob(file, onProgress) : uploadToServer(file, onProgress); },
}

const IMG_RE = /\.(jpe?g|png|webp|gif|avif|svg)$/i;
const VID_RE = /\.(mp4|webm|mov|m4v)$/i;
const slugify = (n) => n.toLowerCase().replace(/\.[^.]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'file';

// A still frame from the video, made in the browser, used as its poster image
async function posterFor(file) {
  const url = URL.createObjectURL(file);
  try {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
    await new Promise((ok, bad) => { v.onloadeddata = ok; v.onerror = bad; setTimeout(bad, 15000); });
    await new Promise((ok) => { v.onseeked = ok; v.currentTime = Math.min(1, (v.duration || 2) / 2); setTimeout(ok, 4000); });
    const w = 540, h = Math.round((w * v.videoHeight) / v.videoWidth) || 960;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(v, 0, 0, w, h);
    return await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.82));
  } finally { URL.revokeObjectURL(url); }
}

async function uploadToBlob(file, onProgress) {
  const isVid = VID_RE.test(file.name), isImg = IMG_RE.test(file.name);
  if (!isVid && !isImg) throw new Error('Only images and videos are allowed');
  const { upload } = await import('@vercel/blob/client');
  const common = { access: 'public', handleUploadUrl: '/api/admin/upload-token', clientPayload: getToken() };
  const base = slugify(file.name), ext = file.name.split('.').pop().toLowerCase();
  let blobInfo;
  try {
    blobInfo = await upload(`uploads/${base}.${ext}`, file, { ...common, multipart: file.size > 20 * 1024 * 1024, onUploadProgress: ({ percentage }) => onProgress && onProgress(percentage / 100) });
  } catch (e) {
    if (/not signed in/i.test(e.message)) throw new AuthError('Not signed in');
    throw new Error(e.message || 'Upload failed');
  }
  let poster = null;
  if (isVid) {
    try {
      const pb = await posterFor(file);
      if (pb) poster = (await upload(`uploads/${base}-poster.jpg`, pb, { ...common, contentType: 'image/jpeg' })).url;
    } catch { /* the video still works without a poster */ }
  }
  return { url: blobInfo.url, name: blobInfo.pathname, type: isVid ? 'video' : 'image', poster, size: file.size, converted: false };
}

// XHR rather than fetch so the browser can report upload progress
const uploadToServer = (file, onProgress) => api.__server(file, onProgress);
api.__server = function (file, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/admin/upload');
      xhr.setRequestHeader('Authorization', `Bearer ${getToken()}`);
      xhr.upload.onprogress = (e) => e.lengthComputable && onProgress && onProgress(e.loaded / e.total);
      xhr.onload = () => {
        let data = {};
        try { data = JSON.parse(xhr.responseText); } catch { /* ignore */ }
        if (xhr.status === 401) return reject(new AuthError('Not signed in'));
        xhr.status >= 200 && xhr.status < 300 ? resolve(data) : reject(new Error(data.error || `Upload failed (${xhr.status})`));
      };
      xhr.onerror = () => reject(new Error('Network error during upload'));
      const fd = new FormData();
      fd.append('file', file);
      xhr.send(fd);
    });
};
