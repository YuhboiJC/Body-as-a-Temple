import webpush from 'web-push';

const SUPABASE_URL = 'https://cmxsufhcoqyzewkzuwwv.supabase.co';
const SUPABASE_KEY = 'sb_publishable_UCeBKXhrBAq6_G5lHvNi3A_CTFG8WTw';

// Called only by the database (pg_net) with a shared secret. Signs and delivers Web Push messages.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const secret = process.env.PUSH_SECRET;
  if (!secret || req.headers['x-push-secret'] !== secret) return res.status(401).end();

  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'https://body-as-a-temple.vercel.app',
    process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);

  const { subs = [], payload = {} } = req.body || {};
  const gone = [];
  await Promise.all(subs.map((s) =>
    webpush.sendNotification(s, JSON.stringify(payload), { TTL: 6 * 3600, urgency: 'high' }).catch((e) => {
      if (e.statusCode === 404 || e.statusCode === 410) gone.push(s.endpoint);
    })));

  if (gone.length) {
    await fetch(`${SUPABASE_URL}/rest/v1/rpc/prune_push`, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_secret: secret, p_endpoints: gone }),
    }).catch(() => {});
  }
  res.status(200).json({ sent: subs.length - gone.length, pruned: gone.length });
}
