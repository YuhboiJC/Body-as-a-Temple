// Local calendar date (YYYY-MM-DD), not UTC — so late-evening logs land on the right day.
export const dateKey = (d = new Date()) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
export const today = () => dateKey();
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const fmtDate = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
export const fmtShort = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
export const fmtTime = (d) => new Date(d).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
export const fmtMin = (m) => {
  const h = Math.floor(m / 60) % 24, mm = m % 60;
  return `${h % 12 || 12}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
export const minToInput = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const inputToMin = (v) => { const [h, m] = String(v).split(':').map(Number); return (h || 0) * 60 + (m || 0); };
export const dur = (mins) => `${Math.floor(mins / 60)}h ${mins % 60}m`;
// Monday-based index (Mon=0 … Sun=6) to match plan days.
export const planIdx = (d = new Date()) => (new Date(d).getDay() + 6) % 7;
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };

export function weekDates(ref = new Date()) {
  const d = new Date(ref);
  const start = new Date(d); start.setDate(d.getDate() - planIdx(d));
  return Array.from({ length: 7 }, (_, i) => { const t = new Date(start); t.setDate(start.getDate() + i); return dateKey(t); });
}

export function workoutsOn(wkDone, date) {
  return Object.keys(wkDone || {}).filter((k) => k.startsWith(date + '_')).length;
}

// Workouts in a row. Scheduled rest days don't break it, and neither does one missed day in any week (grace).
export function streak(S) {
  let n = 0, grace = -7;
  const d = new Date();
  if (!workoutsOn(S.wkDone, dateKey(d))) d.setDate(d.getDate() - 1);
  for (let i = 0; i < 365; i++) {
    const k = dateKey(d);
    const rest = S.plan?.days?.[planIdx(d)]?.rest;
    if (workoutsOn(S.wkDone, k)) n++;
    else if (!rest) { if (i - grace < 7) break; grace = i; }
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function ytId(url = '') {
  const m = String(url).match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

export function spotifyEmbed(url = '') {
  const m = String(url).match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(playlist|album|track|artist|episode|show)\/([A-Za-z0-9]+)/);
  return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}?utm_source=generator&theme=0` : null;
}

export async function shareText(title, text) {
  try {
    if (navigator.share) { await navigator.share({ title, text }); return 'shared'; }
  } catch (e) { if (e?.name === 'AbortError') return 'cancelled'; }
  try { await navigator.clipboard.writeText(text); return 'copied'; } catch { return 'failed'; }
}

export const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};
