// Where the SMTP settings saved from the admin live on Vercel: one small file in Blob, with the password encrypted.
import { hasBlob, readJson, writeJson, listBlobs, deleteBlobs } from './_lib.js';
import { resolveMail } from './_mail.js';

const FILE = 'cms/mail.json';
export const loadStored = async () => (hasBlob() ? readJson(FILE, null) : null);
export const saveStored = (obj) => writeJson(FILE, obj);
export async function clearStored() {
  const b = (await listBlobs(FILE, 5)).find((x) => x.pathname === FILE);
  if (b) await deleteBlobs([b.url]);
}
export const loadCfg = async () => resolveMail(await loadStored(), process.env.CMS_SECRET);
