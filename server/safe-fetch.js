// Fetch a public web page without letting a link, redirect or DNS name reach private addresses.
import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import zlib from 'node:zlib';

const blocked = new net.BlockList();
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3]]) blocked.addSubnet(a, n, 'ipv4');
// IPv6: only global unicast (2000::/3) is public; 6to4 and Teredo can wrap private IPv4 addresses.
export function isPublic(ip) {
  if (net.isIPv4(ip)) return !blocked.check(ip, 'ipv4');
  return /^[23][0-9a-f]{3}:/i.test(ip) && !/^(2002:|2001:0{0,4}:)/i.test(ip);
}
function lookup(host, opts, cb) {
  dns.lookup(host, { ...opts, all: true }, (err, list) => {
    if (err) return cb(err);
    if (!list.length || list.some((x) => !isPublic(x.address))) return cb(new Error('private address'));
    return opts.all ? cb(null, list) : cb(null, list[0].address, list[0].family);
  });
}
export function getPage(target, { headers = {}, max = 1_500_000, timeout = 8000, hops = 4 } = {}) {
  return new Promise((ok, no) => {
    const u = new URL(target), host = u.hostname.replace(/^\[|\]$/g, '');
    if (!/^https?:$/.test(u.protocol) || (net.isIP(host) && !isPublic(host))) { no(new Error('bad address')); return; }
    const req = (u.protocol === 'https:' ? https : http).get(u, { lookup, headers: { ...headers, 'Accept-Encoding': 'gzip, br' } }, (r) => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) {
        r.resume();
        if (!hops) { no(new Error('too many redirects')); return; }
        getPage(new URL(r.headers.location, u), { headers, max, timeout, hops: hops - 1 }).then(ok, no); return;
      }
      const enc = r.headers['content-encoding'], body = enc === 'gzip' ? r.pipe(zlib.createGunzip()) : enc === 'br' ? r.pipe(zlib.createBrotliDecompress()) : r;
      const parts = []; let size = 0;
      const done = () => { ok(Buffer.concat(parts).toString('utf8').slice(0, max)); req.destroy(); };
      body.on('data', (c) => { parts.push(c); size += c.length; if (size > max) done(); }).on('end', done).on('error', no);
    });
    req.on('error', no);
    const t = setTimeout(() => req.destroy(new Error('timeout')), timeout); req.on('close', () => clearTimeout(t));
  });
}
