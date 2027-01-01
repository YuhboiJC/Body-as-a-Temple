import { useEffect, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { Icon, Seg, Modal, Empty, BFCalc, ChartBox, lineCfg } from '../components/ui.jsx';
import { PROMPTS } from '../lib/content.js';
import { uid, today, fmtDate, fmtTime, fmtShort, weekDates, workoutsOn, dateKey, planIdx, clamp } from '../lib/utils.js';
import { confetti } from '../lib/fx.js';
import { notifyMe } from '../lib/push.js';
import { Verse } from './Home.jsx';

export default function Progress({ route, go }) {
  const sub = route.sub || 'stats';
  return (
    <>
      <Seg value={sub} onChange={(k) => go('progress', k === 'stats' ? null : k)}
        items={[['stats', 'Body stats', 'chart-line'], ['goals', 'Goals', 'target-arrow'], ['journal', 'Journal', 'notebook']]} />
      {sub === 'stats' && <Stats />}
      {sub === 'goals' && <Goals />}
      {sub === 'journal' && <Journal />}
    </>
  );
}

// ── Goals ──
const GOAL_TYPES = {
  weight: { label: 'Reach a body weight', icon: 'scale', unit: 'lbs' },
  bodyfat: { label: 'Reach a body fat %', icon: 'percentage', unit: '%' },
  week: { label: 'Workouts per week', icon: 'calendar-check', unit: 'workouts' },
  total: { label: 'Total workouts', icon: 'barbell', unit: 'workouts' },
  lift: { label: 'Lift a weight (PR)', icon: 'trophy', unit: 'lbs' },
  protein: { label: 'Hit protein target (days in a row)', icon: 'meat', unit: 'days' },
  custom: { label: 'Custom goal', icon: 'star', unit: '' },
};

const latest = (S, k) => [...S.progress].reverse().find((p) => p[k] != null)?.[k];

export function goalProgress(g, S) {
  const t = +g.target || 0;
  let cur = 0, pct = 0, label = '';
  if (g.type === 'weight' || g.type === 'bodyfat') {
    const k = g.type === 'weight' ? 'weight' : 'bf';
    cur = latest(S, k) ?? g.start;
    const start = +g.start || cur;
    const span = Math.abs(start - t) || 1;
    pct = (start > t ? start - cur : cur - start) / span * 100;
    if ((start > t && cur <= t) || (start < t && cur >= t) || start === t) pct = 100;
    label = cur != null ? `${cur}${GOAL_TYPES[g.type].unit === '%' ? '%' : ' lbs'} now · goal ${t}${GOAL_TYPES[g.type].unit === '%' ? '%' : ' lbs'}` : 'Log your stats to track this';
  } else if (g.type === 'week') {
    cur = weekDates().reduce((n, d) => n + (workoutsOn(S.wkDone, d) ? 1 : 0), 0);
    pct = (cur / t) * 100; label = `${cur} of ${t} this week`;
  } else if (g.type === 'total') {
    const since = dateKey(g.created);
    cur = Object.keys(S.wkDone).filter((k) => k.slice(0, 10) >= since).length;
    pct = (cur / t) * 100; label = `${cur} of ${t} workouts`;
  } else if (g.type === 'lift') {
    cur = (S.lifts?.[g.exercise] || []).reduce((m, h) => Math.max(m, h.weight || 0), 0);
    pct = (cur / t) * 100; label = `${g.exercise}: best ${cur || '—'} lbs · goal ${t} lbs`;
  } else if (g.type === 'protein') {
    const d = new Date(); let n = 0;
    const dayProt = (k) => S.meals.filter((m) => m.date === k).reduce((s, m) => s + (+m.prot || 0), 0);
    if (dayProt(dateKey(d)) < S.settings.protTarget) d.setDate(d.getDate() - 1);
    while (n < 400 && dayProt(dateKey(d)) >= S.settings.protTarget) { n++; d.setDate(d.getDate() - 1); }
    cur = n; pct = (n / t) * 100; label = `${n} day streak · goal ${t} days`;
  } else {
    cur = +g.current || 0; pct = (cur / t) * 100; label = `${cur} of ${t} ${g.unit || ''}`;
  }
  return { pct: clamp(pct || 0, 0, 100), cur, label };
}

// Marks goals reached anywhere in the app, with a celebration + push.
export function GoalWatcher() {
  const { S, update, toast, user } = useStore();
  useEffect(() => {
    const hits = S.goals.filter((g) => !g.reached && goalProgress(g, S).pct >= 100);
    if (!hits.length) return;
    update((s) => { s.goals.forEach((g) => { if (hits.some((h) => h.id === g.id)) g.reached = Date.now(); }); });
    confetti();
    toast(`Goal reached: ${hits[0].title} 🏆`);
    if (user) hits.forEach((h) => notifyMe('goal', 'Goal reached! 🏆', `${h.title} — you did it. Set the next one.`));
  }, [S.progress, S.wkDone, S.lifts, S.meals, S.goals]); // eslint-disable-line
  return null;
}

function Goals() {
  const { S, update, toast } = useStore();
  const [ng, setNg] = useState(null);
  const active = S.goals.filter((g) => !g.reached);
  const done = S.goals.filter((g) => g.reached);
  const exercises = [...new Set(S.plan.days.flatMap((d) => d.exs.filter((e) => e[1] !== '—').map((e) => e[0])))];

  const create = () => {
    const ty = GOAL_TYPES[ng.type];
    if (!(+ng.target > 0)) { toast('Enter a target'); return; }
    const start = ng.type === 'weight' ? latest(S, 'weight') : ng.type === 'bodyfat' ? latest(S, 'bf') : null;
    const title = ng.title?.trim() || (ng.type === 'weight' ? `Reach ${ng.target} lbs` : ng.type === 'bodyfat' ? `Reach ${ng.target}% body fat`
      : ng.type === 'week' ? `${ng.target} workouts a week` : ng.type === 'total' ? `${ng.target} workouts` : ng.type === 'lift' ? `${ng.exercise} ${ng.target} lbs`
      : ng.type === 'protein' ? `${ng.target}-day protein streak` : 'My goal');
    update((s) => { s.goals.unshift({ id: uid(), type: ng.type, title, target: +ng.target, start, exercise: ng.exercise, unit: ng.unit || ty.unit, current: 0, created: Date.now(), reached: null }); });
    setNg(null); toast('Goal set — let’s go!');
  };

  const card = (g) => {
    const p = goalProgress(g, S);
    return (
      <div className={`goal ${g.reached ? 'reached' : ''}`} key={g.id}>
        <div className="goal-top">
          <div className="goal-ic"><Icon n={g.reached ? 'trophy' : GOAL_TYPES[g.type]?.icon || 'star'} /></div>
          <div className="grow"><div className="goal-t">{g.title}</div><div className="goal-s">{g.reached ? `Reached ${fmtDate(g.reached)}` : p.label}</div></div>
          <b>{Math.round(p.pct)}%</b>
          <button className="icon-btn" aria-label="Delete goal" onClick={() => confirm('Delete this goal?') && update((s) => { s.goals = s.goals.filter((x) => x.id !== g.id); })}><Icon n="trash" /></button>
        </div>
        <div className="bar"><div style={{ width: (g.reached ? 100 : p.pct) + '%' }} /></div>
        {g.type === 'custom' && !g.reached && (
          <div className="btn-row mt8">
            <button className="btn-ghost btn-sm" onClick={() => update((s) => { const x = s.goals.find((y) => y.id === g.id); x.current = Math.max(0, (+x.current || 0) - 1); })}>−1</button>
            <button className="btn-primary btn-sm" onClick={() => update((s) => { const x = s.goals.find((y) => y.id === g.id); x.current = (+x.current || 0) + 1; })}>+1</button>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <div className="row between mb12">
        <div className="small muted">{active.length} active · {done.length} reached</div>
        <button className="btn-primary" onClick={() => setNg({ type: 'weight', target: '' })}><Icon n="plus" /> New goal</button>
      </div>
      {!S.goals.length && <div className="log-box"><Empty icon="target-arrow">Set a goal to stay motivated — weight, body fat, workouts, PRs, protein streaks or anything custom.</Empty></div>}
      {active.map(card)}
      {done.length > 0 && <><div className="sec-head mt16">Goals reached 🏆</div>{done.map(card)}</>}

      <Modal open={!!ng} onClose={() => setNg(null)} title={<><Icon n="target-arrow" /> New goal</>}>
        {ng && (
          <>
            <div className="f-row"><label className="f-label">Type</label>
              <select value={ng.type} onChange={(e) => setNg({ ...ng, type: e.target.value })}>
                {Object.entries(GOAL_TYPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select></div>
            {ng.type === 'lift' && (
              <div className="f-row"><label className="f-label">Exercise</label>
                <select value={ng.exercise || ''} onChange={(e) => setNg({ ...ng, exercise: e.target.value })}>
                  <option value="">Choose…</option>{exercises.map((x) => <option key={x}>{x}</option>)}
                </select></div>
            )}
            <div className="f-row"><label className="f-label">Target {GOAL_TYPES[ng.type].unit && `(${GOAL_TYPES[ng.type].unit})`}</label>
              <input type="number" inputMode="decimal" value={ng.target} onChange={(e) => setNg({ ...ng, target: e.target.value })} /></div>
            {ng.type === 'custom' && <div className="f-row"><label className="f-label">Unit</label><input value={ng.unit || ''} onChange={(e) => setNg({ ...ng, unit: e.target.value })} placeholder="e.g. miles, pages, days" /></div>}
            <div className="f-row"><label className="f-label">Name (optional)</label><input value={ng.title || ''} onChange={(e) => setNg({ ...ng, title: e.target.value })} placeholder="e.g. Summer strong" /></div>
            {(ng.type === 'weight' || ng.type === 'bodyfat') && !latest(S, ng.type === 'weight' ? 'weight' : 'bf') && <div className="notice"><Icon n="info-circle" />Log your body stats first so we know your starting point.</div>}
            {ng.type === 'lift' && <div className="notice"><Icon n="info-circle" />Log the weight you use in the workout timer — your best lift counts toward this goal.</div>}
            <button className="btn-primary btn-block" disabled={ng.type === 'lift' && !ng.exercise} onClick={create}>Set goal</button>
          </>
        )}
      </Modal>
    </>
  );
}

// ── Body stats ──
function Stats() {
  const { S, update, toast, user } = useStore();
  const [f, setF] = useState({ weight: '', bf: '', waist: '', arms: '', chest: '', energy: '', note: '' });
  const [bfOpen, setBfOpen] = useState(false);
  const inp = (k, ph, step = '0.25') => ({ value: f[k], placeholder: ph, type: 'number', step, inputMode: 'decimal', onChange: (e) => setF({ ...f, [k]: e.target.value }) });

  const save = () => {
    const w = parseFloat(f.weight);
    if (!w) { toast('Enter your weight to save'); return; }
    const prev = S.progress[S.progress.length - 1];
    const n = (v) => (v === '' ? null : parseFloat(v) || null);
    update((s) => { s.progress.push({ id: uid(), date: today(), ts: new Date().toISOString(), weight: w, bf: n(f.bf), waist: n(f.waist), arms: n(f.arms), chest: n(f.chest), energy: parseInt(f.energy) || null, note: f.note.trim() }); });
    setF({ weight: '', bf: '', waist: '', arms: '', chest: '', energy: '', note: '' });
    toast('Stats saved — keep going!');
    const wGoal = S.goals.find((g) => g.type === 'weight' && !g.reached);
    if (user && prev && wGoal) {
      const toward = wGoal.start > wGoal.target ? w < prev.weight : w > prev.weight;
      if (toward) notifyMe('improvement', 'Progress! 📈', `${Math.abs(w - prev.weight).toFixed(1)} lbs closer to ${wGoal.target} lbs. Keep it up.`);
    }
  };

  const data = S.progress.slice(-24);
  const bfData = S.progress.filter((p) => p.bf).slice(-24);
  const target = S.plan.days.filter((d) => !d.rest).length || 5;
  const weeks = Array.from({ length: 8 }, (_, w) => {
    const ref = new Date(); ref.setDate(ref.getDate() - (7 - w) * 7);
    const wd = weekDates(ref);
    return { label: fmtShort(wd[0] + 'T12:00'), count: wd.reduce((n, d) => n + (workoutsOn(S.wkDone, d) ? 1 : 0), 0) };
  });
  const prs = Object.entries(S.lifts || {}).map(([n, h]) => [n, Math.max(...h.map((x) => x.weight || 0)), h.length]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
  const first = S.progress[0], last = S.progress[S.progress.length - 1];

  return (
    <>
      {first && last && first !== last && (
        <div className="stats-grid">
          <div className="stat-card"><div className="stat-label">Weight change</div><div className="stat-val">{(last.weight - first.weight > 0 ? '+' : '') + (last.weight - first.weight).toFixed(1)} <span className="stat-unit">lbs</span></div></div>
          <div className="stat-card"><div className="stat-label">Current</div><div className="stat-val">{last.weight} <span className="stat-unit">lbs</span></div></div>
          <div className="stat-card"><div className="stat-label">Check-ins</div><div className="stat-val">{S.progress.length}</div></div>
          <div className="stat-card"><div className="stat-label">Workouts logged</div><div className="stat-val">{Object.keys(S.wkDone).length}</div></div>
        </div>
      )}
      <div className="form-box">
        <div className="sec-head">Log body stats</div>
        <div className="f-grid">
          <div><label className="f-label">Weight (lbs)</label><input {...inp('weight', '165', '0.1')} /></div>
          <div><label className="f-label">Body fat % (est.) <button type="button" className="calc-link" onClick={() => setBfOpen(true)}>Calculate</button></label>
            <input {...inp('bf', 'e.g. 18', '0.1')} onClick={() => !f.bf && setBfOpen(true)} /></div>
          <div><label className="f-label">Waist (in)</label><input {...inp('waist', '')} /></div>
          <div><label className="f-label">Arms (in)</label><input {...inp('arms', '')} /></div>
          <div><label className="f-label">Chest (in)</label><input {...inp('chest', '')} /></div>
          <div><label className="f-label">Energy level (1–10)</label><input {...inp('energy', '', '1')} min="1" max="10" /></div>
        </div>
        <div className="f-row"><label className="f-label">Note {S.settings.faith ? '/ prayer ' : ''}for today</label>
          <input type="text" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder={S.settings.faith ? 'How are you feeling? A win to remember? A prayer?' : 'How are you feeling? A win to remember?'} /></div>
        <button className="btn-primary" onClick={save}><Icon n="plus" /> Save stats</button>
      </div>

      <div className="chart-wrap"><div className="chart-title">Weight trend</div>
        {data.length ? <ChartBox label="Weight trend" config={lineCfg(data.map((p) => fmtShort(p.ts)), data.map((p) => p.weight), '#B85C38', ' lbs')} />
          : <Empty icon="chart-line">Log your weight to see your trend.</Empty>}</div>

      {bfData.length > 1 && <div className="chart-wrap"><div className="chart-title">Body fat %</div>
        <ChartBox label="Body fat trend" config={lineCfg(bfData.map((p) => fmtShort(p.ts)), bfData.map((p) => p.bf), '#4A5C3A', '%')} /></div>}

      <div className="chart-wrap"><div className="chart-title">Workout consistency — completed per week (out of {target})</div>
        <ChartBox label="Workout consistency by week" config={{ type: 'bar',
          data: { labels: weeks.map((w) => w.label), datasets: [{ data: weeks.map((w) => w.count), backgroundColor: '#4A5C3A', borderRadius: 5, maxBarThickness: 30 }] },
          options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => `${c.parsed.y} of ${target} workouts` } } },
            scales: { y: { min: 0, max: Math.max(target, ...weeks.map((w) => w.count)), ticks: { stepSize: 1, font: { size: 11 } }, grid: { color: 'rgba(128,128,128,.08)' } }, x: { ticks: { font: { size: 10 } }, grid: { display: false } } } } }} /></div>

      {prs.length > 0 && (
        <>
          <div className="sec-head">Personal records</div>
          <div className="log-box">{prs.map(([n, w, c]) => (
            <div className="log-item" key={n}><div><div className="log-name">{n}</div><div className="log-sub">{c} session{c > 1 ? 's' : ''} logged</div></div><span className="log-cal">{w} lbs</span></div>
          ))}</div>
        </>
      )}

      {S.sessions.length > 0 && (
        <>
          <div className="sec-head">Workout history</div>
          <div className="log-box">{S.sessions.slice(-15).reverse().map((x) => (
            <details className="hist" key={x.id}><summary><b>{x.name}</b><span>{fmtDate(x.date + 'T12:00')} · {x.mins} min · {x.exs.reduce((n, e) => n + e.sets.length, 0)} sets</span></summary>
              {x.exs.map((e) => <div key={e.name}><span>{e.name}</span><span>{e.sets.map((q) => (q.w ? `${q.w}×${q.r}` : q.r)).join(', ')}{e.timed ? ' sec' : ''}</span></div>)}</details>
          ))}</div>
        </>
      )}

      <div className="sec-head">Progress log</div>
      <div className="log-box">
        {!S.progress.length ? <Empty icon="chart-line">No stats yet. Log today as your baseline.</Empty> :
          S.progress.slice().reverse().map((p, i, arr) => {
            const prev = arr[i + 1];
            const d = prev ? p.weight - prev.weight : 0;
            return (
              <div className="prog-row" key={p.id}>
                <div>
                  <div className="prog-w">{p.weight} lbs{p.bf ? ` · ${p.bf}% body fat` : ''}
                    {prev && d !== 0 && <span className={`delta ${d < 0 ? 'down' : 'up'}`}>{d > 0 ? '▲' : '▼'} {Math.abs(d).toFixed(1)}</span>}</div>
                  <div className="prog-date">{fmtDate(p.ts)}{p.energy ? ` · Energy ${p.energy}/10` : ''}</div>
                  {(p.chest || p.waist || p.arms) && <div className="prog-date">{p.chest ? `Chest ${p.chest}"  ` : ''}{p.waist ? `Waist ${p.waist}"  ` : ''}{p.arms ? `Arms ${p.arms}"` : ''}</div>}
                  {p.note && <div className="prog-note">{p.note}</div>}
                </div>
                <button className="icon-btn" aria-label="Delete" onClick={() => { update((s) => { s.progress = s.progress.filter((x) => x.id !== p.id); }); toast('Deleted'); }}><Icon n="trash" /></button>
              </div>
            );
          })}
      </div>
      <BFCalc open={bfOpen} onClose={() => setBfOpen(false)} onUse={(v) => { setF((x) => ({ ...x, bf: String(v) })); toast('Body fat % filled in'); }} />
    </>
  );
}

// ── Journal ──
const GENERAL_PROMPTS = [
  { title: 'Today’s win', body: 'What is one thing you did today that your future self will thank you for?' },
  { title: 'Energy check', body: 'How did your energy, sleep and mood feel today? What affected them?' },
  { title: 'Training notes', body: 'What felt strong in training today? What needs work next time?' },
  { title: 'Gratitude', body: 'Name 3 things you are grateful for today — one about your body, one about your mind, one about your people.' },
];

function Journal() {
  const { S, update, toast } = useStore();
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const prompts = S.settings.faith ? PROMPTS : GENERAL_PROMPTS;
  return (
    <>
      {S.settings.faith && <Verse />}
      <div className="sec-head">{S.settings.faith ? 'Faith + fitness journal prompts' : 'Journal prompts'}</div>
      <div className="prompt-grid">
        {prompts.map((p) => <button key={p.title} className="prompt-card" onClick={() => { setTitle(p.title); setText(p.body + '\n\n'); document.getElementById('j-text')?.focus(); }}><strong>{p.title}</strong>{p.body}</button>)}
      </div>
      <div className="form-box">
        <div className="sec-head">New entry</div>
        <div className="f-row"><label className="f-label">Title</label><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Week 2 — feeling stronger in body and spirit" /></div>
        <div className="f-row"><label className="f-label">Your thoughts</label><textarea id="j-text" value={text} onChange={(e) => setText(e.target.value)} rows={5}
          placeholder="How did training feel? What are you grateful for? Prayer notes, scripture that hit different, wins, struggles..." /></div>
        <div className="btn-row">
          <button className="btn-primary" onClick={() => {
            if (!text.trim()) { toast('Write something first'); return; }
            update((s) => { s.journal.push({ id: uid(), date: today(), ts: new Date().toISOString(), title: title.trim() || 'Entry', text: text.trim() }); });
            setTitle(''); setText(''); toast('Entry saved!');
          }}><Icon n="device-floppy" /> Save entry</button>
          <button className="btn-ghost" onClick={() => { setTitle(''); setText(''); }}>Clear</button>
        </div>
      </div>
      <div className="sec-head">Past entries</div>
      {!S.journal.length ? <div className="log-box"><Empty icon="notebook">No entries yet. Start writing today.</Empty></div> :
        S.journal.slice().reverse().map((j) => (
          <div className="j-entry" key={j.id}>
            <div className="j-meta">
              <div><div className="j-title">{j.title}</div><div className="j-date">{fmtDate(j.ts)} · {fmtTime(j.ts)}</div></div>
              <button className="icon-btn" aria-label="Delete entry" onClick={() => { update((s) => { s.journal = s.journal.filter((x) => x.id !== j.id); }); toast('Deleted'); }}><Icon n="trash" /></button>
            </div>
            <div className="j-text">{j.text}</div>
          </div>
        ))}
    </>
  );
}
