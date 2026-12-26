import React, { useEffect, useState, useCallback } from 'react';
import { apiUrl } from '../../lib/api';
import { authFetch } from '../../lib/auth';

const EMPTY_FORM = { code: '', name: '', address: '', total_slots: 50, is_active: true };

export default function MultiLotPage({ token }) {
  const [lots, setLots] = useState([]);
  const [lotStats, setLotStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editLot, setEditLot] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadLots = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(apiUrl('/lots'));
      if (res.ok) {
        const data = await res.json();
        setLots(data.lots || []);
        // Load stats for each lot
        const statsMap = {};
        await Promise.all((data.lots || []).map(async lot => {
          try {
            const sr = await fetch(apiUrl(`/lots/${lot.id}/stats`));
            if (sr.ok) statsMap[lot.id] = await sr.json();
          } catch {}
        }));
        setLotStats(statsMap);
      }
    } catch (e) { console.error(e); }
    setLoading(false);
  }, []);

  useEffect(() => { loadLots(); }, [loadLots]);

  const openCreate = () => { setEditLot(null); setForm(EMPTY_FORM); setError(''); setShowForm(true); };
  const openEdit = (lot) => { setEditLot(lot); setForm({ code: lot.code, name: lot.name, address: lot.address || '', total_slots: lot.total_slots, is_active: lot.is_active }); setError(''); setShowForm(true); };

  const handleSave = async () => {
    setSaving(true); setError('');
    try {
      const url = editLot ? apiUrl(`/lots/${editLot.id}`) : apiUrl('/lots');
      const method = editLot ? 'PUT' : 'POST';
      const res = await authFetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) }, token);
      const data = await res.json();
      if (!res.ok) { setError(data.detail || 'Failed to save'); setSaving(false); return; }
      setShowForm(false);
      loadLots();
    } catch (e) { setError(String(e)); }
    setSaving(false);
  };

  const handleDeactivate = async (lot) => {
    if (!window.confirm(`Deactivate "${lot.name}"?`)) return;
    try {
      await authFetch(apiUrl(`/lots/${lot.id}`), { method: 'DELETE' }, token);
      loadLots();
    } catch {}
  };

  return (
    <div style={{ padding: '24px', maxWidth: '1100px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ color: 'var(--text-primary)', margin: 0 }}>Multi-Lot Management</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '14px', margin: '4px 0 0' }}>Manage multiple parking locations from one admin panel</p>
        </div>
        <button onClick={openCreate} style={{ padding: '10px 22px', borderRadius: '10px', background: 'var(--blue)', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '14px' }}>
          + Add Lot
        </button>
      </div>

      {loading ? (
        <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '60px' }}>Loading lots…</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px' }}>
          {lots.map(lot => {
            const s = lotStats[lot.id];
            const occ = s ? Math.round((s.active_reservations / Math.max(1, s.total_slots)) * 100) : 0;
            return (
              <div key={lot.id} className="glass" style={{ borderRadius: '16px', padding: '20px', opacity: lot.is_active ? 1 : 0.5, position: 'relative' }}>
                {!lot.is_active && (
                  <div style={{ position: 'absolute', top: '12px', right: '12px', background: 'rgba(239,68,68,0.2)', color: 'var(--red)', padding: '3px 8px', borderRadius: '20px', fontSize: '11px', fontWeight: 700 }}>INACTIVE</div>
                )}
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', marginBottom: '16px' }}>
                  <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'rgba(59,130,246,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', flexShrink: 0 }}>🅿️</div>
                  <div>
                    <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '16px' }}>{lot.name}</div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '12px' }}>{lot.code} · {lot.address || 'No address'}</div>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', marginBottom: '16px' }}>
                  {[
                    { label: 'Total Slots', value: lot.total_slots },
                    { label: 'Active Res.', value: s?.active_reservations ?? '—' },
                    { label: 'Revenue', value: s ? `$${s.total_revenue_usd.toLocaleString()}` : '—' },
                  ].map(({ label, value }) => (
                    <div key={label} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: '10px', padding: '10px', textAlign: 'center' }}>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{label}</div>
                      <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '15px' }}>{value}</div>
                    </div>
                  ))}
                </div>

                {s && (
                  <div style={{ marginBottom: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                      <span>Occupancy</span><span style={{ fontWeight: 700, color: occ > 75 ? 'var(--red)' : occ > 50 ? '#f59e0b' : 'var(--green)' }}>{occ}%</span>
                    </div>
                    <div style={{ background: 'rgba(255,255,255,0.08)', borderRadius: '4px', height: '6px', overflow: 'hidden' }}>
                      <div style={{ width: `${occ}%`, background: occ > 75 ? 'var(--red)' : occ > 50 ? '#f59e0b' : 'var(--green)', height: '100%', transition: 'width 0.3s' }} />
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button onClick={() => openEdit(lot)} style={{ flex: 1, padding: '8px', borderRadius: '8px', border: '1px solid var(--panel-border)', background: 'transparent', color: 'var(--text-primary)', cursor: 'pointer', fontSize: '13px', fontWeight: 600 }}>Edit</button>
                  {lot.is_active && (
                    <button onClick={() => handleDeactivate(lot)} style={{ flex: 1, padding: '8px', borderRadius: '8px', border: '1px solid rgba(239,68,68,0.3)', background: 'rgba(239,68,68,0.08)', color: 'var(--red)', cursor: 'pointer', fontSize: '13px', fontWeight: 600 }}>Deactivate</button>
                  )}
                </div>
              </div>
            );
          })}
          {lots.length === 0 && (
            <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '60px', color: 'var(--text-muted)' }}>
              No parking lots configured. Click "+ Add Lot" to create the first one.
            </div>
          )}
        </div>
      )}

      {/* Form Modal */}
      {showForm && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '20px' }}>
          <div className="glass" style={{ borderRadius: '20px', padding: '28px', width: '100%', maxWidth: '480px' }}>
            <h3 style={{ color: 'var(--text-primary)', marginBottom: '20px' }}>{editLot ? 'Edit Lot' : 'Add Parking Lot'}</h3>
            {error && <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: 'var(--red)', padding: '10px 14px', borderRadius: '8px', marginBottom: '16px', fontSize: '13px' }}>{error}</div>}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {[
                { key: 'code', label: 'Lot Code', placeholder: 'e.g. LOT-A', disabled: !!editLot },
                { key: 'name', label: 'Name', placeholder: 'e.g. Main Parking Lot' },
                { key: 'address', label: 'Address', placeholder: '123 Main St' },
                { key: 'total_slots', label: 'Total Slots', type: 'number' },
              ].map(({ key, label, placeholder, type = 'text', disabled = false }) => (
                <div key={key}>
                  <label style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>{label}</label>
                  <input type={type} disabled={disabled} value={form[key]} onChange={e => setForm(f => ({ ...f, [key]: type === 'number' ? Number(e.target.value) : e.target.value }))}
                    placeholder={placeholder}
                    style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--panel-border)', background: 'rgba(255,255,255,0.06)', color: 'var(--text-primary)', fontSize: '14px', boxSizing: 'border-box', opacity: disabled ? 0.5 : 1 }} />
                </div>
              ))}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <input type="checkbox" id="is_active" checked={form.is_active} onChange={e => setForm(f => ({ ...f, is_active: e.target.checked }))} />
                <label htmlFor="is_active" style={{ fontSize: '14px', color: 'var(--text-primary)' }}>Active</label>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '10px', marginTop: '24px' }}>
              <button onClick={() => setShowForm(false)} style={{ flex: 1, padding: '10px', borderRadius: '10px', border: '1px solid var(--panel-border)', background: 'transparent', color: 'var(--text-primary)', cursor: 'pointer', fontSize: '14px', fontWeight: 600 }}>Cancel</button>
              <button onClick={handleSave} disabled={saving} style={{ flex: 1, padding: '10px', borderRadius: '10px', background: 'var(--blue)', color: '#fff', border: 'none', cursor: saving ? 'not-allowed' : 'pointer', fontSize: '14px', fontWeight: 600, opacity: saving ? 0.7 : 1 }}>
                {saving ? 'Saving…' : editLot ? 'Update' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
