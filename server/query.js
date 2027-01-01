// Turns the small set of queries the app makes into parameterised SQL. Names must exist in the schema; the database's row rules decide access.
const TABLES = { profiles: ['id'], user_data: ['user_id'], notif_settings: ['user_id'], blocks: ['blocker_id', 'blocked_id'], messages: ['id'], push_subscriptions: ['endpoint'] };
const OPS = { eq: '=', neq: '<>', ilike: 'ilike' };
const bad = (m) => Object.assign(new Error(m), { status: 400 });

function splitTop(s) { const out = []; let d = 0, cur = ''; for (const c of s) { if (c === '(') d++; if (c === ')') d--; if (c === ',' && !d) { out.push(cur); cur = ''; } else cur += c; } return [...out, cur]; }

export function buildQuery(q, types) {
  if (!Object.hasOwn(TABLES, q.table)) throw bad('unknown table');
  const cols = types[q.table], args = [];
  const col = (c) => { if (!Object.hasOwn(cols, c)) throw bad('unknown column'); return `"${c}"`; };
  const arg = (v, c) => { args.push(c && cols[c] === 'jsonb' && v !== null ? JSON.stringify(v) : v); return `$${args.length}`; };
  const cond = (op, c, v) => {
    if (op === 'is' && v === null) return `${col(c)} is null`;
    if (op === 'in' && Array.isArray(v)) return `${col(c)}::text = any(${arg(v.map(String))}::text[])`;
    if (!Object.hasOwn(OPS, op)) throw bad('unknown filter');
    return `${col(c)} ${OPS[op]} ${arg(v)}`;
  };
  const orTerm = (t) => {
    const g = t.match(/^and\((.*)\)$/s); if (g) return `(${splitTop(g[1]).map(orTerm).join(' and ')})`;
    const m = t.match(/^(\w+)\.(\w+)\.(.*)$/s); if (!m) throw bad('bad filter'); return cond(m[2], m[1], m[3]);
  };
  const where = () => { const w = [...(q.filters || []).map(([op, c, v]) => cond(op, c, v)), ...(q.or ? [`(${splitTop(q.or).map(orTerm).join(' or ')})`] : [])]; return w.length ? ` where ${w.join(' and ')}` : ''; };
  const list = !q.cols || q.cols === '*' ? '*' : q.cols.split(',').map((c) => col(c.trim())).join(', ');
  const t = `public.${q.table}`, keys = Object.keys(q.values || {});
  if (q.op === 'select') {
    if (q.count) return { text: `select count(*)::int as n from ${t}${where()}`, values: args };
    const order = q.order ? ` order by ${col(q.order[0])} ${q.order[1] ? 'asc' : 'desc'}` : '';
    return { text: `select ${list} from ${t}${where()}${order} limit ${Math.min(1000, Math.max(1, Number(q.limit) || 1000))}`, values: args };
  }
  const back = q.returning ? ` returning ${list}` : '';
  if (q.op === 'insert' || q.op === 'upsert') {
    if (!keys.length) throw bad('no values');
    let text = `insert into ${t} (${keys.map(col).join(', ')}) values (${keys.map((k) => arg(q.values[k], k)).join(', ')})`;
    if (q.op === 'upsert') { const pk = TABLES[q.table], set = keys.filter((k) => !pk.includes(k)); text += ` on conflict (${pk.join(', ')}) do ${set.length ? `update set ${set.map((k) => `${col(k)} = excluded.${col(k)}`).join(', ')}` : 'nothing'}`; }
    return { text: text + back, values: args };
  }
  if (!q.filters?.length) throw bad('a filter is required');
  if (q.op === 'update' && keys.length) { const set = keys.map((k) => `${col(k)} = ${arg(q.values[k], k)}`).join(', '); return { text: `update ${t} set ${set}${where()}${back}`, values: args }; }
  if (q.op === 'delete') return { text: `delete from ${t}${where()}${back}`, values: args };
  throw bad('unknown action');
}
