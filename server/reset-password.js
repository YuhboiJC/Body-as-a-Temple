// docker exec -it body-as-a-temple node server/reset-password.js someone@example.com
import readline from 'node:readline/promises';
import pg from 'pg';
import { hashPassword } from './auth.js';
const email = String(process.argv[2] || '').toLowerCase(), rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const pw = await rl.question(`New password for ${email} (at least 8 characters): `); rl.close();
if (pw.length < 8) { console.error('Too short. Nothing changed.'); process.exit(1); }
const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
const { rows } = await c.query('update auth.users set password = $2 where email = $1 returning id', [email, await hashPassword(pw)]);
if (rows[0]) await c.query('delete from auth.sessions where user_id = $1', [rows[0].id]);
console.log(rows[0] ? 'Password changed. Every device needs to sign in again.' : 'No account has that email.'); await c.end();
