import React, { useEffect, useState, useCallback } from 'react';
import { apiUrl } from '../../lib/api';

const ZONE_COLORS = { A: '#f59e0b', B: '#3b82f6', C: '#8b5cf6' };

function BarChart({ data, valueKey, labelKey, color = '#3b82f6', maxVal }) {
  const max = maxVal || Math.max(...data.map(d => d[valueKey] || 0), 1);
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: '4px', height: '120px' }}>
      {data.map((d, i) => {
        const pct = (d[valueKey] / max) * 100;
        return (
          <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
            <div style={{ fontSize: '9px', color: 'var(--text-muted)' }}>{Math.round(d[valueKey])}%</div>
            <div style={{ width: '100%', background: color, height: `${pct}%`, borderRadius: '3px 3px 0 0', opacity: d.confidence > 0.3 ? 1 : 0.4, minHeight: '2px' }} title={`${d[labelKey]}: ${d[valueKey]}%`} />
            <div style={{ fontSize: '8px', color: 'var(--text-muted)', textAlign: 'center' }}>{(d[labelKey] || '').split(' ')[1] || d[labelKey]}</div>
          </div>
        );
      })}
    </div>
  );
}

export default function PredictivePage() {
  const [predictions, setPredictions] = useState([]);
  const [pricing, setPricing] = useState(null);
  const [peakHours, setPeakHours] = useState([]);
  const [carbon, setCarbon] = useState(null);
  const [costAnalysis, setCostAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [slots, setSlots] = useState(50);
  const [tab, setTab] = useState('forecast');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [predRes, priceRes, peakRes, carbonRes] = await Promise.all([
        fetch(apiUrl('/analytics/predict')),
        fetch(apiUrl('/analytics/dynamic-pricing')),
        fetch(apiUrl('/analytics/peak-hours')),
        fetch(apiUrl('/analytics/carbon')),
      ]);
      if (predRes.ok) setPredictions((await predRes.json()).predictions || []);
      if (priceRes.ok) setPricing(await priceRes.json());
      if (peakRes.ok) setPeakHours((await peakRes.json()).peak_hours || []);
      if (carbonRes.ok) setCarbon(await carbonRes.json());
    } catch (e) { console.error(e); }
    setLoading(false);
  }, []);

  const loadCost = useCallback(async () => {
    try {
      const res = await fetch(apiUrl(`/analytics/cost-analysis?total_slots=${slots}`));
      if (res.ok) setCostAnalysis(await res.json());
    } catch {}
  }, [slots]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { loadCost(); }, [loadCost]);

  const tabs = ['forecast', 'pricing', 'peaks', 'carbon', 'cost'];

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      <h2 style={{ color: 'var(--text-primary)', marginBottom: '8px' }}>Predictive Analytics & Intelligence</h2>
      <p style={{ color: 'var(--text-muted)', marginBottom: '24px', fontSize: '14px' }}>
        ML-based occupancy forecasting, dynamic pricing, carbon impact, and ROI analysis
      </p>

      {/* Tab bar */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '24px', flexWrap: 'wrap' }}>
        {tabs.map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding: '8px 18px', borderRadius: '20px', border: 'none', cursor: 'pointer',
            background: tab === t ? 'var(--blue)' : 'rgba(255,255,255,0.06)',
            color: tab === t ? '#fff' : 'var(--text-muted)',
            fontWeight: 600, fontSize: '13px', textTransform: 'capitalize',
          }}>{t === 'peaks' ? 'Peak Hours' : t === 'cost' ? 'Cost ROI' : t.charAt(0).toUpperCase() + t.slice(1)}</button>
        ))}
        <button onClick={load} style={{ marginLeft: 'auto', padding: '8px 18px', borderRadius: '20px', border: '1px solid var(--panel-border)', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '13px' }}>
          {loading ? '…' : 'Refresh'}
        </button>
      </div>

      {/* FORECAST TAB */}
      {tab === 'forecast' && (
        <div className="glass" style={{ padding: '24px', borderRadius: '16px' }}>
          <h3 style={{ color: 'var(--text-primary)', marginBottom: '4px' }}>24-Hour Occupancy Forecast</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginBottom: '20px' }}>
            Exponentially-weighted moving average over 90 days of historical data. Faded bars = low confidence (insufficient history).
          </p>
          {loading ? <div style={{ color: 'var(--text-muted)' }}>Loading…</div> : (
            <>
              <BarChart data={predictions} valueKey="predicted_occupancy" labelKey="hour_label" color="#3b82f6" maxVal={100} />
              <div style={{ marginTop: '20px', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '12px' }}>
                {predictions.slice(0, 6).map((p, i) => (
                  <div key={i} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: '12px', padding: '14px' }}>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{p.hour_label}</div>
                    <div style={{ fontSize: '24px', fontWeight: 700, color: p.predicted_occupancy > 75 ? 'var(--red)' : p.predicted_occupancy > 50 ? '#f59e0b' : 'var(--green)' }}>
                      {p.predicted_occupancy}%
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Confidence: {(p.confidence * 100).toFixed(0)}%</div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* DYNAMIC PRICING TAB */}
      {tab === 'pricing' && pricing && (
        <div className="glass" style={{ padding: '24px', borderRadius: '16px' }}>
          <h3 style={{ color: 'var(--text-primary)', marginBottom: '4px' }}>Dynamic Pricing Recommendations</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginBottom: '4px' }}>
            Based on predicted average occupancy of{' '}
            <strong style={{ color: 'var(--text-primary)' }}>{pricing.average_occupancy_next_6h}%</strong>{' '}
            over the next 6 hours.
          </p>
          <p style={{ color: 'var(--text-muted)', fontSize: '12px', marginBottom: '20px' }}>
            Strategy: +25% surge above 75% occupancy · -20% discount below 30% occupancy
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '16px' }}>
            {Object.entries(pricing.zones || {}).map(([zone, data]) => (
              <div key={zone} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: '16px', padding: '20px', borderLeft: `4px solid ${ZONE_COLORS[zone] || '#3b82f6'}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '18px' }}>Zone {zone}</span>
                  <span style={{ background: data.factor > 1 ? '#fef3c7' : data.factor < 1 ? '#d1fae5' : 'rgba(255,255,255,0.06)', color: data.factor > 1 ? '#92400e' : data.factor < 1 ? '#065f46' : 'var(--text-muted)', padding: '3px 10px', borderRadius: '20px', fontSize: '12px', fontWeight: 600 }}>
                    {data.reason}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '20px' }}>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Base Price</div>
                    <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)' }}>${data.base_price}/hr</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Suggested</div>
                    <div style={{ fontSize: '20px', fontWeight: 700, color: data.factor > 1 ? '#f59e0b' : data.factor < 1 ? 'var(--green)' : 'var(--text-primary)' }}>${data.suggested_price}/hr</div>
                  </div>
                </div>
                <div style={{ marginTop: '8px', fontSize: '12px', color: 'var(--text-muted)' }}>
                  {data.factor > 1 ? `▲ ${((data.factor - 1) * 100).toFixed(0)}% surge` : data.factor < 1 ? `▼ ${((1 - data.factor) * 100).toFixed(0)}% discount` : 'No change'}
                </div>
              </div>
            ))}
          </div>
          <p style={{ marginTop: '16px', fontSize: '12px', color: 'var(--text-muted)' }}>
            Generated at {new Date(pricing.generated_at).toLocaleTimeString()}. Apply changes in Settings → Zone Pricing.
          </p>
        </div>
      )}

      {/* PEAK HOURS TAB */}
      {tab === 'peaks' && (
        <div className="glass" style={{ padding: '24px', borderRadius: '16px' }}>
          <h3 style={{ color: 'var(--text-primary)', marginBottom: '16px' }}>Historical Peak Hours</h3>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--panel-border)' }}>
                  {['Rank', 'Day', 'Hour', 'Avg Occupancy', 'Samples', 'Demand'].map(h => (
                    <th key={h} style={{ padding: '10px 16px', textAlign: 'left', color: 'var(--text-muted)', fontWeight: 600 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {peakHours.length === 0 ? (
                  <tr><td colSpan={6} style={{ padding: '20px', color: 'var(--text-muted)', textAlign: 'center' }}>No historical data yet — occupancy data builds over time.</td></tr>
                ) : peakHours.map((p, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                    <td style={{ padding: '10px 16px', color: 'var(--text-muted)' }}>#{i + 1}</td>
                    <td style={{ padding: '10px 16px', color: 'var(--text-primary)', fontWeight: 600 }}>{p.weekday_name}</td>
                    <td style={{ padding: '10px 16px', color: 'var(--text-primary)' }}>{String(p.hour).padStart(2, '0')}:00</td>
                    <td style={{ padding: '10px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{ flex: 1, background: 'rgba(255,255,255,0.08)', borderRadius: '4px', height: '6px', overflow: 'hidden' }}>
                          <div style={{ width: `${p.avg_occupancy}%`, background: p.avg_occupancy > 75 ? 'var(--red)' : '#f59e0b', height: '100%' }} />
                        </div>
                        <span style={{ color: p.avg_occupancy > 75 ? 'var(--red)' : 'var(--text-primary)', fontWeight: 700, minWidth: '40px' }}>{p.avg_occupancy}%</span>
                      </div>
                    </td>
                    <td style={{ padding: '10px 16px', color: 'var(--text-muted)' }}>{p.sample_count}</td>
                    <td style={{ padding: '10px 16px' }}>
                      <span style={{ padding: '3px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600, background: p.avg_occupancy > 75 ? 'rgba(239,68,68,0.15)' : p.avg_occupancy > 50 ? 'rgba(245,158,11,0.15)' : 'rgba(16,185,129,0.15)', color: p.avg_occupancy > 75 ? 'var(--red)' : p.avg_occupancy > 50 ? '#f59e0b' : 'var(--green)' }}>
                        {p.avg_occupancy > 75 ? 'High' : p.avg_occupancy > 50 ? 'Medium' : 'Low'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CARBON TAB */}
      {tab === 'carbon' && carbon && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px' }}>
          {[
            { label: 'Parking Sessions', value: carbon.total_parking_sessions.toLocaleString(), unit: 'sessions tracked', color: '#3b82f6', icon: '🅿️' },
            { label: 'Avg Circling Saved', value: `${carbon.avg_circling_saved_minutes} min`, unit: 'per vehicle', color: '#10b981', icon: '⏱' },
            { label: 'Distance Saved', value: `${carbon.total_km_saved.toLocaleString()} km`, unit: 'total reduction', color: '#f59e0b', icon: '🛣️' },
            { label: 'CO₂ Saved', value: `${carbon.total_kg_co2_saved.toLocaleString()} kg`, unit: 'emissions avoided', color: '#10b981', icon: '🌿' },
            { label: 'Tree Equivalent', value: `${carbon.equivalent_trees_per_year.toLocaleString()}`, unit: 'trees/year absorption', color: '#84cc16', icon: '🌳' },
          ].map(({ label, value, unit, color, icon }) => (
            <div key={label} className="glass" style={{ padding: '24px', borderRadius: '16px', borderLeft: `4px solid ${color}` }}>
              <div style={{ fontSize: '28px', marginBottom: '8px' }}>{icon}</div>
              <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '4px' }}>{label}</div>
              <div style={{ fontSize: '28px', fontWeight: 800, color, marginBottom: '4px' }}>{value}</div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{unit}</div>
            </div>
          ))}
          <div className="glass" style={{ padding: '20px', borderRadius: '16px', gridColumn: '1 / -1' }}>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              Methodology: {carbon.methodology}
            </div>
          </div>
        </div>
      )}

      {/* COST ROI TAB */}
      {tab === 'cost' && (
        <div className="glass" style={{ padding: '24px', borderRadius: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '20px', flexWrap: 'wrap' }}>
            <h3 style={{ color: 'var(--text-primary)', margin: 0 }}>Cost vs Traditional System</h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <label style={{ color: 'var(--text-muted)', fontSize: '13px' }}>Parking slots:</label>
              <input type="number" min={1} max={500} value={slots} onChange={e => setSlots(Number(e.target.value))}
                style={{ width: '80px', padding: '6px 10px', borderRadius: '8px', border: '1px solid var(--panel-border)', background: 'rgba(255,255,255,0.06)', color: 'var(--text-primary)', fontSize: '14px' }} />
            </div>
          </div>
          {costAnalysis && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
                <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: '12px', padding: '20px' }}>
                  <div style={{ fontWeight: 700, color: 'var(--red)', marginBottom: '12px', fontSize: '15px' }}>Traditional Parking</div>
                  {Object.entries(costAnalysis.traditional).filter(([k]) => k !== 'total_year_1').map(([k, v]) => (
                    <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,0.05)', fontSize: '13px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>{k.replace(/_/g, ' ')}</span>
                      <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>${Number(v).toLocaleString()}</span>
                    </div>
                  ))}
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '12px', fontWeight: 700, fontSize: '15px' }}>
                    <span style={{ color: 'var(--text-primary)' }}>Year 1 Total</span>
                    <span style={{ color: 'var(--red)' }}>${Number(costAnalysis.traditional.total_year_1).toLocaleString()}</span>
                  </div>
                </div>

                <div style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: '12px', padding: '20px' }}>
                  <div style={{ fontWeight: 700, color: 'var(--green)', marginBottom: '12px', fontSize: '15px' }}>SmartParking System</div>
                  {Object.entries(costAnalysis.smart_parking).filter(([k]) => k !== 'total_year_1').map(([k, v]) => (
                    <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,0.05)', fontSize: '13px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>{k.replace(/_/g, ' ')}</span>
                      <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>${Number(v).toLocaleString()}</span>
                    </div>
                  ))}
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '12px', fontWeight: 700, fontSize: '15px' }}>
                    <span style={{ color: 'var(--text-primary)' }}>Year 1 Total</span>
                    <span style={{ color: 'var(--green)' }}>${Number(costAnalysis.smart_parking.total_year_1).toLocaleString()}</span>
                  </div>
                </div>
              </div>

              <div style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.2)', borderRadius: '12px', padding: '20px', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '16px' }}>
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Annual Savings</div>
                  <div style={{ fontSize: '28px', fontWeight: 800, color: costAnalysis.annual_savings_usd > 0 ? 'var(--green)' : 'var(--red)' }}>
                    ${Math.abs(costAnalysis.annual_savings_usd).toLocaleString()}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>ROI Payback</div>
                  <div style={{ fontSize: '28px', fontWeight: 800, color: 'var(--blue)' }}>{costAnalysis.roi_payback_years}</div>
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Revenue Upside</div>
                  <div style={{ fontSize: '13px', color: 'var(--text-primary)' }}>{costAnalysis.additional_revenue_potential}</div>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
