import React, { useEffect, useState, useCallback } from 'react';
import { apiUrl } from '../../lib/api';

function HorizontalBarChart({ data, maxValue, color = 'var(--blue)', label = 'FPS' }) {
  const barHeight = 28;
  const labelWidth = 140;
  const valueWidth = 56;
  const barAreaWidth = 420;
  const rowGap = 10;
  const padTop = 8;
  const padBottom = 8;
  const totalWidth = labelWidth + barAreaWidth + valueWidth;
  const totalHeight = padTop + data.length * (barHeight + rowGap) - rowGap + padBottom;

  return (
    <div style={{ overflowX: 'auto' }}>
      <svg
        viewBox={`0 0 ${totalWidth} ${totalHeight}`}
        style={{ width: '100%', maxWidth: totalWidth, display: 'block' }}
      >
        {data.map((item, i) => {
          const y = padTop + i * (barHeight + rowGap);
          const barW = maxValue > 0 ? (item.value / maxValue) * barAreaWidth : 0;
          return (
            <g key={item.model}>
              {/* Model label */}
              <text
                x={labelWidth - 8}
                y={y + barHeight / 2 + 4}
                textAnchor="end"
                fontSize="12"
                fill="rgba(255,255,255,0.7)"
              >
                {item.model.length > 18 ? item.model.slice(0, 17) + '…' : item.model}
              </text>
              {/* Background track */}
              <rect
                x={labelWidth}
                y={y}
                width={barAreaWidth}
                height={barHeight}
                rx="6"
                fill="rgba(255,255,255,0.05)"
              />
              {/* Value bar */}
              {barW > 0 && (
                <rect
                  x={labelWidth}
                  y={y}
                  width={barW}
                  height={barHeight}
                  rx="6"
                  fill={item.error ? 'rgba(239,68,68,0.4)' : color}
                  opacity="0.85"
                />
              )}
              {/* Value label */}
              <text
                x={labelWidth + barAreaWidth + 8}
                y={y + barHeight / 2 + 4}
                textAnchor="start"
                fontSize="12"
                fontWeight="700"
                fill={item.error ? 'var(--red)' : 'rgba(255,255,255,0.8)'}
              >
                {item.error ? 'ERR' : `${item.value.toFixed(1)}`}
              </text>
            </g>
          );
        })}
        {/* Axis label */}
        <text
          x={labelWidth + barAreaWidth / 2}
          y={totalHeight}
          textAnchor="middle"
          fontSize="10"
          fill="rgba(255,255,255,0.3)"
        >
          {label}
        </text>
      </svg>
    </div>
  );
}

function ResultsTable({ results }) {
  const cols = ['Model', 'Avg Latency (ms)', 'p95 Latency (ms)', 'FPS', 'Device', 'Custom Weights'];

  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
        <thead>
          <tr style={{ borderBottom: '1px solid var(--panel-border)' }}>
            {cols.map(c => (
              <th
                key={c}
                style={{
                  padding: '10px 14px',
                  textAlign: 'left',
                  color: 'var(--text-muted)',
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                }}
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {results.map((r, i) => (
            <tr
              key={r.model || i}
              style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}
            >
              <td style={{ padding: '10px 14px', color: 'var(--text-primary)', fontWeight: 700 }}>
                {r.model}
              </td>
              <td style={{ padding: '10px 14px', fontFamily: 'monospace', color: r.error ? 'var(--red)' : 'var(--text-primary)' }}>
                {r.error ? '—' : r.avg_latency_ms != null ? r.avg_latency_ms.toFixed(1) : '—'}
              </td>
              <td style={{ padding: '10px 14px', fontFamily: 'monospace', color: r.error ? 'var(--red)' : 'var(--text-primary)' }}>
                {r.error ? '—' : r.p95_latency_ms != null ? r.p95_latency_ms.toFixed(1) : '—'}
              </td>
              <td style={{ padding: '10px 14px', fontWeight: 700, color: r.error ? 'var(--red)' : 'var(--green)' }}>
                {r.error ? <span title={r.error} style={{ cursor: 'help' }}>Error ⚠</span> : r.fps != null ? r.fps.toFixed(1) : '—'}
              </td>
              <td style={{ padding: '10px 14px', color: 'var(--text-muted)' }}>
                {r.device || '—'}
              </td>
              <td style={{ padding: '10px 14px' }}>
                {r.custom_weights != null ? (
                  <span style={{
                    padding: '3px 8px',
                    borderRadius: '12px',
                    fontSize: '11px',
                    fontWeight: 700,
                    background: r.custom_weights ? 'rgba(16,185,129,0.15)' : 'rgba(255,255,255,0.06)',
                    color: r.custom_weights ? 'var(--green)' : 'var(--text-muted)',
                  }}>
                    {r.custom_weights ? '✓ Yes' : 'No'}
                  </span>
                ) : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function BenchmarkPage() {
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [ranAt, setRanAt] = useState(null);

  const run = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(apiUrl('/models/benchmark'));
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.detail || `Server returned ${res.status}`);
      } else {
        const data = await res.json();
        // Normalise: backend may return array or object with a `results` key
        setResults(Array.isArray(data) ? data : data.results || [data]);
        setRanAt(new Date());
      }
    } catch (e) {
      setError(String(e));
    }
    setLoading(false);
  }, []);

  useEffect(() => { run(); }, [run]);

  const chartData = results
    ? results.map(r => ({ model: r.model, value: r.fps || 0, error: r.error || null }))
    : [];
  const maxFps = chartData.length > 0 ? Math.max(...chartData.map(d => d.value), 1) : 1;

  return (
    <div style={{ padding: '24px', maxWidth: '1100px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ color: 'var(--text-primary)', margin: 0 }}>Model Benchmark</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '14px', margin: '4px 0 0' }}>
            Latency and throughput comparison across detection models
          </p>
        </div>
        <button
          onClick={run}
          disabled={loading}
          style={{
            padding: '10px 22px',
            borderRadius: '10px',
            background: loading ? 'rgba(59,130,246,0.4)' : 'var(--blue)',
            color: '#fff',
            border: 'none',
            cursor: loading ? 'not-allowed' : 'pointer',
            fontWeight: 700,
            fontSize: '14px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          {loading ? (
            <>
              <span style={{ display: 'inline-block', width: '14px', height: '14px', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
              Running…
            </>
          ) : 'Run Benchmark'}
        </button>
      </div>

      {/* CPU note */}
      <div className="glass" style={{ borderRadius: '12px', padding: '14px 18px', marginBottom: '24px', display: 'flex', alignItems: 'flex-start', gap: '10px', borderLeft: '3px solid var(--blue)' }}>
        <span style={{ fontSize: '18px', flexShrink: 0 }}>ℹ</span>
        <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '13px', lineHeight: 1.6 }}>
          Benchmarks run on <strong style={{ color: 'var(--text-primary)' }}>CPU</strong>. Latency will improve significantly with a GPU and TensorRT-optimised weights (typically 5–10× faster). The benchmark warms up the model with a few dummy frames before measuring, so initial request times are not counted.
        </p>
      </div>

      {/* Error */}
      {error && (
        <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: 'var(--red)', padding: '14px 18px', borderRadius: '10px', marginBottom: '20px', fontSize: '13px' }}>
          {error}
        </div>
      )}

      {/* Loading skeleton */}
      {loading && !results && (
        <div className="glass" style={{ borderRadius: '16px', padding: '60px', textAlign: 'center' }}>
          <div style={{ color: 'var(--text-muted)', fontSize: '15px' }}>Running benchmark — this may take 10–30 seconds…</div>
        </div>
      )}

      {/* Results */}
      {results && (
        <>
          {ranAt && (
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '16px' }}>
              Last run: {ranAt.toLocaleTimeString()}
            </div>
          )}

          {/* Table */}
          <div className="glass" style={{ borderRadius: '16px', overflow: 'hidden', marginBottom: '24px' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--panel-border)' }}>
              <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '15px' }}>Results Table</span>
            </div>
            <ResultsTable results={results} />
          </div>

          {/* Bar chart */}
          <div className="glass" style={{ borderRadius: '16px', padding: '20px' }}>
            <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '15px', marginBottom: '4px' }}>
              FPS Comparison
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '16px' }}>
              Higher is better
            </div>
            {chartData.length > 0 ? (
              <HorizontalBarChart
                data={chartData}
                maxValue={maxFps * 1.05}
                color="var(--blue)"
                label="Frames per Second (FPS)"
              />
            ) : (
              <div style={{ color: 'var(--text-muted)', padding: '20px 0' }}>No chart data available.</div>
            )}
          </div>
        </>
      )}

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
