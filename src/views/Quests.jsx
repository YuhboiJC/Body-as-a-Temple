import { useEffect, useRef, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { Icon, Modal, Seg } from '../components/ui.jsx';
import { VERSES } from '../lib/content.js';
import { dateKey, today, fmtDate } from '../lib/utils.js';
import { confetti, chime, buzz } from '../lib/fx.js';
import { ACHIEVEMENTS, CLEAR_XP, RANKS, TRIAL, attributes, levelFor, nextRank, questsFor, rankFor, reconcile, totalXp } from '../lib/game.js';

const fmt = (n) => Math.round(n).toLocaleString();

export function SystemCard({ go, compact }) {
  const { S } = useStore();
  const lv = levelFor(totalXp(S)), rk = rankFor(lv.level), nx = nextRank(lv.level);
  const title = ACHIEVEMENTS.find((a) => a.id === S.game.title && S.game.ach[a.id])?.name || rk.name;
  const Tag = compact ? 'button' : 'div';
  return (
    <Tag className={`sys ${compact ? 'sys-btn' : ''}`} onClick={compact ? () => go('quests') : undefined}>
      <div className="sys-top">
        <div className="sys-rank" aria-label={`Rank ${rk.r}`}>{rk.r}</div>
        <div className="grow">
          <div className="sys-title">{title}</div>
          <div className="sys-sub">{nx ? `Rank ${nx.r}, ${nx.name}, at level ${nx.at}` : 'Highest rank reached'}</div>
        </div>
        <div className="sys-lv"><span>Level</span><b>{lv.level}</b></div>
      </div>
      <div className="sys-bar" role="progressbar" aria-valuenow={Math.round(lv.pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Progress to next level"><div style={{ width: lv.pct + '%' }} /></div>
      <div className="sys-xp"><span>{fmt(lv.into)} / {fmt(lv.need)} XP</span><span>{fmt(lv.need - lv.into)} to level {lv.level + 1}</span></div>
    </Tag>
  );
}

export function QuestBoard({ go }) {
  const { S, update } = useStore();
  const [word, setWord] = useState(false);
  const [trial, setTrial] = useState(false);
  const d = today(), qs = questsFor(S, d), v = VERSES[new Date().getDay()];
  const check = (k, on) => { buzz(); update((s) => { s.game.checks[d] = { ...s.game.checks[d], [k]: on }; }); };
  const water = (n) => { buzz(); update((s) => { s.water = s.water || {}; s.water[d] = Math.max(0, (s.water[d] || 0) + n); }); };
  const act = (q) => {
    if (q.verse && !q.done) setWord(true);
    else if (q.trial) setTrial(true);
    else if (q.manual) check(q.k, !q.done);
    else if (q.water) water(1);
    else if (q.k === 'train' && q.done) go('train');
    else go(...q.go);
  };
  const n = qs.find((q) => q.trial)?.trial || 0, tr = S.game.trial[d] || {};

  return (
    <section className="sys" aria-label="Daily quests">
      <div className="sys-head"><h2>Daily quests</h2><span>{qs.doneCount} of {qs.coreCount}</span></div>
      <ul className="quests">
        {qs.map((q) => (
          <li key={q.k} className={`quest ${q.done ? 'done' : ''} ${q.bonus ? 'bonus' : ''}`}>
            <button className="quest-main" onClick={() => act(q)} aria-pressed={q.manual ? q.done : undefined}>
              <span className="quest-ic"><Icon n={q.done ? 'check' : q.icon} /></span>
              <span className="grow">
                <span className="quest-t">{q.bonus && <em>Bonus</em>}{q.t}</span>
                {q.max ? <span className="quest-p"><span className="quest-bar"><i style={{ width: (q.cur / q.max) * 100 + '%' }} /></span>{q.cur}/{q.max}{q.unit || ''}</span>
                  : q.s && <span className="quest-s">{q.s}</span>}
              </span>
              <span className="quest-xp">+{q.xp}</span>
            </button>
            {q.water && (S.water?.[d] || 0) > 0 && <button className="quest-minus" onClick={() => water(-1)} aria-label="Remove a glass"><Icon n="minus" /></button>}
          </li>
        ))}
      </ul>
      <div className={`sys-clear ${qs.cleared ? 'on' : ''}`}>{qs.cleared ? `All core quests cleared. +${CLEAR_XP} XP earned.` : `Clear all ${qs.coreCount} for +${CLEAR_XP} XP`}</div>

      <Modal open={word} onClose={() => setWord(false)} title="Today’s Word">
        <blockquote className="word">{v.text}<cite>{v.ref}</cite></blockquote>
        <p className="modal-sub">Read it slowly, twice. Then tell God one thing it stirred in you, in your own words.</p>
        <button className="btn-primary btn-block" onClick={() => { check('word', true); setWord(false); }}>I read it and prayed</button>
      </Modal>

      <Modal open={trial} onClose={() => setTrial(false)} title="The Daily Trial" sub={`${n} of each, in as many sets as you need. Knee push-ups and partial reps count. Stop if anything hurts.`}>
        {TRIAL.map(([k, label]) => {
          const c = tr[k] || 0;
          const add = (x) => { buzz(); update((s) => { const t = s.game.trial[d] || { n }; s.game.trial[d] = { ...t, n, [k]: Math.max(0, Math.min(n, (t[k] || 0) + x)) }; }); };
          return (
            <div className="trial-row" key={k}>
              <div className="grow"><b>{label}</b><div className="bar"><div style={{ width: (c / n) * 100 + '%' }} /></div></div>
              <span className="trial-n">{c}/{n}</span>
              <button className="btn-ghost btn-sm" onClick={() => add(-5)} disabled={!c} aria-label={`Remove 5 ${label}`}>−5</button>
              <button className="btn-primary btn-sm" onClick={() => add(5)} disabled={c >= n} aria-label={`Add 5 ${label}`}>+5</button>
            </div>
          );
        })}
      </Modal>
    </section>
  );
}

function Badge({ a, S }) {
  const at = S.game.ach[a.id], cur = Math.min(a.max, a.cur(S));
  return (
    <div className={`badge ${at ? 'on' : ''}`}>
      <div className="badge-ic"><Icon n={a.icon} /></div>
      <b>{a.name}</b><span>{a.desc}</span>
      {at ? <small>{fmtDate(at)}</small> : <small>{fmt(cur)} / {fmt(a.max)} · +{a.xp} XP</small>}
    </div>
  );
}

export default function Quests({ route, go }) {
  const { S, update } = useStore();
  const sub = route.sub || 'today';
  const got = ACHIEVEMENTS.filter((a) => S.game.ach[a.id]), lvl = levelFor(totalXp(S)).level;
  const attrs = attributes(S), top = Math.max(20, ...attrs.map((a) => a.val));
  const days = Array.from({ length: 28 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 27 + i); const k = dateKey(d); return [k, Object.values(S.game.days[k] || {}).reduce((a, b) => a + b, 0), !!S.game.days[k]?.clear]; });
  return (
    <>
      <Seg value={sub} onChange={(k) => go('quests', k === 'today' ? null : k)} items={[['today', 'Today', 'swords'], ['status', 'Status', 'user-shield'], ['awards', 'Achievements', 'trophy']]} />
      <SystemCard />
      {sub === 'today' && <QuestBoard go={go} />}
      {sub === 'status' && (
        <>
          <section className="sys">
            <div className="sys-head"><h2>Attributes</h2><span>Grow by doing</span></div>
            {attrs.map((a) => (
              <div className="attr" key={a.k}><Icon n={a.icon} /><span>{a.name}</span><div className="quest-bar"><i style={{ width: (a.val / top) * 100 + '%' }} /></div><b>{a.val}</b></div>
            ))}
          </section>
          <section className="sys">
            <div className="sys-head"><h2>Last 28 days</h2><span>Gold: all core quests cleared</span></div>
            <div className="heat">{days.map(([k, xp, c]) => <div key={k} className={c ? 'clear' : ''} style={{ '--a': Math.min(1, xp / 150) }} title={`${fmtDate(k + 'T12:00')}: ${xp} XP`} />)}</div>
          </section>
          <section className="sys">
            <div className="sys-head"><h2>Ranks</h2></div>
            {RANKS.map((r) => (
              <div className={`rank-row ${lvl >= r.at ? 'on' : ''}`} key={r.r}><div className="sys-rank sm">{r.r}</div>
                <div className="grow"><b>{r.name}</b>{S.settings.faith && <span>{r.verse} {r.ref}, KJV</span>}</div><small>Level {r.at}</small></div>
            ))}
          </section>
        </>
      )}
      {sub === 'awards' && (
        <>
          {got.length > 0 && (
            <div className="card"><label className="f-label" htmlFor="title-pick">Title shown on your status</label>
              <select id="title-pick" className="inp" value={S.game.title} onChange={(e) => update((s) => { s.game.title = e.target.value; })}>
                <option value="">{rankFor(lvl).name} (your rank)</option>{got.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select></div>
          )}
          <div className="sec-head">{got.length} of {ACHIEVEMENTS.length} earned</div>
          <div className="badges">{[...got, ...ACHIEVEMENTS.filter((a) => !S.game.ach[a.id])].map((a) => <Badge key={a.id} a={a} S={S} />)}</div>
        </>
      )}
    </>
  );
}

const QNAME = { train: 'Workout complete', rest: 'Rest honored', word: 'Word quest complete', fuel: 'Food logged', protein: 'Protein goal reached', water: 'Water goal reached', side: 'Side quest complete', trial: 'Daily Trial complete', clear: 'All core quests cleared' };

// Keeps the XP ledger in step with the logs, and announces what was earned.
export function SystemWatcher({ hold }) {
  const { S, update, ready } = useStore();
  const [queue, setQueue] = useState([]);
  const [level, setLevel] = useState(null);
  const day = useRef(today());

  useEffect(() => {
    if (!ready || !S.settings.onboarded) return;
    const r = reconcile(S);
    const lvl = levelFor(totalXp(S)).level;
    if (r) {
      update((s) => {
        if (r.init) { s.game.init = true; s.game.base = r.base; return; }
        Object.assign(s.game.days, r.days);
        r.ach.forEach((id) => { s.game.ach[id] = Date.now(); });
        const keep = new Date(); keep.setDate(keep.getDate() - 30); const min = dateKey(keep);
        for (const k of ['checks', 'trial']) Object.keys(s.game[k]).forEach((d) => { if (d < min) delete s.game[k][d]; });
      });
      if (r.init) return;
      const items = [
        ...r.fresh.map((k) => ({ id: day.current + k, icon: k === 'clear' ? 'checks' : 'circle-check', t: QNAME[k], xp: r.days[today()]?.[k] })),
        ...r.ach.map((id) => { const a = ACHIEVEMENTS.find((x) => x.id === id); return { id, icon: a.icon, t: a.name, s: 'Achievement earned', xp: a.xp, gold: true }; }),
      ];
      if (items.length) setQueue((q) => [...q, ...items]);
      return;
    }
    if (S.game.init && lvl > S.game.maxLevel) {
      const from = S.game.maxLevel;
      update((s) => { s.game.maxLevel = lvl; });
      setLevel({ lvl, rank: rankFor(lvl).at > from ? rankFor(lvl) : null });
    }
  }, [S, ready]); // eslint-disable-line

  const cur = hold ? null : queue[0];
  useEffect(() => {
    if (!cur) return;
    if (cur.gold) { chime('done'); buzz([20, 40, 20]); }
    const t = setTimeout(() => setQueue((q) => q.slice(1)), queue.length > 3 ? 1300 : 2300);
    return () => clearTimeout(t);
  }, [cur]); // eslint-disable-line
  const showLevel = !hold && !queue.length && level;
  useEffect(() => { if (showLevel) { confetti(); chime('done'); } }, [!!showLevel]); // eslint-disable-line

  return (
    <>
      {cur && (
        <div className={`sys-pop ${cur.gold ? 'gold' : ''}`} key={cur.id} role="status">
          <Icon n={cur.icon} /><div className="grow"><b>{cur.t}</b>{cur.s && <span>{cur.s}</span>}</div>{cur.xp && <em>+{cur.xp} XP</em>}
        </div>
      )}
      {showLevel && (
        <div className="modal-overlay" onClick={() => setLevel(null)}>
          <div className="sys lvl-up" role="dialog" aria-modal="true" aria-label="Level up">
            <p>{showLevel.rank ? 'Rank up' : 'Level up'}</p>
            <div className="lvl-num">{showLevel.rank ? showLevel.rank.r : showLevel.lvl}</div>
            <h2>{showLevel.rank ? `You are now a ${showLevel.rank.name}` : `You reached level ${showLevel.lvl}`}</h2>
            {S.settings.faith && <blockquote className="word">{rankFor(showLevel.lvl).verse}<cite>{rankFor(showLevel.lvl).ref}, KJV</cite></blockquote>}
            <button className="btn-light" autoFocus onClick={() => setLevel(null)}>Keep going</button>
          </div>
        </div>
      )}
    </>
  );
}
