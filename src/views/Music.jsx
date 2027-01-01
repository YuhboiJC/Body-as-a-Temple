import { useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { Icon, Empty } from '../components/ui.jsx';
import { spotifyEmbed, uid, shareText } from '../lib/utils.js';

const SUGGESTED = [
  ['Beast Mode', 'beast mode workout'], ['Christian Workout', 'christian workout'], ['Hip-Hop Gym', 'hip hop workout'],
  ['Rock Lifting', 'rock workout'], ['Running 160 BPM', 'running 160 bpm'], ['Zone 2 Chill', 'chill cardio'],
];

export default function Music() {
  const { S, update, toast } = useStore();
  const [url, setUrl] = useState('');
  const [song, setSong] = useState({ title: '', artist: '' });
  const pl = S.playlist;

  const addEmbed = () => {
    const e = spotifyEmbed(url);
    if (!e) { toast('Paste a Spotify playlist, album or track link'); return; }
    update((s) => { if (!s.playlist.embeds.includes(url.trim())) s.playlist.embeds.unshift(url.trim()); });
    setUrl(''); toast('Added to your music');
  };
  const addSong = () => {
    if (!song.title.trim()) return;
    update((s) => { s.playlist.songs.push({ id: uid(), title: song.title.trim(), artist: song.artist.trim() }); });
    setSong({ title: '', artist: '' });
  };
  const move = (i, d) => update((s) => { const a = s.playlist.songs; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; });
  const share = async () => {
    const r = await shareText('My workout playlist', '🎧 My workout playlist\n\n' + pl.songs.map((s, i) => `${i + 1}. ${s.title}${s.artist ? ' — ' + s.artist : ''}`).join('\n') + (pl.embeds.length ? '\n\n' + pl.embeds.join('\n') : ''));
    if (r === 'copied') toast('Playlist copied');
  };

  return (
    <>
      <div className="form-box">
        <div className="row mb8"><Icon n="brand-spotify" style={{ fontSize: 22, color: '#1DB954' }} /><div className="card-title">Connect your Spotify playlists</div></div>
        <div className="small muted mb12">In Spotify, tap ⋯ → Share → Copy link on any playlist, album or song, then paste it here. It plays right inside the app (log in to Spotify in your browser for full tracks).</div>
        <form className="search-bar" style={{ marginBottom: 0 }} onSubmit={(e) => { e.preventDefault(); addEmbed(); }}>
          <input className="inp" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://open.spotify.com/playlist/…" inputMode="url" aria-label="Spotify link" />
          <button className="btn-primary"><Icon n="plus" /> Add</button>
        </form>
      </div>

      {pl.embeds.map((u) => (
        <div className="embed" key={u}>
          <iframe src={spotifyEmbed(u)} height={/track/.test(u) ? 152 : 352} loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" title="Spotify player" />
          <button className="icon-btn" style={{ position: 'absolute', top: 6, right: 6, background: 'rgba(0,0,0,.5)', color: '#fff' }} aria-label="Remove"
            onClick={() => update((s) => { s.playlist.embeds = s.playlist.embeds.filter((x) => x !== u); })}><Icon n="x" /></button>
        </div>
      ))}

      <div className="sec-head mt12">Build your workout playlist
        {pl.songs.length > 0 && <button className="link" onClick={share}><Icon n="share" /> Share</button>}</div>
      <div className="log-box">
        {!pl.songs.length && <Empty icon="music">Add the songs that get you moving.</Empty>}
        {pl.songs.map((s, i) => (
          <div className="song" key={s.id || i}>
            <span className="song-n">{i + 1}</span>
            <div className="song-b"><div className="song-t">{s.title}</div><div className="song-a">{s.artist}</div></div>
            <a className="icon-btn" href={`https://open.spotify.com/search/${encodeURIComponent(`${s.title} ${s.artist}`)}`} target="_blank" rel="noreferrer" aria-label="Play on Spotify"><Icon n="brand-spotify" /></a>
            <a className="icon-btn" href={`https://music.youtube.com/search?q=${encodeURIComponent(`${s.title} ${s.artist}`)}`} target="_blank" rel="noreferrer" aria-label="Play on YouTube Music"><Icon n="brand-youtube" /></a>
            <button className="icon-btn" onClick={() => move(i, -1)} aria-label="Move up"><Icon n="chevron-up" /></button>
            <button className="icon-btn" onClick={() => update((x) => { x.playlist.songs.splice(i, 1); })} aria-label="Remove"><Icon n="x" /></button>
          </div>
        ))}
        <form className="g-add" onSubmit={(e) => { e.preventDefault(); addSong(); }}>
          <input value={song.title} onChange={(e) => setSong({ ...song, title: e.target.value })} placeholder="Song" aria-label="Song title" />
          <input value={song.artist} onChange={(e) => setSong({ ...song, artist: e.target.value })} placeholder="Artist" aria-label="Artist" />
          <button className="btn-primary btn-sm" aria-label="Add song"><Icon n="plus" /></button>
        </form>
      </div>

      <div className="sec-head">Find workout playlists on Spotify</div>
      <div className="chips mb12">
        {SUGGESTED.map(([n, q]) => <a key={n} className="chip" href={`https://open.spotify.com/search/${encodeURIComponent(q)}/playlists`} target="_blank" rel="noreferrer"><Icon n="brand-spotify" />{n}</a>)}
      </div>
    </>
  );
}
