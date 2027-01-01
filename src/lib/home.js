// Talks to the self-hosted server. Offers the same calls as the Supabase client, for the parts this app uses.
const KEY = 'bat_user';
const saved = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
const save = (u) => { try { if (u) localStorage.setItem(KEY, JSON.stringify(u)); else localStorage.removeItem(KEY); } catch { /* storage unavailable */ } };
const sessionOf = (u) => (u ? { user: u } : null);
const watchers = new Set(), tell = (event, u) => watchers.forEach((f) => f(event, sessionOf(u)));

async function call(path, body, raw) {
  try {
    const r = await fetch(path, body === undefined ? { signal: AbortSignal.timeout(15000) } : { method: 'POST', headers: raw ? {} : { 'Content-Type': 'application/json' }, body: raw ? body : JSON.stringify(body), signal: AbortSignal.timeout(30000) });
    const j = await r.json();
    // A session that ran out keeps this device's data, unlike signing out.
    if (r.status === 401 && !path.startsWith('/api/auth/') && saved()) { save(null); tell('EXPIRED', null); }
    return r.ok ? { ...j, error: null } : { data: null, error: j.error || { message: 'Something went wrong' } };
  } catch { return { data: null, error: { message: 'Can’t reach your server. Check that Tailscale is on.', offline: true } }; }
}
const enter = (path) => async ({ email, password }) => {
  const r = await call(path, { email, password });
  if (r.error) return { data: {}, error: r.error };
  save(r.user); tell('SIGNED_IN', r.user);
  return { data: { session: sessionOf(r.user), moved: r.moved }, error: null };
};

class Query {
  constructor(table) { this.q = { table, op: 'select', filters: [] }; }
  select(cols = '*', o = {}) { this.q.cols = cols; if (this.q.op !== 'select') this.q.returning = true; if (o.head) this.q.count = true; return this; }
  insert(v) { this.q.op = 'insert'; this.q.values = v; return this; }
  upsert(v) { this.q.op = 'upsert'; this.q.values = v; return this; }
  update(v) { this.q.op = 'update'; this.q.values = v; return this; }
  delete() { this.q.op = 'delete'; return this; }
  or(s) { this.q.or = s; return this; }
  order(c, o = {}) { this.q.order = [c, o.ascending !== false]; return this; }
  limit(n) { this.q.limit = n; return this; }
  maybeSingle() { this.one = true; return this; }
  single() { this.one = true; return this; }
  then(ok, no) { return call('/api/db', this.q).then((r) => (this.one && !r.error ? { ...r, data: r.data[0] || null } : r)).then(ok, no); }
}
for (const op of ['eq', 'neq', 'is', 'in']) Query.prototype[op] = function filter(c, v) { this.q.filters.push([op, c, v]); return this; };

let source = null; const channels = new Set();
function live() {
  if (channels.size && !source) { source = new EventSource('/api/events'); source.onmessage = (e) => { const m = { new: JSON.parse(e.data) }; channels.forEach((c) => c.fns.forEach((f) => f(m))); }; }
  if (!channels.size && source) { source.close(); source = null; }
}

export const supabase = {
  home: true,
  vapidKey: async () => { const r = await call('/api/config'); if (!r.vapid) throw new Error('Notifications aren’t set up on your server.'); return r.vapid; },
  from: (t) => new Query(t),
  rpc: (name, args = {}) => call('/api/rpc/' + name, args),
  auth: {
    getSession: async () => { const r = await call('/api/auth/me'); if (r.error) return { data: { session: sessionOf(saved()) } }; save(r.user); return { data: { session: sessionOf(r.user) } }; },
    onAuthStateChange: (f) => { watchers.add(f); return { data: { subscription: { unsubscribe: () => watchers.delete(f) } } }; },
    signUp: enter('/api/auth/signup'), signInWithPassword: enter('/api/auth/signin'), moveAccount: enter('/api/auth/move'),
    signOut: async () => { const r = await call('/api/auth/signout', {}); if (r.error) return r; save(null); tell('SIGNED_OUT', null); return { error: null }; },
  },
  channel: () => { const c = { fns: [], on(_e, _f, fn) { c.fns.push(fn); return c; }, subscribe() { channels.add(c); live(); return c; } }; return c; },
  removeChannel: (c) => { channels.delete(c); live(); },
  storage: { from: () => ({ upload: (path, file) => call('/api/avatar?path=' + encodeURIComponent(path), file, true), getPublicUrl: (path) => ({ data: { publicUrl: '/avatars/' + path } }) }) },
};
