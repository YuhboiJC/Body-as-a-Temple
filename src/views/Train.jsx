import { useEffect, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { Icon, Seg, Modal, Toggle } from '../components/ui.jsx';
import { JOSH_PLAN, buildPlan } from '../lib/data.js';
import { today, planIdx, weekDates } from '../lib/utils.js';
import { confetti } from '../lib/fx.js';
import { notifyMe } from '../lib/push.js';
import { PlanBuilder } from './Onboarding.jsx';
import Videos from './Videos.jsx';
import Session, { loadSession, newSession } from './Session.jsx';

export default function Train({ route, go }) {
  const sub = route.sub || 'plan';
  return (
    <>
      <Seg value={sub} onChange={(k) => go('train', k === 'plan' ? null : k)}
        items={[['plan', 'My plan', 'list-check'], ['videos', 'Video workouts', 'brand-youtube']]} />
      {sub === 'videos' ? <Videos /> : <Plan autoStart={route.start === '1'} />}
    </>
  );
}

function Plan({ autoStart }) {
  const { S, update, toast, user } = useStore();
  const todayIdx = planIdx();
  const [open, setOpen] = useState(() => ({ [todayIdx]: true }));
  const [editing, setEditing] = useState(null);
  const [sess, setSess] = useState(null);
  const [paused, setPaused] = useState(loadSession);
  const [rebuild, setRebuild] = useState(false);
  const [pb, setPb] = useState(S.settings.profile || { goal: 'muscle', equipment: 'dumbbells', days: 4, level: 'intermediate', minutes: 45 });
  const t = today();
  const wk = weekDates();

  useEffect(() => {
    if (!autoStart) return;
    if (paused) setSess(paused);
    else if (!S.plan.days[todayIdx].rest && !isDone(todayIdx)) start(todayIdx);
  }, [autoStart]); // eslint-disable-line

  const dateFor = (i) => wk[i];
  const isDone = (i) => !!S.wkDone[`${dateFor(i)}_${i}`];

  const toggleDone = (i) => {
    const key = `${dateFor(i)}_${i}`;
    const now = !S.wkDone[key];
    update((s) => { if (now) s.wkDone[key] = true; else delete s.wkDone[key]; });
    if (now) {
      confetti();
      const name = S.settings.name?.trim();
      toast(`Workout logged — well done${name ? ', ' + name : ''}!`);
      const weekCount = wk.filter((d, j) => S.wkDone[`${d}_${j}`] || j === i).length;
      const target = S.plan.days.filter((d) => !d.rest).length;
      if (weekCount === target && user) notifyMe('goal', 'Perfect week! 🏆', `You hit all ${target} workouts this week. That's discipline.`);
    } else toast('Marked as not done');
  };

  const start = (d, e = 0) => {
    const s = paused && paused.day === d ? paused : newSession(S, d, dateFor(d));
    if (!s.exs.length) return;
    setSess(e ? { ...s, cur: Math.min(e, s.exs.length - 1) } : s);
  };
  const editDay = (i, fn) => update((s) => fn(s.plan.days[i]));

  const best = (n) => (S.lifts?.[n] || []).reduce((m, h) => Math.max(m, h.weight || 0), 0);

  return (
    <>
      <div className="info-bar"><strong>{S.plan.name}:</strong> {S.plan.rhythm}</div>
      {paused && !sess && <div className="hero"><div className="hero-ic"><Icon n="player-pause" /></div><div className="grow"><div className="hero-k">Paused workout</div><div className="hero-t">{paused.name}</div></div><button className="btn-light" onClick={() => setSess(paused)}>Resume</button></div>}

      {S.plan.days.map((d, i) => {
        const done = isDone(i);
        const isOpen = !!open[i];
        const ed = editing === i;
        return (
          <div className={`day-card ${i === todayIdx ? 'is-today' : ''}`} key={i}>
            <button className="day-head" onClick={() => setOpen({ ...open, [i]: !isOpen })} aria-expanded={isOpen}>
              <div className="d-left">
                {done && <span className="done-dot" />}
                <div><div className="d-name">{d.name}{i === todayIdx && <span className="today-tag">TODAY</span>}</div><div className="d-focus">{d.focus}</div></div>
              </div>
              <Icon n="chevron-down" className={`d-chevron ${isOpen ? 'open' : ''}`} />
            </button>
            {isOpen && (
              <div className="day-content">
                {ed && (
                  <div className="f-grid" style={{ '--cols': 1 }}>
                    <input className="inp" value={d.name} onChange={(e) => editDay(i, (x) => { x.name = e.target.value; })} aria-label="Day name" />
                    <input className="inp" value={d.focus} onChange={(e) => editDay(i, (x) => { x.focus = e.target.value; })} aria-label="Focus" />
                    <div className="row"><Toggle on={d.rest} onChange={(v) => editDay(i, (x) => { x.rest = v; })} label="Rest day" /><span className="small muted">Rest / recovery day</span></div>
                  </div>
                )}
                <table className="ex-tbl">
                  <thead><tr><th>Exercise</th><th>Sets</th><th>Reps</th><th>Rest</th>{ed && <th className="ed" />}</tr></thead>
                  <tbody>
                    {d.exs.map((e, j) => {
                      const timed = e[1] !== '—';
                      if (ed) return (
                        <tr key={j}>
                          {[0, 1, 2, 3].map((c) => <td key={c}><input value={e[c]} onChange={(ev) => editDay(i, (x) => { x.exs[j][c] = ev.target.value; })} aria-label={['Exercise', 'Sets', 'Reps', 'Rest'][c]} /></td>)}
                          <td><button className="icon-btn" onClick={() => editDay(i, (x) => { x.exs.splice(j, 1); })} aria-label="Remove exercise"><Icon n="x" /></button></td>
                        </tr>
                      );
                      const b = best(e[0]);
                      return (
                        <tr key={j} className={timed ? 'ex-row-clickable' : ''} onClick={timed && !done && dateFor(i) <= t ? () => start(i, d.exs.slice(0, j).filter((x) => x[1] !== '—').length) : undefined}>
                          <td>{e[0]}{b > 0 && <span className="pr">PR {b} lbs</span>}</td>
                          <td>{e[1]}</td><td>{e[2]}</td><td>{e[3]}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <div className="btn-row mt12">
                  {ed ? (
                    <>
                      <button className="btn-ghost btn-sm" onClick={() => editDay(i, (x) => { x.exs.push(['New exercise', '3', '10–12', '60s']); })}><Icon n="plus" /> Add exercise</button>
                      <button className="btn-primary btn-sm" onClick={() => { setEditing(null); toast('Plan saved'); }}><Icon n="check" /> Done editing</button>
                    </>
                  ) : (
                    <>
                      {!d.rest && dateFor(i) <= t && <button className={`mark-btn ${done ? 'done' : ''}`} onClick={() => toggleDone(i)}>
                        {done ? <><Icon n="check" /> Completed — tap to undo</> : 'Mark as done'}</button>}
                      {!d.rest && !done && dateFor(i) <= t && d.exs.some((x) => x[1] !== '—') && (
                        <button className="btn-primary" onClick={() => start(i)}><Icon n="player-play" /> Start workout</button>
                      )}
                      <button className="mark-btn" onClick={() => setEditing(i)}><Icon n="pencil" /> Edit</button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}

      <div className="cardio-card">
        <div className="cardio-title"><Icon n="flame" /> Easy cardio (Zone 2)</div>
        {S.plan.cardio}
      </div>

      <div className="btn-row mt16">
        <button className="btn-ghost" onClick={() => setRebuild(true)}><Icon n="wand" /> Build a new personalized plan</button>
        <button className="btn-ghost" onClick={() => { if (confirm('Replace your plan with the Body as Temple split?')) { update((s) => { s.plan = structuredClone(JOSH_PLAN); }); toast('Plan reset'); } }}>
          <Icon n="building-church" /> Use Body as Temple split</button>
      </div>

      <Modal open={rebuild} onClose={() => setRebuild(false)} title={<><Icon n="wand" /> Personalized plan</>}
        sub="Answer a few questions and we'll build your week. Your current plan will be replaced (completed workouts stay logged).">
        <PlanBuilder value={pb} onChange={setPb} />
        <button className="btn-primary btn-block" onClick={() => { update((s) => { s.plan = buildPlan(pb); if (s.settings.profile) s.settings.profile = { ...s.settings.profile, ...pb }; }); setRebuild(false); confetti(); toast('Your new plan is ready 💪'); }}>
          Build my plan</button>
      </Modal>

      {sess && <Session key={sess.id} initial={sess} onClose={() => { setSess(null); setPaused(loadSession()); }} />}
    </>
  );
}
