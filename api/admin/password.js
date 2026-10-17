import { send, methodOnly, authed } from '../_lib.js';

// On Vercel the password lives in the CMS_PASSWORD environment variable, so it is changed there.
export default function handler(req, res) {
  if (!methodOnly(req, res, 'POST')) return;
  if (!authed(req, res)) return;
  send(res, 400, { error: 'On Vercel the password is set in the project settings: change CMS_PASSWORD under Settings, Environment Variables, then redeploy.' });
}
