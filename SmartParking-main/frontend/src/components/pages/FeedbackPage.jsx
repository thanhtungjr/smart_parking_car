import React, { useEffect, useState, useCallback } from 'react';
import { apiUrl } from '../../lib/api';
import { authFetch } from '../../lib/auth';

const STARS = [1, 2, 3, 4, 5];
const CATEGORIES = ['general', 'lpr', 'mobile', 'payments', 'analytics', 'alerts'];

function StarRating({ value, onChange, disabled }) {
  const [hover, setHover] = useState(0);
  return (
    <div style={{ display: 'flex', gap: '6px' }}>
      {STARS.map(s => (
        <button key={s} onClick={() => !disabled && onChange(s)}
          onMouseEnter={() => !disabled && setHover(s)}
          onMouseLeave={() => setHover(0)}
          style={{ background: 'none', border: 'none', cursor: disabled ? 'default' : 'pointer', fontSize: '28px', padding: '2px', color: s <= (hover || value) ? '#f59e0b' : 'rgba(255,255,255,0.15)', transition: 'color 0.15s' }}>
          ★
        </button>
      ))}
    </div>
  );
}

function AdminStats({ token }) {
  const [stats, setStats] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cat, setCat] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch(apiUrl(`/feedback?limit=50${cat ? `&category=${cat}` : ''}`), {}, token);
      if (res.ok) {
        const data = await res.json();
        setStats({ avg: data.avg_rating, total: data.total, recommend: data.recommend_pct });
        setItems(data.items || []);
      }
    } catch {}
    setLoading(false);
  }, [token, cat]);

  useEffect(() => { load(); }, [load]);

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '24px' }}>
        {[
          { label: 'Average Rating', value: stats ? `${stats.avg}/5` : '-', icon: '⭐' },
          { label: 'Total Responses', value: stats?.total ?? '—', icon: '📋' },
          { label: 'Would Recommend', value: stats ? `${stats.recommend}%` : '—', icon: '👍' },
        ].map(({ label, value, icon }) => (
          <div key={label} className="glass" style={{ padding: '20px', borderRadius: '14px', textAlign: 'center' }}>
            <div style={{ fontSize: '24px' }}>{icon}</div>
            <div style={{ fontSize: '26px', fontWeight: 800, color: 'var(--text-primary)', margin: '6px 0' }}>{value}</div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{label}</div>
          </div>
        ))}
      </div>

      {/* Rating distribution bar chart */}
      {items.length > 0 && (() => {
        const counts = [1, 2, 3, 4, 5].map(star => ({
          label: `${star} ★`,
          count: items.filter(it => it.rating === star).length,
        }));
        const maxCount = Math.max(...counts.map(c => c.count), 1);
        const barH = 22, labelW = 44, barAreaW = 260, valueW = 36, gap = 8, padV = 6;
        const svgW = labelW + barAreaW + valueW;
        const svgH = padV + counts.length * (barH + gap) - gap + padV;
        return (
          <div className="glass" style={{ borderRadius: '14px', padding: '18px 20px', marginBottom: '16px' }}>
            <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '14px', marginBottom: '12px' }}>Rating Distribution</div>
            <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', maxWidth: svgW, display: 'block' }}>
              {counts.map((c, i) => {
                const y = padV + i * (barH + gap);
                const bw = (c.count / maxCount) * barAreaW;
                return (
                  <g key={c.label}>
                    <text x={labelW - 6} y={y + barH / 2 + 4} textAnchor="end" fontSize="11" fill="rgba(255,255,255,0.6)">{c.label}</text>
                    <rect x={labelW} y={y} width={barAreaW} height={barH} rx="5" fill="rgba(255,255,255,0.04)" />
                    {bw > 0 && <rect x={labelW} y={y} width={bw} height={barH} rx="5" fill="#f59e0b" opacity="0.8" />}
                    <text x={labelW + barAreaW + 6} y={y + barH / 2 + 4} textAnchor="start" fontSize="11" fontWeight="700" fill="rgba(255,255,255,0.7)">{c.count}</text>
                  </g>
                );
              })}
            </svg>
          </div>
        );
      })()}

      {/* Avg rating per category bar chart */}
      {items.length > 0 && (() => {
        const catAvgs = CATEGORIES.map(c => {
          const catItems = items.filter(it => it.category === c);
          const avg = catItems.length > 0 ? catItems.reduce((s, it) => s + it.rating, 0) / catItems.length : null;
          return { label: c, avg, count: catItems.length };
        }).filter(c => c.count > 0);
        if (catAvgs.length === 0) return null;
        const maxAvg = 5;
        const barH = 22, labelW = 80, barAreaW = 220, valueW = 60, gap = 8, padV = 6;
        const svgW = labelW + barAreaW + valueW;
        const svgH = padV + catAvgs.length * (barH + gap) - gap + padV;
        return (
          <div className="glass" style={{ borderRadius: '14px', padding: '18px 20px', marginBottom: '16px' }}>
            <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '14px', marginBottom: '12px' }}>Avg Rating by Category</div>
            <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', maxWidth: svgW, display: 'block' }}>
              {catAvgs.map((c, i) => {
                const y = padV + i * (barH + gap);
                const bw = (c.avg / maxAvg) * barAreaW;
                return (
                  <g key={c.label}>
                    <text x={labelW - 6} y={y + barH / 2 + 4} textAnchor="end" fontSize="11" fill="rgba(255,255,255,0.6)" style={{ textTransform: 'capitalize' }}>{c.label}</text>
                    <rect x={labelW} y={y} width={barAreaW} height={barH} rx="5" fill="rgba(255,255,255,0.04)" />
                    {bw > 0 && <rect x={labelW} y={y} width={bw} height={barH} rx="5" fill="var(--blue)" opacity="0.8" />}
                    <text x={labelW + barAreaW + 6} y={y + barH / 2 + 4} textAnchor="start" fontSize="11" fontWeight="700" fill="rgba(255,255,255,0.7)">{c.avg.toFixed(1)}/5 <tspan fill="rgba(255,255,255,0.35)" fontSize="10">({c.count})</tspan></text>
                  </g>
                );
              })}
            </svg>
          </div>
        );
      })()}

      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
        <button onClick={() => setCat('')} style={{ padding: '6px 14px', borderRadius: '20px', border: 'none', cursor: 'pointer', background: !cat ? 'var(--blue)' : 'rgba(255,255,255,0.06)', color: !cat ? '#fff' : 'var(--text-muted)', fontSize: '12px', fontWeight: 600 }}>All</button>
        {CATEGORIES.map(c => (
          <button key={c} onClick={() => setCat(c)} style={{ padding: '6px 14px', borderRadius: '20px', border: 'none', cursor: 'pointer', background: cat === c ? 'var(--blue)' : 'rgba(255,255,255,0.06)', color: cat === c ? '#fff' : 'var(--text-muted)', fontSize: '12px', fontWeight: 600, textTransform: 'capitalize' }}>{c}</button>
        ))}
      </div>

      <div className="glass" style={{ borderRadius: '16px', padding: '0', overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>Loading…</div>
        ) : items.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>No feedback in this category.</div>
        ) : items.map((item, i) => (
          <div key={item.id} style={{ padding: '16px 20px', borderBottom: i < items.length - 1 ? '1px solid rgba(255,255,255,0.06)' : 'none' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ color: '#f59e0b', fontSize: '16px' }}>{'★'.repeat(item.rating)}{'☆'.repeat(5 - item.rating)}</div>
                <span style={{ padding: '2px 8px', borderRadius: '20px', background: 'rgba(255,255,255,0.06)', color: 'var(--text-muted)', fontSize: '11px', textTransform: 'capitalize' }}>{item.category}</span>
                {item.would_recommend !== null && (
                  <span style={{ fontSize: '12px', color: item.would_recommend ? 'var(--green)' : 'var(--red)' }}>{item.would_recommend ? '👍 Recommends' : '👎 Doesn\'t recommend'}</span>
                )}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{item.created_at ? new Date(item.created_at).toLocaleDateString() : ''}</div>
            </div>
            {item.comment && <p style={{ margin: '8px 0 0', color: 'var(--text-primary)', fontSize: '14px' }}>{item.comment}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

function SubmitForm() {
  const [rating, setRating] = useState(0);
  const [ease, setEase] = useState(0);
  const [feature, setFeature] = useState(0);
  const [recommend, setRecommend] = useState(null);
  const [category, setCategory] = useState('general');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (!rating) { setError('Please select a rating.'); return; }
    setSubmitting(true); setError('');
    try {
      const body = { rating, ease_of_use: ease || null, feature_satisfaction: feature || null, would_recommend: recommend, category, comment: comment.trim() };
      const res = await fetch(apiUrl('/feedback'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (res.ok) { setDone(true); } else { const d = await res.json(); setError(d.detail || 'Submission failed'); }
    } catch (e) { setError(String(e)); }
    setSubmitting(false);
  };

  if (done) {
    return (
      <div className="glass" style={{ borderRadius: '20px', padding: '48px', textAlign: 'center' }}>
        <div style={{ fontSize: '48px', marginBottom: '16px' }}>🎉</div>
        <div style={{ fontSize: '22px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '8px' }}>Thank you for your feedback!</div>
        <div style={{ color: 'var(--text-muted)' }}>Your response helps improve SmartParking for everyone.</div>
      </div>
    );
  }

  return (
    <div className="glass" style={{ borderRadius: '20px', padding: '28px', maxWidth: '560px' }}>
      <h3 style={{ color: 'var(--text-primary)', marginBottom: '20px' }}>Rate Your Experience</h3>
      {error && <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: 'var(--red)', padding: '10px', borderRadius: '8px', marginBottom: '16px', fontSize: '13px' }}>{error}</div>}

      {[
        { label: 'Overall Rating', state: rating, set: setRating },
        { label: 'Ease of Use', state: ease, set: setEase },
        { label: 'Feature Satisfaction', state: feature, set: setFeature },
      ].map(({ label, state, set }) => (
        <div key={label} style={{ marginBottom: '18px' }}>
          <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '6px' }}>{label}</div>
          <StarRating value={state} onChange={set} />
        </div>
      ))}

      <div style={{ marginBottom: '18px' }}>
        <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '8px' }}>Would you recommend SmartParking?</div>
        <div style={{ display: 'flex', gap: '10px' }}>
          {[{ v: true, label: '👍 Yes' }, { v: false, label: '👎 No' }].map(({ v, label }) => (
            <button key={String(v)} onClick={() => setRecommend(v)} style={{ padding: '8px 20px', borderRadius: '10px', border: `2px solid ${recommend === v ? 'var(--blue)' : 'var(--panel-border)'}`, background: recommend === v ? 'rgba(59,130,246,0.15)' : 'transparent', color: 'var(--text-primary)', cursor: 'pointer', fontWeight: 600, fontSize: '14px' }}>{label}</button>
          ))}
        </div>
      </div>

      <div style={{ marginBottom: '18px' }}>
        <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '6px' }}>Category</div>
        <select value={category} onChange={e => setCategory(e.target.value)} style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--panel-border)', background: 'rgba(255,255,255,0.06)', color: 'var(--text-primary)', fontSize: '14px' }}>
          {CATEGORIES.map(c => <option key={c} value={c} style={{ background: '#1a1a2e' }}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
        </select>
      </div>

      <div style={{ marginBottom: '20px' }}>
        <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '6px' }}>Additional Comments</div>
        <textarea value={comment} onChange={e => setComment(e.target.value)} rows={4} placeholder="What did you like? What can be improved?"
          style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--panel-border)', background: 'rgba(255,255,255,0.06)', color: 'var(--text-primary)', fontSize: '14px', resize: 'vertical', boxSizing: 'border-box', fontFamily: 'inherit' }} />
      </div>

      <button onClick={submit} disabled={submitting} style={{ width: '100%', padding: '12px', borderRadius: '10px', background: 'var(--blue)', color: '#fff', border: 'none', cursor: submitting ? 'not-allowed' : 'pointer', fontWeight: 700, fontSize: '15px', opacity: submitting ? 0.7 : 1 }}>
        {submitting ? 'Submitting…' : 'Submit Feedback'}
      </button>
    </div>
  );
}

export default function FeedbackPage({ token, currentUser }) {
  const isAdmin = currentUser?.role === 'admin';
  const [adminView, setAdminView] = useState(isAdmin);

  return (
    <div style={{ padding: '24px', maxWidth: '1000px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ color: 'var(--text-primary)', margin: 0 }}>User Study & Feedback</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '14px', margin: '4px 0 0' }}>Collect satisfaction data to validate system performance</p>
        </div>
        {isAdmin && (
          <div style={{ display: 'flex', background: 'rgba(255,255,255,0.06)', borderRadius: '10px', padding: '4px', gap: '4px' }}>
            {['Submit', 'Responses'].map(t => (
              <button key={t} onClick={() => setAdminView(t === 'Responses')} style={{ padding: '7px 16px', borderRadius: '7px', border: 'none', cursor: 'pointer', background: (adminView ? 'Responses' : 'Submit') === t ? 'var(--blue)' : 'transparent', color: (adminView ? 'Responses' : 'Submit') === t ? '#fff' : 'var(--text-muted)', fontWeight: 600, fontSize: '13px' }}>{t}</button>
            ))}
          </div>
        )}
      </div>
      {adminView ? <AdminStats token={token} /> : <SubmitForm />}
    </div>
  );
}
