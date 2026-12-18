import React, { useEffect, useState, useCallback } from 'react';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import Loading from '../../components/common/Loading';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';

const STATUSES = ['Planned', 'Confirmed', 'In Preparation', 'In Progress', 'Completed', 'Cancelled'];
const ISSUE_LABELS = { Lost: 'Missing / Lost', Damaged: 'Damaged', 'Maintenance Transfer': 'Needs Maintenance' };

export default function Events() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null);
  const [bom, setBom] = useState(null);
  const [bomIssues, setBomIssues] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [bomForm, setBomForm] = useState({ item_id: '', material_name: '', quantity_required: 1, unit: 'pcs' });
  const [reviewNotes, setReviewNotes] = useState('');
  const [bulkQty, setBulkQty] = useState(1);
  const [addingAll, setAddingAll] = useState(false);
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await api.get('/events'); setRows(r.data.data); }
    catch { push('Failed', 'error'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { load(); }, [load]);

  const loadBom = async (eventId) => {
    try {
      const [b, inv, iss] = await Promise.all([
        api.get(`/bom/events/${eventId}`),
        api.get('/inventory/items', { params: { limit: 100 } }),
        api.get(`/bom/events/${eventId}/issues`).catch(() => ({ data: { data: [] } })),
      ]);
      setBom(b.data.data); setInventory(inv.data.data); setBomIssues(iss.data.data || []);
    } catch { setBom(null); setBomIssues([]); }
  };

  const openDetail = async (id) => { const r = await api.get(`/events/${id}`); setDetail(r.data.data); loadBom(id); };
  const setStatus = async (id, status) => {
    try { await api.put(`/events/${id}`, { ...detail, status }); push('Updated'); openDetail(id); load(); }
    catch (e) { push(e.response?.data?.message || 'Failed', 'error'); }
  };

  const addBomItem = async (e) => {
    e.preventDefault();
    if (!detail) return;
    if (!bomForm.item_id && !bomForm.material_name.trim()) { push('Select an item or enter a material name', 'error'); return; }
    try {
      await api.post(`/bom/events/${detail.id}/items`, {
        item_id: bomForm.item_id || null,
        material_name: bomForm.material_name || undefined,
        quantity_required: Number(bomForm.quantity_required),
        unit: bomForm.unit || undefined,
      });
      push('Material added'); setBomForm({ item_id: '', material_name: '', quantity_required: 1, unit: 'pcs' }); loadBom(detail.id);
    } catch (err) { push(err.response?.data?.message || 'Failed', 'error'); }
  };

  const addAllBomItems = async () => {
    if (!detail) return;
    const qty = Number(bulkQty) || 1;
    if (!confirm(`Add ALL ${inventory.length} inventory items to this BoM at quantity ${qty} each? Items already listed will be skipped.`)) return;
    setAddingAll(true);
    try {
      const r = await api.post(`/bom/events/${detail.id}/items/bulk`, { all: true, quantity_required: qty });
      const { added, skipped } = r.data.data || {};
      push(added ? `${added} item(s) added${skipped ? `, ${skipped} already present (skipped)` : ''}` : 'All inventory items are already in this BoM');
      loadBom(detail.id);
    } catch (err) { push(err.response?.data?.message || 'Failed', 'error'); }
    finally { setAddingAll(false); }
  };

  const bomQuickStatus = async (item, status) => {
    try { await api.put(`/bom/items/${item.id}`, { status, quantity_prepared: item.quantity_required }); push('Updated'); if (detail) loadBom(detail.id); }
    catch (err) { push(err.response?.data?.message || 'Failed', 'error'); }
  };

  const bomRemove = async (item) => {
    try { await api.delete(`/bom/items/${item.id}`); push('Removed'); if (detail) loadBom(detail.id); }
    catch (err) { push(err.response?.data?.message || 'Failed', 'error'); }
  };

  const reviewBom = async (action) => {
    if (!detail) return;
    if (action === 'reject' && !reviewNotes.trim()) { push('Please give a reason for rejecting', 'error'); return; }
    try {
      await api.post(`/bom/events/${detail.id}/review`, { action, notes: reviewNotes || undefined });
      push(action === 'approve' ? 'BoM approved — inventory reserved' : 'BoM rejected');
      setReviewNotes(''); loadBom(detail.id);
    } catch (err) { push(err.response?.data?.message || 'Failed', 'error'); }
  };

  if (loading && !rows.length) return <Loading />;
  return (
    <div>
      <h2 className="serif" style={{ color: 'var(--burgundy)' }}>Events Management</h2>
      <div className="card table-wrap" style={{ marginTop: 16 }}>
        <table className="data-table">
          <thead><tr><th>Code</th><th>Event</th><th>Customer</th><th>Date</th><th>Venue</th><th>Staff</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id}>
                <td>{e.event_code}</td><td>{e.event_name}</td><td>{e.customer_name}</td><td>{e.event_date}</td>
                <td>{e.venue}</td><td>{e.staff_count}</td><td><StatusBadge status={e.status} /></td>
                <td><button className="btn btn-outline btn-sm" onClick={() => openDetail(e.id)}>Details</button></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan="8" style={{ textAlign: 'center' }}>No events</td></tr>}
          </tbody>
        </table>
      </div>

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.event_name} wide>
        {detail && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
              <StatusBadge status={detail.status} />
              <select className="form-control" style={{ maxWidth: 220 }} value={detail.status} onChange={(e) => setStatus(detail.id, e.target.value)}>
                {STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div style={{ lineHeight: 1.8 }}>
              <p><strong>Customer:</strong> {detail.customer_name} ({detail.customer_phone})</p>
              <p><strong>Date:</strong> {detail.event_date} {detail.start_time && `· ${detail.start_time}`}</p>
              {detail.venue && <p><strong>Venue:</strong> {detail.venue} — {detail.location}</p>}
              {detail.services?.length > 0 && <p><strong>Services:</strong> {detail.services.map((s) => s.name).join(', ')}</p>}
              {detail.event_budget ? <p><strong>Budget:</strong> {detail.event_budget} ETB</p> : null}
            </div>
            <h4 style={{ marginTop: 16 }}>Assigned Staff</h4>
            {detail.staff.length ? detail.staff.map((s) => <p key={s.id} style={{ fontSize: 14 }}>{s.full_name} — {s.assigned_role} ({s.status})</p>) : <p style={{ color: 'var(--gray)' }}>None assigned</p>}
            <h4 style={{ marginTop: 16 }}>Tasks ({detail.tasks.filter((t) => t.status === 'Completed').length}/{detail.tasks.length} completed)</h4>
            {detail.tasks.map((t) => <p key={t.id} style={{ fontSize: 14 }}>{t.status === 'Completed' ? '✅' : '⬜'} {t.title} <StatusBadge status={t.status} /></p>)}
            <h4 style={{ marginTop: 16 }}>Equipment</h4>
            {detail.reservations.length ? detail.reservations.map((r) => <p key={r.id} style={{ fontSize: 14 }}>{r.item_name} × {r.quantity} ({r.status})</p>) : <p style={{ color: 'var(--gray)' }}>None reserved</p>}
            <h4 style={{ marginTop: 16 }}>Bill of Materials (BoM)</h4>
            {bom ? (
              <div>
                <p style={{ fontSize: 13, color: 'var(--gray)' }}>
                  {bom.summary.total_items} materials · {bom.summary.pending} pending · {bom.summary.preparing} preparing · {bom.summary.prepared} prepared · {bom.summary.ready} ready · <StatusBadge status={bom.event?.bom_status || 'Not Submitted'} />
                </p>
                {bom.event?.bom_status === 'Rejected' && bom.event?.bom_review_notes && (
                  <p style={{ fontSize: 13, color: '#a33' }}>Rejection reason: {bom.event.bom_review_notes}</p>
                )}
                {bom.event?.bom_returned_at && (
                  <p style={{ fontSize: 13, color: '#2e7d32' }}>✓ Materials returned to store on {new Date(bom.event.bom_returned_at).toLocaleString('en-GB', { timeZone: 'Africa/Addis_Ababa' })} (event completed).</p>
                )}
                {bomIssues.length > 0 && (
                  <div style={{ marginTop: 10, padding: 12, border: '1px solid var(--border)', borderRadius: 10, background: '#fdf6ec' }}>
                    <strong style={{ color: 'var(--burgundy)' }}>Reported Issues after completion ({bomIssues.length})</strong>
                    {bomIssues.map((i) => (
                      <p key={i.id} style={{ fontSize: 13, margin: '5px 0' }}>
                        <strong>{ISSUE_LABELS[i.movement_type] || i.movement_type}</strong> — {i.item_code ? `${i.item_code} ` : ''}{i.item_name} × {i.quantity}
                        {i.notes && <span style={{ color: 'var(--gray)' }}> · {i.notes}</span>}
                        <span style={{ color: 'var(--gray)', fontSize: 12 }}> ({i.responsible_name || i.recorded_by_name || ''}{i.date ? ` · ${new Date(i.date).toLocaleString('en-GB', { timeZone: 'Africa/Addis_Ababa' })}` : ''})</span>
                      </p>
                    ))}
                  </div>
                )}
                {bom.items.map((m) => (
                  <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                    <span style={{ fontSize: 14 }}>
                      <strong>{m.material_name}</strong> × {m.quantity_required} {m.unit}
                      {m.item_id ? <span style={{ color: 'var(--gray)' }}> · stock avail: {m.available_quantity}</span> : null}
                      {m.prepared_by_name ? <span style={{ color: 'var(--gray)' }}> · prepared by {m.prepared_by_name}</span> : null}
                    </span>
                    <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexShrink: 0 }}>
                      <StatusBadge status={m.status} />
                      {bom.event?.bom_status !== 'Submitted' && bom.event?.bom_status !== 'Approved' && m.status === 'Pending' && <button className="btn btn-gold btn-sm" onClick={() => bomQuickStatus(m, 'Preparing')}>Start</button>}
                      {bom.event?.bom_status !== 'Submitted' && bom.event?.bom_status !== 'Approved' && m.status === 'Preparing' && <button className="btn btn-gold btn-sm" onClick={() => bomQuickStatus(m, 'Prepared')}>Prepared</button>}
                      {bom.event?.bom_status !== 'Submitted' && bom.event?.bom_status !== 'Approved' && m.status === 'Prepared' && <button className="btn btn-primary btn-sm" onClick={() => bomQuickStatus(m, 'Ready')}>Ready</button>}
                      {bom.event?.bom_status !== 'Submitted' && bom.event?.bom_status !== 'Approved' && <button className="btn btn-danger btn-sm" onClick={() => bomRemove(m)}>Remove</button>}
                    </span>
                  </div>
                ))}
                {!bom.items.length && <p style={{ fontSize: 14, color: 'var(--gray)' }}>No materials yet.</p>}
                {bom.event?.bom_status === 'Submitted' && (
                  <div style={{ marginTop: 14, padding: 14, border: '1px solid var(--border)', borderRadius: 10 }}>
                    <strong style={{ color: 'var(--burgundy)' }}>Review this BoM</strong>
                    <p style={{ fontSize: 13, color: 'var(--gray)' }}>Approving reserves the BoM quantities from available inventory stock.</p>
                    <div className="form-group"><label>Review notes (required to reject)</label>
                      <input className="form-control" value={reviewNotes} onChange={(e) => setReviewNotes(e.target.value)} placeholder="Optional note / rejection reason" />
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="btn btn-primary btn-sm" onClick={() => reviewBom('approve')}>Approve &amp; Deduct Stock</button>
                      <button className="btn btn-danger btn-sm" onClick={() => reviewBom('reject')}>Reject</button>
                    </div>
                  </div>
                )}
                {bom.event?.bom_status !== 'Submitted' && bom.event?.bom_status !== 'Approved' && (
                <form onSubmit={addBomItem} style={{ marginTop: 12 }}>
                  <div className="form-row">
                    <div className="form-group"><label>Inventory Item (optional)</label>
                      <select className="form-control" value={bomForm.item_id} onChange={(e) => {
                        const inv = inventory.find((i) => String(i.id) === e.target.value);
                        setBomForm({ ...bomForm, item_id: e.target.value, material_name: inv ? inv.name : '', unit: inv?.unit || 'pcs' });
                      }}>
                        <option value="">Custom material</option>
                        {inventory.map((i) => <option key={i.id} value={i.id}>{i.item_code} — {i.name} (avail: {i.available_quantity})</option>)}
                      </select>
                    </div>
                    <div className="form-group"><label>Material Name</label>
                      <input className="form-control" value={bomForm.material_name} onChange={(e) => setBomForm({ ...bomForm, material_name: e.target.value })} disabled={!!bomForm.item_id} />
                    </div>
                  </div>
                  <div className="form-row">
                    <div className="form-group"><label>Quantity Required *</label><input className="form-control" type="number" min="0.01" step="any" value={bomForm.quantity_required} onChange={(e) => setBomForm({ ...bomForm, quantity_required: e.target.value })} required /></div>
                    <div className="form-group"><label>Unit</label><input className="form-control" value={bomForm.unit} onChange={(e) => setBomForm({ ...bomForm, unit: e.target.value })} /></div>
                  </div>
                  <button className="btn btn-primary btn-sm">Add Material</button>
                  <span style={{ marginLeft: 12, display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 8 }}>
                    <button type="button" className="btn btn-gold btn-sm" disabled={addingAll || !inventory.length} onClick={addAllBomItems}>
                      {addingAll ? 'Adding all…' : `Add All ${inventory.length} Inventory Items`}
                    </button>
                    <label style={{ fontSize: 13, color: 'var(--gray)' }}>Qty each
                      <input className="form-control" type="number" min="0.01" step="any" value={bulkQty} onChange={(e) => setBulkQty(e.target.value)} style={{ width: 80, display: 'inline-block', marginLeft: 6, padding: '6px 8px' }} />
                    </label>
                  </span>
                </form>
                )}
              </div>
            ) : <p style={{ fontSize: 14, color: 'var(--gray)' }}>Loading BoM…</p>}
            <h4 style={{ marginTop: 16 }}>Vehicles</h4>
            {detail.vehicles.length ? detail.vehicles.map((v) => <p key={v.id} style={{ fontSize: 14 }}>Vehicle #{v.vehicle_id} — {v.status}</p>) : <p style={{ color: 'var(--gray)' }}>None assigned</p>}
          </div>
        )}
      </Modal>
    </div>
  );
}