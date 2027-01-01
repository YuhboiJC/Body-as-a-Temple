import { useStore } from '../lib/store.jsx';
import { Icon, Seg } from '../components/ui.jsx';
import { PILLARS, BIBLE_FOODS } from '../lib/content.js';
import { MEAL_GUIDE, AVOID } from '../lib/data.js';
import { today, uid, fmtMin } from '../lib/utils.js';
import FoodLog from './FoodLog.jsx';
import WeekPlan from './WeekPlan.jsx';
import { Planner, Grocery, Recipes } from './Prep.jsx';

export default function Meals({ route, go }) {
  const { S } = useStore();
  const sub = route.sub || 'log';
  return (
    <>
      <Seg value={sub} onChange={(k) => go('meals', k === 'log' ? null : k)} items={[
        ['log', 'Log', 'tools-kitchen-2'], ['prep', 'Meal plan', 'calendar-week'], ['grocery', 'Grocery', 'shopping-cart'],
        ['recipes', 'Recipes', 'chef-hat'], ['guide', 'Guide', 'book']]} />
      {sub === 'log' && <FoodLog go={go} />}
      {sub === 'prep' && <><WeekPlan go={go} /><details className="mt16" open={Object.values(S.mealPlan).some((d) => Object.keys(d || {}).length)}><summary className="link">Plan by hand with my own recipes</summary><div className="mt12"><Planner go={go} /></div></details></>}
      {sub === 'grocery' && <Grocery />}
      {sub === 'recipes' && <Recipes go={go} />}
      {sub === 'guide' && <Guide />}
    </>
  );
}

export function useLogMeal() {
  const { update, toast } = useStore();
  return (m, date = today()) => {
    const ts = date === today() ? new Date().toISOString() : new Date(date + 'T12:00').toISOString();
    update((s) => { s.meals.push({ id: uid(), date, ts, name: m.name, cal: +m.cal || 0, prot: +m.prot || 0, carb: +m.carb || 0, fat: +m.fat || 0, note: m.note || '' }); });
    toast('Meal logged');
  };
}

function Guide() {
  const { S } = useStore();
  const st = S.settings;
  return (
    <>
      <div className="sec-head">Meal guide — {fmtMin(st.eatStart)} to {fmtMin(st.eatEnd)} window</div>
      {MEAL_GUIDE.map((g) => (
        <div className="mg-card" key={g.title}>
          <div className="mg-head"><div className="mg-title">{g.title}</div><span className="mg-tag">{g.tag}</span></div>
          <div className="mg-body">{g.body}<ul className="mg-list">{g.items.map((i) => <li key={i}>{i}</li>)}</ul></div>
        </div>
      ))}
      <div className="avoid-box">
        <div className="avoid-title">Avoid — The Biblio Diet unclean list</div>
        <div className="pill-row">{AVOID.map((a) => <span key={a} className="pill-no">{a}</span>)}</div>
      </div>

      {st.faith && (
        <>
          <div className="verse-banner">
            <div className="verse-eyebrow">The Biblio Diet · Dr. Josh Axe & Jordan Rubin</div>
            <div className="verse-text">"God designed food with purpose. The same foods that sustained biblical figures for centuries are exactly what modern nutritional science says we need to heal our metabolism, lose weight naturally, and feel truly alive."</div>
            <div className="verse-ref">— The Bibliotarian Way</div>
          </div>
          <div className="sec-head">The 7 Pillars of the Bibliotarian Lifestyle</div>
          {PILLARS.map((p) => (
            <div className="principle-card" key={p.title}>
              <div className="p-header"><div className="p-icon"><Icon n={p.icon} /></div>
                <div><div className="p-title">{p.title}</div><span className="p-tag">{p.tag}</span></div></div>
              <div className="p-body">{p.body}</div>
              <div className="p-verse">{p.verse} <span>— {p.ref}</span></div>
            </div>
          ))}
          <div className="sec-head">Biblical foods</div>
          <div className="food-grid">{BIBLE_FOODS.map(([n, r]) => <div className="food-pill" key={n}><div className="fp-name">{n}</div><div className="fp-ref">{r}</div></div>)}</div>
        </>
      )}
    </>
  );
}
