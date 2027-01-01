import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { buildQuery } from '../server/query.js';
import { getPage, isPublic } from '../server/safe-fetch.js';

test('queries only accept known names and always use parameters', () => {
  const t = { profiles: { id: 'uuid', username: 'text', showcase: 'jsonb' } };
  assert.throws(() => buildQuery({ table: 'users', op: 'select' }, t)); assert.throws(() => buildQuery({ table: 'constructor', op: 'select' }, t));
  assert.throws(() => buildQuery({ table: 'profiles', op: 'select', cols: 'id; drop table x' }, t));
  assert.throws(() => buildQuery({ table: 'profiles', op: 'select', or: '1=1' }, t));
  assert.throws(() => buildQuery({ table: 'profiles', op: 'delete' }, t));
  const q = buildQuery({ table: 'profiles', op: 'select', or: "username.ilike.%a'.b%,and(id.eq.1,username.eq.2)", limit: '5; x' }, t);
  assert.ok(!q.text.includes("a'") && q.values[0] === "%a'.b%" && q.text.includes('limit 1000'));
});
test('link previews cannot reach private addresses', async () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '100.100.1.1', '192.168.1.1', '172.20.0.1', '169.254.1.1', '::1', '::ffff:127.0.0.1', 'fd7a:115c:a1e0::1', 'fe80::1', '2002:7f00:1::']) assert.equal(isPublic(ip), false, ip);
  assert.ok(isPublic('1.1.1.1') && isPublic('2606:4700::1111'));
  for (const u of ['http://127.0.0.1/', 'http://localhost/', 'http://[::1]/', 'http://2130706433/', 'file:///etc/passwd']) await assert.rejects(getPage(u), u);
});

const DB = process.env.TEST_DATABASE_URL; // an empty database; see README
test('self-hosted server', { skip: !DB && 'TEST_DATABASE_URL is not set' }, async (t) => {
  const OID = '11111111-1111-4111-8111-111111111111', png = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
  const old = http.createServer(async (q, r) => {
    let b = ''; for await (const c of q) b += c; const j = (o, s = 200) => { r.writeHead(s, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(o)); };
    if (q.url.startsWith('/auth')) return JSON.parse(b).password === 'old-password' ? j({ access_token: 'T', user: { id: OID } }) : j({}, 400);
    if (q.url === '/storage/p.png') { r.end(png); return undefined; }
    if (q.headers.authorization !== 'Bearer T') return j({}, 401);
    if (q.url.includes('user_data')) return j([{ user_id: OID, data: { v: 4, ownerId: OID, updatedAt: 9, meals: [{ id: 'm', name: 'Eggs', cal: 5 }], wkDone: { a: 1 }, settings: { name: 'Moved', onboarded: true } }, updated_at: '2026-12-02T00:00:00Z' }]);
    if (q.url.includes('profiles')) return j([{ id: OID, username: 'moved_user', display_name: 'Moved', is_public: true, showcase: { a: [1] }, avatar_url: `http://127.0.0.1:${old.address().port}/storage/p.png`, future_column: 1 }]);
    return j([{ user_id: OID, tz: 'America/New_York', rest_days: [2, 6], fasting: true }]);
  }); await new Promise((r) => { old.listen(0, '127.0.0.1', r); });
  const PORT = '3791', base = `http://localhost:${PORT}`;
  const env = { ...process.env, DATABASE_URL: DB, PORT, APP_ORIGIN: base, OLD_URL: `http://127.0.0.1:${old.address().port}`, VAPID_PUBLIC_KEY: '', VAPID_PRIVATE_KEY: '' };
  const p = spawn('node', ['server/index.js'], { env, stdio: ['ignore', 'pipe', 'inherit'] }); t.after(() => { p.kill(); old.close(); });
  await new Promise((r) => { p.stdout.on('data', (d) => String(d).includes('ready') && r()); });
  const person = () => { let ck = ''; const f = async (path, body, h = {}) => { const r = await fetch(base + path, { method: body === undefined ? 'GET' : 'POST', headers: { Cookie: ck, Origin: base, ...h }, body: body === undefined ? undefined : Buffer.isBuffer(body) ? body : JSON.stringify(body) }); const c = r.headers.get('set-cookie'); if (c) { assert.match(c, /HttpOnly; Secure; SameSite=Lax/); ck = c.split(';')[0]; } return { s: r.status, r, ...(r.headers.get('content-type')?.includes('json') ? await r.json() : {}) }; }; f.cookie = () => ck; return f; };
  const A = person(), B = person(), q = (f, table, op, o = {}) => f('/api/db', { table, op, ...o });
  const a = (await A('/api/auth/signup', { email: 'A@x.test', password: 'password-a' })).user, b = (await B('/api/auth/signup', { email: 'b@x.test', password: 'password-b' })).user;
  assert.equal(a.email, 'a@x.test');

  await t.test('sign-in rules', async () => {
    assert.equal((await person()('/api/auth/signup', { email: 'a@x.test', password: 'password-z' })).s, 409);
    assert.equal((await person()('/api/auth/signin', { email: 'a@x.test', password: 'wrong-pass' })).s, 401);
    assert.equal((await person()('/api/db', { table: 'profiles', op: 'select' })).s, 401);
    assert.equal((await A('/api/auth/me')).user.id, a.id);
    assert.equal((await A('/api/db', { table: 'profiles', op: 'select' }, { Origin: 'https://evil.test' })).s, 403);
    const x = person(); for (let i = 0; i < 10; i++) await x('/api/auth/signin', { email: 'c@x.test', password: 'wrong-pass' });
    assert.equal((await x('/api/auth/signin', { email: 'c@x.test', password: 'wrong-pass' })).s, 429);
  });
  await t.test('people only reach their own data', async () => {
    assert.equal((await q(A, 'user_data', 'upsert', { values: { user_id: a.id, data: { secret: 1 } } })).s, 200);
    assert.equal((await q(A, 'user_data', 'upsert', { values: { user_id: a.id, data: { secret: 2 } } })).s, 200);
    assert.equal((await q(A, 'user_data', 'select')).data[0].data.secret, 2);
    assert.equal((await q(B, 'user_data', 'select')).data.length, 0);
    assert.equal((await q(B, 'user_data', 'upsert', { values: { user_id: a.id, data: {} } })).s, 400);
    await q(B, 'user_data', 'update', { values: { data: {} }, filters: [['eq', 'user_id', a.id]] });
    assert.equal((await q(A, 'user_data', 'select')).data[0].data.secret, 2);
    assert.equal((await q(B, 'push_subscriptions', 'select', { cols: 'nope' })).s, 400);
  });
  await t.test('profiles, messages and blocking', async () => {
    for (const [f, u, n] of [[A, a, 'anna'], [B, b, 'ben']]) assert.equal((await q(f, 'profiles', 'upsert', { values: { id: u.id, username: n, showcase: [1, { x: 2 }] }, returning: true })).data[0].username, n);
    assert.equal((await q(B, 'profiles', 'upsert', { values: { id: b.id, username: 'anna' } })).error.code, '23505');
    assert.equal((await q(A, 'profiles', 'select', { cols: 'id, username', or: 'username.ilike.%be%,display_name.ilike.%be%' })).data.length, 1);
    const ev = await fetch(base + '/api/events', { headers: { Cookie: B.cookie() } }), rd = ev.body.getReader(); await rd.read();
    assert.equal((await q(A, 'messages', 'insert', { values: { recipient_id: b.id, body: 'hello' }, returning: true })).data[0].sender_id, a.id);
    let got = ''; while (!got.includes('hello')) got += Buffer.from((await rd.read()).value).toString(); await rd.cancel();
    assert.equal((await q(B, 'messages', 'select', { count: true, filters: [['eq', 'recipient_id', b.id], ['is', 'read_at', null]] })).count, 1);
    assert.equal((await q(B, 'messages', 'update', { values: { body: 'changed' }, filters: [['eq', 'recipient_id', b.id]] })).s, 400);
    await q(B, 'messages', 'update', { values: { read_at: new Date().toISOString() }, filters: [['eq', 'sender_id', a.id]] });
    assert.ok((await q(A, 'messages', 'select')).data[0].read_at);
    await q(B, 'blocks', 'insert', { values: { blocked_id: a.id } });
    assert.match((await q(A, 'messages', 'insert', { values: { recipient_id: b.id, body: 'again' } })).error.message, /row-level/);
  });
  await t.test('photos', async () => {
    assert.equal((await A(`/api/avatar?path=${a.id}/1.png`, png)).s, 200);
    assert.equal((await B(`/api/avatar?path=${a.id}/2.png`, png)).s, 400);
    assert.equal((await A(`/api/avatar?path=${a.id}/3.png`, Buffer.from('<svg onload=x>'))).s, 400);
    assert.equal((await B(`/avatars/${a.id}/1.png`)).r.headers.get('content-type'), 'image/png');
    assert.equal((await person()(`/avatars/${a.id}/1.png`)).s, 404);
  });
  await t.test('moving an account from the old site', async () => {
    const M = person(); assert.equal((await M('/api/auth/move', { email: 'm@x.test', password: 'not-it-at-all' })).s, 401);
    const m = await M('/api/auth/move', { email: 'm@x.test', password: 'old-password' });
    assert.deepEqual([m.s, m.user.id, m.moved.meals, m.moved.workouts], [200, OID, 1, 1]);
    assert.equal((await q(M, 'user_data', 'select')).data[0].data.meals[0].name, 'Eggs');
    const pr = (await q(M, 'profiles', 'select', { filters: [['eq', 'id', OID]] })).data[0]; assert.deepEqual(pr.showcase, { a: [1] }); assert.equal((await M(pr.avatar_url)).s, 200);
    assert.deepEqual((await q(M, 'notif_settings', 'select')).data[0].rest_days, [2, 6]);
    assert.equal((await person()('/api/auth/signin', { email: 'm@x.test', password: 'old-password' })).s, 200);
    assert.equal((await M('/api/auth/move', { email: 'm@x.test', password: 'old-password' })).s, 409);
  });
  await t.test('notifications', async () => {
    assert.equal((await A('/api/rpc/register_push', { p_endpoint: 'https://aurelia.local/x', p_p256dh: 'k', p_auth: 'k' })).s, 400);
    assert.equal((await A('/api/rpc/register_push', { p_endpoint: 'https://fcm.googleapis.com/x', p_p256dh: 'k', p_auth: 'k' })).s, 200);
    await q(A, 'notif_settings', 'upsert', { values: { user_id: a.id, goal_alerts: true } });
    assert.equal((await A('/api/rpc/notify_me', { p_kind: 'goal', p_title: 'T', p_body: 'B' })).data, true);
    assert.equal((await A('/api/rpc/notify_me', { p_kind: 'goal', p_title: 'T', p_body: 'B' })).data, false);
  });
  await t.test('app files', async () => {
    assert.match(await (await fetch(base + '/?view=meals')).text(), /<div id="root">/);
    for (const x of ['/%2e%2e/package.json', '/server/index.js', '/.env']) assert.notEqual((await fetch(base + x)).headers.get('content-type'), 'application/json', x);
  });
  await A('/api/auth/signout', {}); assert.equal((await A('/api/auth/me')).user, null);
});
