import { useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { Icon, Modal, Empty } from '../components/ui.jsx';
import { CREATORS, QUICK_SEARCHES } from '../lib/data.js';
import { uid, ytId } from '../lib/utils.js';

export function VideoCard({ v, onPlay, saved, onToggleSave }) {
  return (
    <div className="vid" role="button" tabIndex={0} onClick={() => onPlay(v)} onKeyDown={(e) => e.key === 'Enter' && onPlay(v)}>
      <button className={`vid-bm ${saved ? 'on' : ''}`} aria-label={saved ? 'Remove bookmark' : 'Bookmark'} onClick={(e) => { e.stopPropagation(); onToggleSave(v); }}>
        <Icon n={saved ? 'bookmark-filled' : 'bookmark'} />
      </button>
      <div className="vid-thumb" style={{ backgroundImage: `url("${v.thumb || `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`}")` }}>
        {v.length && <span className="vid-len">{v.length}</span>}
        <div className="vid-play"><Icon n="player-play-filled" /></div>
      </div>
      <div className="vid-body">
        <div className="vid-t">{v.title || 'YouTube video'}</div>
        <div className="vid-c">{[v.channel, v.views, v.published].filter(Boolean).join(' · ')}</div>
      </div>
    </div>
  );
}

export function Player({ v, onClose, saved, onToggleSave }) {
  if (!v) return null;
  return (
    <Modal open onClose={onClose} wide title={<><Icon n="brand-youtube" /> {v.title || 'Workout video'}</>}>
      <div className="player">
        <iframe src={`https://www.youtube-nocookie.com/embed/${v.videoId}?autoplay=1&rel=0&playsinline=1`} title={v.title || 'YouTube video'}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
      </div>
      <div className="btn-row">
        <button className={`btn-primary ${saved ? 'btn-olive' : ''}`} onClick={() => onToggleSave(v)}>
          <Icon n={saved ? 'bookmark-filled' : 'bookmark'} /> {saved ? 'Bookmarked' : 'Bookmark'}</button>
        <a className="btn-ghost" href={`https://www.youtube.com/watch?v=${v.videoId}`} target="_blank" rel="noreferrer"><Icon n="external-link" /> Open in YouTube</a>
        {v.channel && <span className="small muted">{v.channel}</span>}
      </div>
    </Modal>
  );
}

export function useBookmarks() {
  const { S, update, toast } = useStore();
  const isSaved = (v) => S.bookmarks.some((b) => (v.videoId ? b.videoId === v.videoId : b.url === v.url));
  const toggle = (v) => {
    if (isSaved(v)) { update((s) => { s.bookmarks = s.bookmarks.filter((b) => (v.videoId ? b.videoId !== v.videoId : b.url !== v.url)); }); toast('Bookmark removed'); }
    else { update((s) => { s.bookmarks.unshift({ id: uid(), added: Date.now(), type: v.videoId ? 'youtube' : 'link', ...v }); }); toast('Saved to bookmarks'); }
  };
  return { isSaved, toggle };
}

export default function Videos() {
  const { S, update, toast } = useStore();
  const [q, setQ] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(null);
  const [playing, setPlaying] = useState(null);
  const [link, setLink] = useState('');
  const [page, setPage] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [nc, setNc] = useState({ name: '', query: '' });
  const { isSaved, toggle } = useBookmarks();
  const featured = CREATORS[0];

  const search = async (term, creatorName = null) => {
    const query = (term ?? q).trim();
    if (!query) return;
    setQ(query); setActive(creatorName); setLoading(true); setResults(null);
    try {
      const r = await fetch('/api/youtube?q=' + encodeURIComponent(query));
      const j = await r.json();
      setResults(j.items || []);
    } catch { setResults([]); toast('Search failed — check your connection'); }
    setLoading(false);
  };

  const importLink = async () => {
    const url = link.trim();
    if (!url) return;
    const id = ytId(url);
    setLoading(true);
    try {
      const j = await (await fetch('/api/unfurl?url=' + encodeURIComponent(url))).json();
      if (id) { const v = { videoId: id, title: j.title?.replace(/ - YouTube$/, '') || 'YouTube video', thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` }; setPlaying(v); setLink(''); }
      else setPage(j);
    } catch { toast("Couldn't read that link"); }
    setLoading(false);
  };

  const bms = S.bookmarks;

  return (
    <>
      <form className="search-bar" onSubmit={(e) => { e.preventDefault(); search(); }}>
        <input className="inp" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search workouts or creators — e.g. Igor Voitenko abs" aria-label="Search videos" />
        <button className="btn-primary" aria-label="Search"><Icon n="search" /></button>
      </form>
      <div className="chips mb12">
        {QUICK_SEARCHES.map((s) => <button key={s} className="chip" onClick={() => search(s)}>{s}</button>)}
      </div>

      <div className="sec-head">Creators you follow <button className="link" onClick={() => setAddOpen(true)}>+ Add creator</button></div>
      <div className="creator-row">
        {S.creators.map((c) => (
          <button key={c.name} className={`creator ${active === c.name ? 'on' : ''}`} onClick={() => search(c.query || c.name + ' workout', c.name)}>
            <div className="av">{c.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}</div>
            <span>{c.name}</span>
          </button>
        ))}
      </div>

      {loading && <div className="empty-state"><Icon n="loader-2" /> Loading…</div>}

      {results && (
        <>
          <div className="sec-head">Results for “{q}” <button className="link" onClick={() => { setResults(null); setActive(null); }}>Clear</button></div>
          {results.length ? (
            <div className="vid-grid">{results.map((v) => <VideoCard key={v.videoId} v={v} onPlay={setPlaying} saved={isSaved(v)} onToggleSave={toggle} />)}</div>
          ) : <div className="log-box"><Empty icon="mood-empty">No videos found. Try a different search.</Empty></div>}
        </>
      )}

      {!results && (
        <div className="feature">
          <h3>{featured.name}</h3>
          <p>NEXT Workout — free YouTube programs for abs, muscle proportion and full-body training.</p>
          <div className="chips">
            <button className="chip" onClick={() => search(featured.query, featured.name)}><Icon n="brand-youtube" /> Latest videos</button>
            {featured.programs.map(([n, u]) => <a key={u} className="chip" href={u} target="_blank" rel="noreferrer"><Icon n="external-link" />{n}</a>)}
            <a className="chip" href={featured.channel} target="_blank" rel="noreferrer"><Icon n="brand-youtube" /> Channel</a>
          </div>
        </div>
      )}

      <div className="form-box">
        <div className="card-title">Pull in a workout from any link</div>
        <div className="small muted mb12">Paste a YouTube link or a workout web page (like a program page from igorvoitenko.com). We'll grab the video or bookmark the page.</div>
        <form className="search-bar" style={{ marginBottom: 0 }} onSubmit={(e) => { e.preventDefault(); importLink(); }}>
          <input className="inp" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…" inputMode="url" aria-label="Workout link" />
          <button className="btn-primary"><Icon n="download" /> Import</button>
        </form>
      </div>

      <div className="sec-head">Bookmarked workouts · {bms.length}</div>
      {bms.length ? (
        <div className="vid-grid">
          {bms.map((b) => b.type === 'link' ? (
            <a key={b.id} className="vid" href={b.url} target="_blank" rel="noreferrer" style={{ textDecoration: 'none', color: 'inherit' }}>
              <button className="vid-bm on" aria-label="Remove bookmark" onClick={(e) => { e.preventDefault(); toggle(b); }}><Icon n="bookmark-filled" /></button>
              <div className="vid-thumb" style={{ backgroundImage: b.image ? `url("${b.image}")` : undefined, display: 'grid', placeItems: 'center' }}>{!b.image && <Icon n="world" style={{ fontSize: 30, color: 'var(--hint)' }} />}</div>
              <div className="vid-body"><div className="vid-t">{b.title}</div><div className="vid-c">{b.site}</div></div>
            </a>
          ) : <VideoCard key={b.id} v={b} onPlay={setPlaying} saved onToggleSave={toggle} />)}
        </div>
      ) : <div className="log-box"><Empty icon="bookmark">Tap the bookmark on any video to save it here.</Empty></div>}

      <Player v={playing} onClose={() => setPlaying(null)} saved={playing && isSaved(playing)} onToggleSave={toggle} />

      <Modal open={!!page} onClose={() => setPage(null)} wide title={<><Icon n="world" /> {page?.title}</>} sub={page?.description}>
        {page && (
          <>
            <div className="btn-row mb12">
              <button className="btn-primary" onClick={() => { toggle({ url: page.url, title: page.title, image: page.image, site: page.site }); }}>
                <Icon n={isSaved({ url: page.url }) ? 'bookmark-filled' : 'bookmark'} /> {isSaved({ url: page.url }) ? 'Bookmarked' : 'Bookmark this page'}</button>
              <a className="btn-ghost" href={page.url} target="_blank" rel="noreferrer"><Icon n="external-link" /> Open page</a>
            </div>
            {page.videos.length > 0 ? (
              <>
                <div className="sec-head">Videos on this page · {page.videos.length}</div>
                <div className="vid-grid">{page.videos.map((v) => <VideoCard key={v.videoId} v={{ ...v, channel: page.site }} onPlay={(x) => { setPage(null); setPlaying(x); }} saved={isSaved(v)} onToggleSave={toggle} />)}</div>
              </>
            ) : <div className="small muted">No embedded videos found on this page — bookmark it to keep it handy.</div>}
          </>
        )}
      </Modal>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title={<><Icon n="user-plus" /> Add a creator</>} sub="Follow anyone on YouTube — they'll show up in your creator row.">
        <div className="f-row"><label className="f-label">Name</label><input value={nc.name} onChange={(e) => setNc({ ...nc, name: e.target.value })} placeholder="e.g. Jeff Cavaliere" /></div>
        <div className="f-row"><label className="f-label">Search phrase (optional)</label><input value={nc.query} onChange={(e) => setNc({ ...nc, query: e.target.value })} placeholder="e.g. Athlean-X shoulders" /></div>
        <div className="btn-row">
          <button className="btn-primary" onClick={() => { if (!nc.name.trim()) return; update((s) => { s.creators.push({ name: nc.name.trim(), query: nc.query.trim() || nc.name.trim() + ' workout' }); }); setNc({ name: '', query: '' }); setAddOpen(false); toast('Creator added'); }}>Add</button>
        </div>
        {S.creators.length > 0 && (
          <>
            <div className="sec-head mt16">Your creators</div>
            <div className="chips">
              {S.creators.map((c) => (
                <button key={c.name} className="chip" onClick={() => update((s) => { s.creators = s.creators.filter((x) => x.name !== c.name); })} aria-label={`Remove ${c.name}`}>
                  {c.name} <Icon n="x" /></button>
              ))}
            </div>
          </>
        )}
      </Modal>
    </>
  );
}
