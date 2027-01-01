// YouTube workout search. Uses the YouTube Data API when YOUTUBE_API_KEY is set,
// otherwise reads YouTube's public results page.
export default async function handler(req, res) {
  const q = String(req.query.q || '').trim().slice(0, 120);
  if (!q) return res.status(400).json({ error: 'missing q' });
  try {
    const items = process.env.YOUTUBE_API_KEY ? await viaApi(q) : await viaPage(q);
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
    res.status(200).json({ items });
  } catch (e) {
    res.status(502).json({ error: 'search failed', items: [] });
  }
}

async function viaApi(q) {
  const u = new URL('https://www.googleapis.com/youtube/v3/search');
  u.search = new URLSearchParams({ part: 'snippet', type: 'video', maxResults: '24', q, key: process.env.YOUTUBE_API_KEY });
  const j = await (await fetch(u)).json();
  return (j.items || []).map((it) => ({
    videoId: it.id.videoId,
    title: decode(it.snippet.title),
    channel: it.snippet.channelTitle,
    thumb: it.snippet.thumbnails?.high?.url || it.snippet.thumbnails?.default?.url,
    published: it.snippet.publishedAt?.slice(0, 10),
  }));
}

async function viaPage(q) {
  const r = await fetch('https://www.youtube.com/results?sp=EgIQAQ%253D%253D&search_query=' + encodeURIComponent(q), {
    headers: {
      'Accept-Language': 'en-US,en;q=0.9',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
      Cookie: 'CONSENT=YES+1',
    },
  });
  const html = await r.text();
  const m = html.match(/var ytInitialData = (\{.*?\});<\/script>/s) || html.match(/ytInitialData"\] = (\{.*?\});/s);
  if (!m) return [];
  const data = JSON.parse(m[1]);
  const out = [];
  (function walk(o) {
    if (!o || typeof o !== 'object' || out.length >= 24) return;
    if (o.videoRenderer?.videoId) {
      const v = o.videoRenderer;
      out.push({
        videoId: v.videoId,
        title: v.title?.runs?.map((x) => x.text).join('') || '',
        channel: v.ownerText?.runs?.[0]?.text || '',
        thumb: `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`,
        length: v.lengthText?.simpleText || '',
        views: v.shortViewCountText?.simpleText || '',
        published: v.publishedTimeText?.simpleText || '',
      });
      return;
    }
    for (const k in o) walk(o[k]);
  })(data);
  return out;
}

function decode(s = '') {
  return s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
}
