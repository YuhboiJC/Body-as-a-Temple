// Copies one person's account from the original Supabase site, signed in as that person with their own password.
const OLD = process.env.OLD_URL || 'https://cmxsufhcoqyzewkzuwwv.supabase.co';
const KEY = process.env.OLD_KEY || 'sb_publishable_UCeBKXhrBAq6_G5lHvNi3A_CTFG8WTw';
const err = (status, m) => Object.assign(new Error(m), { status });

export async function fetchOldAccount(email, password) {
  const call = async (path, opt = {}) => { try { return await fetch(OLD + path, { ...opt, signal: AbortSignal.timeout(20000) }); } catch { throw err(502, 'The old site didn’t answer. Try again in a minute.'); } };
  const r = await call('/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
  if (r.status === 400 || r.status === 401) throw err(401, 'The old site didn’t accept that email and password.');
  if (!r.ok) throw err(502, 'The old site didn’t answer. Try again in a minute.');
  const { access_token: token, user } = await r.json(), headers = { apikey: KEY, Authorization: `Bearer ${token}` };
  const row = async (table, key) => { const x = await call(`/rest/v1/${table}?select=*&${key}=eq.${user.id}`, { headers }); if (!x.ok) throw err(502, 'Your data couldn’t be read from the old site. Nothing was changed.'); return (await x.json())[0]; };
  const [user_data, profiles, notif_settings] = await Promise.all([row('user_data', 'user_id'), row('profiles', 'id'), row('notif_settings', 'user_id')]);
  let photo = null;
  if (profiles?.avatar_url?.startsWith(OLD + '/')) { const x = await call(profiles.avatar_url.slice(OLD.length)); if (x.ok) photo = Buffer.from(await x.arrayBuffer()); }
  const d = user_data?.data || {}, n = (k) => (Array.isArray(d[k]) ? d[k].length : 0);
  return { id: user.id, photo, rows: { user_data, profiles, notif_settings }, counts: { meals: n('meals'), workouts: Object.keys(d.wkDone || {}).length, journal: n('journal'), progress: n('progress') } };
}
