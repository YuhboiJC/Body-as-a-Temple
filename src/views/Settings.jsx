import { useEffect, useRef, useState } from 'react';
import { useStore, DEFAULT_STATE } from '../lib/store.jsx';
import { supabase } from '../lib/supabase.js';
import { Icon, Toggle } from '../components/ui.jsx';
import { enablePush, disablePush, currentSubscription, pushSupported, isIOS, isStandalone } from '../lib/push.js';
import { minToInput, inputToMin, fmtMin } from '../lib/utils.js';
import Auth from './Auth.jsx';

const NOTIFS = [
  ['fasting', 'Fasting window', 'When your eating window opens, 30 min before it closes, and when your fast begins.', null],
  ['messages', 'Messages', 'When someone sends you a message (text only, never email).', null],
  ['workout_reminders', 'Workout reminders', "A nudge if you haven't trained yet — or a well-done if you have.", 'workout_time'],
  ['goal_alerts', 'Goals & improvements', 'When you reach a goal, set a PR, or move closer to your target.', null],
  ['encouragement', 'Daily encouragement', 'One uplifting message a day to keep you on track.', 'encourage_time'],
  ['checkins', 'Evening check-in', 'Reminds you to log meals or journal a win.', 'checkin_time'],
];

// Keeps the server's copy of eating window / rest days / timezone current.
export function NotifSync() {
  const { S, user } = useStore();
  const rest = S.plan.days.map((d, i) => (d.rest ? i : -1)).filter((i) => i >= 0);
  const key = JSON.stringify([S.settings.eatStart, S.settings.eatEnd, rest]);
  const first = useRef(true);
  useEffect(() => {
    if (!user) return;
    const t = setTimeout(() => {
      supabase.from('notif_settings').upsert({ user_id: user.id, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, eat_start: S.settings.eatStart, eat_end: S.settings.eatEnd, rest_days: rest, updated_at: new Date().toISOString() }).then(() => {});
    }, first.current ? 500 : 2000);
    first.current = false;
    return () => clearTimeout(t);
  }, [key, user]); // eslint-disable-line
  return null;
}

function Notifications() {
  const { user, toast } = useStore();
  const [ns, setNs] = useState(null);
  const [subbed, setSubbed] = useState(false);
  const [busy, setBusy] = useState(false);
  const perm = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';

  useEffect(() => {
    if (!user) return;
    supabase.from('notif_settings').select('*').eq('user_id', user.id).maybeSingle().then(({ data }) => setNs(data || {
      fasting: false, messages: true, workout_reminders: false, goal_alerts: false, encouragement: false, checkins: false, workout_time: 1080, encourage_time: 480, checkin_time: 1230 }));
    currentSubscription().then((s) => setSubbed(!!s)).catch(() => {});
  }, [user]);

  if (!user) return <div className="notice"><Icon n="bell" />Sign in to turn on phone notifications.</div>;
  if (!ns) return null;

  const save = async (patch) => {
    const next = { ...ns, ...patch };
    setNs(next);
    const { error } = await supabase.from('notif_settings').upsert({ user_id: user.id, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, ...patch, updated_at: new Date().toISOString() });
    if (error) toast('Could not save — check your connection');
  };
  const enable = async () => {
    setBusy(true);
    try { await enablePush(); setSubbed(true); toast('Notifications on for this device 🔔'); }
    catch (e) { toast(e.message); }
    setBusy(false);
  };

  return (
    <>
      {isIOS() && !isStandalone() && (
        <div className="notice"><Icon n="device-mobile" /><b>iPhone / iPad:</b> tap the Share button <Icon n="share-2" /> → <b>Add to Home Screen</b>, then open Temple from your home screen to allow notifications.</div>
      )}
      <div className="card">
        <div className="set-row">
          <div className="grow"><div className="set-t">This device</div>
            <div className="set-s">{subbed ? 'Receiving notifications' : perm === 'denied' ? 'Blocked — allow notifications in your browser/phone settings' : 'Not receiving notifications yet'}</div></div>
          {subbed
            ? <button className="btn-ghost btn-sm" onClick={async () => { await disablePush(); setSubbed(false); toast('Notifications off for this device'); }}>Turn off</button>
            : <button className="btn-primary btn-sm" disabled={busy || !pushSupported() && !isIOS()} onClick={enable}><Icon n="bell" /> Enable</button>}
        </div>
        {subbed && <button className="link mt8" onClick={async () => { await supabase.rpc('test_push'); toast('Test sent — check your notifications'); }}>Send a test notification</button>}
      </div>
      <div className="small muted mb8">Choose exactly what you want. Each type is separate.</div>
      <div className="card">
        {NOTIFS.map(([k, t, s, timeKey]) => (
          <div className="set-row" key={k}>
            <div className="grow"><div className="set-t">{t}</div><div className="set-s">{s}</div>
              {timeKey && ns[k] && (
                <label className="small muted row mt8">at <input type="time" value={minToInput(ns[timeKey])} onChange={(e) => save({ [timeKey]: inputToMin(e.target.value) })} /></label>
              )}</div>
            <Toggle on={!!ns[k]} onChange={(v) => { save({ [k]: v }); if (v && !subbed) enable(); }} label={t} />
          </div>
        ))}
      </div>
    </>
  );
}

export default function Settings({ go }) {
  const { S, update, replaceAll, user, toast, syncState } = useStore();
  const st = S.settings;
  const set = (k) => (v) => update((s) => { s.settings[k] = v; });
  const fileRef = useRef(null);

  const exportData = () => {
    const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `body-as-temple-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  };
  const importData = async (file) => {
    try {
      const d = JSON.parse(await file.text());
      if (d.v === 4) { replaceAll({ ...d, ownerId: user?.id }); toast('Data restored'); return; }
      if (d.meals || d.journal || d.progress || d.wkDone) {
        update((s) => { s.meals.push(...(d.meals || [])); s.journal.push(...(d.journal || [])); s.progress.push(...(d.progress || [])); Object.assign(s.wkDone, d.wkDone || {}); });
        toast('Imported your data from the old site'); return;
      }
      toast("That file doesn't look like Body as Temple data");
    } catch { toast("Couldn't read that file"); }
  };

  return (
    <>
      <div className="sec-head">Account</div>
      {user ? (
        <div className="card">
          <div className="set-row"><div className="grow"><div className="set-t">{user.email}</div>
            <div className="set-s">{syncState === 'synced' ? 'All changes synced' : syncState === 'syncing' ? 'Syncing…' : syncState === 'error' ? 'Sync problem — will retry' : 'Connecting…'}</div></div>
            <button className="btn-ghost btn-sm" onClick={() => { if (confirm('Sign out? Your data stays safe in your account.')) supabase.auth.signOut(); }}>Sign out</button></div>
        </div>
      ) : <Auth />}

      <div className="sec-head mt16">Notifications</div>
      <Notifications />

      <div className="sec-head mt16">You</div>
      <div className="card">
        <div className="f-row"><label className="f-label">Name</label><input value={st.name} onChange={(e) => set('name')(e.target.value)} placeholder="First name" /></div>
        <div className="set-row"><div className="grow"><div className="set-t">Faith mode</div><div className="set-s">Scripture, Biblio Diet guide, faith journal prompts</div></div><Toggle on={st.faith} onChange={set('faith')} label="Faith mode" /></div>
        <div className="set-row"><div className="grow"><div className="set-t">Appearance</div></div>
          <div className="chips">{[['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(([k, l]) => <button key={k} className={`chip ${(st.theme || 'auto') === k ? 'on' : ''}`} onClick={() => set('theme')(k)}>{l}</button>)}</div></div>
      </div>

      <div className="sec-head mt16">Fasting window</div>
      <div className="card">
        <div className="set-row"><div className="grow"><div className="set-t">Intermittent fasting</div><div className="set-s">{st.fastingOn ? `Eating ${fmtMin(st.eatStart)} – ${fmtMin(st.eatEnd)}` : 'Off'}</div></div><Toggle on={st.fastingOn} onChange={set('fastingOn')} label="Intermittent fasting" /></div>
        {st.fastingOn && (
          <div className="f-grid mt12">
            <div><label className="f-label">Window opens</label><input type="time" value={minToInput(st.eatStart)} onChange={(e) => set('eatStart')(inputToMin(e.target.value))} /></div>
            <div><label className="f-label">Window closes</label><input type="time" value={minToInput(st.eatEnd)} onChange={(e) => set('eatEnd')(inputToMin(e.target.value))} /></div>
          </div>
        )}
      </div>

      <div className="sec-head mt16">Daily targets <button className="link" onClick={() => go('me', 'plan')}>Work these out for me</button></div>
      <div className="card">
        <div className="f-grid">
          {[['calTarget', 'Calories'], ['protTarget', 'Protein (g)'], ['carbTarget', 'Carbs (g)'], ['fatTarget', 'Fat (g)'], ['waterTarget', 'Water (glasses)']].map(([k, l]) => (
            <div key={k}><label className="f-label">{l}</label><input type="number" inputMode="numeric" value={st[k]} onChange={(e) => set(k)(Math.max(0, +e.target.value || 0))} /></div>
          ))}
        </div>
      </div>

      <div className="sec-head mt16">Your data</div>
      <div className="card">
        <div className="small muted mb12">Moving from the old Body as Temple site? On that page, open your browser console and run <code>copy(localStorage.batBiblio_v3)</code>, paste into a text file saved as <code>.json</code>, then import it here.</div>
        <div className="btn-row">
          <button className="btn-ghost" onClick={exportData}><Icon n="download" /> Export backup</button>
          <button className="btn-ghost" onClick={() => fileRef.current?.click()}><Icon n="upload" /> Import</button>
          <input ref={fileRef} type="file" accept="application/json,.json,.txt" hidden onChange={(e) => e.target.files?.[0] && importData(e.target.files[0])} />
          <button className="btn-ghost" style={{ color: 'var(--accent)' }} onClick={() => { if (confirm('Erase all data on this device and in your account? This cannot be undone.')) replaceAll({ ...DEFAULT_STATE(), ownerId: user?.id }); }}><Icon n="trash" /> Reset everything</button>
        </div>
      </div>
      <div className="small muted center mt16">Body as Temple · v3</div>
    </>
  );
}
