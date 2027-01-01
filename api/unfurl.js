// Fetches a workout web page and returns its title, image, and any YouTube videos it embeds.
const PRIVATE = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[?::1\]?|.*\.internal$|.*\.local$)/i;

export default async function handler(req, res) {
  let url;
  try { url = new URL(String(req.query.url || '')); } catch { return res.status(400).json({ error: 'bad url' }); }
  if (!/^https?:$/.test(url.protocol) || PRIVATE.test(url.hostname)) return res.status(400).json({ error: 'bad url' });
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    const r = await fetch(url, { signal: ctrl.signal, redirect: 'follow', headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; BodyAsTempleBot/1.0)', Accept: 'text/html' } });
    clearTimeout(t);
    const html = (await r.text()).slice(0, 1_500_000);
    const meta = (p) => html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${p}["'][^>]+content=["']([^"']*)`, 'i'))?.[1]
      || html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${p}["']`, 'i'))?.[1];
    const title = meta('og:title') || html.match(/<title[^>]*>([^<]*)/i)?.[1] || url.hostname;
    const ids = [...new Set([...html.matchAll(/(?:youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/g)].map((m) => m[1]))].slice(0, 30);
    res.setHeader('Cache-Control', 's-maxage=86400');
    res.status(200).json({
      url: url.href,
      title: title.trim(),
      description: (meta('og:description') || meta('description') || '').trim(),
      image: meta('og:image') || '',
      site: url.hostname.replace(/^www\./, ''),
      videos: ids.map((id) => ({ videoId: id, thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` })),
    });
  } catch {
    res.status(200).json({ url: url.href, title: url.hostname, description: '', image: '', site: url.hostname, videos: [] });
  }
}
