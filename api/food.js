// Packaged-food lookup through Open Food Facts (open data). Sends only the search text or barcode.
const FIELDS = 'code,product_name,brands,serving_size,serving_quantity,nutriments';
const n = (v) => { const x = parseFloat(v); return Number.isFinite(x) && x >= 0 ? x : null; };

export function toFood(p) {
  const u = p?.nutriments || {}, name = (Array.isArray(p?.product_name) ? p.product_name[0] : p?.product_name || '').trim();
  const cal100 = n(u['energy-kcal_100g']);
  if (!name || cal100 == null || cal100 > 950) return null;
  const sv = n(p.serving_quantity), q = sv >= 5 && sv < 1500 ? sv : null, grams = q || 100, k = grams / 100;
  const g = (key) => Math.round((n(u[key + '_100g']) || 0) * k * 10) / 10;
  const brand = String(Array.isArray(p.brands) ? p.brands[0] || '' : p.brands || '').split(',')[0].replace(/^[a-z]{2}:/, '').replace(/-/g, ' ').trim();
  return {
    name: (brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${name} (${brand})` : name).slice(0, 90),
    serving: (!q ? '100 g' : String(p.serving_size || `${grams} g`)).slice(0, 40), grams,
    cal: Math.round(cal100 * k), p: g('proteins'), c: g('carbohydrates'), f: g('fat'), tags: '',
  };
}

export default async function handler(req, res) {
  const code = String(req.query.code || ''), q = String(req.query.q || '').trim().slice(0, 60);
  let url;
  if (/^\d{8,14}$/.test(code)) url = `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${FIELDS}`;
  else if (q.length > 1) url = `https://search.openfoodfacts.org/search?${new URLSearchParams({ q, page_size: '24', langs: 'en', fields: FIELDS })}`;
  else return res.status(400).json({ error: 'Send a barcode or a search.' });
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'FoodLookup/1.0', Accept: 'application/json' }, signal: AbortSignal.timeout(9000) });
    if (r.status === 404) return res.status(200).json({ foods: [] });
    if (!r.ok) throw new Error(`upstream ${r.status}`);
    const d = await r.json();
    const foods = (d.product ? [d.product] : d.hits || []).map(toFood).filter(Boolean).slice(0, 15);
    res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate=604800');
    return res.status(200).json({ foods });
  } catch {
    return res.status(502).json({ error: 'Food search is unavailable right now.' });
  }
}
