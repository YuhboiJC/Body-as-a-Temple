import { useEffect, useRef, useState } from 'react';
import Chart from 'chart.js/auto';

export const Icon = ({ n, style, className = '' }) => <i className={`ti ti-${n} ${className}`} aria-hidden="true" style={style} />;

export function Modal({ open, onClose, title, sub, children, wide, className = '' }) {
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`modal-box ${wide ? 'wide' : ''} ${className}`} role="dialog" aria-modal="true">
        <button className="icon-btn modal-x" onClick={onClose} aria-label="Close"><Icon n="x" /></button>
        {title && <div className="modal-title">{title}</div>}
        {sub && <div className="modal-sub">{sub}</div>}
        {children}
      </div>
    </div>
  );
}

export const Empty = ({ icon, children }) => <div className="empty-state"><Icon n={icon} />{children}</div>;

export function Seg({ items, value, onChange }) {
  return (
    <div className="seg" role="tablist">
      {items.map(([k, label, icon]) => (
        <button key={k} role="tab" aria-selected={value === k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>
          {icon && <Icon n={icon} />}{label}
        </button>
      ))}
    </div>
  );
}

export const Toggle = ({ on, onChange, label }) => (
  <button type="button" className={`toggle ${on ? 'on' : ''}`} role="switch" aria-checked={!!on} aria-label={label} onClick={() => onChange(!on)} />
);

export function Avatar({ url, name = '?', size = 44 }) {
  const initials = (name || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <div className="avatar" style={{ width: size, height: size, fontSize: size * 0.38, backgroundImage: url ? `url("${url}")` : undefined }}>
      {!url && initials}
    </div>
  );
}

export function Ring({ pct, size = 80, stroke = 7, color = 'var(--accent)', children }) {
  const r = (size - stroke) / 2 - 1, c = 2 * Math.PI * r;
  return (
    <div className="ring-wrap" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${Math.round(pct)}% of goal`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} stroke="var(--ring-bg)" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} stroke={color} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c - (c * Math.min(100, pct)) / 100} transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset .6s ease' }} />
      </svg>
      <div className="ring-inside">{children}</div>
    </div>
  );
}

export function ChartBox({ config, height = 190, label }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current) return;
    const dark = matchMedia('(prefers-color-scheme: dark)').matches;
    Chart.defaults.color = dark ? '#B0998A' : '#6B5C50';
    Chart.defaults.font.family = '-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif';
    const ch = new Chart(ref.current, config);
    return () => ch.destroy();
  }, [JSON.stringify(config.data)]); // eslint-disable-line
  return <div className="chart-inner" style={{ height }}><canvas ref={ref} role="img" aria-label={label} /></div>;
}

export const lineCfg = (labels, data, color = '#B85C38', unit = '') => ({
  type: 'line',
  data: { labels, datasets: [{ data, borderColor: color, backgroundColor: color + '14', tension: 0.35, pointRadius: 4, pointBackgroundColor: color, fill: true, borderWidth: 2, spanGaps: true }] },
  options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } },
    scales: { x: { ticks: { font: { size: 11 } }, grid: { display: false } }, y: { ticks: { font: { size: 11 }, callback: (v) => v + unit }, grid: { color: 'rgba(128,128,128,.08)' } } } },
});

// ── Body fat calculator (U.S. Navy method) ──
export function BFCalc({ open, onClose, onUse }) {
  const [v, setV] = useState({ neck: '', waist: '', height: '', hip: '', sex: 'm' });
  const [res, setRes] = useState(null);
  const [err, setErr] = useState('');
  const calc = () => {
    const neck = +v.neck, waist = +v.waist, height = +v.height, hip = +v.hip;
    if (!neck || !waist || !height || waist <= neck || (v.sex === 'f' && !hip)) { setErr('Enter valid measurements — waist must be greater than neck'); return; }
    let bf = v.sex === 'm'
      ? 86.010 * Math.log10(waist - neck) - 70.041 * Math.log10(height) + 36.76
      : 163.205 * Math.log10(waist + hip - neck) - 97.684 * Math.log10(height) - 78.387;
    setErr(''); setRes(Math.max(2, Math.round(bf * 10) / 10));
  };
  const f = (k) => ({ value: v[k], onChange: (e) => setV({ ...v, [k]: e.target.value }), type: 'number', step: '0.1', inputMode: 'decimal' });
  return (
    <Modal open={open} onClose={onClose} title={<><Icon n="ruler-2" /> Body Fat % Calculator</>}
      sub="U.S. Navy method. Grab a flexible tape measure and measure in inches at the points below — relaxed, not flexed.">
      <div className="chips mb12">
        <button className={`chip ${v.sex === 'm' ? 'on' : ''}`} onClick={() => setV({ ...v, sex: 'm' })}>Male</button>
        <button className={`chip ${v.sex === 'f' ? 'on' : ''}`} onClick={() => setV({ ...v, sex: 'f' })}>Female</button>
      </div>
      <div className="f-row"><label className="f-label">Neck circumference (in) — just below the larynx</label><input {...f('neck')} placeholder="e.g. 15.5" /></div>
      <div className="f-row"><label className="f-label">Waist circumference (in) — at the navel, relaxed</label><input {...f('waist')} placeholder="e.g. 34" /></div>
      {v.sex === 'f' && <div className="f-row"><label className="f-label">Hip circumference (in) — widest point</label><input {...f('hip')} placeholder="e.g. 38" /></div>}
      <div className="f-row"><label className="f-label">Height (in)</label><input {...f('height')} placeholder="e.g. 70" /></div>
      {err && <div className="err">{err}</div>}
      {res != null && <div className="modal-result"><div className="modal-result-val">{res}%</div><div className="modal-result-lbl">Estimated body fat %</div></div>}
      <div className="modal-actions">
        <button className="btn-primary" onClick={calc}><Icon n="calculator" /> Calculate</button>
        {res != null && <button className="btn-primary btn-olive" onClick={() => { onUse(res); onClose(); }}><Icon n="check" /> Use this value</button>}
        <button className="btn-ghost" onClick={onClose}>Close</button>
      </div>
    </Modal>
  );
}

