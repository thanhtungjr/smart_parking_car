import React, { useEffect, useState, useCallback } from 'react';
import { apiUrl } from '../../lib/api';
import { authFetch } from '../../lib/auth';

export default function BlockchainPage({ token }) {
  const [records, setRecords] = useState([]);
  const [total, setTotal] = useState(0);
  const [verifyResult, setVerifyResult] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 20;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch(apiUrl(`/blockchain/records?limit=${PAGE_SIZE}&offset=${page * PAGE_SIZE}`), {}, token);
      if (res.ok) {
        const data = await res.json();
        setRecords(data.records || []);
        setTotal(data.total || 0);
      }
    } catch {}
    setLoading(false);
  }, [token, page]);

  useEffect(() => { load(); }, [load]);

  const verify = async () => {
    setVerifying(true);
    try {
      const res = await authFetch(apiUrl('/blockchain/verify'), {}, token);
      if (res.ok) setVerifyResult(await res.json());
    } catch {}
    setVerifying(false);
  };

  return (
    <div style={{ padding: '24px', maxWidth: '1100px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ color: 'var(--text-primary)', margin: 0 }}>Blockchain Payment Audit Trail</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '14px', margin: '4px 0 0' }}>
            SHA-256 hash chain — every payment record is cryptographically linked to the previous one
          </p>
        </div>
        <button onClick={verify} disabled={verifying} style={{ padding: '10px 22px', borderRadius: '10px', background: verifying ? 'rgba(255,255,255,0.05)' : 'var(--blue)', color: verifying ? 'var(--text-muted)' : '#fff', border: 'none', cursor: verifying ? 'not-allowed' : 'pointer', fontWeight: 700, fontSize: '14px' }}>
          {verifying ? 'Verifying…' : '🔐 Verify Chain'}
        </button>
      </div>

      {verifyResult && (
        <div style={{ marginBottom: '20px', padding: '16px 20px', borderRadius: '12px', background: verifyResult.valid ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)', border: `1px solid ${verifyResult.valid ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '20px' }}>{verifyResult.valid ? '✅' : '❌'}</span>
            <div>
              <div style={{ fontWeight: 700, color: verifyResult.valid ? 'var(--green)' : 'var(--red)', fontSize: '15px' }}>{verifyResult.message}</div>
              <div style={{ color: 'var(--text-muted)', fontSize: '13px' }}>Chain length: {verifyResult.length} blocks{verifyResult.broken_at !== null ? ` · Broken at block #${verifyResult.broken_at}` : ''}</div>
            </div>
          </div>
        </div>
      )}

      <div className="glass" style={{ borderRadius: '16px', padding: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Records <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>({total} total)</span></div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Each block's hash incorporates the previous block, making tampering detectable</div>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>Loading…</div>
        ) : records.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
            No blockchain records yet. Payment records are anchored here as transactions complete.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--panel-border)' }}>
                  {['Block', 'Payment ID', 'Amount', 'Timestamp', 'Block Hash', 'Prev Hash'].map(h => (
                    <th key={h} style={{ padding: '10px 14px', textAlign: 'left', color: 'var(--text-muted)', fontWeight: 600, whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {records.map((r, i) => (
                  <tr key={r.block_index} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)' }}>
                    <td style={{ padding: '10px 14px', fontWeight: 700, color: 'var(--blue)' }}>#{r.block_index}</td>
                    <td style={{ padding: '10px 14px', color: 'var(--text-primary)' }}>{r.payment_id ?? '—'}</td>
                    <td style={{ padding: '10px 14px', color: 'var(--green)', fontWeight: 600 }}>${r.amount.toFixed(2)}</td>
                    <td style={{ padding: '10px 14px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{r.timestamp ? new Date(r.timestamp).toLocaleString() : '—'}</td>
                    <td style={{ padding: '10px 14px', fontFamily: 'monospace', fontSize: '11px', color: 'var(--text-muted)' }} title={r.block_hash}>{r.block_hash.slice(0, 16)}…</td>
                    <td style={{ padding: '10px 14px', fontFamily: 'monospace', fontSize: '11px', color: 'var(--text-muted)' }} title={r.prev_hash}>{r.block_index === 0 ? 'Genesis' : r.prev_hash.slice(0, 16) + '…'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {total > PAGE_SIZE && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', marginTop: '20px' }}>
            <button disabled={page === 0} onClick={() => setPage(p => p - 1)} style={{ padding: '7px 18px', borderRadius: '8px', border: '1px solid var(--panel-border)', background: 'transparent', color: page === 0 ? 'var(--text-muted)' : 'var(--text-primary)', cursor: page === 0 ? 'not-allowed' : 'pointer', fontSize: '13px' }}>← Prev</button>
            <span style={{ padding: '7px 14px', color: 'var(--text-muted)', fontSize: '13px' }}>Page {page + 1} of {Math.ceil(total / PAGE_SIZE)}</span>
            <button disabled={(page + 1) * PAGE_SIZE >= total} onClick={() => setPage(p => p + 1)} style={{ padding: '7px 18px', borderRadius: '8px', border: '1px solid var(--panel-border)', background: 'transparent', color: (page + 1) * PAGE_SIZE >= total ? 'var(--text-muted)' : 'var(--text-primary)', cursor: (page + 1) * PAGE_SIZE >= total ? 'not-allowed' : 'pointer', fontSize: '13px' }}>Next →</button>
          </div>
        )}
      </div>
    </div>
  );
}
