// Destination in : pages/api/admin/notify-test.js  (NEW file)
//
// Open https://www.bazaar.et/api/admin/notify-test while signed in as admin (or
// http://localhost:3000/api/admin/notify-test locally). It sends one test message to every chat id and
// tells you what is wrong if nothing arrives. It never shows the bot token.
import { requireAdmin } from '../../../utils/requireAdmin';
import { testTelegram } from '../../../utils/notify';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ message: 'Method not allowed' });
  }
  if (!(await requireAdmin(req, res))) return;
  res.setHeader('Cache-Control', 'no-store');
  return res.json(await testTelegram());
}