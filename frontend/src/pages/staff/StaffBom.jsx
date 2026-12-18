import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import Loading from '../../components/common/Loading';
import StatusBadge from '../../components/common/StatusBadge';

const STATUSES = ['Pending', 'Prepared', 'Ready'];

export default function StaffBom() {
  const [myEvents, setMyEvents] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [selected, setSelected] = useState(null);
  const [bom, setBom] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ material_name: '', quantity_required: 1, unit: 'pcs', quantity_prepared: '', notes: '', status: 'Pending' });
  const [savingEdit, setSavingEdit] = useState(false);
  const [form, setForm] = useState({ item_id: '', material_name: '', quantity_required: 1, unit: 'pcs', notes: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [bulkQty, setBulkQty] = useState(1);
  const [addingAll, setAddingAll] = useState(false);
  const [issues, setIssues] = useState([]);
  const [issueForm, setIssueForm] = useState({ item_id: '', issue_type: 'Missing', quantity: 1, notes: '' });
  const [reporting, setReporting] = useState(false);
  const { push } = useToast();
  const [searchParams] = useSearchParams();

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const [a, b] = await Promise.all([
        api.get('/bom/my-events'),
        api.get('/bom/inventory'),
      ]);
      setMyEvents(a.data.data);
      setInventory(b.data.data);
      const wanted = searchParams.get('eventId');
      if (wanted) {
        const match = a.data.data.find((e) => String(e.event_id) === String(wanted));
        if (match) openEvent(match);
      }
    } catch { push('Failed to load', 'error'); }
    finally { setLoading(false); }
  }, [push, searchParams]);
  useEffect(() => { loadEvents(); }, [loadEvents]);

  const openEvent = async (ev) => {
    setSelected(ev);
    try {
      const r = await api.get(`/bom/events/${ev.event_id}`);
      setBom(r.data.data);
      setEditingId(null);
      try {
        const ir = await api.get(`/bom/events/${ev.event_id}/issues`);
        setIssues(ir.data.data || []);
      } catch { setIssues([]); }
    } catch (e) { push(e.response?.data?.message || 'Failed', 'error'); }
  };

  const reloadBom = () => selected && openEvent(selected);

  const reportIssue = async (e) => {
    e.preventDefault();
    if (!selected || !issueForm.item_id) { push('Select a material', 'error'); return; }
    const qty = Number(issueForm.quantity);
    if (!qty || qty <= 0) { push('Enter a valid quantity', 'error'); return; }
    setReporting(true);
    try {
      await api.post(`/bom/events/${selected.event_id}/issues`, {
        item_id: Number(issueForm.item_id),
        issue_type: issueForm.issue_type,
        quantity: qty,
        notes: issueForm.notes || undefined,
      });
      push('Issue reported — store updated'); setIssueForm({ item_id: '', issue_type: 'Missing', quantity: 1, notes: '' }); reloadBom();
    } catch (err) { push(err.response?.data?.message || 'Failed', 'error'); }
    finally { setReporting(false); }
  };

  const addMaterial = async (e) => {
    e.preventDefault();
    if (!selected) return;
    if (!form.item_id && !form.material_name.trim()) { push('Select an inventory item or enter a material name', 'error'); return; }
    setSaving(true);
    try {
      await api.post(`/bom/events/${selected.event_id}/items`, {
        item_id: form.item_id || null,
        material_name: form.material_name || undefined,
        quantity_required: Number(form.quantity_required),
        unit: form.unit || undefined,
        notes: form.notes || undefined,
      });
      push('Material added'); setForm({ item_id: '', material_name: '', quantity_required: 1, unit: 'pcs', notes: '' }); reloadBom();
    } catch (err) { push(err.response?.data?.message || 'Failed', 'error'); }
    finally { setSaving(false); }
  };

  const addAllInventory = async () => {
    if (!selected) return;
    const qty = Number(bulkQty) || 1;
    if (!confirm(`Add ALL ${inventory.length} inventory items to this BoM at quantity ${qty} each? Items already listed will be skipped.`)) return;
    setAddingAll(true);
    try {
      const r = await api.post(`/bom/events/${selected.event_id}/items/bulk`, { all: true, quantity_required: qty });
      const { added, skipped } = r.data.data || {};
      push(added ? `${added} item(s) added${skipped ? `, ${skipped} already present (skipped)` : ''}` : 'All inventory items are already in this BoM');
      reloadBom();
    } catch (err) { push(err.response?.data?.message || 'Failed', 'error'); }
    finally { setAddingAll(false); }
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setEditForm({
      material_name: item.material_name || '',
      quantity_required: item.quantity_required ?? 1,
      unit: item.unit || 'pcs',
      quantity_prepared: item.quantity_prepared ?? '',
      notes: item.notes || '',
      status: item.status === 'Preparing' ? 'Pending' : item.status || 'Pending',
    });
  };

  const saveEdit = async (item) => {
    if (!editForm.material_name.trim()) { push('Material name is required', 'error'); return; }
    const qty = Number(editForm.quantity_required);
    if (!qty || qty <= 0) { push('Valid quantity required', 'error'); return; }
    setSavingEdit(true);
    try {
      const preparedQty = editForm.quantity_prepared === '' ? null : Number(editForm.quantity_prepared);
      // Entering a prepared quantity counts as prepared (unless already Ready)
      const effectiveStatus = preparedQty !== null && editForm.status === 'Pending' ? 'Prepared' : editForm.status;
      await api.put(`/bom/items/${item.id}`, {
        material_name: editForm.material_name.trim(),
        quantity_required: qty,
        unit: editForm.unit || 'pcs',
        quantity_prepared: preparedQty,
        notes: editForm.notes || null,
        status: effectiveStatus,
      });
      push('Saved'); setEditingId(null); reloadBom();
    } catch (err) { push(err.response?.data?.message || 'Failed', 'error'); }
    finally { setSavingEdit(false); }
  };

  const removeItem = async (item) => {
    if (!confirm(`Remove "${item.material_name}" from the list?`)) return;
    try { await api.delete(`/bom/items/${item.id}`); push('Removed'); setEditingId(null); reloadBom(); }
    catch (err) { push(err.response?.data?.message || 'Failed', 'error'); }
  };

  const onItemChange = (itemId) => {
    const inv = inventory.find((i) => String(i.id) === String(itemId));
    setForm((prev) => ({
      ...prev,
      item_id: itemId,
      material_name: inv ? inv.name : '',
      unit: inv?.unit || 'pcs',
    }));
  };

  const submitBom = async () => {
    if (!selected) return;
    try {
      await api.post(`/bom/events/${selected.event_id}/submit`);
      push('BoM submitted for approval'); reloadBom();
    } catch (err) { push(err.response?.data?.message || 'Failed', 'error'); }
  };

  if (loading && !myEvents.length) return <Loading />;

  if (selected && bom) {
    const { summary, items } = bom;
    const pct = summary.total_items ? Math.round((summary.ready / summary.total_items) * 100) : 0;
    const bomStatus = bom.event?.bom_status || 'Not Submitted';
    const locked = bomStatus === 'Submitted' || bomStatus === 'Approved';
    const canSubmit = !locked && items.length > 0;
    const eventCompleted = bom.event?.event_status === 'Completed';
    const reportedByItem = {};
    issues.forEach((i) => { reportedByItem[i.item_id] = (reportedByItem[i.item_id] || 0) + Number(i.quantity || 0); });
    const reportableMap = {};
    items.filter((i) => i.item_id).forEach((i) => {
      const issued = Math.max(1, Math.round(Number(i.quantity_prepared ?? i.quantity_required) || 0));
      if (!reportableMap[i.item_id]) reportableMap[i.item_id] = { item_id: i.item_id, material_name: i.material_name, item_code: i.item_code, issued: 0 };
      reportableMap[i.item_id].issued += issued;
    });
    const reportOptions = Object.values(reportableMap)
      .map((o) => ({ ...o, reported: reportedByItem[o.item_id] || 0 }))
      .filter((o) => o.issued - o.reported > 0);
    const ISSUE_LABELS = { Lost: 'Missing / Lost', Damaged: 'Damaged', 'Maintenance Transfer': 'Needs Maintenance' };
    return (
      <div>
        <button className="btn btn-ghost btn-sm" onClick={() => { setSelected(null); setBom(null); loadEvents(); }}>&larr; Back to my events</button>
        <div className="card staff-event-card" style={{ padding: 18, marginTop: 12 }}>
          <h3 style={{ marginTop: 0, color: 'var(--burgundy)' }}>Bill of Materials — {selected.event_name}</h3>
          <p style={{ color: 'var(--gray)' }}>{selected.event_date} · {selected.venue || selected.location} · Your role: {selected.assigned_role}</p>
          <div style={{ height: 10, background: 'var(--beige,#F1E7DA)', borderRadius: 6, overflow: 'hidden', margin: '10px 0 6px' }}>
            <div style={{ width: `${pct}%`, height: '100%', background: 'var(--gold,#D4AF73)', transition: 'width .3s' }} />
          </div>
          <p style={{ fontSize: 13, color: 'var(--gray)', margin: 0 }}>
            {summary.total_items} materials · {summary.pending} pending · {summary.prepared} prepared · {summary.ready} ready ({pct}%)
          </p>
          <p style={{ marginTop: 10, marginBottom: 0 }}><strong>Approval:</strong> <StatusBadge status={bomStatus} /></p>
        </div>

        {bomStatus === 'Rejected' && bom.event?.bom_review_notes && (
          <div className="card" style={{ padding: 16, marginTop: 16, background: '#fdf0f0' }}>
            <strong>BoM rejected by reviewer.</strong>
            <p style={{ margin: '6px 0 0' }}>Reason: {bom.event.bom_review_notes}</p>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--gray)' }}>Fix the materials below, then submit again.</p>
          </div>
        )}

        {bomStatus === 'Submitted' && (
          <div className="card" style={{ padding: 16, marginTop: 16, background: '#faf3e7' }}>
            <strong>Waiting for material controller / admin review.</strong>
            <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--gray)' }}>Your BoM was sent for approval. Editing is locked until it is reviewed.</p>
          </div>
        )}

        {bomStatus === 'Approved' && (
          <div className="card" style={{ padding: 16, marginTop: 16, background: '#f0f7ee' }}>
            <strong>✓ BoM approved.</strong>
            <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--gray)' }}>Inventory quantities have been deducted from available stock and reserved for this event.</p>
            {!eventCompleted && <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--gray)' }}>After the event is completed, use “Report Missing / Damaged / Maintenance” below if anything is missing or needs repair.</p>}
            {bom.event?.bom_returned_at && <p style={{ margin: '4px 0 0', fontSize: 13, color: '#2e7d32' }}>✓ Materials returned to store on {new Date(bom.event.bom_returned_at).toLocaleString('en-GB', { timeZone: 'Africa/Addis_Ababa' })}.</p>}
          </div>
        )}

        {!locked && (
          <div className="card" style={{ padding: 16, marginTop: 16 }}>
            <button className="btn btn-primary" disabled={!canSubmit} onClick={submitBom}>
              {bomStatus === 'Rejected' ? 'Resubmit BoM for Approval' : 'Submit BoM to Material Controller'}
            </button>
            {!items.length && <span style={{ marginLeft: 12, fontSize: 13, color: 'var(--gray)' }}>Add at least one material first</span>}
          </div>
        )}

        {!locked && (
        <form className="card" style={{ padding: 18, marginTop: 16 }} onSubmit={addMaterial}>
          <h4 style={{ marginTop: 0, color: 'var(--burgundy)' }}>Add Material</h4>
          <div className="form-row">
            <div className="form-group"><label>From Inventory (optional)</label>
              <select className="form-control" value={form.item_id} onChange={(e) => onItemChange(e.target.value)}>
                <option value="">Custom material (type below)</option>
                {inventory.map((i) => <option key={i.id} value={i.id}>{i.item_code} — {i.name} (avail: {i.available_quantity})</option>)}
              </select>
            </div>
            <div className="form-group"><label>Material Name</label>
              <input className="form-control" value={form.material_name} onChange={(e) => setForm({ ...form, material_name: e.target.value })} placeholder="e.g. White roses, fabric…" disabled={!!form.item_id} />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>Quantity Required *</label><input className="form-control" type="number" min="0.01" step="any" value={form.quantity_required} onChange={(e) => setForm({ ...form, quantity_required: e.target.value })} required /></div>
            <div className="form-group"><label>Unit</label><input className="form-control" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} /></div>
            <div className="form-group"><label>Notes</label><input className="form-control" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          </div>
          <button className="btn btn-primary" disabled={saving}>{saving ? 'Adding…' : 'Add to BoM'}</button>
          <span style={{ marginLeft: 16, display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-gold" disabled={addingAll || !inventory.length} onClick={addAllInventory}>
              {addingAll ? 'Adding all…' : `Add All ${inventory.length} Inventory Items`}
            </button>
            <label style={{ fontSize: 13, color: 'var(--gray)' }}>Qty each
              <input className="form-control" type="number" min="0.01" step="any" value={bulkQty} onChange={(e) => setBulkQty(e.target.value)} style={{ width: 80, display: 'inline-block', marginLeft: 6, padding: '6px 8px' }} />
            </label>
          </span>
          <p style={{ fontSize: 12, color: 'var(--gray)', margin: '8px 0 0' }}>“Add All” adds every inventory item not already in this BoM. You can remove or adjust quantities afterwards.</p>
        </form>
        )}

        <div className="card table-wrap" style={{ marginTop: 16 }}>
          <table className="data-table">
            <thead><tr><th>Material</th><th>Required</th><th>Prepared Qty</th><th>Stock</th><th>Actions</th></tr></thead>
            <tbody>
              {items.map((m) => (
                <React.Fragment key={m.id}>
                <tr>
                  <td>
                    <strong>{m.material_name}</strong>
                    {m.item_code && <div style={{ fontSize: 12, color: 'var(--gray)' }}>{m.item_code}</div>}
                    {m.notes && <div style={{ fontSize: 12, color: 'var(--gray)' }}>{m.notes}</div>}
                    {m.prepared_by_name && <div style={{ fontSize: 12, color: 'var(--gray)' }}>Prepared by {m.prepared_by_name}</div>}
                  </td>
                  <td>{m.quantity_required} {m.unit}</td>
                  <td>{m.quantity_prepared ?? '—'} {m.quantity_prepared != null ? m.unit : ''}</td>
                  <td>{m.item_id ? `${m.available_quantity} available` : '—'}</td>
                  <td>
                    {!locked && (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button className="btn btn-primary btn-sm" onClick={() => (editingId === m.id ? setEditingId(null) : startEdit(m))}>{editingId === m.id ? 'Cancel' : 'Edit'}</button>
                      <button className="btn btn-danger btn-sm" onClick={() => removeItem(m)}>Remove</button>
                    </div>
                    )}
                  </td>
                </tr>
                {editingId === m.id && !locked && (
                <tr>
                  <td colSpan="5" style={{ background: 'var(--ivory,#FFF9F1)' }}>
                    <div className="form-row">
                      <div className="form-group"><label>Material Name *</label>
                        <input className="form-control" value={editForm.material_name} onChange={(e) => setEditForm({ ...editForm, material_name: e.target.value })} disabled={!!m.item_id} />
                      </div>
                      <div className="form-group"><label>Quantity Required *</label>
                        <input className="form-control" type="number" min="0.01" step="any" value={editForm.quantity_required} onChange={(e) => setEditForm({ ...editForm, quantity_required: e.target.value })} />
                      </div>
                      <div className="form-group"><label>Unit</label>
                        <input className="form-control" value={editForm.unit} onChange={(e) => setEditForm({ ...editForm, unit: e.target.value })} />
                      </div>
                    </div>
                    <div className="form-row">
                      <div className="form-group"><label>Prepared Qty (marks item Prepared)</label>
                        <input className="form-control" type="number" min="0" step="any" value={editForm.quantity_prepared} onChange={(e) => setEditForm({ ...editForm, quantity_prepared: e.target.value })} placeholder="e.g. 10" />
                      </div>
                      <div className="form-group"><label>Preparation Status</label>
                        <select className="form-control" value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}>
                          {STATUSES.map((s) => <option key={s}>{s}</option>)}
                        </select>
                      </div>
                      <div className="form-group"><label>Notes</label>
                        <input className="form-control" value={editForm.notes} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} />
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="btn btn-primary btn-sm" disabled={savingEdit} onClick={() => saveEdit(m)}>{savingEdit ? 'Saving…' : 'Save Changes'}</button>
                      <button className="btn btn-outline btn-sm" onClick={() => setEditingId(null)}>Cancel</button>
                      <button className="btn btn-danger btn-sm" onClick={() => removeItem(m)}>Remove</button>
                    </div>
                  </td>
                </tr>
                )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
          {!items.length && <p style={{ padding: 16, color: 'var(--gray)' }}>No materials yet. Add the first material above.</p>}
        </div>

        {eventCompleted && (
          <>
          <form className="card" style={{ padding: 18, marginTop: 16 }} onSubmit={reportIssue}>
            <h4 style={{ marginTop: 0, color: 'var(--burgundy)' }}>Report Missing / Damaged / Maintenance</h4>
            <p style={{ fontSize: 13, color: 'var(--gray)', marginTop: 0 }}>
              Event completed — materials have been returned to store. If anything is missing, damaged, or needs maintenance, report it here. Stock is updated immediately (Missing reduces total stock; Damaged/Maintenance moves the quantity out of available) and the storekeeper is notified.
            </p>
            <div className="form-row">
              <div className="form-group"><label>Material *</label>
                <select className="form-control" value={issueForm.item_id} onChange={(e) => setIssueForm({ ...issueForm, item_id: e.target.value })} required>
                  <option value="">Select a returned material…</option>
                  {reportOptions.map((o) => (
                    <option key={o.item_id} value={o.item_id}>
                      {o.item_code ? `${o.item_code} — ` : ''}{o.material_name} (returned {o.issued}{o.reported ? `, reported ${o.reported}` : ''}, remaining {o.issued - o.reported})
                    </option>
                  ))}
                </select>
                {!reportOptions.length && <p style={{ fontSize: 12, color: 'var(--gray)', margin: '6px 0 0' }}>All returned materials have already been reported, or no stock items were in this BoM.</p>}
              </div>
              <div className="form-group"><label>Issue Type *</label>
                <select className="form-control" value={issueForm.issue_type} onChange={(e) => setIssueForm({ ...issueForm, issue_type: e.target.value })}>
                  <option>Missing</option><option>Damaged</option><option>Maintenance</option>
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group"><label>Quantity *</label>
                <input className="form-control" type="number" min="1" step="1" value={issueForm.quantity} onChange={(e) => setIssueForm({ ...issueForm, quantity: e.target.value })} required />
              </div>
              <div className="form-group"><label>Notes (optional)</label>
                <input className="form-control" value={issueForm.notes} onChange={(e) => setIssueForm({ ...issueForm, notes: e.target.value })} placeholder="e.g. Speaker grille broken, cable missing…" />
              </div>
            </div>
            <button className="btn btn-danger" disabled={reporting || !reportOptions.length}>{reporting ? 'Reporting…' : 'Report Issue'}</button>
          </form>

          <div className="card table-wrap" style={{ marginTop: 16 }}>
            <h4 style={{ margin: '16px 16px 8px', color: 'var(--burgundy)' }}>Reported Issues for This Event</h4>
            <table className="data-table">
              <thead><tr><th>Issue</th><th>Material</th><th>Qty</th><th>Notes</th><th>Reported By</th><th>Date</th></tr></thead>
              <tbody>
                {issues.map((i) => (
                  <tr key={i.id}>
                    <td><strong>{ISSUE_LABELS[i.movement_type] || i.movement_type}</strong></td>
                    <td>{i.item_code ? `${i.item_code} — ` : ''}{i.item_name}</td>
                    <td>{i.quantity}</td>
                    <td>{i.notes || '—'}</td>
                    <td>{i.responsible_name || i.recorded_by_name || '—'}</td>
                    <td>{i.date ? new Date(i.date).toLocaleString('en-GB', { timeZone: 'Africa/Addis_Ababa' }) : '—'}</td>
                  </tr>
                ))}
                {!issues.length && <tr><td colSpan="6" style={{ textAlign: 'center' }}>No issues reported yet.</td></tr>}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div>
      <h2 className="serif" style={{ color: 'var(--burgundy)' }}>Materials Preparation (BoM)</h2>
      <p style={{ color: 'var(--gray)' }}>Prepare the Bill of Materials for each event you are assigned to. Add needed materials, then use Edit to update quantities and preparation progress.</p>
      {myEvents.map((e) => (
        <div key={e.event_id} className="card staff-event-card" style={{ padding: 18 }}>
          <h3>{e.event_name}</h3>
          <p style={{ color: 'var(--gray)' }}>{e.event_date} · {e.venue || e.location}</p>
          <p style={{ fontSize: 14 }}>
            <strong>Your role:</strong> {e.assigned_role} · <strong>BoM:</strong> {e.ready_items}/{e.total_items} ready
            {e.prepared_items ? `, ${e.prepared_items} prepared` : ''} · <StatusBadge status={e.bom_status || 'Not Submitted'} />
          </p>
          <button className="btn btn-primary" onClick={() => openEvent(e)}>Prepare Materials</button>
        </div>
      ))}
      {!myEvents.length && <p>No events assigned yet.</p>}
    </div>
  );
}
