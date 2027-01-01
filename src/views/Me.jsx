import { useEffect, useRef, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { supabase } from '../lib/supabase.js';
import { Icon, Seg, Avatar, Empty, Toggle } from '../components/ui.jsx';
import { uid, streak, spotifyEmbed, weekDates, workoutsOn, fmtDate } from '../lib/utils.js';
import Auth from './Auth.jsx';
import Messages from './Messages.jsx';
import Music from './Music.jsx';
import Settings from './Settings.jsx';
import { Personalize } from './Onboarding.jsx';
import { levelFor, rankFor, totalXp } from '../lib/game.js';

export default function Me({ route, go, unread }) {
  const sub = route.sub || 'profile';
  return (
    <>
      <Seg value={sub === 'user' ? 'people' : sub} onChange={(k) => go('me', k === 'profile' ? null : k)} items={[
        ['profile', 'Profile', 'user'], ['plan', 'My plan', 'wand'], ['messages', unread ? `Messages (${unread})` : 'Messages', 'message-circle'],
        ['music', 'Music', 'music'], ['people', 'Community', 'users'], ['settings', 'Settings', 'settings']]} />
      {sub === 'profile' && <MyProfile go={go} />}
      {sub === 'plan' && <Personalize go={go} />}
      {sub === 'messages' && <Messages route={route} go={go} />}
      {sub === 'music' && <Music />}
      {sub === 'people' && <People go={go} />}
      {sub === 'user' && <UserView id={route.with} go={go} />}
      {sub === 'settings' && <Settings go={go} />}
    </>
  );
}

export function SignInGate({ why }) {
  return (
    <>
      <div className="notice"><Icon n="lock" />{why}</div>
      <Auth />
    </>
  );
}

export function useMyProfile() {
  const { user } = useStore();
  const [p, setP] = useState(undefined);
  const load = async () => {
    if (!user) { setP(null); return; }
    const { data } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
    setP(data || null);
  };
  useEffect(() => { load(); }, [user]); // eslint-disable-line
  return [p, setP, load];
}

// Builds the public showcase from local data and keeps the profile row current.
export function buildShowcase(S) {
  const sh = S.share || {};
  const wk = weekDates();
  return {
    stats: sh.stats ? { streak: streak(S), workouts: Object.keys(S.wkDone).length, week: wk.reduce((n, d) => n + (workoutsOn(S.wkDone, d) ? 1 : 0), 0), goals: S.goals.filter((g) => g.reached).length, level: levelFor(totalXp(S)).level, rank: rankFor(levelFor(totalXp(S)).level).name } : null,
    goals: sh.goals ? S.goals.filter((g) => g.reached).map((g) => ({ title: g.title, reached: g.reached })).slice(0, 30) : [],
    plan: sh.plan ? { name: S.plan.name, rhythm: S.plan.rhythm, cardio: S.plan.cardio, days: S.plan.days } : null,
    playlist: sh.playlist ? S.playlist : null,
    recipes: S.recipes.filter((r) => r.public).map(({ id, ...r }) => r).slice(0, 30),
  };
}

export function ShowcaseSync() {
  const { S, user } = useStore();
  const t = useRef(null);
  const json = JSON.stringify(buildShowcase(S));
  useEffect(() => {
    if (!user) return;
    clearTimeout(t.current);
    t.current = setTimeout(() => { supabase.from('profiles').update({ showcase: JSON.parse(json), updated_at: new Date().toISOString() }).eq('id', user.id).then(() => {}); }, 4000);
    return () => clearTimeout(t.current);
  }, [json, user]);
  return null;
}

function MyProfile({ go }) {
  const { S, update, user, toast } = useStore();
  const [p, setP, reload] = useMyProfile();
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  if (!user) return <SignInGate why="Sign in to create your profile — share your plan, goals reached, playlist and recipes, and message friends." />;
  if (p === undefined) return <Empty icon="loader-2">Loading profile…</Empty>;

  const editing = f || (!p && { username: (S.settings.name || user.email.split('@')[0]).toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24), display_name: S.settings.name || '', bio: '', is_public: true, avatar_url: '' });

  const save = async () => {
    const u = editing.username.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(u)) { toast('Username: 3–24 letters, numbers or _'); return; }
    setBusy(true);
    const row = { id: user.id, username: u, display_name: editing.display_name.trim(), bio: editing.bio.trim(), is_public: editing.is_public, avatar_url: editing.avatar_url || null, showcase: buildShowcase(S), updated_at: new Date().toISOString() };
    const { data, error } = await supabase.from('profiles').upsert(row).select().single();
    setBusy(false);
    if (error) { toast(error.code === '23505' ? 'That username is taken' : error.message); return; }
    setP(data); setF(null); toast('Profile saved');
    if (editing.display_name.trim() && !S.settings.name) update((s) => { s.settings.name = editing.display_name.trim().split(' ')[0]; });
  };

  const upload = async (file) => {
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) { toast('Image must be under 3 MB'); return; }
    setBusy(true);
    const path = `${user.id}/${Date.now()}.${(file.name.split('.').pop() || 'jpg').toLowerCase()}`;
    const { error } = await supabase.storage.from('avatars').upload(path, file, { upsert: true, contentType: file.type });
    setBusy(false);
    if (error) { toast(error.message); return; }
    const url = supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
    setF({ ...editing, avatar_url: url });
  };

  if (!p || f) {
    const set = (k) => (e) => setF({ ...editing, [k]: e.target.value });
    return (
      <div className="form-box">
        <div className="card-title mb12">{p ? 'Edit profile' : 'Create your profile'}</div>
        <div className="row mb12">
          <Avatar url={editing.avatar_url} name={editing.display_name || editing.username} size={72} />
          <div>
            <button className="btn-ghost btn-sm" onClick={() => fileRef.current?.click()} disabled={busy}><Icon n="camera" /> {editing.avatar_url ? 'Change photo' : 'Add photo'}</button>
            {editing.avatar_url && <button className="link" onClick={() => setF({ ...editing, avatar_url: '' })}>Remove</button>}
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => upload(e.target.files?.[0])} />
          </div>
        </div>
        <div className="f-grid">
          <div><label className="f-label">Display name</label><input value={editing.display_name} onChange={set('display_name')} maxLength={60} placeholder="Josh M." /></div>
          <div><label className="f-label">Username</label><input value={editing.username} onChange={set('username')} maxLength={24} placeholder="josh_temple" autoCapitalize="none" /></div>
        </div>
        <div className="f-row"><label className="f-label">Bio</label><textarea value={editing.bio} onChange={set('bio')} maxLength={500} placeholder="What you're training for, what keeps you going…" /></div>
        <div className="set-row"><div className="grow"><div className="set-t">Public profile</div><div className="set-s">Others can find you in Community and message you.</div></div>
          <Toggle on={editing.is_public} onChange={(v) => setF({ ...editing, is_public: v })} label="Public profile" /></div>
        <div className="btn-row mt12">
          <button className="btn-primary" onClick={save} disabled={busy}><Icon n="device-floppy" /> {busy ? 'Saving…' : 'Save profile'}</button>
          {p && <button className="btn-ghost" onClick={() => setF(null)}>Cancel</button>}
        </div>
      </div>
    );
  }

  return (
    <>
      <ProfileCard p={{ ...p, showcase: buildShowcase(S) }} own onEdit={() => setF({ username: p.username, display_name: p.display_name || '', bio: p.bio || '', is_public: p.is_public, avatar_url: p.avatar_url || '' })} go={go} />
      <div className="card">
        <div className="card-title mb8">What shows on your profile</div>
        {[['plan', 'Workout plan', 'Your weekly split, exercises, sets and reps'], ['goals', 'Goals reached', 'Trophies for goals you hit'],
          ['playlist', 'Workout playlist', 'Your Spotify playlists and songs'], ['stats', 'Stats', 'Level, streak, workouts logged']].map(([k, t, s]) => (
          <div className="set-row" key={k}><div className="grow"><div className="set-t">{t}</div><div className="set-s">{s}</div></div>
            <Toggle on={!!S.share[k]} onChange={(v) => update((x) => { x.share[k] = v; })} label={t} /></div>
        ))}
        <div className="small muted mt8">Recipes appear when you turn on “Show on my profile” for a recipe.</div>
      </div>
      <button className="btn-ghost" onClick={reload}><Icon n="refresh" /> Refresh</button>
    </>
  );
}

export function ProfileCard({ p, own, onEdit, go, onMessage, onBlock, blocked }) {
  const { update, toast } = useStore();
  const sc = p.showcase || {};
  const [openDay, setOpenDay] = useState(null);
  return (
    <>
      <div className="prof-hero">
        <div className="prof-top">
          <Avatar url={p.avatar_url} name={p.display_name || p.username} size={68} />
          <div className="grow"><div className="prof-name">{p.display_name || p.username}</div><div className="prof-user">@{p.username}</div></div>
        </div>
        {p.bio && <div className="prof-bio">{p.bio}</div>}
        {sc.stats && (
          <div className="prof-stats">
            {sc.stats.level && <div><b>{sc.stats.level}</b><span>{sc.stats.rank}</span></div>}
            <div><b>{sc.stats.streak}</b><span>workout streak</span></div>
            <div><b>{sc.stats.workouts}</b><span>workouts</span></div>
            <div><b>{sc.stats.goals}</b><span>goals reached</span></div>
          </div>
        )}
        <div className="prof-actions">
          {own ? <button className="btn-light" onClick={onEdit}><Icon n="pencil" /> Edit profile</button> : (
            <>
              <button className="btn-light" onClick={onMessage}><Icon n="message-circle" /> Message</button>
              <button className="btn-ghost" style={{ color: 'var(--linen)', borderColor: 'rgba(245,239,228,.25)' }} onClick={onBlock}>
                <Icon n={blocked ? 'lock-open' : 'ban'} /> {blocked ? 'Unblock' : 'Block'}</button>
            </>
          )}
        </div>
      </div>

      {sc.goals?.length > 0 && (
        <div className="card"><div className="card-title mb8">Goals reached 🏆</div>
          {sc.goals.map((g, i) => <div className="trophy" key={i}><Icon n="trophy" /><div className="grow"><b className="small">{g.title}</b><div className="small muted">{fmtDate(g.reached)}</div></div></div>)}
        </div>
      )}

      {sc.plan && (
        <>
          <div className="sec-head">{sc.plan.name}
            {!own && <button className="link" onClick={() => { if (confirm(`Replace your plan with ${p.display_name || p.username}'s plan?`)) { update((s) => { s.plan = structuredClone(sc.plan); }); toast('Plan copied to your Train tab'); } }}>Copy to my plan</button>}
          </div>
          {sc.plan.days.map((d, i) => (
            <div className="day-card" key={i}>
              <button className="day-head" onClick={() => setOpenDay(openDay === i ? null : i)}>
                <div className="d-left"><div><div className="d-name">{d.name}</div><div className="d-focus">{d.focus}</div></div></div>
                <Icon n="chevron-down" className={`d-chevron ${openDay === i ? 'open' : ''}`} />
              </button>
              {openDay === i && (
                <div className="day-content">
                  <table className="ex-tbl"><thead><tr><th>Exercise</th><th>Sets</th><th>Reps</th><th>Rest</th></tr></thead>
                    <tbody>{d.exs.map((e, j) => <tr key={j}><td>{e[0]}</td><td>{e[1]}</td><td>{e[2]}</td><td>{e[3]}</td></tr>)}</tbody></table>
                </div>
              )}
            </div>
          ))}
        </>
      )}

      {sc.playlist && (sc.playlist.embeds?.length > 0 || sc.playlist.songs?.length > 0) && (
        <>
          <div className="sec-head mt12">Workout playlist</div>
          {sc.playlist.embeds?.map((u) => spotifyEmbed(u) && <div className="embed" key={u}><iframe src={spotifyEmbed(u)} height="152" loading="lazy" allow="encrypted-media" title="Spotify" /></div>)}
          {sc.playlist.songs?.length > 0 && (
            <div className="log-box">{sc.playlist.songs.map((s, i) => (
              <div className="song" key={i}><span className="song-n">{i + 1}</span><div className="song-b"><div className="song-t">{s.title}</div><div className="song-a">{s.artist}</div></div>
                <a className="icon-btn" href={`https://open.spotify.com/search/${encodeURIComponent(s.title + ' ' + s.artist)}`} target="_blank" rel="noreferrer" aria-label="Open in Spotify"><Icon n="brand-spotify" /></a></div>
            ))}</div>
          )}
        </>
      )}

      {sc.recipes?.length > 0 && (
        <>
          <div className="sec-head mt12">Recipes</div>
          {sc.recipes.map((r, i) => (
            <div className="recipe" key={i}>
              <div className="recipe-h"><div><div className="card-title">{r.name}</div><div className="recipe-meta"><span>{r.servings} servings</span>{r.cal > 0 && <span>{r.cal} kcal</span>}</div></div>
                {!own && <button className="btn-ghost btn-sm" onClick={() => { update((s) => { s.recipes.unshift({ ...r, id: uid(), public: false }); }); toast('Saved to your recipes'); }}><Icon n="download" /> Save</button>}
              </div>
              <ul>{r.ingredients.map((x, k) => <li key={k}>{x}</li>)}</ul>
            </div>
          ))}
        </>
      )}

      {own && !sc.plan && !sc.goals?.length && !sc.recipes?.length && <div className="small muted mb12">Your profile is pretty quiet — turn on sections below or reach a goal to show off.</div>}
      {own && go && <div className="btn-row mb12"><button className="btn-ghost btn-sm" onClick={() => go('me', 'people')}><Icon n="users" /> Find people</button></div>}
    </>
  );
}

function People({ go }) {
  const { user } = useStore();
  const [q, setQ] = useState('');
  const [list, setList] = useState(null);

  const search = async (term = q) => {
    let req = supabase.from('profiles').select('id, username, display_name, avatar_url, bio').eq('is_public', true).neq('id', user.id).order('updated_at', { ascending: false }).limit(40);
    const t = term.trim().replace(/[%_,()]/g, '');
    if (t) req = req.or(`username.ilike.%${t}%,display_name.ilike.%${t}%`);
    const { data } = await req;
    setList(data || []);
  };
  useEffect(() => { if (user) search(''); }, [user]); // eslint-disable-line

  if (!user) return <SignInGate why="Sign in to find friends, view their profiles and send messages." />;
  return (
    <>
      <form className="search-bar" onSubmit={(e) => { e.preventDefault(); search(); }}>
        <input className="inp" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or @username" aria-label="Search people" />
        <button className="btn-primary" aria-label="Search"><Icon n="search" /></button>
      </form>
      <div className="log-box">
        {list === null ? <Empty icon="loader-2">Loading…</Empty> : !list.length ? <Empty icon="users">No one found yet. Invite a friend to join you!</Empty> :
          list.map((p) => (
            <button key={p.id} className="person" onClick={() => go('me', 'user', { with: p.id })}>
              <Avatar url={p.avatar_url} name={p.display_name || p.username} />
              <div className="grow"><div className="log-name">{p.display_name || p.username}</div><div className="log-sub">@{p.username}{p.bio ? ` · ${p.bio.slice(0, 60)}` : ''}</div></div>
              <Icon n="chevron-right" style={{ color: 'var(--hint)' }} />
            </button>
          ))}
      </div>
    </>
  );
}

function UserView({ id, go }) {
  const { user, toast } = useStore();
  const [p, setP] = useState(undefined);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    if (!user || !id) return;
    supabase.from('profiles').select('*').eq('id', id).maybeSingle().then(({ data }) => setP(data || null));
    supabase.from('blocks').select('blocked_id').eq('blocker_id', user.id).eq('blocked_id', id).then(({ data }) => setBlocked(!!data?.length));
  }, [id, user]);
  if (!user) return <SignInGate why="Sign in to view profiles." />;
  if (p === undefined) return <Empty icon="loader-2">Loading…</Empty>;
  if (!p) return <Empty icon="user-off">This profile isn't available.</Empty>;
  const toggleBlock = async () => {
    if (blocked) { await supabase.from('blocks').delete().eq('blocker_id', user.id).eq('blocked_id', id); setBlocked(false); toast('Unblocked'); }
    else if (confirm(`Block @${p.username}? They won't be able to message you.`)) { await supabase.from('blocks').insert({ blocked_id: id }); setBlocked(true); toast('Blocked'); }
  };
  return (
    <>
      <button className="link mb12" onClick={() => go('me', 'people')}>← Community</button>
      <ProfileCard p={p} onMessage={() => go('me', 'messages', { with: id })} onBlock={toggleBlock} blocked={blocked} />
    </>
  );
}
