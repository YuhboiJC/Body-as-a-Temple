import { createHash, randomBytes, scrypt as _scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
const scrypt = promisify(_scrypt), OPT = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export async function hashPassword(pw) { const salt = randomBytes(16); return `${salt.toString('hex')}:${(await scrypt(pw, salt, 64, OPT)).toString('hex')}`; }
export async function checkPassword(pw, stored) {
  const [salt, key] = (stored || `${'0'.repeat(32)}:${'0'.repeat(128)}`).split(':').map((x) => Buffer.from(x, 'hex'));
  return timingSafeEqual(await scrypt(pw, salt, 64, OPT), key) && !!stored;
}
export const newToken = () => randomBytes(32).toString('base64url');
export const hashToken = (t) => createHash('sha256').update(t).digest('hex');
