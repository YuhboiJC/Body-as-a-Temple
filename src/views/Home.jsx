import { useStore } from '../lib/store.jsx';
import { Icon, Ring } from '../components/ui.jsx';
import { VERSES } from '../lib/content.js';
import { WD_SHORT, ENCOURAGE } from '../lib/data.js';
import { today, fmtMin, dur, planIdx, weekDates, workoutsOn, streak, greeting } from '../lib/utils.js';
import { goalProgress } from './Progress.jsx';
import { TodayMeals } from './WeekPlan.jsx';
import { QuestBoard, SystemCard } from './Quests.jsx';

export function Verse() {
  const v = VERSES[new Date().getDay()];
  return (
    <div className="verse-banner">
      <div className="verse-eyebrow">Today's Word</div>
      <div className="verse-text">{v.text}</div>
      <div className="verse-ref">{v.ref}</div>
    </div>
  );
}

export function Macros({ meals, st }) {
  const sum = (k) => meals.reduce((s, m) => s + (+m[k] || 0), 0);
  const cal = sum('cal'), prot = sum('prot'), carb = sum('carb'), fat = sum('fat');
  const pct = Math.round((cal / st.calTarget) * 100);
  const row = (n, v, t, c) => (
    <div className="macro-r"><span className="macro-name">{n}</span>
      <div className="macro-bg"><div className="macro-fg" style={{ width: Math.min(100, (v / t) * 100) + '%', background: c }} /></div>
      <span className="macro-amt">{v}g / {t}g</span></div>
  );
  return (
    <div className="card ring-row">
      <Ring pct={pct}><div className="ring-num">{Math.min(999, pct)}%</div><div className="ring-sub">{cal} kcal</div></Ring>
      <div className="macro-rows">
        {row('Protein', prot, st.protTarget, '#4A5C3A')}
        {row('Carbs', carb, st.carbTarget, '#C8A96E')}
        {row('Fats', fat, st.fatTarget, '#B85C38')}
      </div>
    </div>
  );
}

export function FastCard({ st, fs }) {
  const pctOf = (m) => (m / 1440) * 100;
  const wl = pctOf(st.eatStart), ww = pctOf((st.eatEnd - st.eatStart + 1440) % 1440);
  return (
    <div className="card">
      <div className="window-label">Daily fast — Eating window {fmtMin(st.eatStart)} – {fmtMin(st.eatEnd)}</div>
      <div className="time-track">
        <div className="time-win" style={{ left: wl + '%', width: ww + '%' }} />
        <div className="time-fill" style={{ width: fs.pct + '%', opacity: 0.85 }} />
      </div>
      <div className="time-labels"><span>12 AM</span><span>6 AM</span><span>12 PM</span><span>6 PM</span><span>12 AM</span></div>
      <div className="window-status">
        {fs.eating
          ? <span className="w-badge w-eat"><Icon n="sun" /> Eating window open</span>
          : <span className="w-badge w-fast"><Icon n="moon" /> Fasting</span>}
        <span className="w-cd">{fs.eating ? `Closes in ${dur(fs.remaining)}` : `Window opens in ${dur(fs.remaining)}`}</span>
      </div>
    </div>
  );
}

export default function Home({ go, fs }) {
  const { S } = useStore();
  const st = S.settings;
  const t = today();
  const meals = S.meals.filter((m) => m.date === t);
  const idx = planIdx();
  const day = S.plan.days[idx];
  const doneToday = !!S.wkDone[`${t}_${idx}`];
  const wk = weekDates();
  const str = streak(S);
  const activeGoals = S.goals.filter((g) => !g.reached).slice(0, 3);
  const name = st.name?.trim();

  return (
    <>
      <div className="hello">
        <div>
          <h1>{greeting()}{name ? `, ${name}` : ''}</h1>
          <p>{doneToday ? 'Workout done. Rest, refuel, recover.' : day.rest ? 'Rest day — recover with intention.' : ENCOURAGE[new Date().getDate() % ENCOURAGE.length]}</p>
        </div>
        {str > 0 && <div className="streak" title="Workouts in a row"><Icon n="flame" />{str}</div>}
      </div>

      <SystemCard go={go} compact />

      {!st.profile && <button className="card nudge" onClick={() => go('me', 'plan')}><Icon n="wand" /><span className="grow"><b>Personalize your plan</b>Answer a few questions to get calories, protein and workouts that fit you.</span><Icon n="chevron-right" /></button>}

      <div className={`hero ${doneToday ? 'done' : day.rest ? 'rest' : ''}`}>
        <div className="hero-ic"><Icon n={doneToday ? 'circle-check' : day.rest ? 'moon-stars' : 'barbell'} /></div>
        <div className="grow">
          <div className="hero-k">Today's training</div>
          <div className="hero-t">{day.name.replace(/^\w+ — /, '')}</div>
          <div className="hero-s">{day.rest ? day.focus : `${day.exs.length} exercises · ${day.focus}`}</div>
        </div>
        <button className="btn-light" onClick={() => go('train', null, { start: day.rest ? null : '1' })}>
          {doneToday ? 'View' : day.rest ? 'Open' : 'Start'} <Icon n="arrow-right" />
        </button>
      </div>

      <QuestBoard go={go} />

      <Macros meals={meals} st={st} />
      <button className="btn-primary btn-block mb12" onClick={() => go('meals')}><Icon n="plus" /> Log food</button>
      <TodayMeals go={go} />

      <div className="card">
        <div className="card-head"><div className="card-title">This week</div><button className="link" onClick={() => go('progress')}>Progress →</button></div>
        <div className="week-dots">
          {wk.map((d, i) => (
            <div key={d} className={`wd ${workoutsOn(S.wkDone, d) ? 'done' : ''} ${S.plan.days[i]?.rest ? 'rest' : ''} ${d === t ? 'today' : ''}`}>
              {WD_SHORT[i]}<b>{workoutsOn(S.wkDone, d) ? <Icon n="check" /> : S.plan.days[i]?.rest ? '' : new Date(d + 'T12:00').getDate()}</b>
            </div>
          ))}
        </div>
      </div>

      {st.fastingOn && <FastCard st={st} fs={fs} />}
      {st.faith && <Verse />}

      {activeGoals.length > 0 && (
        <>
          <div className="sec-head">Goals in progress <button className="link" onClick={() => go('progress', 'goals')}>All goals →</button></div>
          {activeGoals.map((g) => { const p = goalProgress(g, S); return (
            <div className="goal" key={g.id}>
              <div className="goal-top"><div className="goal-ic"><Icon n="target-arrow" /></div>
                <div className="grow"><div className="goal-t">{g.title}</div><div className="goal-s">{p.label}</div></div><b>{Math.round(p.pct)}%</b></div>
              <div className="bar"><div style={{ width: p.pct + '%' }} /></div>
            </div>
          ); })}
        </>
      )}

    </>
  );
}
