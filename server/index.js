// Body as Temple on your own machine: serves the app, accounts, sync, photos, messages and reminders from one PostgreSQL database.
import http from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import pg from 'pg';
import webpush from 'web-push';
import food from '../api/food.js';
import unfurl from '../api/unfurl.js';
import youtube from '../api/youtube.js';
import { checkPassword, hashPassword, hashToken, newToken } from './auth.js';
import { buildQuery } from './query.js';
import { fetchOldAccount } from './move.js';

const { DATABASE_URL, APP_ORIGIN = 'http://localhost:3700', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, PORT = '3700' } = process.env;
const ROOT = new URL('..', import.meta.url).pathname, DAYS = 180;
const HOSTS = new Set([new URL(APP_ORIGIN).host, `localhost:${PORT}`, `127.0.0.1:${PORT}`]);
const db = new pg.Pool({ connectionString: DATABASE_URL, max: 10 });
db.on('error', (e) => console.error('database:', e.message));
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const fail = (status, message, code) => Object.assign(new Error(message), { status, code });

// ── Database setup ──
let types = {};
async function setup() {
  for (;;) { try { await db.query('select 1'); break; } catch (e) { console.error('waiting for the database:', e.message); await wait(3000); } }
  const c = await db.connect();
  try {
    await c.query('begin'); await c.query('select pg_advisory_xact_lock(7301)');
    if (!(await c.query("select to_regclass('public.profiles') as t")).rows[0].t) { await c.query(readFileSync(join(ROOT, 'server/schema.sql'), 'utf8')); console.log('database created'); }
    await c.query('commit');
  } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
  const { rows } = await db.query("select table_name t, column_name c, data_type d from information_schema.columns where table_schema = 'public'");
  rows.forEach((r) => { (types[r.t] ||= {})[r.c] = r.d; });
}
async function tx(fn) {
  const c = await db.connect();
  try { await c.query('begin'); const out = await fn(c); await c.query('commit'); return out; } catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); }
}
// Run as the signed-in person, under the row rules.
const asUser = (uid, query) => tx(async (c) => { await c.query("select set_config('app.uid', $1, true)", [uid]); await c.query('set local role body_temple_user'); return c.query(query); });

// ── Sessions ──
const cookie = (v, age) => `bat=${v}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
const tokenOf = (req) => /(?:^|;\s*)bat=([\w-]{20,})/.exec(req.headers.cookie || '')?.[1];
async function userOf(req) {
  const t = tokenOf(req); if (!t) return null;
  const { rows } = await db.query('select u.id, u.email, s.expires_at from auth.sessions s join auth.users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()', [hashToken(t)]);
  return rows[0] || null;
}
async function signIn(res, user) {
  const t = newToken();
  await db.query("insert into auth.sessions values ($1, $2, now() + $3 * interval '1 day')", [hashToken(t), user.id, DAYS]);
  res.setHeader('Set-Cookie', cookie(t, DAYS * 86400));
  return { user: { id: user.id, email: user.email } };
}
const tries = new Map();
function limit(key) {
  const now = Date.now(), list = (tries.get(key) || []).filter((t) => now - t < 15 * 60e3);
  if (list.length >= 10) throw fail(429, 'Too many tries. Wait 15 minutes and try again.');
  tries.set(key, [...list, now]);
}
setInterval(() => { for (const [k, l] of tries) if (Date.now() - l.at(-1) > 15 * 60e3) tries.delete(k); }, 60e3).unref();
function creds(b) {
  const email = String(b.email || '').trim().toLowerCase(), password = String(b.password || '');
  if (!/^[^\s@]+@[^\s@]+$/.test(email) || email.length > 200) throw fail(400, 'Enter a valid email address.');
  if (password.length < 8 || password.length > 200) throw fail(400, 'Use at least 8 characters for your password.');
  return { email, password };
}
const TAKEN = 'There is already an account with that email here. Sign in instead.';

// ── Live messages and notifications ──
const streams = new Map();
if (VAPID_PUBLIC_KEY) webpush.setVapidDetails(APP_ORIGIN.startsWith('https') ? APP_ORIGIN : 'https://localhost', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
const PUSH_HOST = /^(fcm\.googleapis\.com|[\w.-]+\.push\.apple\.com|[\w.-]+\.push\.services\.mozilla\.com|[\w.-]+\.notify\.windows\.com)$/;
async function flushPush() {
  const { rows } = await db.query("delete from private.outbox returning user_id, payload, created_at > now() - interval '30 minutes' as fresh");
  for (const r of rows.filter((x) => x.fresh)) {
    const subs = (await db.query('select endpoint, p256dh, auth from public.push_subscriptions where user_id = $1', [r.user_id])).rows;
    await Promise.all(subs.map((s) => webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(r.payload), { TTL: 6 * 3600, urgency: 'high', timeout: 10000 })
      .catch((e) => (e.statusCode === 404 || e.statusCode === 410 ? db.query('delete from public.push_subscriptions where endpoint = $1', [s.endpoint]) : console.error('push:', e.statusCode || e.message)))));
  }
}
async function listen() {
  const c = new pg.Client({ connectionString: DATABASE_URL, keepAlive: true });
  let over = false; const again = () => { if (!over) { over = true; c.end().catch(() => {}); setTimeout(listen, 3000); } };
  c.on('error', again); c.on('end', again);
  c.on('notification', async (n) => {
    try {
      if (n.channel === 'push') { await flushPush(); return; }
      const m = (await db.query('select * from public.messages where id = $1', [n.payload])).rows[0];
      for (const res of streams.get(m?.recipient_id) || []) res.write(`data: ${JSON.stringify(m)}\n\n`);
    } catch (e) { console.error('live:', e.message); }
  });
  try { await c.connect(); await c.query('listen message'); await c.query('listen push'); } catch { again(); }
}
async function tick() {
  try { await db.query('select private.tick()'); await flushPush(); await db.query('delete from auth.sessions where expires_at < now()'); } catch (e) { console.error('reminders:', e.message); }
}

// ── Requests ──
async function body(req, max) {
  const parts = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > max) throw fail(413, 'That is too large.'); parts.push(c); }
  return Buffer.concat(parts);
}
const json = async (req) => { try { return JSON.parse((await body(req, 30e6)).toString() || '{}'); } catch (e) { throw e.status ? e : fail(400, 'bad request'); } };
const MIME = [[/^\x89PNG/, 'image/png'], [/^\xff\xd8\xff/, 'image/jpeg'], [/^GIF8/, 'image/gif'], [/^RIFF....WEBP/s, 'image/webp']];
export const sniff = (b) => MIME.find(([re]) => re.test(b.subarray(0, 12).toString('latin1')))?.[1];
const savePhoto = (c, uid, path, bytes, mime) => c.query('insert into public.avatars (path, user_id, mime, bytes) values ($1, $2, $3, $4)', [path, uid, mime, bytes]);

const RPC = {
  register_push: (a) => { if (!PUSH_HOST.test(new URL(a.p_endpoint).hostname)) throw fail(400, 'This browser’s notification service isn’t supported.'); return ['select public.register_push($1, $2, $3)', [a.p_endpoint, a.p_p256dh, a.p_auth]]; },
  notify_me: (a) => ['select public.notify_me($1, $2, $3)', [a.p_kind, a.p_title, a.p_body]],
  test_push: () => ['select public.test_push()', []],
};

async function api(req, res, url) {
  const p = url.pathname, send = (o, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json', ...(res.getHeader('Cache-Control') ? {} : { 'Cache-Control': 'no-store' }) }); res.end(JSON.stringify(o)); };
  if (p === '/api/health') { await db.query('select 1'); return send({ ok: true }); }
  if (p === '/api/config') return send({ vapid: VAPID_PUBLIC_KEY || null });
  const open = { '/api/food': food, '/api/unfurl': unfurl, '/api/youtube': youtube }[p];
  if (open) {
    req.query = Object.fromEntries(url.searchParams);
    const shim = { setHeader: (k, v) => { if (k !== 'Cache-Control') res.setHeader(k, v); }, status: (s) => ({ json: (o) => send(o, s), end: () => { res.writeHead(s); res.end(); } }) };
    return open(req, shim);
  }
  if (req.method === 'POST' && p === '/api/auth/signup') {
    const { email, password } = creds(await json(req)); limit('signup');
    const { rows } = await db.query('insert into auth.users (email, password) values ($1, $2) on conflict do nothing returning id, email', [email, await hashPassword(password)]);
    if (!rows[0]) throw fail(409, TAKEN);
    return send(await signIn(res, rows[0]));
  }
  if (req.method === 'POST' && p === '/api/auth/signin') {
    const { email, password } = creds(await json(req)); limit('in:' + email);
    const u = (await db.query('select id, email, password from auth.users where email = $1', [email])).rows[0];
    if (!await checkPassword(password, u?.password)) throw fail(401, 'That email and password don’t match.');
    tries.delete('in:' + email);
    return send(await signIn(res, u));
  }
  if (req.method === 'POST' && p === '/api/auth/move') {
    const { email, password } = creds(await json(req)); limit('move:' + email);
    if ((await db.query('select 1 from auth.users where email = $1', [email])).rowCount) throw fail(409, TAKEN);
    const old = await fetchOldAccount(email, password), pw = await hashPassword(password);
    await tx(async (c) => {
      await c.query('insert into auth.users (id, email, password) values ($1, $2, $3)', [old.id, email, pw]);
      if (old.photo) { const mime = sniff(old.photo), path = `${old.id}/${Date.now()}.${mime?.split('/')[1]}`; if (mime) { await savePhoto(c, old.id, path, old.photo, mime); old.rows.profiles.avatar_url = `/avatars/${path}`; } }
      for (const [table, row] of Object.entries(old.rows)) {
        if (!row) continue;
        const values = Object.fromEntries(Object.entries(row).filter(([k]) => Object.hasOwn(types[table], k)));
        await c.query(buildQuery({ table, op: 'insert', values }, types));
      }
    });
    return send({ ...await signIn(res, { id: old.id, email }), moved: old.counts });
  }
  const me = await userOf(req);
  if (p === '/api/auth/me') {
    // Renew a session that is in use, so a phone that opens the app regularly stays signed in.
    if (me && me.expires_at - Date.now() < (DAYS - 30) * 86400e3) { const t = tokenOf(req); await db.query("update auth.sessions set expires_at = now() + $2 * interval '1 day' where token_hash = $1", [hashToken(t), DAYS]); res.setHeader('Set-Cookie', cookie(t, DAYS * 86400)); }
    return send({ user: me && { id: me.id, email: me.email } });
  }
  if (req.method === 'POST' && p === '/api/auth/signout') { const t = tokenOf(req); if (t) await db.query('delete from auth.sessions where token_hash = $1', [hashToken(t)]); res.setHeader('Set-Cookie', cookie('', 0)); return send({}); }
  if (!me) throw fail(401, 'Please sign in again.');
  if (p === '/api/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' }); res.write('retry: 5000\n\n');
    const set = streams.get(me.id) || new Set(); set.add(res); streams.set(me.id, set);
    const beat = setInterval(() => res.write(': \n\n'), 25000);
    res.on('close', () => { clearInterval(beat); set.delete(res); if (!set.size) streams.delete(me.id); });
    return undefined;
  }
  if (req.method !== 'POST') throw fail(404, 'not found');
  if (p === '/api/db') {
    const q = await json(req), r = await asUser(me.id, buildQuery(q, types));
    return send({ data: q.count ? null : r.rows, count: q.count ? r.rows[0].n : null });
  }
  if (p.startsWith('/api/rpc/')) {
    const name = p.slice(9); if (!Object.hasOwn(RPC, name)) throw fail(404, 'not found');
    const [text, values] = RPC[name](await json(req)); const r = await asUser(me.id, { text, values });
    return send({ data: Object.values(r.rows[0] || {})[0] ?? null });
  }
  if (p === '/api/avatar') {
    const path = url.searchParams.get('path') || '', bytes = await body(req, 3 * 1024 * 1024), mime = sniff(bytes);
    if (!path.startsWith(me.id + '/') || !/^[\w-]+\/\w+\.\w{2,5}$/.test(path)) throw fail(400, 'bad path');
    if (!mime) throw fail(400, 'Use a JPG, PNG, WebP or GIF photo.');
    await savePhoto(db, me.id, path, bytes, mime);
    return send({});
  }
  throw fail(404, 'not found');
}

// ── App files, read once and compressed ──
const KIND = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const files = new Map();
function loadFiles() {
  const dist = join(ROOT, 'dist');
  for (const f of readdirSync(dist, { recursive: true, withFileTypes: true })) {
    if (!f.isFile()) continue;
    const full = join(f.parentPath, f.name), ext = extname(f.name), raw = readFileSync(full), text = /^\.(html|js|css|json|svg|webmanifest|txt)$/.test(ext);
    files.set('/' + relative(dist, full), { raw, type: KIND[ext] || 'application/octet-stream', br: text && brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }), gzip: text && gzipSync(raw) });
  }
}
async function page(req, res, path) {
  if (path.startsWith('/avatars/')) {
    const r = await userOf(req) && (await db.query('select mime, bytes from public.avatars where path = $1', [path.slice(9)])).rows[0];
    if (!r) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': r.mime, 'Cache-Control': 'private, max-age=31536000, immutable' }); res.end(r.bytes); return;
  }
  const f = files.get(path) || (extname(path) ? null : files.get('/index.html'));
  if (!f) { res.writeHead(404); res.end('Not found'); return; }
  const a = String(req.headers['accept-encoding'] || ''), enc = f.br && /\bbr\b/.test(a) ? 'br' : f.gzip && /\bgzip\b/.test(a) ? 'gzip' : null;
  res.writeHead(200, { 'Content-Type': f.type, Vary: 'Accept-Encoding', 'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache', ...(enc ? { 'Content-Encoding': enc } : {}) });
  res.end(req.method === 'HEAD' ? undefined : enc ? f[enc] : f.raw);
}

const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('X-Frame-Options', 'DENY'); res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  try {
    const url = new URL(req.url, 'http://x');
    if (!HOSTS.has(req.headers.host)) throw fail(421, 'wrong address');
    if (!['GET', 'HEAD', 'POST'].includes(req.method)) throw fail(405, 'not allowed');
    // Only the app's own pages may change anything.
    if (req.method === 'POST' && (!req.headers.origin || new URL(req.headers.origin).host !== req.headers.host)) throw fail(403, 'not allowed');
    await (url.pathname.startsWith('/api/') ? api(req, res, url) : page(req, res, decodeURIComponent(url.pathname)));
  } catch (e) {
    const db4 = /^(22|23|42501)/.test(e.code || ''), status = e.status || (db4 ? 400 : e instanceof URIError || e.code === 'ERR_INVALID_URL' ? 400 : 500);
    if (status === 500) console.error(req.method, req.url.split('?')[0], e.message);
    if (res.headersSent) { res.end(); return; }
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ error: { message: status === 500 ? 'Something went wrong on the server.' : e.message, code: e.code } }));
  }
});

loadFiles(); await setup(); await listen(); tick(); setInterval(tick, 60e3);
server.listen(Number(PORT), process.env.BIND || '127.0.0.1', () => console.log(`ready on port ${PORT}`));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { server.close(); process.exit(0); });
