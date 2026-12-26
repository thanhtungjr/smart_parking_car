import React, { useEffect, useState, useCallback } from 'react';
import { apiUrl } from '../../lib/api';

function MetricBadge({ label, value, color = '#3b82f6' }) {
  return (
    <div style={{ textAlign: 'center', padding: '14px 10px' }}>
      <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '4px' }}>{label}</div>
      <div style={{ fontSize: '22px', fontWeight: 800, color }}>{value}</div>
    </div>
  );
}

function TrainingChart({ epochs }) {
  if (!epochs || epochs.length === 0) return <div style={{ color: 'var(--text-muted)', padding: '20px' }}>No training history.</div>;

  const maxLoss = Math.max(...epochs.map(e => Math.max(e.box_loss, e.cls_loss)), 0.01);
  const w = 600, h = 160, padL = 45, padB = 30, padT = 10, padR = 10;
  const chartW = w - padL - padR;
  const chartH = h - padB - padT;
  const n = epochs.length;

  const xScale = i => padL + (i / Math.max(1, n - 1)) * chartW;
  const yScaleLoss = v => padT + chartH - (v / maxLoss) * chartH;
  const yScaleMap = v => padT + chartH - (v / 1.0) * chartH;

  const polyline = (arr, scale) =>
    arr.map((e, i) => `${xScale(i)},${scale(e)}`).join(' ');

  const yTicks = [0, 0.25, 0.5, 0.75, 1.0];

  return (
    <div style={{ overflowX: 'auto' }}>
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', maxWidth: w, background: 'rgba(255,255,255,0.02)', borderRadius: '10px' }}>
        {/* Grid */}
        {yTicks.map(t => (
          <g key={t}>
            <line x1={padL} y1={yScaleMap(t)} x2={w - padR} y2={yScaleMap(t)} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
            <text x={padL - 4} y={yScaleMap(t) + 4} textAnchor="end" fontSize="9" fill="rgba(255,255,255,0.3)">{(t * 100).toFixed(0)}</text>
          </g>
        ))}
        {/* X axis labels */}
        {epochs.filter((_, i) => i % Math.max(1, Math.floor(n / 6)) === 0).map((e, idx, arr) => {
          const i = epochs.indexOf(e);
          return <text key={i} x={xScale(i)} y={h - 6} textAnchor="middle" fontSize="9" fill="rgba(255,255,255,0.3)">{e.epoch}</text>;
        })}
        {/* Lines */}
        <polyline points={polyline(epochs, e => yScaleMap(e.mAP50))} fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points={polyline(epochs, e => yScaleMap(e.mAP50_95))} fill="none" stroke="#8b5cf6" strokeWidth="1.5" strokeDasharray="4,2" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points={polyline(epochs, e => yScaleMap(e.recall))} fill="none" stroke="#10b981" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        {/* Legend */}
        {[
          { color: '#3b82f6', label: 'mAP50' },
          { color: '#8b5cf6', label: 'mAP50-95', dash: true },
          { color: '#10b981', label: 'Recall' },
        ].map(({ color, label, dash }, i) => (
          <g key={label} transform={`translate(${padL + i * 90}, ${padT})`}>
            <line x1="0" y1="5" x2="16" y2="5" stroke={color} strokeWidth="2" strokeDasharray={dash ? '4,2' : 'none'} />
            <text x="20" y="9" fontSize="9" fill="rgba(255,255,255,0.5)">{label}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export default function ModelsPage() {
  const [info, setInfo] = useState(null);
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [infoRes, histRes] = await Promise.all([
        fetch(apiUrl('/models/info')),
        fetch(apiUrl('/models/training-history')),
      ]);
      if (infoRes.ok) setInfo(await infoRes.json());
      if (histRes.ok) setHistory(await histRes.json());
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div style={{ padding: '24px', maxWidth: '1100px', margin: '0 auto' }}>
      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ color: 'var(--text-primary)', margin: 0 }}>Trained Models</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '14px', margin: '4px 0 0' }}>
          Detection pipeline: Vehicle Detector → Plate Localiser → EasyOCR
        </p>
      </div>

      {loading && <div style={{ color: 'var(--text-muted)' }}>Loading…</div>}

      {info && (
        <>
          {/* Pipeline diagram */}
          <div className="glass" style={{ borderRadius: '16px', padding: '20px', marginBottom: '20px' }}>
            <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '10px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Inference Pipeline</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {['Camera Frame', '→', 'YOLOv8n Vehicle Detector', '→', 'Plate Region Crop', '→', 'YOLOv8n Plate Localiser', '→', 'EasyOCR Text Reader', '→', 'Plate String'].map((step, i) => (
                <div key={i} style={step === '→' ? { color: 'var(--text-muted)', fontSize: '20px' } : {
                  background: 'rgba(59,130,246,0.1)',
                  border: '1px solid rgba(59,130,246,0.2)',
                  borderRadius: '8px',
                  padding: '6px 12px',
                  fontSize: '13px',
                  color: 'var(--text-primary)',
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                }}>{step}</div>
              ))}
            </div>
          </div>

          {/* Model cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px', marginBottom: '24px' }}>
            {[
              { key: 'vehicle_detector', label: 'Vehicle Detector', icon: '🚗' },
              { key: 'plate_detector',   label: 'Plate Localiser',  icon: '🔍' },
            ].map(({ key, label, icon }) => {
              const m = info[key];
              if (!m) return null;
              return (
                <div key={key} className="glass" style={{ borderRadius: '16px', padding: '20px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
                    <div style={{ fontSize: '28px' }}>{icon}</div>
                    <div>
                      <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '16px' }}>{label}</div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{m.architecture}</div>
                    </div>
                    <div style={{ marginLeft: 'auto' }}>
                      <span style={{ padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 700, background: m.available ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)', color: m.available ? 'var(--green)' : 'var(--red)' }}>
                        {m.available ? '● Loaded' : '○ Missing'}
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '14px' }}>
                    {[
                      { label: 'Size',    value: m.size_mb ? `${m.size_mb} MB` : '—' },
                      { label: 'Epochs',  value: m.training_epochs },
                      { label: 'Classes', value: (m.classes || []).join(', ') },
                      { label: 'Dataset', value: m.dataset },
                    ].map(({ label, value }) => (
                      <div key={label} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: '8px', padding: '10px 12px' }}>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{label}</div>
                        <div style={{ fontSize: '13px', color: 'var(--text-primary)', fontWeight: 600, wordBreak: 'break-word' }}>{String(value)}</div>
                      </div>
                    ))}
                  </div>

                  {m.metrics && Object.keys(m.metrics).length > 0 && (
                    <div style={{ background: 'rgba(16,185,129,0.06)', border: '1px solid rgba(16,185,129,0.15)', borderRadius: '10px', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)' }}>
                      <MetricBadge label="mAP50" value={`${(m.metrics.mAP50 * 100).toFixed(1)}%`} color="var(--green)" />
                      <MetricBadge label="mAP50-95" value={`${(m.metrics.mAP50_95 * 100).toFixed(1)}%`} color="#8b5cf6" />
                      <MetricBadge label="Precision" value={`${(m.metrics.precision * 100).toFixed(1)}%`} color="#f59e0b" />
                      <MetricBadge label="Recall" value={`${(m.metrics.recall * 100).toFixed(1)}%`} color="#3b82f6" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Training history chart */}
          {history?.available && history.epochs?.length > 0 && (
            <div className="glass" style={{ borderRadius: '16px', padding: '24px' }}>
              <h3 style={{ color: 'var(--text-primary)', marginBottom: '4px' }}>Plate Detector — Training History</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginBottom: '16px' }}>
                Trained on 800 synthetic parking-lot images (procedurally generated with varied lighting, shadows, and plate formats)
              </p>
              <TrainingChart epochs={history.epochs} />
              <div style={{ marginTop: '16px', overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--panel-border)' }}>
                      {['Epoch', 'Box Loss', 'Cls Loss', 'mAP50', 'mAP50-95', 'Precision', 'Recall'].map(h => (
                        <th key={h} style={{ padding: '8px 12px', textAlign: 'left', color: 'var(--text-muted)', fontWeight: 600 }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {history.epochs.map(e => (
                      <tr key={e.epoch} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        <td style={{ padding: '8px 12px', color: 'var(--blue)', fontWeight: 700 }}>{e.epoch}</td>
                        <td style={{ padding: '8px 12px', color: 'var(--text-primary)', fontFamily: 'monospace' }}>{e.box_loss.toFixed(4)}</td>
                        <td style={{ padding: '8px 12px', color: 'var(--text-primary)', fontFamily: 'monospace' }}>{e.cls_loss.toFixed(4)}</td>
                        <td style={{ padding: '8px 12px', color: 'var(--green)', fontWeight: 700 }}>{(e.mAP50 * 100).toFixed(1)}%</td>
                        <td style={{ padding: '8px 12px', color: '#8b5cf6' }}>{(e.mAP50_95 * 100).toFixed(1)}%</td>
                        <td style={{ padding: '8px 12px', color: '#f59e0b' }}>{(e.precision * 100).toFixed(1)}%</td>
                        <td style={{ padding: '8px 12px', color: '#3b82f6' }}>{(e.recall * 100).toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
