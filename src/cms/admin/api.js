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
  history: () => req('GET', '/api/admin/history'),
  restore: (id) => req('POST', '/api/admin/restore', { id }),
  password: (current, next) => req('POST', '/api/admin/password', { current, next }),
  // XHR rather than fetch so the browser can report upload progress
  upload(file, onProgress) {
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
  },
};
