// Public: the edited values the site layers over its built-in defaults.
import { send, methodOnly, hasBlob, readJson } from './_lib.js';

export default async function handler(req, res) {
  if (!methodOnly(req, res, 'GET')) return;
  if (!hasBlob()) return send(res, 200, { overrides: {} });
  try { send(res, 200, { overrides: await readJson('cms/content.json', {}) }); }
  catch { send(res, 200, { overrides: {} }); }   // the site still works with its built-in content
}
