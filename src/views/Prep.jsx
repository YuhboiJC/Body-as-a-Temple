import { useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { Icon, Modal, Empty, Toggle } from '../components/ui.jsx';
import { WEEKDAYS, GROCERY_CATS, guessCat } from '../lib/data.js';
import { uid, shareText, fmtShort, planIdx } from '../lib/utils.js';
import { confetti } from '../lib/fx.js';
import { useLogMeal } from './Meals.jsx';

const SLOTS = ['Meal 1', 'Meal 2', 'Snack'];

function itemsFrom(lines) {
  const seen = new Map();
  lines.map((l) => l.trim()).filter(Boolean).forEach((l) => {
    const k = l.toLowerCase();
    if (seen.has(k)) seen.get(k).count++;
    else seen.set(k, { id: uid(), name: l, cat: guessCat(l), checked: false, count: 1 });
  });
  return [...seen.values()].map(({ count, ...it }) => ({ ...it, qty: count > 1 ? `×${count}` : '' }));
}

export function useGrocery() {
  const { update, toast } = useStore();
  return (name, lines) => {
    const items = itemsFrom(lines);
    if (!items.length) { toast('Nothing to add'); return null; }
    const id = uid();
    update((s) => { s.groceries.unshift({ id, name, created: Date.now(), items }); });
    toast(`Grocery list created · ${items.length} items`);
    return id;
  };
}

// ── Weekly meal planner ──
export function Planner({ go }) {
  const { S, update, toast } = useStore();
  const makeList = useGrocery();
  const rById = Object.fromEntries(S.recipes.map((r) => [r.id, r]));
  const todayI = planIdx();

  const set = (d, slot, val) => update((s) => { s.mealPlan[d] = s.mealPlan[d] || {}; if (val) s.mealPlan[d][slot] = val; else delete s.mealPlan[d][slot]; });
  const planned = Object.values(S.mealPlan).flatMap((d) => Object.values(d || {}));
  const recipeIds = planned.filter((v) => v.startsWith('r:')).map((v) => v.slice(2));
  const counts = recipeIds.reduce((m, id) => ((m[id] = (m[id] || 0) + 1), m), {});

  const generate = () => {
    const uniq = Object.keys(counts).map((id) => rById[id]).filter(Boolean);
    if (!uniq.length) { toast('Add recipes to your week first'); return; }
    const lines = uniq.flatMap((r) => r.ingredients);
    makeList(`Meal prep · week of ${fmtShort(Date.now())}`, lines);
    go('meals', 'grocery');
  };

  return (
    <>
      <div className="info-bar"><strong>Plan your week, prep once.</strong> Pick a recipe for each meal, then tap <em>Build grocery list</em> — every ingredient lands on a check-off list you can share.</div>
      <div className="card">
        <div className="card-head"><div><div className="card-title">This week's prep</div>
          <div className="card-sub">{recipeIds.length} meals planned · {Object.keys(counts).length} recipes to cook</div></div></div>
        {Object.keys(counts).length > 0 && (
          <div className="chips mb12">{Object.entries(counts).map(([id, n]) => rById[id] && (
            <span key={id} className="chip" style={{ cursor: 'default' }}><Icon n="chef-hat" />{rById[id].name} · {n} meal{n > 1 ? 's' : ''}
              {rById[id].servings ? ` (${Math.ceil(n / rById[id].servings)}× batch)` : ''}</span>))}</div>
        )}
        <div className="btn-row">
          <button className="btn-primary btn-olive" onClick={generate}><Icon n="shopping-cart" /> Build grocery list</button>
          <button className="btn-ghost" onClick={() => go('meals', 'recipes')}><Icon n="chef-hat" /> Recipes</button>
          <button className="btn-ghost" onClick={() => { if (confirm('Clear the whole week?')) update((s) => { s.mealPlan = {}; }); }}><Icon n="eraser" /> Clear week</button>
        </div>
      </div>

      {WEEKDAYS.map((wd, d) => (
        <div className="plan-day" key={wd} style={d === todayI ? { borderColor: 'var(--wheat)' } : undefined}>
          <div className="plan-day-h">{wd}{d === todayI && <span className="today-tag">TODAY</span>}</div>
          {SLOTS.map((slot) => {
            const v = S.mealPlan[d]?.[slot] || '';
            return (
              <div className="slot" key={slot}>
                <span className="slot-l">{slot}</span>
                <select value={v.startsWith('r:') ? v : v ? 'custom' : ''} aria-label={`${wd} ${slot}`}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === 'custom') { const t = prompt('What are you eating?'); if (t) set(d, slot, 't:' + t); }
                    else set(d, slot, val);
                  }}>
                  <option value="">—</option>
                  {S.recipes.map((r) => <option key={r.id} value={'r:' + r.id}>{r.name}</option>)}
                  <option value="custom">{v.startsWith('t:') ? v.slice(2) : 'Custom…'}</option>
                </select>
              </div>
            );
          })}
        </div>
      ))}
    </>
  );
}

// ── Grocery lists ──
export function Grocery() {
  const { S, update, toast } = useStore();
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState({});

  const edit = (lid, fn) => update((s) => { const l = s.groceries.find((x) => x.id === lid); if (l) fn(l); });
  const toggle = (lid, iid) => {
    const l = S.groceries.find((x) => x.id === lid);
    const it = l.items.find((i) => i.id === iid);
    const willDone = !it.checked && l.items.filter((i) => !i.checked).length === 1;
    edit(lid, (x) => { const i = x.items.find((y) => y.id === iid); i.checked = !i.checked; });
    try { navigator.vibrate?.(10); } catch { /* noop */ }
    if (willDone) { confetti(); toast('All done — nice shopping! 🛒'); }
  };
  const addItem = (lid) => {
    const name = (adding[lid] || '').trim();
    if (!name) return;
    edit(lid, (x) => { x.items.push({ id: uid(), name, cat: guessCat(name), checked: false, qty: '' }); });
    setAdding({ ...adding, [lid]: '' });
  };
  const share = async (l) => {
    const by = GROCERY_CATS.map((c) => [c, l.items.filter((i) => i.cat === c)]).filter(([, a]) => a.length);
    const text = `🛒 ${l.name}\n\n` + by.map(([c, a]) => `${c}\n` + a.map((i) => `${i.checked ? '☑' : '☐'} ${i.name}${i.qty ? ' ' + i.qty : ''}`).join('\n')).join('\n\n');
    const r = await shareText(l.name, text);
    if (r === 'copied') toast('List copied — paste it into Notes or a text');
    else if (r === 'failed') toast("Couldn't share on this device");
  };
  const del = (l) => { update((s) => { s.groceries = s.groceries.filter((x) => x.id !== l.id); }); toast('List deleted'); };

  return (
    <>
      <form className="search-bar" onSubmit={(e) => { e.preventDefault(); if (!newName.trim()) return; update((s) => { s.groceries.unshift({ id: uid(), name: newName.trim(), created: Date.now(), items: [] }); }); setNewName(''); }}>
        <input className="inp" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="New list name — e.g. Costco run" aria-label="New list name" />
        <button className="btn-primary"><Icon n="plus" /> New list</button>
      </form>

      {!S.groceries.length && <div className="log-box"><Empty icon="shopping-cart">No grocery lists yet. Create one above, or build one from your meal prep week.</Empty></div>}

      {S.groceries.map((l) => {
        const done = l.items.filter((i) => i.checked).length;
        const all = l.items.length > 0 && done === l.items.length;
        const groups = GROCERY_CATS.map((c) => [c, l.items.filter((i) => i.cat === c).sort((a, b) => a.checked - b.checked)]).filter(([, a]) => a.length);
        return (
          <div className="card" key={l.id} style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '14px 14px 8px' }}>
              <div className="card-head" style={{ marginBottom: 6 }}>
                <div className="grow"><div className="card-title">{l.name}</div><div className="card-sub">{fmtShort(l.created)} · {l.items.length} items</div></div>
                <button className="icon-btn" onClick={() => share(l)} aria-label="Share list" title="Share"><Icon n="share" /></button>
                <button className="icon-btn" onClick={() => confirm(`Delete "${l.name}"?`) && del(l)} aria-label="Delete list" title="Delete"><Icon n="trash" /></button>
              </div>
              <div className="g-progress"><div className="bar"><div style={{ width: (l.items.length ? (done / l.items.length) * 100 : 0) + '%' }} /></div>{done}/{l.items.length}</div>
            </div>
            {all && (
              <div style={{ padding: '0 14px' }}>
                <div className="done-banner"><Icon n="circle-check" /> Finished shopping?
                  <button className="btn-primary btn-olive btn-sm" style={{ marginLeft: 'auto' }} onClick={() => del(l)}><Icon n="trash" /> Delete list</button></div>
              </div>
            )}
            {groups.map(([c, items]) => (
              <div key={c}>
                <div className="g-cat">{c}</div>
                {items.map((i) => (
                  <div key={i.id} className={`g-item ${i.checked ? 'checked' : ''}`} role="checkbox" aria-checked={i.checked} tabIndex={0}
                    onClick={() => toggle(l.id, i.id)} onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && (e.preventDefault(), toggle(l.id, i.id))}>
                    <span className="g-check"><Icon n="check" /></span>
                    <span className="g-name">{i.name}</span>
                    {i.qty && <span className="g-qty">{i.qty}</span>}
                    <button className="icon-btn" aria-label={`Remove ${i.name}`} onClick={(e) => { e.stopPropagation(); edit(l.id, (x) => { x.items = x.items.filter((y) => y.id !== i.id); }); }}><Icon n="x" /></button>
                  </div>
                ))}
              </div>
            ))}
            <form className="g-add" onSubmit={(e) => { e.preventDefault(); addItem(l.id); }}>
              <input value={adding[l.id] || ''} onChange={(e) => setAdding({ ...adding, [l.id]: e.target.value })} placeholder="Add item…" aria-label="Add item" />
              <button className="btn-primary btn-sm"><Icon n="plus" /></button>
              {done > 0 && !all && <button type="button" className="btn-ghost btn-sm" onClick={() => edit(l.id, (x) => { x.items = x.items.filter((y) => !y.checked); })}>Clear checked</button>}
            </form>
          </div>
        );
      })}
    </>
  );
}

// ── Recipes ──
const BLANK = { name: '', servings: 4, mins: 30, cal: '', p: '', c: '', f: '', ingredients: '', steps: '', tags: '', public: false };

export function Recipes() {
  const { S, update, toast } = useStore();
  const [ed, setEd] = useState(null);
  const [q, setQ] = useState('');
  const log = useLogMeal();
  const makeList = useGrocery();
  const list = S.recipes.filter((r) => !q || (r.name + ' ' + (r.tags || []).join(' ')).toLowerCase().includes(q.toLowerCase()));

  const save = () => {
    if (!ed.name.trim()) { toast('Give your recipe a name'); return; }
    const r = { ...ed, name: ed.name.trim(), servings: +ed.servings || 1, mins: +ed.mins || 0, cal: +ed.cal || 0, p: +ed.p || 0, c: +ed.c || 0, f: +ed.f || 0,
      ingredients: String(ed.ingredients).split('\n').map((x) => x.trim()).filter(Boolean), tags: String(ed.tags).split(',').map((x) => x.trim()).filter(Boolean) };
    update((s) => { const i = s.recipes.findIndex((x) => x.id === r.id); if (i >= 0) s.recipes[i] = r; else s.recipes.unshift({ ...r, id: uid() }); });
    setEd(null); toast('Recipe saved');
  };
  const f = (k, ph, type = 'text') => ({ value: ed[k], placeholder: ph, type, onChange: (e) => setEd({ ...ed, [k]: e.target.value }) });

  return (
    <>
      <div className="search-bar">
        <input className="inp" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search recipes" aria-label="Search recipes" />
        <button className="btn-primary" onClick={() => setEd({ ...BLANK })}><Icon n="plus" /> New</button>
      </div>
      {!list.length && <div className="log-box"><Empty icon="chef-hat">No recipes yet — add your go-to meal prep recipes.</Empty></div>}
      {list.map((r) => (
        <details className="recipe" key={r.id}>
          <summary style={{ listStyle: 'none', cursor: 'pointer' }}>
            <div className="recipe-h">
              <div><div className="card-title">{r.name}</div>
                <div className="recipe-meta">
                  {r.mins > 0 && <span><Icon n="clock" /> {r.mins} min</span>}<span><Icon n="users" /> {r.servings} servings</span>
                  {r.cal > 0 && <span>{r.cal} kcal · {r.p}g P / serving</span>}
                </div>
                <div className="chips">{(r.tags || []).map((t) => <span key={t} className="pill">{t}</span>)}{r.public && <span className="pill">on profile</span>}</div>
              </div>
              <Icon n="chevron-down" className="d-chevron" />
            </div>
          </summary>
          <div className="sec-head mt12">Ingredients</div>
          <ul>{r.ingredients.map((i, k) => <li key={k}>{i}</li>)}</ul>
          {r.steps && <><div className="sec-head mt12">Steps</div><p>{r.steps}</p></>}
          <div className="btn-row mt12">
            <button className="btn-primary btn-sm" onClick={() => log({ name: r.name, cal: r.cal, prot: r.p, carb: r.c, fat: r.f })}><Icon n="plus" /> Log 1 serving</button>
            <button className="btn-ghost btn-sm" onClick={() => makeList(r.name, r.ingredients)}><Icon n="shopping-cart" /> To grocery list</button>
            <button className="btn-ghost btn-sm" onClick={async () => { const res = await shareText(r.name, `${r.name}\n${r.servings} servings · ${r.mins} min\n\nIngredients:\n${r.ingredients.map((i) => '• ' + i).join('\n')}\n\n${r.steps || ''}`); if (res === 'copied') toast('Recipe copied'); }}><Icon n="share" /> Share</button>
            <button className="btn-ghost btn-sm" onClick={() => setEd({ ...r, ingredients: r.ingredients.join('\n'), tags: (r.tags || []).join(', ') })}><Icon n="pencil" /> Edit</button>
            <button className="icon-btn" aria-label="Delete recipe" onClick={() => confirm(`Delete ${r.name}?`) && update((s) => { s.recipes = s.recipes.filter((x) => x.id !== r.id); })}><Icon n="trash" /></button>
          </div>
        </details>
      ))}

      <Modal open={!!ed} onClose={() => setEd(null)} title={<><Icon n="chef-hat" /> {ed?.id ? 'Edit recipe' : 'New recipe'}</>}>
        {ed && (
          <>
            <div className="f-row"><label className="f-label">Name</label><input {...f('name', 'e.g. Turkey taco bowls')} /></div>
            <div className="f-grid">
              <div><label className="f-label">Servings</label><input {...f('servings', '4', 'number')} /></div>
              <div><label className="f-label">Minutes</label><input {...f('mins', '30', 'number')} /></div>
            </div>
            <label className="f-label">Per serving (optional)</label>
            <div className="f-grid" style={{ '--cols': 4 }}>
              <input {...f('cal', 'kcal', 'number')} aria-label="Calories" /><input {...f('p', 'P g', 'number')} aria-label="Protein" />
              <input {...f('c', 'C g', 'number')} aria-label="Carbs" /><input {...f('f', 'F g', 'number')} aria-label="Fat" />
            </div>
            <div className="f-row"><label className="f-label">Ingredients — one per line</label><textarea {...f('ingredients', '2 lb ground turkey\n1 onion\n…')} rows={6} /></div>
            <div className="f-row"><label className="f-label">Steps</label><textarea {...f('steps', 'How to make it…')} /></div>
            <div className="f-row"><label className="f-label">Tags (comma separated)</label><input {...f('tags', 'meal prep, high protein')} /></div>
            <div className="set-row"><div className="grow"><div className="set-t">Show on my profile</div><div className="set-s">Let friends see this recipe</div></div>
              <Toggle on={!!ed.public} onChange={(v) => setEd({ ...ed, public: v })} label="Show on profile" /></div>
            <div className="btn-row mt12"><button className="btn-primary" onClick={save}><Icon n="device-floppy" /> Save recipe</button><button className="btn-ghost" onClick={() => setEd(null)}>Cancel</button></div>
          </>
        )}
      </Modal>
    </>
  );
}
