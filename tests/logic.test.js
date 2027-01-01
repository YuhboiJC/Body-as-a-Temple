import test from 'node:test';
import assert from 'node:assert/strict';
import { calcTargets, suggestAdjustment, calFloor } from '../src/lib/body.js';
import { FOODS, searchFoods, suggestFoods } from '../src/lib/foods.js';
import { DEFAULT_GAME, levelFor, reconcile, questsFor, totalXp } from '../src/lib/game.js';
import { buildPlan, JOSH_PLAN } from '../src/lib/data.js';
import { dateKey, streak } from '../src/lib/utils.js';

const T = dateKey(), day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return dateKey(d); };
const state = (x = {}) => ({ settings: { onboarded: true, faith: true, calTarget: 2200, protTarget: 150, waterTarget: 8 }, plan: { days: Array.from({ length: 7 }, () => ({ name: 'Day — Full Body', rest: false, exs: [] })) },
  meals: [], journal: [], progress: [], wkDone: {}, lifts: {}, water: {}, goals: [], sessions: [], game: { ...DEFAULT_GAME(), init: true }, ...x });
const apply = (s, r) => { Object.assign(s.game.days, r.days); r.ach.forEach((i) => { s.game.ach[i] = 1; }); };

test('targets are sane and macros add up', () => {
  for (const sex of ['m', 'f']) for (const goal of ['fatloss', 'muscle', 'strength', 'general']) for (const weight of [110, 170, 250, 380]) for (const activity of ['low', 'high']) {
    const p = { sex, goal, weight, activity, age: 35, heightIn: 67 }, t = calcTargets(p);
    assert.ok(t.calTarget >= calFloor(p), 'floor');
    assert.ok(t.maintain - t.calTarget <= 550, 'deficit cap');
    const k = t.protTarget * 4 + t.carbTarget * 4 + t.fatTarget * 9;
    assert.ok(Math.abs(k - t.calTarget) < 60, `${JSON.stringify(p)} ${k} vs ${t.calTarget}`);
  }
});
test('no deficit for teens or during pregnancy', () => {
  for (const x of [{ age: 16 }, { age: 30, expecting: true }]) { const t = calcTargets({ sex: 'f', goal: 'fatloss', weight: 160, heightIn: 65, activity: 'light', ...x }); assert.ok(t.calTarget >= t.maintain - 50); }
});
test('food list: calories match macros', () => {
  const bad = FOODS.filter((f) => { const k = f.p * 4 + f.c * 4 + f.f * 9; return Math.abs(k - f.cal) > Math.max(30, f.cal * 0.2); }).map((f) => f.name);
  assert.deepEqual(bad, []);
});
test('food search', () => {
  assert.match(searchFoods('egg')[0].name, /^Egg/); assert.match(searchFoods('chick breast')[0].name, /Chicken breast/);
  assert.match(searchFoods('blueberries')[0].name, /Blueberries/); assert.equal(searchFoods('zzz').length, 0);
  assert.ok(suggestFoods({ cal: 900, prot: 50 }, { diet: 'vegetarian', faith: true }).every((f) => !/[mfx]/.test(f.tags)));
});
test('levels', () => { assert.equal(levelFor(0).level, 1); assert.equal(levelFor(99).level, 1); assert.equal(levelFor(100).level, 2); assert.equal(levelFor(225).level, 3); });
test('XP is earned once, undone with the log, and stable', () => {
  const s = state({ wkDone: { [`${T}_0`]: true } });
  let r = reconcile(s); assert.ok(r.fresh.includes('train')); assert.ok(r.ach.includes('w1')); apply(s, r);
  assert.equal(totalXp(s), 75); assert.equal(reconcile(s), null);
  s.wkDone = {}; r = reconcile(s); apply(s, r); assert.equal(totalXp(s), 25); assert.equal(reconcile(s), null);
});
test('all quests on a training day can be cleared', () => {
  const s = state({ wkDone: { [`${T}_0`]: true }, water: { [T]: 8 }, meals: [1, 2, 3].map(() => ({ date: T, prot: 50, cal: 400 })) });
  s.game.checks[T] = { word: true, side: true };
  assert.ok(questsFor(s).cleared); const r = reconcile(s); assert.equal(r.days[T].clear, 30);
});
test('late logging for yesterday adds XP but never removes it', () => {
  const s = state(); s.game.days[day(1)] = { water: 15 };
  s.meals = [1, 2, 3].map(() => ({ date: day(1), prot: 1, cal: 5 }));
  apply(s, reconcile(s)); assert.deepEqual(s.game.days[day(1)], { water: 15, fuel: 15 });
});
test('streak forgives one missed day a week, not two', () => {
  const done = (...n) => Object.fromEntries(n.map((x) => [`${day(x)}_0`, true]));
  assert.equal(streak(state({ wkDone: done(1, 2, 4, 5) })), 4); assert.equal(streak(state({ wkDone: done(1, 3, 5, 6) })), 2);
});
test('plans respect rest day, days and sore spots', () => {
  for (const equipment of ['bodyweight', 'dumbbells', 'gym']) for (const days of [2, 3, 4, 5, 6]) for (const sabbath of ['sun', 'sat']) {
    const p = buildPlan({ equipment, days, sabbath, goal: 'fatloss', avoid: ['knees', 'back', 'shoulders'] });
    assert.ok(p.days[sabbath === 'sat' ? 5 : 6].rest); assert.equal(p.days.filter((d) => !d.rest).length, days);
    const names = p.days.filter((d) => !d.rest).flatMap((d) => { assert.ok(d.exs.length >= 3); return d.exs.map((e) => e[0]); });
    assert.ok(!names.some((n) => /squat|lunge|burpee|deadlift|overhead|pike/i.test(n)), names.join());
  }
  assert.equal(JOSH_PLAN.days.length, 7);
});
test('calorie nudge needs two weeks of weigh-ins', () => {
  const now = Date.now(), pr = (n, step) => Array.from({ length: n }, (_, i) => ({ weight: 200 + i * step, ts: new Date(now - (n - 1 - i) * 3 * 864e5).toISOString() }));
  const s = state(); s.settings.profile = { goal: 'fatloss', sex: 'm', age: 30 };
  s.progress = pr(3, 0); assert.equal(suggestAdjustment(s), null);
  s.progress = pr(7, 0); assert.equal(suggestAdjustment(s).delta, -150);
  s.progress = pr(7, -0.5); assert.equal(suggestAdjustment(s), null);
});

const { DISHES, FOOD, BUY, makePlan, dayMacros, dishOk, fitDay, groceriesFor, amount, dishById, AVOIDS, targetOf, planIndex, capOf } = await import('../src/lib/mealplan.js');
const settings = (p) => { const t = calcTargets(p); return { ...t }; };
const PEOPLE = [
  { sex: 'f', goal: 'fatloss', weight: 135, heightIn: 63, age: 45, activity: 'low' }, { sex: 'f', goal: 'general', weight: 150, heightIn: 65, age: 30, activity: 'light' },
  { sex: 'm', goal: 'fatloss', weight: 260, heightIn: 70, age: 40, activity: 'light' }, { sex: 'm', goal: 'muscle', weight: 190, heightIn: 71, age: 30, activity: 'light' }, { sex: 'm', goal: 'muscle', weight: 220, heightIn: 75, age: 22, activity: 'high' },
];
test('every dish uses known foods and can be shopped for', () => {
  for (const d of DISHES) for (const [n, q, r] of d.parts) { assert.ok(FOOD[n], n); assert.ok(BUY[n], 'buy ' + n); assert.ok(q > 0 && 'pcfv'.includes(r)); assert.ok(!FOOD[n].tags.includes('x'), n); assert.match(amount(n, q), /^[\d¼½¾]/); }
});
test('weekly plans land on calories and protein', () => {
  let worstC = 0, worstP = 1;
  for (const p of PEOPLE) for (const style of ['two', 'three', 'full']) for (const variety of ['simple', 'varied']) for (let seed = 1; seed <= 6; seed++) {
    const st = settings(p), plan = makePlan(st, { style, variety, diet: 'none', avoid: [] }, seed);
    assert.equal(plan.days.length, 7);
    for (const d of plan.days) { for (const e of d) for (const [n, q] of e.parts) assert.ok(q * +eval(FOOD[n].serving.match(/^[\d/]+/)[0]) <= capOf(n) + 1e-9, n);
      const m = dayMacros(d); worstC = Math.max(worstC, Math.abs(m.cal / st.calTarget - 1)); worstP = Math.min(worstP, m.p / st.protTarget);
      assert.equal(new Set(d.map((e) => e.dish)).size, d.length); }
  }
  console.log('worst calorie miss', worstC.toFixed(3), 'lowest protein', worstP.toFixed(3));
  assert.ok(worstC <= 0.07); assert.ok(worstP >= 0.9);
});
test('plans respect diets and foods to leave out', () => {
  const rows = [];
  for (const diet of ['none', 'pescatarian', 'vegetarian', 'dairyfree', 'glutenfree']) for (const [a] of [[null], ...AVOIDS]) for (const p of PEOPLE) {
    const st = settings(p), opts = { style: 'full', variety: 'simple', diet, avoid: a ? [a] : [] }, plan = makePlan(st, opts, 3);
    assert.ok(plan, `${diet} ${a}`);
    plan.days.flat().forEach((e) => assert.ok(dishOk(dishById[e.dish], opts)));
    const ms = plan.days.map(dayMacros); rows.push([diet, a, Math.max(...ms.map((m) => Math.abs(m.cal / st.calTarget - 1))), Math.min(...ms.map((m) => m.p / st.protTarget))]);
  }
  console.log('diet worst calories', rows.sort((x, y) => y[2] - x[2])[0], 'diet lowest protein', rows.sort((x, y) => x[3] - y[3])[0]);
  assert.ok(rows.every((r) => r[2] <= 0.1));
});
test('eaten meals and saved recipes stay put when a day is refitted', () => {
  const st = settings(PEOPLE[3]), t = targetOf(st), plan = makePlan(st, { style: 'full', variety: 'simple', diet: 'none', avoid: [] }, 9), d = plan.days[0];
  const r = { ...d[1], dish: undefined, qty: 1, recipe: { id: 'x', name: 'Mine', cal: 900, p: 40, c: 90, f: 40, ingredients: ['1 thing'] } };
  const out = fitDay([d[0], r, d[2], d[3]], t, (e) => e === d[0]).entries;
  assert.deepEqual(out[0], d[0]); assert.equal(out[1].recipe.cal, 900); assert.ok(Math.abs(dayMacros(out).cal / t.cal - 1) < 0.1);
  assert.deepEqual(groceriesFor([out]).lines, ['1 thing']);
});
test('groceries add up over the week', () => {
  const e = { slot: 'lunch', dish: 'm1', parts: [['Chicken breast, cooked', 1.5], ['White rice, cooked', 1]] };
  const g = groceriesFor([[e], [e], [e]]).items;
  assert.deepEqual(g, [{ name: 'Chicken breast', qty: '1½ lb', cat: 'Meat & Fish' }, { name: 'White rice, dry', qty: '1 cup', cat: 'Grains & Bread' }]);
  assert.equal(planIndex({ start: day(8), days: Array(7).fill([]) }), -1); assert.equal(planIndex({ start: day(2), days: Array(7).fill([]) }), 2);
});
