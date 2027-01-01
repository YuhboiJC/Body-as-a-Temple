import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { Icon, Modal } from '../components/ui.jsx';
import { QUICK } from '../lib/content.js';
import { today, uid, dateKey, fmtDate } from '../lib/utils.js';
import { FOODS, SLOTS, recentFoods, searchFoods, slotForTime, slotOf, suggestFoods } from '../lib/foods.js';
import { suggestAdjustment } from '../lib/body.js';
import { Macros } from './Home.jsx';
import { TodayMeals } from './WeekPlan.jsx';

const r1 = (n) => Math.round(n * 10) / 10;
export const mealFrom = (f, qty = 1, slot) => ({
  name: f.name, serving: f.serving, grams: f.grams || 0, qty, slot, tags: f.tags || '',
  cal: Math.round(f.cal * qty), prot: r1(f.p * qty), carb: r1(f.c * qty), fat: r1(f.f * qty), note: '',
});

function Portion({ food, onClose, onSave, editing }) {
  const [qty, setQty] = useState(String(food.qty || 1));
  const [slot, setSlot] = useState(food.slot);
  const q = Math.max(0, parseFloat(qty) || 0), m = mealFrom(food, q, slot);
  const step = (d) => setQty(String(Math.max(0.25, Math.round((q + d) * 4) / 4)));
  return (
    <Modal open onClose={onClose} title={food.name} sub={`One serving: ${food.serving}`}>
      <div className="portion">
        <button className="btn-ghost" onClick={() => step(-0.5)} aria-label="Less"><Icon n="minus" /></button>
        <div><input type="number" inputMode="decimal" step="0.25" min="0" value={qty} onChange={(e) => setQty(e.target.value)} aria-label="Servings" /><span>servings</span></div>
        <button className="btn-ghost" onClick={() => step(0.5)} aria-label="More"><Icon n="plus" /></button>
      </div>
      {food.grams > 0 && <label className="grams">or enter grams <input type="number" inputMode="numeric" min="0" value={q ? Math.round(q * food.grams) : ''} onChange={(e) => setQty(String(Math.round(((+e.target.value || 0) / food.grams) * 1000) / 1000))} /></label>}
      <div className="sum-grid"><div><b>{m.cal}</b>kcal</div><div><b>{m.prot}g</b>protein</div><div><b>{m.carb}g</b>carbs</div><div><b>{m.fat}g</b>fat</div></div>
      <div className="chips mb12">{SLOTS.map(([k, l]) => <button key={k} className={`chip ${slot === k ? 'on' : ''}`} aria-pressed={slot === k} onClick={() => setSlot(k)}>{l}</button>)}</div>
      <button className="btn-primary btn-block" disabled={!q} onClick={() => onSave(m)}>{editing ? 'Save changes' : 'Log food'}</button>
    </Modal>
  );
}

function Scanner({ onClose, onFood }) {
  const video = useRef(null), [msg, setMsg] = useState('Starting camera…'), [code, setCode] = useState(''), busy = useRef(false);
  const look = async (c) => {
    if (busy.current) return;
    busy.current = true; setMsg('Looking it up…');
    try {
      const d = await fetch(`/api/food?code=${encodeURIComponent(c)}`).then((r) => (r.ok ? r.json() : Promise.reject()));
      if (d.foods?.[0]) { onFood(d.foods[0]); return; }
      setMsg('That product isn’t in the food database. Search for something similar, or add it by hand.');
    } catch { setMsg('Couldn’t look that up. Check your connection and try again.'); }
    setTimeout(() => { busy.current = false; }, 2500);
  };
  useEffect(() => {
    let controls, off = false;
    (async () => {
      try {
        const { BrowserMultiFormatOneDReader } = await import('@zxing/browser');
        if (off) return;
        const c = await new BrowserMultiFormatOneDReader().decodeFromConstraints({ video: { facingMode: 'environment' } }, video.current, (res) => { if (res && /^\d{8,14}$/.test(res.getText())) look(res.getText()); });
        if (off) c.stop(); else { controls = c; setMsg('Point the camera at the barcode'); }
      } catch { if (!off) setMsg('The camera isn’t available. Type the number under the barcode instead.'); }
    })();
    return () => { off = true; controls?.stop(); };
  }, []); // eslint-disable-line
  return (
    <Modal open onClose={onClose} title="Scan a barcode">
      <video ref={video} className="scan" muted playsInline />
      <p className="modal-sub" role="status">{msg}</p>
      <div className="row"><input className="inp grow" inputMode="numeric" placeholder="Barcode number" aria-label="Barcode number" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
        <button className="btn-primary" disabled={code.length < 8} onClick={() => look(code)}>Look up</button></div>
    </Modal>
  );
}

function Manual({ start, slot, onClose, onSave }) {
  const [f, setF] = useState({ name: start, cal: '', p: '', c: '', f: '' });
  const inp = (k) => ({ type: 'number', inputMode: 'decimal', min: 0, placeholder: '0', value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  return (
    <Modal open onClose={onClose} title="Add your own food" sub="Only the name and calories are needed. It will show up in your usual foods next time.">
      <div className="f-row"><label className="f-label" htmlFor="mf-n">Name</label><input id="mf-n" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
      <div className="f-grid">{[['cal', 'Calories'], ['p', 'Protein (g)'], ['c', 'Carbs (g)'], ['f', 'Fat (g)']].map(([k, l]) => <div key={k}><label className="f-label">{l}<input {...inp(k)} /></label></div>)}</div>
      <button className="btn-primary btn-block" disabled={!f.name.trim() || f.cal === ''} onClick={() => onSave(mealFrom({ name: f.name.trim(), serving: '1 serving', cal: +f.cal || 0, p: +f.p || 0, c: +f.c || 0, f: +f.f || 0 }, 1, slot))}>Log food</button>
    </Modal>
  );
}

export default function FoodLog({ go }) {
  const { S, update, toast } = useStore();
  const st = S.settings;
  const [day, setDay] = useState(today());
  const [q, setQ] = useState('');
  const [web, setWeb] = useState(null); // null | 'loading' | 'error' | foods[]
  const [pick, setPick] = useState(null);
  const [edit, setEdit] = useState(null);
  const [modal, setModal] = useState(null);
  const [slot, setSlot] = useState(slotForTime());
  const box = useRef(null);
  const meals = S.meals.filter((m) => m.date === day);
  const shift = (n, from = day) => { const d = new Date(from + 'T12:00'); d.setDate(d.getDate() + n); return dateKey(d); };
  const before = S.meals.filter((m) => m.date === shift(-1));

  const mine = useMemo(() => [
    ...recentFoods(S.meals, 80),
    ...S.recipes.filter((r) => r.cal).map((r) => ({ name: r.name, serving: '1 serving', grams: 0, cal: r.cal, p: r.p, c: r.c, f: r.f, tags: '', recipe: true })),
  ], [S.meals, S.recipes]);
  const pool = useMemo(() => {
    const seen = new Set();
    return [...mine, ...FOODS, ...QUICK.map((x) => ({ name: x.name, serving: '1 serving', grams: 0, cal: x.cal, p: x.p, c: x.c, f: x.f, tags: '' }))]
      .filter((f) => { const k = f.name.toLowerCase(); return !seen.has(k) && seen.add(k); });
  }, [mine]);
  const hits = q.trim() ? searchFoods(q, pool) : mine.slice(0, 8);
  const sum = (k) => meals.reduce((s, m) => s + (+m[k] || 0), 0);
  const ideas = day === today() && !q ? suggestFoods({ cal: st.calTarget - sum('cal'), prot: st.protTarget - sum('prot') }, { diet: st.profile?.diet, faith: st.faith }, new Date().getDate()) : [];
  const adj = suggestAdjustment(S);

  const add = (list) => {
    const ts = day === today() ? new Date().toISOString() : new Date(day + 'T12:00').toISOString();
    update((s) => { list.forEach((m) => s.meals.push({ ...m, id: uid(), date: day, ts })); });
    toast(list.length > 1 ? `${list.length} foods logged` : `${list[0].name} logged`);
  };
  const log = (m) => { add([m]); setPick(null); setModal(null); setQ(''); setWeb(null); };
  const searchWeb = async () => {
    setWeb('loading');
    try { const d = await fetch(`/api/food?q=${encodeURIComponent(q.trim())}`).then((r) => (r.ok ? r.json() : Promise.reject())); setWeb(d.foods); } catch { setWeb('error'); }
  };
  const Row = ({ f }) => (
    <div className="food">
      <button className="food-main" onClick={() => setPick({ ...f, slot })}><b>{f.recipe && <Icon n="chef-hat" />} {f.name}</b><span>{f.serving} · {Math.round(f.cal)} kcal · {Math.round(f.p)}g protein</span></button>
      <button className="food-add" onClick={() => log(mealFrom(f, 1, slot))} aria-label={`Log one serving of ${f.name}`}><Icon n="plus" /></button>
    </div>
  );

  return (
    <>
      <div className="day-nav">
        <button className="icon-btn" onClick={() => setDay(shift(-1))} aria-label="Previous day"><Icon n="chevron-left" /></button>
        <b>{day === today() ? 'Today' : fmtDate(day + 'T12:00')}</b>
        <button className="icon-btn" onClick={() => setDay(shift(1))} disabled={day >= today()} aria-label="Next day"><Icon n="chevron-right" /></button>
      </div>
      <Macros meals={meals} st={st} />

      <div className="card" ref={box}>
        <div className="search">
          <Icon n="search" /><input type="search" value={q} onChange={(e) => { setQ(e.target.value); setWeb(null); }} placeholder="What did you eat?" aria-label="Search foods" />
          <button onClick={() => setModal('scan')} aria-label="Scan a barcode"><Icon n="barcode" /></button>
        </div>
        <div className="chips mb8">{SLOTS.map(([k, l]) => <button key={k} className={`chip ${slot === k ? 'on' : ''}`} aria-pressed={slot === k} onClick={() => setSlot(k)}>{l}</button>)}</div>
        {!q && mine.length > 0 && <div className="f-label mt8">Your usual foods</div>}
        {hits.map((f) => <Row key={f.name + f.serving} f={f} />)}
        {q.trim().length > 1 && (
          <>
            {!hits.length && !web && <p className="small muted mt8">Nothing in the built-in list matches “{q}”.</p>}
            {Array.isArray(web) && <><div className="f-label mt12">Packaged foods</div>{web.length ? web.map((f, i) => <Row key={i} f={f} />) : <p className="small muted">No packaged foods found.</p>}<p className="small muted mt8">From Open Food Facts, which anyone can edit. Check against the label.</p></>}
            {web === 'error' && <p className="small muted mt8">Packaged food search isn’t working right now. You can add it by hand.</p>}
            <div className="btn-row mt12">
              {!Array.isArray(web) && <button className="btn-ghost btn-sm" disabled={web === 'loading'} onClick={searchWeb}><Icon n="package" /> {web === 'loading' ? 'Searching…' : 'Search packaged foods'}</button>}
              <button className="btn-ghost btn-sm" onClick={() => setModal('manual')}><Icon n="pencil" /> Add by hand</button>
            </div>
          </>
        )}
        {!q && <div className="btn-row mt12">
          <button className="btn-ghost btn-sm" onClick={() => setModal('manual')}><Icon n="pencil" /> Add by hand</button>
          {!meals.length && before.length > 0 && <button className="btn-ghost btn-sm" onClick={() => add(before.map(({ id, date, ts, planKey, ...m }) => ({ ...m, slot: slotOf({ ...m, ts }) })))}><Icon n="copy" /> Same as the day before</button>}
        </div>}
      </div>

      {day === today() && !q && <TodayMeals go={go} />}

      {ideas.length > 0 && <div className="card"><div className="card-title">To reach your protein goal</div><div className="card-sub mb8">{Math.round(st.protTarget - sum('prot'))}g to go today. Any of these would help.</div>{ideas.map((f) => <Row key={f.name} f={f} />)}</div>}

      {SLOTS.map(([k, label, icon]) => {
        const list = meals.filter((m) => slotOf(m) === k);
        if (!list.length) return null;
        return (
          <section className="log-box meal-slot" key={k}>
            <div className="meal-slot-h"><span><Icon n={icon} /> {label}</span><b>{list.reduce((s, m) => s + (+m.cal || 0), 0)} kcal</b></div>
            {list.map((m) => (
              <div className="food" key={m.id}>
                <button className="food-main" onClick={() => { const n = +m.qty || 1; setEdit({ id: m.id, food: { name: m.name, serving: m.serving || '1 serving', grams: m.grams, tags: m.tags, cal: m.cal / n, p: m.prot / n, c: m.carb / n, f: m.fat / n, qty: n, slot: k } }); }}>
                  <b>{m.name}</b><span>{m.qty && m.qty !== 1 ? `${r1(m.qty)} × ` : ''}{m.serving || '1 serving'} · P {Math.round(m.prot)} · C {Math.round(m.carb)} · F {Math.round(m.fat)}{m.note ? ` · ${m.note}` : ''}</span></button>
                <span className="log-cal">{m.cal}</span>
                <button className="icon-btn" aria-label={`Delete ${m.name}`} onClick={() => update((s) => { s.meals = s.meals.filter((x) => x.id !== m.id); })}><Icon n="trash" /></button>
              </div>
            ))}
          </section>
        );
      })}

      {adj && day === today() && (
        <div className="card"><div className="card-title">Your plan could use a small change</div>
          <p className="small muted mt8">Your weight has moved {Math.abs(adj.lbs)} lbs {adj.lbs < 0 ? 'down' : 'up'} a week lately. Going {adj.delta > 0 ? 'up' : 'down'} to {adj.next.toLocaleString()} calories should bring you closer to a steady, healthy pace.</p>
          <button className="btn-primary btn-sm mt12" onClick={() => { update((s) => { const x = s.settings; x.carbTarget = Math.max(80, x.carbTarget + Math.round(adj.delta / 4)); x.calTarget = adj.next; x.targetsAt = Date.now(); }); toast('Targets updated'); }}>Use {adj.next.toLocaleString()} calories</button></div>
      )}

      {pick && <Portion food={pick} onClose={() => setPick(null)} onSave={log} />}
      {edit && <Portion editing food={edit.food} onClose={() => setEdit(null)} onSave={(m) => { update((s) => { const x = s.meals.find((y) => y.id === edit.id); Object.assign(x, { ...m, note: x.note }); }); setEdit(null); }} />}
      {modal === 'scan' && <Scanner onClose={() => setModal(null)} onFood={(f) => { setModal(null); setPick({ ...f, slot }); }} />}
      {modal === 'manual' && <Manual start={q} slot={slot} onClose={() => setModal(null)} onSave={log} />}
    </>
  );
}
