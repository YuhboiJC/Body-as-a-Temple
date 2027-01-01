import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { supabase } from './supabase.js';
import { JOSH_PLAN, CREATORS, STARTER_RECIPES } from './data.js';
import { uid } from './utils.js';
import { DEFAULT_GAME } from './game.js';

const LS_KEY = 'bat_app_v4';
const OLD_KEY = 'batBiblio_v3';

export const DEFAULT_STATE = () => ({
  v: 4,
  updatedAt: 0,
  settings: {
    name: '', onboarded: false, faith: true,
    calTarget: 2600, protTarget: 170, carbTarget: 300, fatTarget: 80, waterTarget: 8,
    eatStart: 780, eatEnd: 1020, fastingOn: true,
  },
  plan: JOSH_PLAN,
  meals: [], journal: [], progress: [], wkDone: {}, lifts: {}, water: {},
  goals: [],
  bookmarks: [],
  creators: CREATORS.map((c) => ({ name: c.name, query: c.query })),
  recipes: STARTER_RECIPES.map((r) => ({ ...r, id: uid() })),
  mealPlan: {},
  weekPlan: null,
  groceries: [],
  playlist: { embeds: [], songs: [] },
  sessions: [],
  game: DEFAULT_GAME(),
  share: { plan: true, goals: true, playlist: true, recipes: false, stats: true },
});

function migrate(raw) {
  const base = DEFAULT_STATE();
  if (!raw || typeof raw !== 'object') return base;
  const s = { ...base, ...raw, settings: { ...base.settings, ...(raw.settings || {}) }, share: { ...base.share, ...(raw.share || {}) } };
  s.playlist = { ...base.playlist, ...(raw.playlist || {}) };
  s.game = { ...base.game, ...(raw.game || {}) };
  return s;
}

// First sign-in on a device that already has logs: keep the account's setup and add this device's entries.
export function mergeStates(remote, local) {
  const out = migrate(remote), l = migrate(local);
  for (const k of ['meals', 'journal', 'progress', 'sessions', 'goals']) {
    const ids = new Set(out[k].map((x) => x.id));
    out[k] = [...out[k], ...l[k].filter((x) => !ids.has(x.id))];
  }
  for (const k of ['meals', 'journal', 'progress', 'sessions']) out[k].sort((a, b) => String(a.ts || a.date).localeCompare(String(b.ts || b.date)));
  out.wkDone = { ...l.wkDone, ...out.wkDone };
  out.water = { ...out.water };
  Object.entries(l.water || {}).forEach(([d, n]) => { out.water[d] = Math.max(out.water[d] || 0, n); });
  out.lifts = { ...out.lifts };
  Object.entries(l.lifts || {}).forEach(([n, h]) => { out.lifts[n] = [...(out.lifts[n] || []), ...h].sort((a, b) => a.date.localeCompare(b.date)); });
  for (const k of ['days', 'checks', 'trial', 'ach']) {
    out.game[k] = { ...out.game[k] };
    Object.entries(l.game[k]).forEach(([d, v]) => { out.game[k][d] = typeof v === 'object' ? { ...v, ...(out.game[k][d] || {}) } : out.game[k][d] || v; });
  }
  out.weekPlan = out.weekPlan || l.weekPlan;
  out.updatedAt = Date.now();
  return out;
}

function loadLocal() {
  try {
    const d = localStorage.getItem(LS_KEY);
    if (d) return migrate(JSON.parse(d));
    const old = localStorage.getItem(OLD_KEY);
    if (old) { const o = JSON.parse(old); return migrate({ meals: o.meals || [], journal: o.journal || [], progress: o.progress || [], wkDone: o.wkDone || {} }); }
  } catch { /* storage unavailable */ }
  return DEFAULT_STATE();
}

const Ctx = createContext(null);

export function StoreProvider({ children }) {
  const [S, setS] = useState(loadLocal);
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncState, setSyncState] = useState('local'); // local | syncing | synced | error
  const [toastMsg, setToastMsg] = useState(null);
  const pulled = useRef(false);
  const pulling = useRef(false);
  const loaded = useRef(false);
  const [ready, setReady] = useState(false); // true once account data (if any) is loaded
  const [retry, setRetry] = useState(0);
  const timer = useRef(null);
  const sRef = useRef(S);
  sRef.current = S;

  const toast = useCallback((msg) => {
    setToastMsg({ msg, k: Date.now() });
  }, []);
  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 2600);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Mutate with an updater that edits a draft copy.
  const update = useCallback((fn) => {
    setS((prev) => {
      const draft = structuredClone(prev);
      fn(draft);
      draft.updatedAt = Date.now();
      return draft;
    });
  }, []);

  const replaceAll = useCallback((next) => setS(migrate({ ...next, updatedAt: Date.now() })), []);

  useEffect(() => {
    try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch { /* ignore */ }
  }, [S]);

  // Auth
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setAuthReady(true); if (!data.session) setReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((event, sess) => {
      setSession(sess);
      if (event === 'EXPIRED') { pulled.current = false; setSyncState('local'); }
      if (event === 'SIGNED_OUT') { pulled.current = false; loaded.current = false; setReady(true); setS(DEFAULT_STATE()); }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // Pull once per sign-in. Nothing is uploaded until this succeeds, so a failed or
  // slow load can never replace the account's data with what is on this device.
  useEffect(() => {
    if (!session?.user || pulled.current || pulling.current) return;
    pulling.current = true;
    if (!loaded.current) setReady(false);
    (async () => {
      const id = session.user.id;
      setSyncState('syncing');
      const { data, error } = await supabase.from('user_data').select('data, updated_at').eq('user_id', id).maybeSingle();
      pulling.current = false;
      if (error) { setSyncState('error'); setReady(true); setTimeout(() => setRetry((n) => n + 1), 15000); return; }
      const remote = data?.data;
      let local = sRef.current;
      if (local.ownerId && local.ownerId !== id) local = DEFAULT_STATE();
      pulled.current = true; loaded.current = true;
      if (!remote) { local = { ...local, ownerId: id }; setS(local); await push(local, id); }
      else if (!local.updatedAt) setS(migrate(remote));
      else if (!local.ownerId) { const m = { ...mergeStates(remote, local), ownerId: id }; setS(m); await push(m, id); }
      else if ((remote.updatedAt || 0) > local.updatedAt) setS(migrate(remote));
      else await push(local, id);
      setReady(true);
    })();
  }, [session, retry]);

  async function push(state, userId) {
    const { error } = await supabase.from('user_data').upsert({ user_id: userId, data: { ...state, ownerId: userId }, updated_at: new Date().toISOString() });
    setSyncState(error ? 'error' : 'synced');
  }

  // Debounced push on every change.
  useEffect(() => {
    if (!session?.user || !pulled.current) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { setSyncState('syncing'); push(S, session.user.id); }, 1200);
    return () => clearTimeout(timer.current);
  }, [S, session]);

  // Keep trying after a failed save, for example while the server is unreachable.
  useEffect(() => {
    if (syncState !== 'error' || !session?.user || !pulled.current) return;
    const t = setInterval(() => push(sRef.current, session.user.id), 20000);
    return () => clearInterval(t);
  }, [syncState, session]);

  // Coming back to the app: load again first, so older data here can't replace what another device saved.
  useEffect(() => {
    const h = () => { if (document.visibilityState === 'visible' && session?.user && pulled.current) { clearTimeout(timer.current); pulled.current = false; setRetry((n) => n + 1); } };
    document.addEventListener('visibilitychange', h);
    return () => document.removeEventListener('visibilitychange', h);
  }, [session]);

  // Push when the tab is hidden so the notification scheduler sees fresh data.
  useEffect(() => {
    const h = () => { if (document.visibilityState === 'hidden' && session?.user && pulled.current) push(sRef.current, session.user.id); };
    document.addEventListener('visibilitychange', h);
    return () => document.removeEventListener('visibilitychange', h);
  }, [session]);

  return (
    <Ctx.Provider value={{ S, update, replaceAll, session, user: session?.user || null, authReady, ready, syncState, toast, toastMsg }}>
      {children}
    </Ctx.Provider>
  );
}

export const useStore = () => useContext(Ctx);
