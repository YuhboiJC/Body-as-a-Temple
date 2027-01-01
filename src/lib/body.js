// Personal targets from body details. Estimates for healthy adults, not medical advice.
export const ACTIVITY = { low: 1.3, light: 1.42, moderate: 1.55, high: 1.72 };
const GOAL_ADJ = { fatloss: -0.15, muscle: 0.08, strength: 0.05, general: 0 };
const PROT_PER_KG = { fatloss: 2, muscle: 1.8, strength: 1.8, general: 1.5 };
const r = (n, step) => Math.round(n / step) * step;

export const calFloor = (p) => (p?.sex === 'f' ? 1400 : 1700);
// No deficits or fasting for teens, or during pregnancy / nursing.
export const isProtected = (p) => !!p && ((+p.age > 0 && +p.age < 18) || !!p.expecting);

export function validBody(p) {
  return +p.age >= 13 && +p.age <= 100 && +p.weight >= 70 && +p.weight <= 700 && +p.heightIn >= 48 && +p.heightIn <= 90 && !!p.sex;
}

export function calcTargets(p) {
  const kg = +p.weight * 0.45359237, cm = +p.heightIn * 2.54;
  const bmr = 10 * kg + 6.25 * cm - 5 * +p.age + (p.sex === 'f' ? -161 : 5);
  const maintain = bmr * (ACTIVITY[p.activity] || ACTIVITY.light);
  const safe = isProtected(p);
  const bmi = kg / (cm / 100) ** 2;
  let adj = safe ? 0 : maintain * (GOAL_ADJ[p.goal] || 0);
  if (p.goal === 'fatloss') adj = bmi < 20 ? 0 : Math.max(adj, -500);
  const cal = r(Math.max(calFloor(p), maintain + adj), 50);
  // Protein follows a capped reference weight so very high body weights don't inflate it.
  const refKg = Math.min(kg, 27 * (cm / 100) ** 2);
  const prot = r(refKg * (PROT_PER_KG[safe ? 'general' : p.goal] || 1.5), 5);
  const fat = r((cal * 0.28) / 9, 5);
  const carb = Math.max(100, r((cal - prot * 4 - fat * 9) / 4, 5));
  const water = Math.max(6, Math.min(14, Math.round(+p.weight / 16)));
  return { calTarget: cal, protTarget: prot, carbTarget: carb, fatTarget: fat, waterTarget: water, maintain: r(maintain, 50) };
}

// After two weeks of weigh-ins, compare the real trend with the goal and offer one small change.
export function suggestAdjustment(S, now = Date.now()) {
  const p = S.settings.profile;
  if (!p || isProtected(p) || !['fatloss', 'muscle'].includes(p.goal)) return null;
  const DAY = 864e5;
  const since = Math.max(now - 28 * DAY, S.settings.targetsAt || 0);
  const pts = S.progress.filter((x) => x.weight && Date.parse(x.ts) >= since).map((x) => [Date.parse(x.ts) / DAY, +x.weight]);
  if (pts.length < 4 || pts[pts.length - 1][0] - pts[0][0] < 13) return null;
  const mx = pts.reduce((s, q) => s + q[0], 0) / pts.length, my = pts.reduce((s, q) => s + q[1], 0) / pts.length;
  const slope = pts.reduce((s, q) => s + (q[0] - mx) * (q[1] - my), 0) / pts.reduce((s, q) => s + (q[0] - mx) ** 2, 0);
  const lbs = slope * 7, pct = (lbs / my) * 100;
  let delta = 0;
  if (p.goal === 'fatloss') delta = pct > -0.2 ? -150 : pct < -1 ? 200 : 0;
  else delta = pct < 0.05 ? 150 : pct > 0.6 ? -150 : 0;
  const next = Math.max(calFloor(p), S.settings.calTarget + delta);
  if (!delta || next === S.settings.calTarget || (delta < 0 && next > S.settings.calTarget)) return null;
  return { lbs: Math.round(lbs * 10) / 10, next, delta: next - S.settings.calTarget };
}
