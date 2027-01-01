import { useEffect, useRef, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { Icon } from '../components/ui.jsx';
import { uid, today, num } from '../lib/utils.js';
import { volume } from '../lib/game.js';
import { chime, buzz, confetti } from '../lib/fx.js';
import { notifyMe } from '../lib/push.js';

const KEY = 'bat_session';
const nums = (s) => (String(s).match(/\d+/g) || []).map(Number);
export const isTimed = (reps) => /\d\s*(s|sec|secs|min)\b/i.test(reps) && !/rep/i.test(reps);
const top = (reps) => { const n = nums(reps); return n.length ? n[n.length - 1] : 10; };
const restSecs = (s) => { const n = nums(s); return n.length ? n[n.length - 1] * (/min/i.test(s) ? 60 : 1) : 60; };
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export const lastSets = (S, name) => { for (let i = S.sessions.length - 1; i >= 0; i--) { const e = S.sessions[i].exs.find((x) => x.name === name); if (e?.sets.length) return e.sets; } return null; };

// Double progression: earn every rep at a weight, then move up.
export function nextTarget(last, reps) {
  if (!last?.length || isTimed(reps)) return null;
  const goal = top(reps), w = Math.max(...last.map((x) => num(x.w))), all = last.every((x) => num(x.r) >= goal);
  if (w > 0) return all ? { w: w + 5, r: nums(reps)[0] || goal, why: `You hit every rep at ${w} lbs. Try ${w + 5}.` } : { w, r: goal, why: `Stay at ${w} lbs and add a rep where you can.` };
  const best = Math.min(...last.map((x) => num(x.r)));
  return { w: '', r: best + 1, why: `Last time your lowest set was ${best}. Aim for ${best + 1}.` };
}

export const loadSession = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s?.date === today() ? s : null; } catch { return null; } };

export function newSession(S, d, date) {
  return {
    id: uid(), date, day: d, name: S.plan.days[d].name.replace(/^\w+ — /, ''), start: Date.now(), cur: 0,
    exs: S.plan.days[d].exs.filter((e) => e[1] !== '—').map(([name, sets, reps, rest]) => {
      const last = lastSets(S, name), aim = nextTarget(last, reps), old = S.lifts?.[name]?.slice(-1)[0]?.weight;
      return { name, reps, rest: restSecs(rest), timed: isTimed(reps), last, why: aim?.why || '',
        sets: Array.from({ length: Math.min(10, parseInt(sets) || 1) }, () => ({ w: aim?.w ?? old ?? '', r: aim?.r ?? top(reps), ok: false })) };
    }),
  };
}

export default function Session({ initial, onClose }) {
  const { S, update, user } = useStore();
  const [s, setS] = useState(initial);
  const [now, setNow] = useState(Date.now());
  const [rest, setRest] = useState(null); // { end, total }
  const [sum, setSum] = useState(null);
  const rang = useRef(0);
  const ex = s.exs[s.cur];
  const total = s.exs.reduce((n, e) => n + e.sets.length, 0), done = s.exs.reduce((n, e) => n + e.sets.filter((x) => x.ok).length, 0);

  useEffect(() => { if (!sum) try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full */ } }, [s, sum]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 250); document.body.style.overflow = 'hidden'; return () => { clearInterval(t); document.body.style.overflow = ''; }; }, []);
  useEffect(() => { // keep the screen on between sets
    let lock; const get = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => {}); };
    get(); document.addEventListener('visibilitychange', get);
    return () => { document.removeEventListener('visibilitychange', get); lock?.release().catch(() => {}); };
  }, []);
  useEffect(() => { if (rest && now >= rest.end && rang.current !== rest.end) { rang.current = rest.end; chime('done'); buzz([200, 100, 200]); setRest(null); } }, [now, rest]);

  const edit = (fn) => setS((p) => { const n = structuredClone(p); fn(n); return n; });
  const tick = (i) => {
    const on = !ex.sets[i].ok;
    buzz();
    edit((n) => { n.exs[n.cur].sets[i].ok = on; if (on) n.exs[n.cur].sets.forEach((x, j) => { if (j > i && !x.ok) { x.w = n.exs[n.cur].sets[i].w; } }); });
    if (on && done + 1 < total) setRest({ end: Date.now() + ex.rest * 1000, total: ex.rest }); else setRest(null);
  };
  const exDone = ex.sets.every((x) => x.ok);

  const finish = () => {
    const exs = s.exs.map((e) => ({ name: e.name, timed: e.timed, sets: e.sets.filter((x) => x.ok).map((x) => ({ w: num(x.w), r: num(x.r) })) })).filter((e) => e.sets.length);
    const rec = { id: s.id, date: s.date, ts: new Date().toISOString(), day: s.day, name: s.name, mins: Math.max(1, Math.round((Date.now() - s.start) / 60000)), exs };
    const prs = [];
    exs.forEach((e) => {
      const w = Math.max(...e.sets.map((x) => x.w)), old = (S.lifts?.[e.name] || []).reduce((m, h) => Math.max(m, h.weight || 0), 0);
      if (w > 0 && old > 0 && w > old) prs.push([e.name, w, old]);
    });
    update((d) => {
      d.sessions.push(rec);
      d.wkDone[`${s.date}_${s.day}`] = true;
      d.lifts = d.lifts || {};
      exs.forEach((e) => { const w = Math.max(...e.sets.map((x) => x.w)); if (w > 0) (d.lifts[e.name] = d.lifts[e.name] || []).push({ date: s.date, weight: w }); });
    });
    localStorage.removeItem(KEY);
    setRest(null); setSum({ rec, prs }); confetti();
    if (user && prs.length) notifyMe('improvement', 'New personal record!', `${prs[0][0]}: ${prs[0][1]} lbs (previous best ${prs[0][2]} lbs).`);
  };
  const quit = () => {
    if (done && !confirm('Discard this workout? Nothing from it will be saved. To take a break instead, choose Cancel and tap Pause.')) return;
    localStorage.removeItem(KEY); onClose();
  };

  if (sum) {
    const v = volume(sum.rec), sets = sum.rec.exs.reduce((n, e) => n + e.sets.length, 0);
    return (
      <div className="sess"><div className="sess-body sess-sum">
        <div className="sum-ic"><Icon n="circle-check" /></div>
        <h1>Workout complete</h1>
        <p>{S.settings.faith ? 'You honored God with your body today. Now refuel and recover.' : 'You showed up today. Now refuel and recover.'}</p>
        <div className="sum-grid"><div><b>{sum.rec.mins}</b>minutes</div><div><b>{sets}</b>sets</div>{v > 0 && <div><b>{v.toLocaleString()}</b>lbs lifted</div>}</div>
        {sum.prs.map(([n, w, o]) => <div className="sum-pr" key={n}><Icon n="trophy" /><span><b>{n}: {w} lbs</b>New record, up from {o}</span></div>)}
        <button className="btn-primary btn-block" onClick={onClose}>Collect your XP</button>
      </div></div>
    );
  }

  const left = rest ? Math.max(0, Math.ceil((rest.end - now) / 1000)) : 0;
  return (
    <div className="sess" role="dialog" aria-modal="true" aria-label="Workout">
      <header className="sess-head">
        <button className="link" onClick={onClose}><Icon n="player-pause" /> Pause</button>
        <div><b>{s.name}</b><span>{clock((now - s.start) / 1000)} · {done} of {total} sets</span></div>
        <button className="link" onClick={quit}>Discard</button>
      </header>
      <div className="sess-bar"><div style={{ width: (done / total) * 100 + '%' }} /></div>

      <div className="sess-body">
        <div className="sess-count">Exercise {s.cur + 1} of {s.exs.length}</div>
        <h1>{ex.name}</h1>
        <p className="sess-plan">{ex.sets.length} sets of {ex.reps}{ex.timed || /rep/i.test(ex.reps) ? '' : ' reps'}, {ex.rest}s rest. <a href={`https://www.youtube.com/results?search_query=${encodeURIComponent(ex.name + ' proper form')}`} target="_blank" rel="noreferrer">See the form</a></p>
        {ex.last && <p className="sess-last">Last time: {ex.last.map((x) => (x.w ? `${x.w}×${x.r}` : x.r)).join(', ')}{ex.timed ? ' sec' : ''}</p>}
        {ex.why && <p className="sess-why"><Icon n="trending-up" /> {ex.why}</p>}
        <div className="sets">
          <div className="set-hd"><span>Set</span><span>Weight (lbs)</span><span>{ex.timed ? 'Seconds' : 'Reps'}</span><span>Done</span></div>
          {ex.sets.map((x, i) => (
            <div className={`set ${x.ok ? 'ok' : ''}`} key={i}>
              <span>{i + 1}</span>
              <input type="number" inputMode="decimal" min="0" value={x.w} placeholder="Body" aria-label={`Set ${i + 1} weight`} onFocus={(e) => e.target.select()} onChange={(e) => edit((n) => { n.exs[n.cur].sets[i].w = e.target.value; })} />
              <input type="number" inputMode="numeric" min="0" value={x.r} aria-label={`Set ${i + 1} ${ex.timed ? 'seconds' : 'reps'}`} onFocus={(e) => e.target.select()} onChange={(e) => edit((n) => { n.exs[n.cur].sets[i].r = e.target.value; })} />
              <button onClick={() => tick(i)} aria-pressed={x.ok} aria-label={`Set ${i + 1} done`}><Icon n="check" /></button>
            </div>
          ))}
        </div>
        <div className="row between">
          <button className="link" onClick={() => edit((n) => { const t = n.exs[n.cur].sets; t.push({ ...t[t.length - 1], ok: false }); })}>+ Add set</button>
          {ex.sets.length > 1 && !ex.sets[ex.sets.length - 1].ok && <button className="link" onClick={() => edit((n) => { n.exs[n.cur].sets.pop(); })}>Remove set</button>}
        </div>
      </div>

      <footer className="sess-foot">
        {rest && (
          <div className="rest-bar"><div className="rb-fill" style={{ width: (left / rest.total) * 100 + '%' }} />
            <span>Rest</span><b aria-live="off">{clock(left)}</b>
            <button onClick={() => setRest({ ...rest, end: rest.end - 15000 })}>−15</button><button onClick={() => setRest({ end: rest.end + 15000, total: rest.total + 15 })}>+15</button><button onClick={() => setRest(null)}>Skip</button></div>
        )}
        <div className="btn-row">
          <button className="btn-ghost" disabled={!s.cur} onClick={() => edit((n) => { n.cur--; })} aria-label="Previous exercise"><Icon n="chevron-left" /></button>
          {s.cur < s.exs.length - 1
            ? <button className={`${exDone ? 'btn-primary' : 'btn-ghost'} grow`} onClick={() => edit((n) => { n.cur++; })}>Next: {s.exs[s.cur + 1].name}</button>
            : <button className="btn-primary grow" disabled={!done} onClick={() => { if (done === total || confirm(`Finish with ${total - done} sets left? Your finished sets will be saved.`)) finish(); }}>Finish workout</button>}
          {s.cur < s.exs.length - 1 && done > 0 && <button className="btn-ghost" onClick={() => { if (confirm(`Finish with ${total - done} sets left? Your finished sets will be saved.`)) finish(); }}>Finish</button>}
        </div>
      </footer>
    </div>
  );
}
