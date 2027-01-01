import { useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { Icon, Toggle } from '../components/ui.jsx';
import { JOSH_PLAN, buildPlan } from '../lib/data.js';
import { calcTargets, isProtected, validBody } from '../lib/body.js';
import { DIETS } from '../lib/foods.js';
import { minToInput, inputToMin, fmtMin, today, uid } from '../lib/utils.js';
import Auth from './Auth.jsx';

const EMPTY = { sex: '', age: '', feet: '', inches: '', weight: '', activity: 'light', goal: 'general', level: 'beginner', equipment: 'bodyweight', days: 3, minutes: 30, avoid: [], sabbath: 'sun', diet: 'none', expecting: false };
const withHeight = (p) => ({ ...p, heightIn: (+p.feet || 0) * 12 + (+p.inches || 0) });

function Chips({ label, items, value, onPick, multi }) {
  return (
    <fieldset className="pick"><legend className="f-label">{label}</legend>
      <div className="chips">{items.map(([v, l]) => { const on = multi ? value.includes(v) : value === v; return <button type="button" key={v} className={`chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => onPick(multi ? (on ? value.filter((x) => x !== v) : [...value, v]) : v)}>{l}</button>; })}</div>
    </fieldset>
  );
}

export function BodyForm({ p, set }) {
  const inp = (k, ph) => ({ type: 'number', inputMode: 'decimal', placeholder: ph, value: p[k], onChange: (e) => set({ ...p, [k]: e.target.value }) });
  return (
    <>
      <Chips label="Sex (used in the calorie formula)" items={[['m', 'Male'], ['f', 'Female']]} value={p.sex} onPick={(v) => set({ ...p, sex: v, expecting: v === 'm' ? false : p.expecting })} />
      <div className="f-grid">
        <label className="f-label">Age<input {...inp('age', '30')} /></label>
        <label className="f-label">Weight (lbs)<input {...inp('weight', '170')} /></label>
        <label className="f-label">Height (feet)<input {...inp('feet', '5')} /></label>
        <label className="f-label">Height (inches)<input {...inp('inches', '9')} /></label>
      </div>
      <Chips label="Outside of workouts, your days are" items={[['low', 'Mostly sitting'], ['light', 'Some walking'], ['moderate', 'On my feet'], ['high', 'Physical work']]} value={p.activity} onPick={(v) => set({ ...p, activity: v })} />
      <Chips label="How you eat" items={DIETS} value={p.diet} onPick={(v) => set({ ...p, diet: v })} />
      {p.sex === 'f' && <div className="card set-row"><div className="grow"><div className="set-t">Pregnant or nursing</div><div className="set-s">Keeps calories at maintenance and turns fasting off.</div></div><Toggle on={p.expecting} onChange={(v) => set({ ...p, expecting: v })} label="Pregnant or nursing" /></div>}
    </>
  );
}

export function PlanBuilder({ value, onChange }) {
  const up = (k) => (v) => onChange({ ...value, [k]: v });
  return (
    <>
      <label className="f-label">Main goal</label>
      <div className="choice-grid">
        {[['fatloss', 'flame', 'Lose fat', 'Steady and sustainable'], ['muscle', 'barbell', 'Build muscle', 'More sets, moderate weight'],
          ['strength', 'trophy', 'Get stronger', 'Heavier, fewer reps'], ['general', 'heart', 'Stay fit', 'Balanced health']].map(([v, ic, t, s]) => (
          <button type="button" key={v} className={`choice ${value.goal === v ? 'on' : ''}`} aria-pressed={value.goal === v} onClick={() => up('goal')(v)}><Icon n={ic} /><b>{t}</b><span>{s}</span></button>
        ))}
      </div>
      <Chips label="Experience" items={[['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']]} value={value.level} onPick={up('level')} />
      <Chips label="Equipment" items={[['bodyweight', 'Bodyweight only'], ['dumbbells', 'Dumbbells at home'], ['gym', 'Full gym']]} value={value.equipment} onPick={up('equipment')} />
      <Chips label="Training days per week" items={[2, 3, 4, 5, 6].map((n) => [n, String(n)])} value={value.days} onPick={up('days')} />
      <Chips label="Time per workout" items={[[30, '30 min'], [45, '45 min'], [60, '60+ min']]} value={value.minutes} onPick={up('minutes')} />
      <Chips multi label="Anything to go easy on?" items={[['knees', 'Knees'], ['back', 'Lower back'], ['shoulders', 'Shoulders']]} value={value.avoid || []} onPick={up('avoid')} />
      <Chips label="Your day of rest" items={[['sun', 'Sunday'], ['sat', 'Saturday']]} value={value.sabbath || 'sun'} onPick={up('sabbath')} />
    </>
  );
}

const WINDOWS = [[null, 'No fasting'], [[480, 1200], '12 hours'], [[720, 1200], '16 hours'], [[780, 1020], '20 hours']];
function PlanResult({ p, t, setT }) {
  const safe = isProtected(p);
  const key = t.fastingOn ? `${t.eatStart}-${t.eatEnd}` : '';
  return (
    <>
      <div className="sum-grid"><div><b>{t.calTarget.toLocaleString()}</b>calories</div><div><b>{t.protTarget}g</b>protein</div><div><b>{t.carbTarget}g</b>carbs</div><div><b>{t.fatTarget}g</b>fat</div></div>
      <p className="small muted mb12">Your body uses about {t.maintain.toLocaleString()} calories a day. {safe ? 'We set your target to maintain, without a deficit.' : p.goal === 'fatloss' && t.calTarget < t.maintain ? 'Your target is a modest step below that.' : t.calTarget > t.maintain ? 'Your target is a little above that to support growth.' : 'Your target holds you steady.'} This is an estimate, so check with your doctor if you have a health condition.</p>
      {safe ? <div className="notice"><Icon n="info-circle" />Fasting stays off for now. Your body needs steady fuel.</div> : (
        <>
          <fieldset className="pick"><legend className="f-label">Daily fast</legend><div className="chips">{WINDOWS.map(([w, l]) => { const on = w ? key === w.join('-') : !t.fastingOn; return <button type="button" key={l} className={`chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => setT({ ...t, fastingOn: !!w, ...(w ? { eatStart: w[0], eatEnd: w[1] } : {}) })}>{l}</button>; })}</div></fieldset>
          {t.fastingOn && <div className="f-grid">
            <label className="f-label">Eating starts<input type="time" value={minToInput(t.eatStart)} onChange={(e) => setT({ ...t, eatStart: inputToMin(e.target.value) })} /></label>
            <label className="f-label">Eating ends<input type="time" value={minToInput(t.eatEnd)} onChange={(e) => setT({ ...t, eatEnd: inputToMin(e.target.value) })} /></label></div>}
          {t.fastingOn && <p className="small muted mb12">You’ll eat between {fmtMin(t.eatStart)} and {fmtMin(t.eatEnd)}. If you take medicine or have ever struggled with disordered eating, skip fasting or ask your doctor first.</p>}
        </>
      )}
    </>
  );
}

function apply(s, p, t, { plan, log }) {
  const { maintain, ...targets } = t;
  Object.assign(s.settings, targets, { profile: p, targetsAt: Date.now() });
  if (isProtected(p)) s.settings.fastingOn = false;
  if (plan) s.plan = plan === 'temple' ? structuredClone(JOSH_PLAN) : buildPlan(p);
  if (log) s.progress.push({ id: uid(), date: today(), ts: new Date().toISOString(), weight: +p.weight, bf: null, waist: null, arms: null, chest: null, energy: null, note: '' });
}

// For people who already use the app: refresh targets, and optionally the training plan.
export function Personalize({ go }) {
  const { S, update, toast } = useStore();
  const last = [...S.progress].reverse().find((x) => x.weight)?.weight;
  const [p, setRaw] = useState(() => ({ ...EMPTY, level: 'intermediate', equipment: 'dumbbells', days: 4, minutes: 45, ...(S.settings.profile || {}), weight: last || S.settings.profile?.weight || '' }));
  const [t, setT] = useState(null);
  const [swap, setSwap] = useState(!S.settings.profile && S.plan.name !== JOSH_PLAN.name);
  const set = (v) => { setRaw(withHeight(v)); setT(null); };
  const ok = validBody(p);
  return (
    <div className="form-box">
      <div className="sec-head">Your personal plan</div>
      <BodyForm p={p} set={set} /><PlanBuilder value={p} onChange={set} />
      {!t ? <button className="btn-primary btn-block" disabled={!ok} onClick={() => setT({ ...calcTargets(p), fastingOn: S.settings.fastingOn && !isProtected(p), eatStart: S.settings.eatStart, eatEnd: S.settings.eatEnd })}>{ok ? 'See my plan' : 'Fill in sex, age, height and weight'}</button> : (
        <>
          <div className="sec-head mt16">Your targets</div>
          <PlanResult p={p} t={t} setT={setT} />
          <div className="card set-row"><div className="grow"><div className="set-t">Also rebuild my workouts</div><div className="set-s">Replaces “{S.plan.name}”. Your history stays.</div></div><Toggle on={swap} onChange={setSwap} label="Also rebuild my workouts" /></div>
          <button className="btn-primary btn-block" onClick={() => { update((s) => apply(s, p, t, { plan: swap && 'custom', log: +p.weight !== +last })); toast('Your plan is updated'); go('home'); }}>Use this plan</button>
        </>
      )}
    </div>
  );
}

export default function Onboarding() {
  const { update, user } = useStore();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [faith, setFaith] = useState(true);
  const [mode, setMode] = useState('custom');
  const [p, setRaw] = useState(EMPTY);
  const [t, setT] = useState(null);
  const set = (v) => setRaw(withHeight(v));
  const to = (n) => { if (n === 3) setT({ fastingOn: false, eatStart: 720, eatEnd: 1200, ...calcTargets(p) }); setStep(n); scrollTo(0, 0); };
  const finish = () => update((s) => {
    Object.assign(s.settings, { name: name.trim(), faith, onboarded: true });
    apply(s, p, t, { plan: mode, log: true });
  });
  const Nav = ({ next, disabled, label = 'Continue' }) => (
    <div className="btn-row mt12"><button className="btn-ghost" onClick={() => to(step - 1)}>Back</button><button className="btn-primary grow" disabled={disabled} onClick={next}>{label}</button></div>
  );
  return (
    <div className="ob">
      <div className="ob-logo"><img className="mark" src="/icons/icon-192.png" alt="" /><div className="logo" style={{ fontSize: 22, color: 'var(--text)' }}>Body as <span style={{ color: 'var(--accent)' }}>Temple</span></div></div>
      <div className="steps" aria-label={`Step ${step + 1} of 5`}>{[0, 1, 2, 3, 4].map((i) => <div key={i} className={i <= step ? 'on' : ''} />)}</div>

      {step === 0 && (
        <>
          <div className="sys"><div className="sys-title">You have been called.</div><p className="sys-sub">{faith ? '“Glorify God in your body.” 1 Corinthians 6:20' : 'Every day is a chance to grow stronger.'}</p><p className="sys-p">Complete daily quests. Earn XP. Level up in strength, endurance, vitality, wisdom and discipline.</p></div>
          <div className="f-row"><label className="f-label" htmlFor="ob-name">What should we call you?</label><input id="ob-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="First name" /></div>
          <div className="card set-row"><div className="grow"><div className="set-t">Faith mode</div><div className="set-s">Daily scripture, prayer quests and the Biblio Diet guide.</div></div><Toggle on={faith} onChange={setFaith} label="Faith mode" /></div>
          <button className="btn-primary btn-block mt12" onClick={() => to(1)}>Accept the call</button>
          <details className="mt16"><summary className="link">I already have an account</summary><div className="mt12"><Auth onDone={() => {}} /></div></details>
        </>
      )}
      {step === 1 && <><h2>About you</h2><p className="lead">This sets your calories and protein. It stays private.</p><BodyForm p={p} set={set} /><Nav next={() => to(2)} disabled={!validBody(p)} /></>}
      {step === 2 && <><h2>Your training</h2><p className="lead">We’ll build your week around this. You can edit any exercise later.</p><PlanBuilder value={p} onChange={set} /><Nav next={() => to(3)} label="Build my plan" /></>}
      {step === 3 && t && (
        <>
          <h2>{name.trim() ? `${name.trim()}, here’s your plan` : 'Here’s your plan'}</h2>
          <PlanResult p={p} t={t} setT={setT} />
          <div className="choice-grid">
            <button className={`choice ${mode === 'custom' ? 'on' : ''}`} aria-pressed={mode === 'custom'} onClick={() => setMode('custom')}><Icon n="wand" /><b>Built for you</b><span>{p.days} days, {p.minutes === 60 ? '60+' : p.minutes} minutes</span></button>
            <button className={`choice ${mode === 'temple' ? 'on' : ''}`} aria-pressed={mode === 'temple'} onClick={() => setMode('temple')}><Icon n="building-church" /><b>Body as Temple split</b><span>5 days, dumbbells, for experienced lifters</span></button>
          </div>
          <Nav next={() => to(4)} />
        </>
      )}
      {step === 4 && (
        <>
          <h2>Save your progress</h2><p className="lead">A free account keeps your level and logs safe on every device.</p>
          {user ? <div className="notice"><Icon n="circle-check" />Signed in as {user.email}</div> : <Auth onDone={() => {}} />}
          {user ? <button className="btn-primary btn-block btn-accent" onClick={finish}>Begin</button> : <button className="btn-ghost btn-block mt8" onClick={finish}>Start without an account</button>}
          <button className="link mt12" onClick={() => setStep(3)}>Back</button>
        </>
      )}
    </div>
  );
}
