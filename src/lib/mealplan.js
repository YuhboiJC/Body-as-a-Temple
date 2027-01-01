// Weekly meal plans sized to the user's own targets.
// Every dish is a set of real foods, so nutrition, portions and groceries all come from the same numbers.
import { FOODS, DIET_BLOCK } from './foods.js';
import { dateKey } from './utils.js';

export const FOOD = Object.fromEntries(FOODS.map((f) => [f.name, f]));

// Roles: p protein, c carbs, f fats (each scaled to fit the day), v fixed fruit, vegetables and extras.
const D = (id, slots, name, mins, parts, steps) => ({ id, slots, name, mins, steps, parts: parts.split(';').map((x) => { const [n, q, r] = x.split('|'); return [n.trim(), +q, r]; }) });
export const DISHES = [
  D('b1', 'b', 'Eggs, oats and blueberries', 12, 'Egg|3|p;Rolled oats, dry|1|c;Blueberries|0.5|v;Almond butter|0.5|f', 'Simmer the oats in water for 5 minutes. Stir in the almond butter and top with blueberries. Cook the eggs any way you like.'),
  D('b2', 'b', 'Greek yogurt bowl', 5, 'Greek yogurt, plain nonfat|1.5|p;Rolled oats, dry|0.75|c;Strawberries|0.5|v;Honey|0.5|v;Walnuts|0.75|f', 'Layer everything in a bowl. For softer oats, mix them into the yogurt the night before.'),
  D('b3', 'b', 'Veggie omelet and sourdough', 15, 'Egg|3|p;Spinach, raw|0.5|v;Mushrooms|0.5|v;Sourdough bread|2|c;Olive oil|0.5|f', 'Soften the mushrooms and spinach in the oil. Pour in beaten eggs, cook until set and fold. Serve with toast.'),
  D('b4', 'b', 'Banana protein oatmeal', 10, 'Rolled oats, dry|1.25|c;Whey protein|1|p;Banana|0.5|v;Peanut butter|0.5|f', 'Simmer the oats for 5 minutes. Take off the heat, stir in the protein powder, and top with banana and peanut butter.'),
  D('b5', 'b', 'Berry plant-protein smoothie', 5, 'Plant protein|1|p;Banana|1|v;Oat milk|1|c;Rolled oats, dry|0.5|c;Blueberries|0.5|v;Almond butter|0.5|f', 'Blend until smooth. Add ice or water to thin it.'),
  D('b6', 'b', 'Tofu scramble with potatoes', 20, 'Tofu, firm|1.5|p;Potato, baked|1|c;Bell pepper|1|v;Avocado|0.5|f', 'Dice and pan-roast the potato until crisp. Add the pepper, then crumble in the tofu with salt, pepper and turmeric. Top with avocado.'),
  D('b7', 'b', 'Cottage cheese and tomato toast', 6, 'Cottage cheese, low-fat|1.5|p;Ezekiel bread|2|c;Tomato|1|v;Olive oil|0.5|f', 'Toast the bread. Pile on the cottage cheese and sliced tomato, then finish with olive oil, salt and pepper.'),
  D('b8', 'b', 'Turkey and sweet potato hash', 25, 'Ground turkey, cooked|1|p;Sweet potato, baked|1|c;Bell pepper|0.5|v;Onion|0.5|v;Olive oil|0.5|f', 'Dice the sweet potato small and cook in the oil for 10 minutes. Add the onion, pepper and turkey and cook until the turkey reaches 165°F.'),
  D('b9', 'b', 'Breakfast tacos', 12, 'Egg|3|p;Tortilla, corn|3|c;Black beans, cooked|0.5|c;Tomato|0.5|v;Avocado|0.5|f', 'Scramble the eggs and warm the beans and tortillas. Fill and top with tomato and avocado.'),
  D('b10', 'b', 'Tempeh and chickpea hash', 15, 'Tempeh|1|p;Chickpeas, cooked|1|c;Spinach, raw|1|v;Olive oil|0.5|f', 'Crisp the crumbled tempeh and chickpeas in the oil with cumin and salt. Wilt in the spinach.'),

  D('m1', 'm', 'Chicken, rice and broccoli bowl', 30, 'Chicken breast, cooked|1.25|p;White rice, cooked|1|c;Broccoli, cooked|1|v;Olive oil|0.75|f', 'Season and roast the chicken at 425°F for 18–22 minutes, to 165°F. Roast the broccoli beside it. Serve over rice with olive oil and lemon.'),
  D('m2', 'm', 'Salmon, potatoes and asparagus', 35, 'Salmon, cooked|1.25|p;Potato, baked|1|c;Asparagus|1|v;Olive oil|0.5|f', 'Roast diced potatoes at 425°F for 20 minutes. Add the salmon and asparagus and roast 12 more minutes, until the fish flakes.'),
  D('m3', 'm', 'Beef and sweet potato bowl', 35, 'Ground beef 90/10, cooked|1.25|p;Sweet potato, baked|1.25|c;Brussels sprouts|1|v;Avocado|0.5|f', 'Roast cubed sweet potatoes and halved sprouts at 425°F for 25 minutes. Brown the beef with garlic to 160°F. Top with avocado.'),
  D('m4', 'm', 'Turkey and bean chili', 40, 'Ground turkey, cooked|1|p;Kidney beans, cooked|1.5|c;White rice, cooked|0.5|c;Tomato|2|v;Onion|1|v;Bell pepper|0.5|v;Olive oil|0.25|f', 'Brown the turkey and onion in the oil. Add the pepper, chopped tomato, beans and chili powder and simmer for 25 minutes. Serve over rice.'),
  D('m5', 'm', 'Lamb with barley and cucumber salad', 45, 'Lamb, leg|1.25|p;Barley, cooked|1|c;Cucumber|1|v;Tomato|1|v;Olive oil|0.5|f', 'Simmer the barley until tender. Sear the lamb, then finish to 145°F and rest before slicing. Dress the vegetables with olive oil and lemon.'),
  D('m6', 'm', 'Mediterranean chicken plate', 30, 'Chicken thigh, cooked|1.25|p;Quinoa, cooked|1|c;Cucumber|1|v;Tomato|1|v;Hummus|1|f', 'Season the chicken with oregano, garlic and lemon and roast at 425°F to 165°F. Serve with quinoa, chopped vegetables and hummus.'),
  D('m7', 'm', 'Cod tacos', 20, 'Cod, cooked|1.5|p;Tortilla, corn|3|c;Black beans, cooked|0.75|c;Bell pepper|0.5|v;Avocado|0.5|f', 'Season the cod with cumin and lime and pan-sear until it flakes. Serve in warm tortillas with beans, pepper and avocado.'),
  D('m8', 'm', 'Tuna and chickpea salad', 10, 'Tuna, canned in water|1|p;Chickpeas, cooked|1.25|c;Mixed salad greens|1|v;Tomato|1|v;Olive oil|0.75|f', 'Drain the tuna and chickpeas. Toss with the greens, tomato, olive oil, lemon and salt.'),
  D('m9', 'm', 'Steak, potatoes and green beans', 35, 'Steak, sirloin|1.25|p;Potato, baked|1|c;Green beans|1|v;Olive oil|0.5|f', 'Roast the potatoes at 425°F for 30 minutes. Sear the steak to 145°F and rest 3 minutes. Steam the green beans and dress with olive oil.'),
  D('m10', 'm', 'Turkey pasta with zucchini', 25, 'Ground turkey, cooked|1|p;Pasta, cooked|1.25|c;Tomato|2|v;Zucchini, cooked|0.5|v;Mozzarella|0.5|f', 'Brown the turkey with garlic. Add chopped tomato and zucchini and simmer 10 minutes. Toss with the pasta and mozzarella.'),
  D('m11', 'm', 'Lentil and brown rice stew', 40, 'Lentils, cooked|1.25|p;Brown rice, cooked|0.75|c;Carrots|0.5|v;Onion|0.5|v;Spinach, raw|1|v;Olive oil|0.75|f', 'Soften the onion and carrot in the oil. Add the lentils, broth and cumin and simmer until tender. Stir in the spinach and serve over rice.'),
  D('m12', 'm', 'Tofu stir-fry', 25, 'Tofu, firm|1.75|p;Brown rice, cooked|1|c;Mixed vegetables|1|v;Olive oil|0.25|f', 'Press and cube the tofu, then crisp it in the oil. Add the vegetables, garlic and ginger and cook 5 minutes. Serve over rice.'),
  D('m13', 'm', 'Tempeh quinoa bowl', 25, 'Tempeh|1.25|p;Quinoa, cooked|1|c;Kale, cooked|1|v;Avocado|0.5|f', 'Pan-fry sliced tempeh until golden. Wilt the kale with garlic. Serve over quinoa with avocado and lemon.'),
  D('m14', 'm', 'Black bean and cottage cheese bowl', 15, 'Cottage cheese, low-fat|1.5|p;Black beans, cooked|1.25|c;White rice, cooked|0.5|c;Tomato|1|v;Avocado|0.5|f', 'Warm the beans with cumin. Serve over rice with cottage cheese, tomato and avocado.'),
  D('m15', 'm', 'Bison and vegetable rice bowl', 25, 'Bison, ground|1.25|p;Brown rice, cooked|1|c;Mixed vegetables|1|v;Olive oil|0.5|f', 'Brown the bison with garlic to 160°F. Cook the vegetables in the same pan and serve over rice.'),
  D('m16', 'm', 'Egg fried rice', 15, 'Egg|3|p;Egg whites|0.5|p;White rice, cooked|1|c;Mixed vegetables|1|v;Olive oil|0.25|f', 'Cook the vegetables in the oil, add cold cooked rice and fry until hot. Push aside, scramble the eggs and egg whites, then mix.'),
  D('m17', 'm', 'Lentil pasta with mozzarella', 25, 'Lentils, cooked|1|p;Mozzarella|1.25|p;Pasta, cooked|0.75|c;Tomato|2|v;Spinach, raw|1|v;Olive oil|0.25|f', 'Simmer chopped tomato with garlic and oil for 10 minutes. Add the lentils and spinach, then toss with pasta and mozzarella.'),
  D('m18', 'm', 'Tilapia, rice and green beans', 20, 'Tilapia, cooked|1.25|p;White rice, cooked|1|c;Green beans|1|v;Olive oil|0.75|f', 'Season the tilapia and pan-sear 3–4 minutes a side until it flakes. Serve with rice and steamed green beans.'),

  D('s1', 's', 'Apple and peanut butter', 2, 'Apple|1|c;Peanut butter|1|f', 'Slice and dip.'),
  D('s2', 's', 'Yogurt, strawberries and honey', 2, 'Greek yogurt, plain nonfat|1|p;Strawberries|0.5|v;Honey|0.5|c', 'Stir together.'),
  D('s3', 's', 'Whey shake and a banana', 2, 'Whey protein|1|p;Banana|1|c', 'Shake the protein with cold water.'),
  D('s4', 's', 'Plant-protein shake and a banana', 2, 'Plant protein|1|p;Banana|1|c', 'Shake the protein with cold water.'),
  D('s5', 's', 'Almonds and dates', 1, 'Almonds|0.75|f;Dates, Medjool|1|c', 'Grab and go.'),
  D('s6', 's', 'Boiled eggs and an orange', 12, 'Egg|2|p;Orange|1|c', 'Boil the eggs for 10 minutes and cool them in cold water. Make a few days’ worth at once.'),
  D('s7', 's', 'Hummus and carrots', 2, 'Hummus|1.5|f;Carrots|1|v;Chickpeas, cooked|0.5|c', 'Dip the carrots. Scatter the chickpeas on top with paprika.'),
  D('s8', 's', 'Cottage cheese and pineapple', 2, 'Cottage cheese, low-fat|1.25|p;Pineapple|0.5|c', 'Spoon the fruit over the top.'),
  D('s9', 's', 'Rice cakes with almond butter', 3, 'Rice cake|2|c;Almond butter|0.5|f;Blueberries|0.5|v', 'Spread and top with berries.'),
  D('s11', 's', 'Peanut butter banana toast', 4, 'Ezekiel bread|2|c;Peanut butter|0.5|f;Banana|0.5|v', 'Toast the bread, spread and top with sliced banana.'),
  D('s12', 's', 'Overnight oats', 4, 'Rolled oats, dry|1|c;Oat milk|0.5|v;Chia seeds|1|v;Blueberries|0.5|v;Plant protein|0.5|p', 'Stir together and chill overnight. Keeps three days in the fridge.'),
  D('s10', 's', 'Beef jerky and grapes', 1, 'Beef jerky|1|p;Grapes|1|c', 'Grab and go. Look for jerky with little added sugar.'),
];
export const dishById = Object.fromEntries(DISHES.map((d) => [d.id, d]));

// ── Amounts people can actually measure ──
const frac = (s) => { const [a, b] = s.split('/').map(Number); return b ? a / b : a; };
const serving = (food) => { const m = food.serving.match(/^(\d+\/\d+|\d+) ?(.*)$/); return { base: frac(m[1]), unit: m[2] }; };
const STEP = { oz: 0.5, cup: 0.25, cups: 0.5, tbsp: 0.5, can: 0.5, scoop: 0.5, fruit: 0.25, medium: 0.5 };
// The most of any one food that belongs on a single plate, in its own unit.
const UNIT_CAP = { oz: 8, cup: 2, cups: 3, tbsp: 3, can: 1.5, scoop: 1.5, fruit: 1, medium: 2, large: 4, slice: 3, small: 5, dates: 4, cake: 3 };
const CAP = { 'Rolled oats, dry': 1, 'Olive oil': 2, Honey: 1.5, Hummus: 6, Almonds: 1.5, Walnuts: 1.5, Mozzarella: 3, 'Beef jerky': 2, 'Tuna, canned in water': 1, 'Tofu, firm': 10, 'Greek yogurt, plain nonfat': 1.5, 'Cottage cheese, low-fat': 1.5, 'Lentils, cooked': 1.75, 'Chickpeas, cooked': 1.25, 'Black beans, cooked': 1.25, 'Kidney beans, cooked': 1.25, Grapes: 1.5, Pineapple: 1.5 };
export const capOf = (name) => CAP[name] || UNIT_CAP[serving(FOOD[name]).unit] || 2;
function snap(name, qty) {
  const { base, unit } = serving(FOOD[name]), st = STEP[unit] || 1;
  return Math.min(capOf(name), Math.max(st, Math.round((qty * base) / st) * st)) / base;
}
const GLYPH = { 0.25: '¼', 0.5: '½', 0.75: '¾' };
export const pretty = (n) => { const w = Math.floor(n + 1e-6), r = Math.round((n - w) * 4) / 4; return r === 1 ? String(w + 1) : `${w || ''}${GLYPH[r] || (w ? '' : '0')}`; };
export function amount(name, qty) {
  const { base, unit } = serving(FOOD[name]), n = qty * base, [a, b] = name.split(', ');
  let label = name === 'Lamb, leg' ? 'leg of lamb' : name.startsWith('Tuna') ? 'tuna' : b === 'raw' ? a.toLowerCase() : `${b ? b + ' ' : ''}${a.toLowerCase()}`;
  label = label.replace('greek', 'Greek').replace('ezekiel', 'Ezekiel');
  if (unit === 'medium' && n > 1) label = label.replace(/(tomato|potato)$/, '$1es').replace(/(apple|banana|orange|pepper)$/, '$1s');
  if (name === 'Egg') return `${pretty(n)} egg${n > 1 ? 's' : ''}`;
  if (unit === 'fruit') return `${pretty(n)} ${label}`;
  if (name === 'Rice cake') return `${pretty(n)} rice cake${n > 1 ? 's' : ''}`;
  if (name.startsWith('Dates')) return `${pretty(n)} Medjool date${n > 1 ? 's' : ''}`;
  const u = n > 1 && /^(cup|can|scoop|slice)$/.test(unit) ? unit + 's' : n <= 1 && unit === 'cups' ? 'cup' : unit;
  return `${pretty(n)} ${u} ${label}`;
}

// ── What each person can eat ──
export const AVOIDS = [['n', 'Nuts'], ['e', 'Eggs'], ['d', 'Dairy'], ['g', 'Gluten'], ['f', 'Fish'], ['soy', 'Soy'], ['m', 'Meat']];
const tagsOf = (name) => { const t = new Set(FOOD[name].tags); if (/tofu|tempeh/i.test(name)) t.add('soy'); return t; };
export function dishOk(dish, { diet = 'none', avoid = [] } = {}) {
  const block = [...(DIET_BLOCK[diet] || ''), ...avoid];
  return dish.parts.every(([n]) => { const t = tagsOf(n); return !block.some((b) => t.has(b)); });
}

export const STYLES = { two: ['lunch', 'snack', 'dinner'], three: ['breakfast', 'lunch', 'dinner'], full: ['breakfast', 'lunch', 'snack', 'dinner'] };
// Bigger appetites get another snack instead of oversized plates.
const ROOM = { two: 1700, three: 1900, full: 2250 };
const slotsFor = (style, cal) => { const extra = Math.max(0, Math.min(3, Math.ceil((cal - ROOM[style]) / 420))); return [...STYLES[style], ...Array.from({ length: extra }, (_, i) => `extra${i + 1}`)]; };
export const logSlot = (slot) => (slot.startsWith('extra') ? 'snack' : slot);
export const kindOf = (slot) => ({ breakfast: 'b', lunch: 'm', dinner: 'm' })[slot] || 's';
export function defaultStyle(st) {
  if (!st.fastingOn) return 'full';
  const w = (st.eatEnd - st.eatStart + 1440) % 1440;
  return w <= 300 ? 'two' : w <= 540 && st.eatStart >= 660 ? 'two' : 'full';
}
export const targetOf = (st) => ({ cal: st.calTarget, p: st.protTarget, c: st.carbTarget, f: st.fatTarget });

// ── Portions ──
const ZERO = () => ({ cal: 0, p: 0, c: 0, f: 0 });
const plus = (a, b, k = 1) => { a.cal += b.cal * k; a.p += b.p * k; a.c += b.c * k; a.f += b.f * k; return a; };
export const entryMacros = (e) => (e.recipe ? plus(ZERO(), e.recipe, e.qty) : e.parts.reduce((s, [n, q]) => plus(s, FOOD[n], q), ZERO()));
export const dayMacros = (day) => day.reduce((s, e) => plus(s, entryMacros(e)), ZERO());
const miss = (m, t) => 5 * Math.abs(m.cal - t.cal) / t.cal + 4 * Math.max(0, t.p - m.p) / t.p + Math.max(0, m.p - t.p * 1.1) / t.p + 0.6 * Math.abs(m.c - t.c) / Math.max(60, t.c) + 0.6 * Math.abs(m.f - t.f) / Math.max(30, t.f);
const FACT = [0.5, 0.67, 0.8, 0.9, 1, 1.15, 1.3, 1.5, 1.75, 2, 2.3, 2.6, 3];

// Measured portions and macros for one dish at each size, worked out once per dish.
const tables = {};
function table(id) {
  return tables[id] ||= Object.fromEntries(['p', 'c', 'f', 'v'].map((r) => [r, FACT.map((k) => {
    const parts = dishById[id].parts.filter((x) => x[2] === r).map(([n, q]) => [n, snap(n, r === 'v' ? q : q * k)]);
    return parts.reduce((m, [n, q]) => plus(m, FOOD[n], q), ZERO());
  })]));
}
// Resize the protein, carb and fat portions of a day's open meals until the day fits the target.
export function fitDay(entries, target, locked = () => false) {
  const open = entries.filter((e) => !e.recipe && !locked(e));
  const base = entries.reduce((s, e) => (e.recipe || locked(e) ? plus(s, entryMacros(e)) : plus(s, table(e.dish).v[0])), ZERO());
  const total = (r) => FACT.map((_, i) => open.reduce((s, e) => plus(s, table(e.dish)[r][i]), ZERO()));
  const P = total('p'), C = total('c'), F = total('f');
  let err = Infinity, best = [4, 4, 4];
  for (let i = 0; i < FACT.length; i++) for (let j = 0; j < FACT.length; j++) for (let k = 0; k < FACT.length; k++) {
    const a = P[i], b = C[j], c = F[k];
    // The small extra term prefers ordinary portions when two fits are equally good.
    const e = miss({ cal: base.cal + a.cal + b.cal + c.cal, p: base.p + a.p + b.p + c.p, c: base.c + a.c + b.c + c.c, f: base.f + a.f + b.f + c.f }, target) + 0.01 * (Math.abs(FACT[i] - 1) + Math.abs(FACT[j] - 1) + Math.abs(FACT[k] - 1));
    if (e < err) { err = e; best = [i, j, k]; }
  }
  const size = { p: FACT[best[0]], c: FACT[best[1]], f: FACT[best[2]], v: 1 };
  return { err, entries: entries.map((e) => (e.recipe || locked(e) ? e : { ...e, parts: dishById[e.dish].parts.map(([n, q, r]) => [n, snap(n, q * size[r])]) })) };
}

const rng = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const shuffle = (list, rand) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const POOL = { simple: { b: 2, l: 2, n: 3, s: 2 }, varied: { b: 3, l: 4, n: 5, s: 3 } };

// Returns { start, opts, target, days } or null when too few meals fit the food choices.
export function makePlan(st, opts, seed = Date.now(), start = dateKey()) {
  const target = targetOf(st), slots = slotsFor(opts.style, target.cal);
  const meat = ['none', 'dairyfree', 'glutenfree'].includes(opts.diet) && !opts.avoid.includes('m');
  const ok = DISHES.filter((d) => dishOk(d, opts) && !(meat && d.parts.some(([n]) => tagsOf(n).has('soy'))));
  const of = (k) => ok.filter((d) => d.slots === k);
  const size = POOL[opts.variety] || POOL.simple;
  if (of('m').length < 3 || (slots.includes('breakfast') && !of('b').length) || of('s').length < slots.filter((x) => kindOf(x) === 's').length) return null;
  const rand = rng(seed); let best = null;
  for (let tryNo = 0; tryNo < 8; tryNo++) {
    const mains = shuffle(of('m'), rand), nl = Math.max(1, Math.min(size.l, Math.floor(mains.length * 0.4)));
    const pool = { breakfast: shuffle(of('b'), rand).slice(0, size.b), lunch: mains.slice(0, nl), dinner: mains.slice(nl, nl + size.n), snack: shuffle(of('s'), rand).slice(0, Math.max(size.s, slots.filter((x) => kindOf(x) === 's').length + 1)) };
    let combos = [[]];
    for (const s of slots) combos = combos.flatMap((c) => pool[logSlot(s)].filter((d) => !c.some((e) => e.dish === d.id)).map((d) => [...c, { slot: s, dish: d.id }]));
    const fits = shuffle(combos, rand).slice(0, 90).map((c) => fitDay(c, target));
    const used = {}, days = []; let total = 0, prev = [];
    for (let i = 0; i < 7; i++) {
      const pick = fits.map((f) => ({ f, s: f.err + f.entries.reduce((a, e) => a + 0.05 * (used[e.dish] || 0) + (prev.includes(e.dish) ? 0.06 : 0) + (e.dish === 'm8' && used.m8 >= 3 ? 10 : 0), 0) })).sort((a, b) => a.s - b.s)[0].f;
      total += pick.err; prev = pick.entries.map((e) => e.dish); prev.forEach((d) => { used[d] = (used[d] || 0) + 1; });
      days.push(structuredClone(pick.entries));
    }
    if (!best || total < best.total) best = { total, days };
  }
  return { start, opts, target, days: best.days };
}

export const planDate = (plan, i) => { const d = new Date(plan.start + 'T12:00'); d.setDate(d.getDate() + i); return dateKey(d); };
export const planIndex = (plan, date = dateKey()) => { if (!plan) return -1; const i = plan.days.findIndex((_, k) => planDate(plan, k) === date); return i; };
export const planKey = (date, slot) => `${date}:${slot}`;
export const entryName = (e) => e.recipe?.name || dishById[e.dish].name;
export function entryMeal(e, date) {
  const m = entryMacros(e), r1 = (n) => Math.round(n * 10) / 10;
  return { name: entryName(e), serving: '1 plate', grams: 0, qty: 1, tags: '', slot: logSlot(e.slot), note: '', planKey: planKey(date, e.slot), cal: Math.round(m.cal), prot: r1(m.p), carb: r1(m.c), fat: r1(m.f) };
}

// ── Groceries ── food: [what to buy, amount per serving, unit, aisle]. Meat and fish are raw weights.
const M = 'Meat & Fish', DE = 'Dairy & Eggs', PR = 'Produce', GB = 'Grains & Bread', PA = 'Pantry', FR = 'Frozen';
export const BUY = {
  'Chicken breast, cooked': ['Chicken breast', 5.3, 'oz', M], 'Chicken thigh, cooked': ['Chicken thighs, boneless', 5.3, 'oz', M], 'Ground beef 90/10, cooked': ['Ground beef 90/10', 5.3, 'oz', M],
  'Ground turkey, cooked': ['Ground turkey', 5.3, 'oz', M], 'Bison, ground': ['Ground bison', 5.3, 'oz', M], 'Steak, sirloin': ['Sirloin steak', 5.3, 'oz', M], 'Lamb, leg': ['Leg of lamb, boneless', 5.3, 'oz', M],
  'Salmon, cooked': ['Salmon fillet', 5, 'oz', M], 'Cod, cooked': ['Cod fillet', 5, 'oz', M], 'Tilapia, cooked': ['Tilapia fillet', 5, 'oz', M], 'Tuna, canned in water': ['Tuna in water', 1, 'can', PA], 'Beef jerky': ['Beef jerky', 1, 'ozp', PA],
  Egg: ['Eggs', 1, '', DE], 'Egg whites': ['Liquid egg whites', 0.5, 'cup', DE], 'Greek yogurt, plain nonfat': ['Plain Greek yogurt, nonfat', 0.75, 'cup', DE], 'Cottage cheese, low-fat': ['Cottage cheese, low-fat', 0.5, 'cup', DE], Mozzarella: ['Mozzarella', 1, 'ozp', DE],
  'Tofu, firm': ['Firm tofu (14 oz block)', 4 / 14, 'block', PR], Tempeh: ['Tempeh (8 oz pack)', 0.5, 'pack', PR], 'Whey protein': ['Whey protein', 1, 'scoop', PA], 'Plant protein': ['Plant protein powder', 1, 'scoop', PA], 'Oat milk': ['Oat milk', 1, 'cup', PA],
  'White rice, cooked': ['White rice, dry', 1 / 3, 'cup', GB], 'Brown rice, cooked': ['Brown rice, dry', 1 / 3, 'cup', GB], 'Quinoa, cooked': ['Quinoa, dry', 1 / 3, 'cup', GB], 'Barley, cooked': ['Barley, dry', 0.3, 'cup', GB], 'Rolled oats, dry': ['Rolled oats', 0.5, 'cup', GB],
  'Pasta, cooked': ['Pasta, dry', 2, 'ozp', GB], 'Sourdough bread': ['Sourdough bread', 1, 'slice', GB], 'Ezekiel bread': ['Ezekiel bread', 1, 'slice', GB], 'Tortilla, corn': ['Corn tortillas', 1, '', GB], 'Rice cake': ['Rice cakes', 1, '', GB],
  'Lentils, cooked': ['Lentils, dry', 0.4, 'cup', PA], 'Chickpeas, cooked': ['Chickpeas', 1 / 3, 'can', PA], 'Black beans, cooked': ['Black beans', 1 / 3, 'can', PA], 'Kidney beans, cooked': ['Kidney beans', 1 / 3, 'can', PA],
  Hummus: ['Hummus', 2, 'tbsp', PR], 'Almond butter': ['Almond butter', 2, 'tbsp', PA], 'Peanut butter': ['Peanut butter', 2, 'tbsp', PA], Almonds: ['Almonds', 1, 'ozp', PA], Walnuts: ['Walnuts', 1, 'ozp', PA], 'Olive oil': ['Extra virgin olive oil', 1, 'tbsp', PA], Honey: ['Raw honey', 1, 'tbsp', PA], 'Chia seeds': ['Chia seeds', 1, 'tbsp', PA],
  'Sweet potato, baked': ['Sweet potatoes', 1, '', PR], 'Potato, baked': ['Potatoes', 1, '', PR], 'Broccoli, cooked': ['Broccoli', 6, 'oz', PR], 'Brussels sprouts': ['Brussels sprouts', 6, 'oz', PR], Asparagus: ['Asparagus', 5, 'oz', PR], 'Green beans': ['Green beans', 4.5, 'oz', PR], 'Zucchini, cooked': ['Zucchini', 1, '', PR],
  'Kale, cooked': ['Kale', 5, 'oz', PR], 'Spinach, raw': ['Spinach', 2, 'ozp', PR], 'Mixed salad greens': ['Salad greens', 3, 'ozp', PR], Mushrooms: ['Mushrooms', 2.5, 'ozp', PR], 'Bell pepper': ['Bell peppers', 1, '', PR], Cucumber: ['Cucumbers', 0.4, '', PR], Tomato: ['Tomatoes', 1, '', PR], Onion: ['Onions', 0.5, '', PR], Carrots: ['Carrots', 5, 'oz', PR],
  Avocado: ['Avocados', 0.5, '', PR], Banana: ['Bananas', 1, '', PR], Apple: ['Apples', 1, '', PR], Orange: ['Oranges', 1, '', PR], Blueberries: ['Blueberries', 1, 'cup', PR], Strawberries: ['Strawberries', 1, 'cup', PR], Grapes: ['Grapes', 1, 'cup', PR], Pineapple: ['Pineapple', 1, 'cup', PR], 'Dates, Medjool': ['Medjool dates', 2, '', PR],
  'Mixed vegetables': ['Frozen mixed vegetables', 5.5, 'oz', FR],
};
const up = (n, st) => Math.ceil(n / st - 1e-6) * st;
function buyText(n, unit) {
  if (unit === 'oz') return n < 8 ? `${Math.ceil(n)} oz` : `${pretty(up(n / 16, 0.25))} lb`;
  if (unit === 'ozp') return `${Math.ceil(n - 1e-6)} oz`;
  if (unit === 'cup') { const v = up(n, 0.25); return `${pretty(v)} cup${v > 1 ? 's' : ''}`; }
  const v = Math.ceil(n - 1e-6);
  return `${v}${unit ? ` ${unit}${v > 1 && unit !== 'tbsp' ? 's' : ''}` : ''}`;
}
// Groceries from the given days: [{ name, qty, cat }]. Saved recipes return their own ingredient lines.
export function groceriesFor(days) {
  const sum = {}, recipes = {};
  days.flat().forEach((e) => { if (e.recipe) { recipes[e.recipe.id] = e.recipe; return; } e.parts.forEach(([n, q]) => { sum[n] = (sum[n] || 0) + q; }); });
  return {
    items: Object.entries(sum).map(([n, q]) => { const [name, per, unit, cat] = BUY[n]; return { name, qty: buyText(q * per, unit), cat }; }),
    lines: Object.values(recipes).flatMap((r) => r.ingredients || []),
  };
}
