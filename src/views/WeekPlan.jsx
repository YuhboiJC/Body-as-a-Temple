import { useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { Icon, Modal } from '../components/ui.jsx';
import { DIETS } from '../lib/foods.js';
import { guessCat } from '../lib/data.js';
import { uid, today, fmtShort } from '../lib/utils.js';
import { AVOIDS, DISHES, amount, dayMacros, defaultStyle, dishById, dishOk, entryMacros, entryMeal, entryName, fitDay, groceriesFor, kindOf, makePlan, planDate, planIndex, planKey, targetOf } from '../lib/mealplan.js';

const SLOT = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' };
const slotName = (s) => SLOT[s] || 'Extra snack';
const round = Math.round;
const eaten = (S, date, e) => S.meals.some((m) => m.planKey === planKey(date, e.slot));

function useLogPlanned() {
  const { S, update, toast } = useStore();
  return (e, date) => {
    const on = eaten(S, date, e), key = planKey(date, e.slot);
    update((s) => {
      if (on) s.meals = s.meals.filter((m) => m.planKey !== key);
      else s.meals.push({ ...entryMeal(e, date), id: uid(), date, ts: date === today() ? new Date().toISOString() : new Date(date + 'T12:00').toISOString() });
    });
    toast(on ? 'Removed from your food log' : `${entryName(e)} logged`);
  };
}

// Today's planned meals, for the food log and Today screens.
export function TodayMeals({ go }) {
  const { S } = useStore();
  const log = useLogPlanned();
  const i = planIndex(S.weekPlan), d = today();
  if (i < 0) return (
    <button className="card nudge" onClick={() => go('meals', 'prep')}><Icon n="calendar-week" /><span className="grow"><b>{S.weekPlan ? 'Your meal plan has ended' : 'Get a weekly meal plan'}</b>{S.weekPlan ? 'Make a new one for the next seven days.' : 'Seven days of meals sized to your targets, with a grocery list.'}</span><Icon n="chevron-right" /></button>
  );
  return (
    <div className="card">
      <div className="card-head"><div className="card-title">Today’s meal plan</div><button className="link" onClick={() => go('meals', 'prep')}>See the week</button></div>
      {S.weekPlan.days[i].map((e) => { const on = eaten(S, d, e), m = entryMacros(e); return (
        <div className={`food ${on ? 'eaten' : ''}`} key={e.slot}>
          <button className="food-main" onClick={() => go('meals', 'prep')}><b>{entryName(e)}</b><span>{slotName(e.slot)} · {round(m.cal)} kcal · {round(m.p)}g protein</span></button>
          <button className="food-add" aria-pressed={on} aria-label={on ? `Remove ${entryName(e)} from your log` : `Log ${entryName(e)}`} onClick={() => log(e, d)}><Icon n={on ? 'check' : 'plus'} /></button>
        </div>); })}
    </div>
  );
}

function Options({ value, set }) {
  const Row = ({ label, items, k, multi }) => (
    <fieldset className="pick"><legend className="f-label">{label}</legend><div className="chips">{items.map(([v, l]) => { const on = multi ? value[k].includes(v) : value[k] === v; return <button type="button" key={v} className={`chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => set({ ...value, [k]: multi ? (on ? value[k].filter((x) => x !== v) : [...value[k], v]) : v })}>{l}</button>; })}</div></fieldset>
  );
  return (
    <>
      <Row label="Meals a day" k="style" items={[['two', '2 meals and a snack'], ['three', '3 meals'], ['full', '3 meals and a snack']]} />
      <Row label="Cooking" k="variety" items={[['simple', 'Fewer recipes, repeat meals'], ['varied', 'More variety']]} />
      <Row label="How you eat" k="diet" items={DIETS} />
      <Row label="Leave out" k="avoid" multi items={AVOIDS} />
      {(value.avoid.length > 0 || ['dairyfree', 'glutenfree'].includes(value.diet)) && <p className="small muted mb12">If you have an allergy, always check labels. Packaged foods and oats can contain traces.</p>}
    </>
  );
}

function SwapList({ plan, day, entry, onPick, onClose }) {
  const { S } = useStore();
  const used = plan.days[day].map((e) => e.dish);
  const list = DISHES.filter((d) => d.slots === kindOf(entry.slot) && dishOk(d, plan.opts) && !used.includes(d.id));
  const mine = S.recipes.filter((r) => r.cal > 0);
  return (
    <Modal open onClose={onClose} title={`Swap ${slotName(entry.slot).toLowerCase()}`} sub="The rest of your day adjusts to stay on target.">
      {list.map((d) => <button key={d.id} className="swap" onClick={() => onPick({ slot: entry.slot, dish: d.id, parts: d.parts.map(([n, q]) => [n, q]) })}><b>{d.name}</b><span>{d.mins} min</span></button>)}
      {mine.length > 0 && <><div className="sec-head mt16">Your recipes</div>
        {(plan.opts.diet !== 'none' || plan.opts.avoid.length > 0) && <p className="small muted mb8">These aren’t checked against the foods you leave out.</p>}
        {mine.map((r) => <button key={r.id} className="swap" onClick={() => onPick({ slot: entry.slot, qty: 1, recipe: { id: r.id, name: r.name, cal: +r.cal || 0, p: +r.p || 0, c: +r.c || 0, f: +r.f || 0, ingredients: r.ingredients, steps: r.steps } })}><b>{r.name}</b><span>{r.cal} kcal</span></button>)}</>}
    </Modal>
  );
}

export default function WeekPlan({ go }) {
  const { S, update, toast } = useStore();
  const st = S.settings, plan = S.weekPlan, now = planIndex(plan), d = today();
  const [edit, setEdit] = useState(false);
  const [opts, setOpts] = useState(() => plan?.opts || { style: defaultStyle(st), variety: 'simple', diet: st.profile?.diet || 'none', avoid: [] });
  const [sel, setSel] = useState(Math.max(0, now));
  const [swap, setSwap] = useState(null);
  const [err, setErr] = useState('');
  const log = useLogPlanned();
  const live = now >= 0, target = targetOf(st);

  const build = () => {
    const next = makePlan(st, opts);
    if (!next) { setErr('Too few meals fit those choices. Try leaving out fewer foods.'); return; }
    // Keep anything already logged from today's plan.
    if (live) next.days[0] = fitDay([...plan.days[now].filter((e) => eaten(S, d, e)), ...next.days[0].filter((e) => !plan.days[now].some((x) => x.slot === e.slot && eaten(S, d, x)))], target, (e) => eaten(S, d, e)).entries;
    const order = ['breakfast', 'lunch', 'snack', 'dinner'], at = (e) => (order.indexOf(e.slot) + 1) || 9;
    next.days[0].sort((a, b) => at(a) - at(b));
    update((s) => { s.weekPlan = next; });
    setErr(''); setEdit(false); setSel(0); scrollTo(0, 0); toast('Your week is planned');
  };
  const refit = (s, i, date) => { s.weekPlan.days[i] = fitDay(s.weekPlan.days[i], targetOf(s.settings), (e) => eaten(s, date, e)).entries; };

  if (!live || edit) return (
    <div className="form-box">
      <div className="sec-head">{live ? 'Change your plan' : 'Your weekly meal plan'}</div>
      <p className="small muted mb12">Seven days of simple meals, portioned to your targets: {target.cal.toLocaleString()} calories, {target.p}g protein, {target.c}g carbs and {target.f}g fat.{' '}
        <button className="link" onClick={() => go('me', 'plan')}>{st.profile ? 'Change targets' : 'Work out my targets'}</button></p>
      <Options value={opts} set={(v) => { setOpts(v); setErr(''); }} />
      {err && <div className="err" role="alert">{err}</div>}
      <button className="btn-primary btn-block" onClick={build}>{live ? 'Make a new week from today' : 'Plan my week'}</button>
      {live && <button className="btn-ghost btn-block mt8" onClick={() => { setOpts(plan.opts); setErr(''); setEdit(false); }}>Keep my current plan</button>}
    </div>
  );

  const day = plan.days[sel], date = planDate(plan, sel), sum = dayMacros(day);
  const stale = ['cal', 'p', 'c', 'f'].some((k) => plan.target[k] !== target[k]);
  const short = target.p - sum.p;
  const shop = () => {
    const left = plan.days.slice(now).map((x, i) => (i ? x : x.filter((e) => !eaten(S, d, e)))), g = groceriesFor(left);
    const have = new Set(g.items.map((x) => x.name.toLowerCase()));
    const old = S.groceries.find((l) => l.planStart === plan.start), was = new Map((old?.items || []).map((x) => [x.name, x]));
    // Rebuilding keeps anything added by hand, and ticks on items whose amount hasn't changed.
    const items = [...g.items, ...[...new Set(g.lines)].filter((n) => !have.has(n.toLowerCase())).map((name) => ({ name, qty: '', cat: guessCat(name) }))]
      .map((x) => ({ ...x, id: uid(), fromPlan: true, checked: !!(was.get(x.name)?.checked && was.get(x.name).qty === x.qty) }));
    if (!items.length) { toast('There’s nothing left to shop for'); return; }
    update((s) => { s.groceries = [{ id: uid(), planStart: plan.start, name: `Meal plan, ${fmtShort(d + 'T12:00')} to ${fmtShort(planDate(plan, 6) + 'T12:00')}`, created: Date.now(), items: [...items, ...(old?.items || []).filter((x) => !x.fromPlan)] }, ...s.groceries.filter((l) => l.planStart !== plan.start)]; });
    go('meals', 'grocery'); toast(`Grocery list ready, ${items.length} items`);
  };
  const Line = ({ label, v, t, u }) => <div><b>{round(v).toLocaleString()}{u}</b>{label}<small>of {t.toLocaleString()}{u}</small></div>;

  return (
    <>
      {stale && <div className="notice"><Icon n="info-circle" /><span className="grow">Your targets have changed since this plan was made.</span><button className="btn-primary btn-sm" onClick={() => { update((s) => { s.weekPlan.target = targetOf(s.settings); for (let i = now; i < 7; i++) refit(s, i, planDate(plan, i)); }); toast('Portions updated'); }}>Update portions</button></div>}
      <div className="wk-days" role="tablist" aria-label="Day">
        {plan.days.map((x, i) => { const k = planDate(plan, i), dt = new Date(k + 'T12:00'), all = x.every((e) => eaten(S, k, e)); return (
          <button key={k} role="tab" aria-selected={sel === i} className={`${sel === i ? 'on' : ''} ${i === now ? 'now' : ''}`} onClick={() => setSel(i)}>{dt.toLocaleDateString('en-US', { weekday: 'short' })}<b>{all ? <Icon n="check" /> : dt.getDate()}</b></button>); })}
      </div>
      <div className="sum-grid four"><Line label="calories" v={sum.cal} t={target.cal} u="" /><Line label="protein" v={sum.p} t={target.p} u="g" /><Line label="carbs" v={sum.c} t={target.c} u="g" /><Line label="fat" v={sum.f} t={target.f} u="g" /></div>
      {short > target.p * 0.08 && <p className="small muted mb12">This day is {round(short)}g short on protein. Swap a meal or add a protein shake to close the gap.</p>}

      {day.map((e) => { const m = entryMacros(e), on = eaten(S, date, e), dish = dishById[e.dish]; return (
        <article className={`card dish ${on ? 'eaten' : ''}`} key={e.slot}>
          <div className="dish-h"><span>{slotName(e.slot)}{dish ? ` · ${dish.mins} min` : ''}</span><span>{round(m.cal)} kcal · {round(m.p)}g protein</span></div>
          <h3>{entryName(e)}</h3>
          {dish ? <ul>{e.parts.map(([n, q]) => <li key={n}>{amount(n, q)}</li>)}</ul> : <p className="small muted">1 serving of your recipe</p>}
          {(dish?.steps || e.recipe?.steps) && <details><summary className="link">How to make it</summary><p>{dish?.steps || e.recipe.steps}</p></details>}
          <div className="btn-row mt12">
            {date <= d && <button className={on ? 'btn-ghost btn-sm' : 'btn-primary btn-sm'} onClick={() => log(e, date)}><Icon n={on ? 'check' : 'plus'} /> {on ? 'Logged, tap to undo' : 'I ate this'}</button>}
            {!on && date >= d && <button className="btn-ghost btn-sm" onClick={() => setSwap(e)}><Icon n="refresh" /> Swap</button>}
          </div>
        </article>); })}

      <button className="btn-primary btn-block" onClick={shop}><Icon n="shopping-cart" /> Build my grocery list</button>
      <button className="btn-ghost btn-block mt8" onClick={() => setEdit(true)}><Icon n="adjustments" /> Change my plan</button>
      <p className="small muted mt12">Portions are for one person, measured cooked unless noted. Cooked food keeps 3 to 4 days in the fridge, so prep twice a week or freeze the second half.</p>
      {swap && <SwapList plan={plan} day={sel} entry={swap} onClose={() => setSwap(null)} onPick={(n) => { update((s) => { const x = s.weekPlan.days[sel], i = x.findIndex((e) => e.slot === swap.slot); x[i] = n; refit(s, sel, date); }); setSwap(null); toast('Swapped, and your day is rebalanced'); }} />}
    </>
  );
}
