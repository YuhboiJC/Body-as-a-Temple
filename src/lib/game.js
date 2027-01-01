// "The System": daily quests, XP, levels, ranks, attributes and achievements.
// XP is kept in a per-day ledger (S.game.days), so undoing a log today also undoes its XP.
// Nothing here rewards eating less, and a missed day never costs XP.
import { dateKey, planIdx, workoutsOn, streak } from './utils.js';

export const DEFAULT_GAME = () => ({ init: false, base: 0, days: {}, checks: {}, trial: {}, ach: {}, maxLevel: 1, title: '' });

export const ATTRS = {
  str: ['Strength', 'barbell'], end: ['Endurance', 'run'], vit: ['Vitality', 'heart'], wis: ['Wisdom', 'book-2'], dis: ['Discipline', 'shield'],
};

export const RANKS = [
  { at: 1, r: 'E', name: 'Seeker', verse: 'Seek, and ye shall find.', ref: 'Matthew 7:7' },
  { at: 10, r: 'D', name: 'Disciple', verse: 'Take up his cross daily, and follow me.', ref: 'Luke 9:23' },
  { at: 20, r: 'C', name: 'Steward', verse: 'It is required in stewards, that a man be found faithful.', ref: '1 Corinthians 4:2' },
  { at: 35, r: 'B', name: 'Warrior', verse: 'Fight the good fight of faith.', ref: '1 Timothy 6:12' },
  { at: 50, r: 'A', name: 'Overcomer', verse: 'Be not overcome of evil, but overcome evil with good.', ref: 'Romans 12:21' },
  { at: 75, r: 'S', name: 'Mighty One', verse: 'These be the names of the mighty men whom David had.', ref: '2 Samuel 23:8' },
];
export const rankFor = (lvl) => [...RANKS].reverse().find((x) => lvl >= x.at);
export const nextRank = (lvl) => RANKS.find((x) => x.at > lvl) || null;

const need = (lvl) => 100 + 25 * (lvl - 1);
export function levelFor(xp) {
  let level = 1, left = Math.max(0, xp);
  while (left >= need(level)) { left -= need(level); level++; }
  return { level, into: left, need: need(level), pct: (left / need(level)) * 100 };
}

const SIDE = [
  { t: 'Walk 15 minutes outside', icon: 'walk', attr: 'end' },
  { t: 'Write down three things you are grateful for', icon: 'pencil-heart', attr: 'wis' },
  { t: 'Stretch for 10 minutes', icon: 'stretching', attr: 'end' },
  { t: 'Eat three servings of vegetables', icon: 'salad', attr: 'vit' },
  { t: 'Do one kind thing for someone, quietly', icon: 'heart-handshake', attr: 'dis' },
  { t: 'Put screens away 30 minutes before bed', icon: 'moon', attr: 'dis' },
  { t: 'Take the stairs or walk every chance you get', icon: 'stairs-up', attr: 'end' },
  { t: 'Call or encourage a friend', icon: 'phone-call', attr: 'wis' },
  { t: 'Cook one meal from whole foods', icon: 'chef-hat', attr: 'vit' },
];
const dayNum = (d) => Math.round(Date.parse(d + 'T12:00Z') / 864e5);
export const sideFor = (d) => SIDE[dayNum(d) % SIDE.length];

const START = { beginner: 10, intermediate: 20, advanced: 30 };
export function trialSize(S, d) {
  const saved = S.game.trial[d]?.n;
  if (saved) return saved;
  const lvl = levelFor(totalXp(S)).level;
  return Math.min(100, (START[S.settings.profile?.level] || 10) + 5 * Math.floor((lvl - 1) / 3));
}
export const TRIAL = [['push', 'Push-ups'], ['squat', 'Squats'], ['core', 'Sit-ups']];

const mealsOn = (S, d) => S.meals.filter((m) => m.date === d);

export function questsFor(S, d = dateKey()) {
  const st = S.settings, ck = S.game.checks[d] || {}, meals = mealsOn(S, d);
  const worked = workoutsOn(S.wkDone, d) > 0;
  const day = S.plan.days[planIdx(d + 'T12:00')] || { rest: true, name: '' };
  const prot = meals.reduce((s, m) => s + (+m.prot || 0), 0), protGoal = Math.round(st.protTarget * 0.9);
  const water = S.water?.[d] || 0, side = sideFor(d), n = trialSize(S, d), tr = S.game.trial[d] || {};
  const q = [];
  if (!day.rest || worked) q.push({ k: 'train', t: 'Complete today\u2019s workout', s: day.name.replace(/^\w+ — /, ''), icon: 'swords', attr: 'str', xp: 50, done: worked, go: ['train', null, { start: '1' }] });
  else q.push({ k: 'rest', t: 'Honor the rest', s: 'Easy walk or stretching only. Recovery is where you grow.', icon: 'moon-stars', attr: 'end', xp: 30, done: !!ck.rest, manual: true });
  q.push(st.faith
    ? { k: 'word', t: 'Read today\u2019s Word and pray', s: 'One verse, one honest prayer', icon: 'book-2', attr: 'wis', xp: 20, done: !!ck.word, manual: true, verse: true }
    : { k: 'word', t: 'Five quiet minutes', s: 'No phone. Breathe and reset.', icon: 'mood-smile', attr: 'wis', xp: 20, done: !!ck.word, manual: true });
  q.push({ k: 'fuel', t: 'Log 3 foods', s: 'Any foods count. Honest beats perfect.', icon: 'tools-kitchen-2', attr: 'vit', xp: 15, cur: Math.min(3, meals.length), max: 3, done: meals.length >= 3, go: ['meals'] });
  q.push({ k: 'protein', t: `Reach ${protGoal}g of protein`, icon: 'meat', attr: 'vit', xp: 25, cur: Math.min(protGoal, Math.round(prot)), max: protGoal, unit: 'g', done: protGoal > 0 && prot >= protGoal, go: ['meals'] });
  q.push({ k: 'water', t: `Drink ${st.waterTarget} glasses of water`, icon: 'droplet', attr: 'vit', xp: 15, cur: Math.min(water, st.waterTarget), max: st.waterTarget, done: st.waterTarget > 0 && water >= st.waterTarget, water: true });
  q.push({ k: 'side', t: side.t, s: 'Today\u2019s side quest', icon: side.icon, attr: side.attr, xp: 20, done: !!ck.side, manual: true });
  const core = q.slice();
  if (!day.rest) q.push({ k: 'trial', t: 'The Daily Trial', s: `${n} push-ups, ${n} squats, ${n} sit-ups. Split them up through the day.`, icon: 'flame', attr: 'str', xp: 30, bonus: true, trial: n, done: TRIAL.every(([k]) => (tr[k] || 0) >= n) });
  q.cleared = core.every((x) => x.done);
  q.doneCount = core.filter((x) => x.done).length;
  q.coreCount = core.length;
  return q;
}
export const CLEAR_XP = 30;

export function evaluate(S, d) {
  const q = questsFor(S, d), out = {};
  q.forEach((x) => { if (x.done) out[x.k] = x.xp; });
  if (q.cleared) out.clear = CLEAR_XP;
  return out;
}

const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
export const totalXp = (S) => S.game.base + Object.values(S.game.days).reduce((a, d) => a + sum(d), 0)
  + ACHIEVEMENTS.reduce((a, x) => a + (S.game.ach[x.id] ? x.xp : 0), 0);

const KEY_ATTR = { train: 'str', trial: 'str', rest: 'end', word: 'wis', fuel: 'vit', protein: 'vit', water: 'vit', clear: 'dis' };
export function attributes(S) {
  const xp = { str: S.game.base, end: 0, vit: 0, wis: 0, dis: 0 };
  Object.entries(S.game.days).forEach(([d, keys]) => Object.entries(keys).forEach(([k, v]) => { xp[k === 'side' ? sideFor(d).attr : KEY_ATTR[k] || 'dis'] += v; }));
  return Object.entries(ATTRS).map(([k, [name, icon]]) => ({ k, name, icon, val: 10 + Math.floor(xp[k] / 40) }));
}

const count = (S, k) => Object.values(S.game.days).filter((d) => d[k]).length;
const workouts = (S) => Object.keys(S.wkDone).length;
const prs = (S) => Object.values(S.lifts || {}).reduce((n, h) => { let best = 0; h.forEach((x, i) => { if (i && x.weight > best) n++; best = Math.max(best, x.weight || 0); }); return n; }, 0);
export const volume = (s) => s.exs.reduce((a, e) => a + e.sets.reduce((b, x) => b + (e.timed ? 0 : (+x.w || 0) * (+x.r || 0)), 0), 0);

const A = (id, name, desc, icon, xp, max, cur) => ({ id, name, desc, icon, xp, max, cur });
export const ACHIEVEMENTS = [
  A('w1', 'First Stone', 'Complete your first workout', 'barbell', 25, 1, workouts),
  A('w10', 'Foundation Laid', 'Complete 10 workouts', 'wall', 50, 10, workouts),
  A('w50', 'Pillar', 'Complete 50 workouts', 'building-bank', 100, 50, workouts),
  A('w100', 'Temple Builder', 'Complete 100 workouts', 'building-church', 200, 100, workouts),
  A('s7', 'Seven Strong', 'Hold a 7-workout streak', 'flame', 50, 7, streak),
  A('s30', 'Run the Race', 'Hold a 30-workout streak', 'run', 150, 30, streak),
  A('c1', 'All Quests Cleared', 'Clear every core quest in a day', 'checks', 25, 1, (S) => count(S, 'clear')),
  A('c7', 'Faithful in Little', 'Clear every core quest on 7 days', 'star', 75, 7, (S) => count(S, 'clear')),
  A('c40', 'Forty Days', 'Clear every core quest on 40 days', 'crown', 250, 40, (S) => count(S, 'clear')),
  A('t1', 'Trial Accepted', 'Finish the Daily Trial once', 'sword', 25, 1, (S) => count(S, 'trial')),
  A('t12', 'Iron Sharpens Iron', 'Finish the Daily Trial 12 times', 'swords', 100, 12, (S) => count(S, 'trial')),
  A('pr1', 'Stronger Than Before', 'Set a personal record', 'trophy', 25, 1, prs),
  A('pr10', 'Strength to Strength', 'Set 10 personal records', 'award', 100, 10, prs),
  A('v100', 'Like Samson', 'Lift 100,000 lbs in total', 'weight', 150, 100000, (S) => S.sessions.reduce((a, x) => a + volume(x), 0)),
  A('f10', 'Daniel\u2019s Ten Days', 'Log your food on 10 days', 'salad', 50, 10, (S) => count(S, 'fuel')),
  A('f50', 'Honest Scales', 'Log your food on 50 days', 'scale', 150, 50, (S) => count(S, 'fuel')),
  A('p7', 'Built to Last', 'Reach your protein goal on 7 days', 'meat', 50, 7, (S) => count(S, 'protein')),
  A('h10', 'Living Water', 'Reach your water goal on 10 days', 'droplet', 50, 10, (S) => count(S, 'water')),
  A('b7', 'Daily Bread', 'Finish the Word quest on 7 days', 'book-2', 50, 7, (S) => count(S, 'word')),
  A('b40', 'Rooted', 'Finish the Word quest on 40 days', 'plant-2', 150, 40, (S) => count(S, 'word')),
  A('r4', 'Sabbath Keeper', 'Honor 4 rest days', 'moon-stars', 50, 4, (S) => count(S, 'rest')),
  A('j10', 'Write the Vision', 'Write 10 journal entries', 'notebook', 50, 10, (S) => S.journal.length),
  A('g1', 'Promise Kept', 'Reach a goal you set', 'target-arrow', 50, 1, (S) => S.goals.filter((g) => g.reached).length),
];

// Returns the changes to apply, or null when the saved ledger is already right.
export function reconcile(S, now = new Date()) {
  const g = S.game, t = dateKey(now);
  if (!g.init) {
    // Credit for work done before the System existed.
    const past = Object.keys(S.wkDone).filter((k) => k.slice(0, 10) < t).length;
    return { init: true, base: past * 40 + S.journal.length * 10 };
  }
  const y = new Date(now); y.setDate(y.getDate() - 1);
  const yk = dateKey(y), days = {}, fresh = [];
  const cur = g.days[t] || {}, want = evaluate(S, t);
  if (JSON.stringify(Object.entries(cur).sort()) !== JSON.stringify(Object.entries(want).sort())) days[t] = want;
  // Yesterday can still gain from late logging, but never loses.
  const yc = g.days[yk] || {}, yw = { ...evaluate(S, yk), ...yc };
  if (Object.keys(yw).length !== Object.keys(yc).length) days[yk] = yw;
  Object.keys(want).forEach((k) => { if (!cur[k]) fresh.push(k); });
  const ach = ACHIEVEMENTS.filter((a) => !g.ach[a.id] && a.cur(S) >= a.max).map((a) => a.id);
  if (!Object.keys(days).length && !ach.length) return null;
  return { days, fresh, ach };
}
