import { useEffect, useState, useCallback } from 'react';
import { useStore } from './lib/store.jsx';
import { supabase } from './lib/supabase.js';
import { Icon } from './components/ui.jsx';
import { dur } from './lib/utils.js';
import Home from './views/Home.jsx';
import Train from './views/Train.jsx';
import Meals from './views/Meals.jsx';
import Progress from './views/Progress.jsx';
import Me from './views/Me.jsx';
import Onboarding from './views/Onboarding.jsx';
import Quests, { SystemWatcher } from './views/Quests.jsx';
import { GoalWatcher } from './views/Progress.jsx';
import { ShowcaseSync } from './views/Me.jsx';
import { NotifSync } from './views/Settings.jsx';

const NAV = [
  ['home', 'Today', 'home'],
  ['quests', 'Quests', 'swords'],
  ['train', 'Train', 'barbell'],
  ['meals', 'Meals', 'salad'],
  ['progress', 'Progress', 'chart-line'],
];
const SIDE_EXTRA = [
  ['train:videos', 'Video workouts', 'brand-youtube'],
  ['meals:prep', 'Meal plan', 'calendar-week'],
  ['meals:grocery', 'Grocery lists', 'shopping-cart'],
  ['meals:guide', 'Biblio guide', 'book'],
  ['progress:goals', 'Goals', 'target-arrow'],
  ['progress:journal', 'Journal', 'notebook'],
];
const SIDE_ME = [
  ['me', 'Profile', 'user-circle'],
  ['me:messages', 'Messages', 'message-circle'],
  ['me:music', 'Workout music', 'music'],
  ['me:people', 'Community', 'users'],
  ['me:settings', 'Settings & alerts', 'settings'],
];
// Notification deep links → view:sub
const ALIAS = { messages: 'me:messages', journal: 'progress:journal', goals: 'progress:goals', grocery: 'meals:grocery', videos: 'train:videos' };

function parseRoute(search) {
  const p = new URLSearchParams(search);
  let v = p.get('view') || 'home';
  if (ALIAS[v]) v = ALIAS[v];
  const [view, sub] = v.split(':');
  return { view: view === 'me' || NAV.some((n) => n[0] === view) ? view : 'home', sub: sub || p.get('sub') || null, with: p.get('with'), start: p.get('start') };
}

export function fastingStatus(settings, now = new Date()) {
  const mins = now.getHours() * 60 + now.getMinutes();
  const { eatStart: s, eatEnd: e } = settings;
  const eating = s < e ? mins >= s && mins < e : mins >= s || mins < e;
  let r;
  if (eating) r = (e - mins + 1440) % 1440;
  else r = (s - mins + 1440) % 1440;
  return { eating, remaining: r, pct: (mins / 1440) * 100 };
}

export default function App() {
  const { S, toastMsg, user } = useStore();
  const [route, setRoute] = useState(() => parseRoute(location.search));
  const [now, setNow] = useState(new Date());
  const [unread, setUnread] = useState(0);

  const go = useCallback((view, sub = null, extra = {}) => {
    const p = new URLSearchParams();
    if (view !== 'home') p.set('view', sub ? `${view}:${sub}` : view);
    Object.entries(extra).forEach(([k, v]) => v && p.set(k, v));
    history.pushState(null, '', p.toString() ? `/?${p}` : '/');
    setRoute({ view, sub, ...extra });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const pop = () => setRoute(parseRoute(location.search));
    addEventListener('popstate', pop);
    const t = setInterval(() => setNow(new Date()), 30000);
    const onMsg = (e) => { if (e.data?.type === 'navigate') { const u = new URL(e.data.url); history.pushState(null, '', u.pathname + u.search); setRoute(parseRoute(u.search)); } };
    navigator.serviceWorker?.addEventListener('message', onMsg);
    return () => { removeEventListener('popstate', pop); clearInterval(t); navigator.serviceWorker?.removeEventListener('message', onMsg); };
  }, []);

  // Unread DM badge, live.
  useEffect(() => {
    if (!user) { setUnread(0); return; }
    const load = async () => {
      const { count } = await supabase.from('messages').select('id', { count: 'exact', head: true }).eq('recipient_id', user.id).is('read_at', null);
      setUnread(count || 0);
    };
    load();
    const ch = supabase.channel('unread-' + user.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `recipient_id=eq.${user.id}` }, load)
      .subscribe();
    addEventListener('bat:read', load);
    return () => { supabase.removeChannel(ch); removeEventListener('bat:read', load); };
  }, [user]);

  useEffect(() => {
    const t = S.settings.theme;
    if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
    else delete document.documentElement.dataset.theme;
  }, [S.settings.theme]);

  if (!S.settings.onboarded) return <><Onboarding />{toastMsg && <div className="toast" key={toastMsg.k} role="status">{toastMsg.msg}</div>}</>;

  const fs = fastingStatus(S.settings, now);
  const winText = !S.settings.fastingOn ? '' : fs.eating ? `Window open · closes ${dur(fs.remaining)}` : `Fasting · opens in ${dur(fs.remaining)}`;
  const name = S.settings.name?.trim();
  const props = { go, route, now, fs, unread };
  const View = { home: Home, quests: Quests, train: Train, meals: Meals, progress: Progress, me: Me }[route.view] || Home;
  const titles = { home: 'Today', quests: 'Quests', train: 'Train', meals: 'Meals & Prep', progress: 'Progress', me: 'You' };
  const sideKey = `${route.view}:${route.sub || ''}`;

  const SideLink = ([k, label, icon]) => {
    const [v, s] = k.split(':');
    const on = s ? sideKey === `${v}:${s}` : route.view === v && !SIDE_EXTRA.concat(SIDE_ME).some((x) => x[0] === sideKey);
    return (
      <button key={k} className={`side-link ${on ? 'on' : ''}`} onClick={() => go(v, s || null)}>
        <Icon n={icon} />{label}{k === 'me:messages' && unread > 0 && <span className="badge-dot">{unread}</span>}
      </button>
    );
  };

  return (
    <div className="shell">
      <aside className="side">
        <div className="logo">Body as <span>Temple</span></div>
        <div className="logo-sub">{S.settings.faith ? 'The Bibliotarian Way · ' : ''}{name ? `${name}'s` : 'Your'} Personal Tracker</div>
        {NAV.map(SideLink)}
        <div className="side-sep" />
        {SIDE_EXTRA.map(SideLink)}
        <div className="side-sep" />
        {SIDE_ME.map(SideLink)}
        <div className="side-foot">{user ? 'Synced across your devices' : 'Saved on this device · sign in to sync'}</div>
      </aside>

      <div className="main">
        <header className="app-header">
          <div className="logo-wrap">
            <div className="logo">Body as <span>Temple</span></div>
            <div className="logo-sub">{S.settings.faith ? 'The Bibliotarian Way · ' : ''}{name ? `${name}'s` : 'Your'} Personal Tracker</div>
          </div>
          <div className="page-title">{titles[route.view]}</div>
          <div className="hdr-right">
            <div className="hdr-meta">
              <div className="hdr-date">{now.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</div>
              {winText && <div className="hdr-window">{winText}</div>}
            </div>
            <button className="hdr-btn" aria-label="Messages" onClick={() => go('me', 'messages')}>
              <Icon n="message-circle" />{unread > 0 && <span className="badge-dot">{unread > 9 ? '9+' : unread}</span>}
            </button>
            <button className="hdr-btn" aria-label="Your profile and settings" onClick={() => go('me')}><Icon n="user-circle" /></button>
          </div>
        </header>

        <main className="content">
          <View {...props} />
        </main>
      </div>

      <nav className="bottom-nav" aria-label="Main">
        {NAV.map(([k, label, icon]) => (
          <button key={k} className={`bn ${route.view === k ? 'on' : ''}`} onClick={() => go(k)} aria-current={route.view === k ? 'page' : undefined}>
            <Icon n={icon} />{label}
          </button>
        ))}
      </nav>

      {toastMsg && <div className="toast" key={toastMsg.k} role="status">{toastMsg.msg}</div>}
      <GoalWatcher />
      <SystemWatcher hold={false} />
      {user && <><ShowcaseSync /><NotifSync /></>}
    </div>
  );
}
