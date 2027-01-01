import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import Loading from '../../components/common/Loading';
import StatusBadge from '../../components/common/StatusBadge';

const STATUSES = ['Pending', 'Prepared', 'Ready'];
let materialRowId = 0;
const createMaterialRow = () => ({
  id: ++materialRowId,
  material_mode: 'inventory',
  item_id: '',
  search: '',
  searchOpen: false,
  material_name: '',
  quantity_required: '',
  unit: 'pcs',
  notes: '',
});

const formatEventDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(date);
};

const isValidBomQuantity = (value) => {
  const quantity = Number(value);
  return Number.isFinite(quantity) && quantity > 0 && quantity <= 99999999.99 &&
    Math.abs(quantity * 100 - Math.round(quantity * 100)) <= 1e-8;
};

const reservationQuantity = (value) => Math.max(1, Math.round(Number(value) || 0));

function TrashIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M4.5 6h11l-.8 10.1a1.5 1.5 0 0 1-1.5 1.4H6.8a1.5 1.5 0 0 1-1.5-1.4L4.5 6Z" />
      <path d="M3 4.5h14M8 4.5V3h4v1.5m-3 4v5m2-5v5" />
    </svg>
  );
}

function PackageIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path d="m6 15 18-9 18 9v20L24 44 6 35V15Z" />
      <path d="m6 15 18 9 18-9M24 24v20m-9-24 18-9" />
      <path d="M15 10.5 33 20" />
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="m13.8 3.2 3 3M3 17l3.5-.7L16.3 6.5a2.1 2.1 0 0 0-3-3L3.7 13.1 3 17Z" />
    </svg>
  );
}

export default function StaffBom() {
  const [myEvents, setMyEvents] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [selected, setSelected] = useState(null);
  const [bom, setBom] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ material_name: '', quantity_required: 1, unit: 'pcs', quantity_prepared: '', notes: '', status: 'Pending' });
  const [savingEdit, setSavingEdit] = useState(false);
  const [preparedDrafts, setPreparedDrafts] = useState({});
  const [savingPreparedId, setSavingPreparedId] = useState(null);
  const [materialEntry, setMaterialEntry] = useState(createMaterialRow);
  const [stagedMaterials, setStagedMaterials] = useState([]);
  const [editingStageId, setEditingStageId] = useState(null);
  const [stageEditForm, setStageEditForm] = useState({ quantity_required: '1', unit: 'pcs', notes: '' });
  const [loading, setLoading] = useState(true);
  const [savingBatch, setSavingBatch] = useState(false);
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
        if (match) {
          setMaterialEntry(createMaterialRow());
          setStagedMaterials([]);
          openEvent(match);
        }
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

  const setEntryMode = (mode) => {
    setMaterialEntry((current) => current.material_mode === mode ? current : {
      ...current,
      material_mode: mode,
      item_id: '',
      search: '',
      searchOpen: false,
      material_name: mode === 'inventory' ? '' : current.material_name,
      unit: mode === 'inventory' ? 'pcs' : current.unit,
    });
  };

  const selectInventoryForEntry = (item) => {
    if (stagedMaterials.length >= 50) {
      push('Add the staged materials to the BoM before selecting more items', 'error');
      return;
    }
    const alreadyAdded = (bom?.items || []).some((material) => String(material.item_id) === String(item.id)) ||
      stagedMaterials.some((material) => String(material.item_id) === String(item.id));
    if (alreadyAdded) {
      push('This inventory item is already in the BoM or staged list', 'error');
      return;
    }
    setMaterialEntry((current) => ({
      ...current,
      item_id: String(item.id),
      search: `${item.item_code ? `${item.item_code} — ` : ''}${item.name}`,
      searchOpen: false,
      material_name: '',
      unit: item.unit || 'pcs',
    }));
  };

  const addEntryToStage = () => {
    const inventoryItem = materialEntry.material_mode === 'inventory'
      ? inventory.find((item) => String(item.id) === materialEntry.item_id)
      : null;
    const name = materialEntry.material_name.trim();
    if (materialEntry.material_mode === 'inventory' && !inventoryItem) {
      push('Select an inventory item first', 'error');
      return;
    }
    if (materialEntry.material_mode === 'custom' && !name) {
      push('Enter a custom material name', 'error');
      return;
    }
    if (!isValidBomQuantity(materialEntry.quantity_required)) {
      push('Enter a quantity with up to two decimal places', 'error');
      return;
    }
    if (stagedMaterials.length >= 50) {
      push('Add the staged materials to the BoM before staging more than 50 items', 'error');
      return;
    }
    setStagedMaterials((current) => [...current, {
      ...createMaterialRow(),
      material_mode: materialEntry.material_mode,
      item_id: inventoryItem ? String(inventoryItem.id) : '',
      item_code: inventoryItem?.item_code || '',
      material_name: inventoryItem ? inventoryItem.name : name,
      quantity_required: materialEntry.quantity_required,
      unit: inventoryItem ? inventoryItem.unit || 'pcs' : materialEntry.unit.trim() || 'pcs',
      notes: materialEntry.notes.trim(),
    }]);
    setMaterialEntry(createMaterialRow());
    push('Material added to staged list');
  };

  const startStageEdit = (material) => {
    setEditingStageId(material.id);
    setStageEditForm({
      quantity_required: material.quantity_required,
      unit: material.unit || 'pcs',
      notes: material.notes || '',
    });
  };

  const saveStageEdit = (material) => {
    const quantity = Number(stageEditForm.quantity_required);
    if (!isValidBomQuantity(quantity)) { push('Enter a quantity with up to two decimal places', 'error'); return; }
    if (!stageEditForm.unit.trim()) { push('Unit is required', 'error'); return; }
    setStagedMaterials((current) => current.map((row) => row.id === material.id ? {
      ...row,
      quantity_required: String(quantity),
      unit: stageEditForm.unit.trim(),
      notes: stageEditForm.notes.trim(),
    } : row));
    setEditingStageId(null);
  };

  const removeStagedMaterial = (materialId) => {
    setStagedMaterials((current) => current.filter((row) => row.id !== materialId));
    if (editingStageId === materialId) setEditingStageId(null);
  };

  const addStagedMaterialsToBom = async () => {
    if (!selected || !stagedMaterials.length) return;
    const invalidRow = stagedMaterials.find((row) =>
      (row.material_mode === 'inventory' && !row.item_id) ||
      (row.material_mode === 'custom' && !row.material_name.trim()) ||
      !isValidBomQuantity(row.quantity_required)
    );
    if (invalidRow) { push('Check the name and quantity of each staged material', 'error'); return; }
    const stockIssue = stagedMaterials.find((row) => {
      if (!row.item_id) return false;
      const item = inventory.find((entry) => String(entry.id) === String(row.item_id));
      return item && reservationQuantity(row.quantity_required) > Number(item.available_quantity || 0);
    });
    if (stockIssue) {
      const item = inventory.find((entry) => String(entry.id) === String(stockIssue.item_id));
      const required = reservationQuantity(stockIssue.quantity_required);
      push(`Insufficient stock for "${stockIssue.material_name}": need ${required}, available ${item?.available_quantity || 0}. Reduce the quantity before adding it to the BoM.`, 'error');
      return;
    }
    setSavingBatch(true);
    try {
      const response = await api.post(`/bom/events/${selected.event_id}/items/batch`, {
        items: stagedMaterials.map((row) => ({
          item_id: row.material_mode === 'inventory' ? row.item_id : null,
          material_name: row.material_mode === 'custom' ? row.material_name.trim() : undefined,
          quantity_required: Number(row.quantity_required),
          unit: row.unit || 'pcs',
          notes: row.notes.trim() || undefined,
        })),
      });
      const added = response.data.data.added;
      push(`${added} material${added === 1 ? '' : 's'} added to BoM`);
      setStagedMaterials([]);
      setEditingStageId(null);
      setMaterialEntry(createMaterialRow());
      reloadBom();
    } catch (err) { push(err.response?.data?.message || 'Failed', 'error'); }
    finally { setSavingBatch(false); }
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

  const savePreparedQty = async (item) => {
    const raw = preparedDrafts[item.id] ?? '';
    const quantity = raw === '' ? null : Number(raw);
    if (quantity !== null && (!Number.isFinite(quantity) || quantity < 0)) {
      push('Enter a valid prepared quantity', 'error');
      return;
    }
    let status = item.status;
    if (quantity !== null && status === 'Pending') status = 'Prepared';
    if (quantity === null && status === 'Prepared') status = 'Pending';
    setSavingPreparedId(item.id);
    try {
      await api.put(`/bom/items/${item.id}`, { quantity_prepared: quantity, status });
      setPreparedDrafts((current) => {
        const next = { ...current };
        delete next[item.id];
        return next;
      });
      push('Prepared quantity saved');
      reloadBom();
    } catch (err) { push(err.response?.data?.message || 'Failed', 'error'); }
    finally { setSavingPreparedId(null); }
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
    const eventCannotSubmit = ['Completed', 'Cancelled'].includes(bom.event?.event_status);
    const submitBlockedReason = locked
      ? bomStatus === 'Submitted' ? 'BoM is awaiting review.' : 'This BoM has already been approved.'
      : eventCannotSubmit ? 'BoM submission is unavailable for completed or cancelled events.'
        : !items.length ? 'Add at least one material to enable submission.' : '';
    const canSubmit = !submitBlockedReason;
    const readOnly = locked || eventCannotSubmit;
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
    const existingInventoryIds = new Set(items.filter((item) => item.item_id).map((item) => String(item.item_id)));
    const stagedInventoryIds = new Set(stagedMaterials.filter((item) => item.item_id).map((item) => String(item.item_id)));
    const searchTerm = materialEntry.search.trim().toLocaleLowerCase();
    const inventoryMatches = inventory
      .filter((item) => !existingInventoryIds.has(String(item.id)) && !stagedInventoryIds.has(String(item.id)))
      .filter((item) => !searchTerm || `${item.item_code || ''} ${item.name || ''}`.toLocaleLowerCase().includes(searchTerm))
      .slice(0, 8);
    const entrySelectedInventory = materialEntry.item_id
      ? inventory.find((item) => String(item.id) === materialEntry.item_id)
      : null;
    const entryQuantityValid = isValidBomQuantity(materialEntry.quantity_required);
    const entryStockShort = entrySelectedInventory && entryQuantityValid &&
      reservationQuantity(materialEntry.quantity_required) > Number(entrySelectedInventory.available_quantity || 0);
    const stagedStockIssue = stagedMaterials.find((material) => {
      if (!material.item_id) return false;
      const item = inventory.find((entry) => String(entry.id) === String(material.item_id));
      return item && reservationQuantity(material.quantity_required) > Number(item.available_quantity || 0);
    });
    const canAddEntry = stagedMaterials.length < 50 &&
      entryQuantityValid &&
      (materialEntry.material_mode === 'inventory'
        ? !!entrySelectedInventory && !entryStockShort
        : !!materialEntry.material_name.trim());
    const ISSUE_LABELS = { Lost: 'Missing / Lost', Damaged: 'Damaged', 'Maintenance Transfer': 'Needs Maintenance' };
    return (
      <div>
        <button className="btn btn-ghost btn-sm" onClick={() => { setSelected(null); setBom(null); loadEvents(); }}>&larr; Back to my events</button>
        <div className="card staff-event-card bom-summary-card">
          <div className="bom-summary-event">
            <h3>Bill of Materials — {selected.event_name}</h3>
            <p>{formatEventDate(selected.event_date)} · {selected.venue || selected.location}{selected.assigned_role ? ` · Your role: ${selected.assigned_role}` : ''}</p>
          </div>
          <div className="bom-summary-action-row">
            <div className="bom-summary-progress">
              <div className="bom-summary-labels">
                <div>
                  <span className="bom-summary-eyebrow">Preparation progress</span>
                  <strong>{summary.total_items} materials <span>·</span> {summary.pending} pending <span>·</span> {summary.prepared} prepared <span>·</span> {summary.ready} ready</strong>
                </div>
                <div className="bom-summary-approval"><span>Approval</span><StatusBadge status={bomStatus} /></div>
              </div>
              <div className="bom-summary-track" role="progressbar" aria-label="BoM preparation progress" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100">
                <div className="bom-summary-fill" style={{ width: `${pct}%` }} />
              </div>
              <span className="bom-summary-percent">{pct}% materials ready</span>
            </div>
            <div className="bom-summary-submit">
              <button
                className="btn btn-primary"
                disabled={!canSubmit}
                title={submitBlockedReason || 'Submit this BoM to the Inventory Controller for review.'}
                onClick={submitBom}
              >
                {locked ? bomStatus === 'Submitted' ? 'Submitted for Review' : 'BoM Approved' : 'Submit BoM to Inventory Controller'}
              </button>
              <small>{submitBlockedReason || 'Send the materials list to the Inventory Controller for review.'}</small>
            </div>
          </div>
        </div>

        {bomStatus === 'Rejected' && bom.event?.bom_review_notes && (
          <div className="card bom-state-notice" style={{ background: '#fdf0f0' }}>
            <strong>BoM rejected by reviewer.</strong>
            <p style={{ margin: '6px 0 0' }}>Reason: {bom.event.bom_review_notes}</p>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--gray)' }}>Fix the materials below, then submit again.</p>
          </div>
        )}

        {bomStatus === 'Submitted' && (
          <div className="card bom-state-notice" style={{ background: '#faf3e7' }}>
            <strong>Waiting for material controller / admin review.</strong>
            <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--gray)' }}>Your BoM was sent for approval. Editing is locked until it is reviewed.</p>
          </div>
        )}

        {bomStatus === 'Approved' && (
          <div className="card bom-state-notice" style={{ background: '#f0f7ee' }}>
            <strong>✓ BoM approved.</strong>
            <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--gray)' }}>Inventory quantities have been deducted from available stock and reserved for this event.</p>
            {!eventCompleted && <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--gray)' }}>After the event is completed, use “Report Missing / Damaged / Maintenance” below if anything is missing or needs repair.</p>}
            {bom.event?.bom_returned_at && <p style={{ margin: '4px 0 0', fontSize: 13, color: '#2e7d32' }}>✓ Materials returned to store on {new Date(bom.event.bom_returned_at).toLocaleString('en-GB', { timeZone: 'Africa/Addis_Ababa' })}.</p>}
          </div>
        )}

        {!readOnly && (
        <section className="card bom-prepare-card">
          <div className="bom-prepare-heading">
            <div><h4>Prepare Materials</h4><p>Choose an inventory item or enter a custom material. Selected items are staged below.</p></div>
          </div>
          <div className="bom-entry-bar">
            <div className="bom-entry-field bom-entry-type">
              <span className="bom-entry-label">Material type</span>
              <div className="bom-material-mode" role="group" aria-label="Material type">
                <button type="button" className={materialEntry.material_mode === 'inventory' ? 'active' : ''} aria-pressed={materialEntry.material_mode === 'inventory'} onClick={() => setEntryMode('inventory')}>Inventory</button>
                <button type="button" className={materialEntry.material_mode === 'custom' ? 'active' : ''} aria-pressed={materialEntry.material_mode === 'custom'} onClick={() => setEntryMode('custom')}>Custom</button>
              </div>
            </div>
            <div className="bom-entry-field bom-entry-material">
              <label className="bom-entry-label" htmlFor={materialEntry.material_mode === 'inventory' ? 'bom-entry-search' : 'bom-entry-custom'}>
                {materialEntry.material_mode === 'inventory' ? 'Search inventory' : 'Custom material'}
              </label>
              {materialEntry.material_mode === 'inventory' ? (
                <div className="bom-material-search">
                  <input
                    id="bom-entry-search"
                    className="form-control"
                    value={materialEntry.search}
                    autoComplete="off"
                    placeholder="Search by item code or name"
                    onFocus={() => setMaterialEntry((current) => ({ ...current, searchOpen: true }))}
                    onBlur={(e) => {
                      if (!e.currentTarget.parentElement.contains(e.relatedTarget)) setMaterialEntry((current) => ({ ...current, searchOpen: false }));
                    }}
                    onChange={(e) => setMaterialEntry((current) => ({ ...current, search: e.target.value, item_id: '', unit: 'pcs', searchOpen: true }))}
                  />
                  {materialEntry.searchOpen && (
                    <div className="bom-material-results" role="listbox" aria-label="Inventory search results">
                      {inventoryMatches.length ? inventoryMatches.map((item) => (
                        <button
                          className="bom-material-result"
                          type="button"
                          role="option"
                          key={item.id}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => selectInventoryForEntry(item)}
                        >
                          <span><strong>{item.name}</strong><small>{item.item_code || 'Inventory item'} · {item.available_quantity} {item.unit || 'pcs'} available</small></span>
                          <span>Select</span>
                        </button>
                      )) : <p className="bom-material-no-results">No matching inventory item available to add.</p>}
                    </div>
                  )}
                  {entrySelectedInventory
                    ? <small className="bom-entry-hint">
                      <span className={`bom-stock-badge ${entryStockShort ? 'short' : entryQuantityValid ? 'sufficient' : 'neutral'}`}>
                        {entrySelectedInventory.available_quantity} {entrySelectedInventory.unit || 'pcs'} available
                        {entryStockShort && <small>Short {Number(materialEntry.quantity_required) - Number(entrySelectedInventory.available_quantity || 0)}</small>}
                      </span>
                      {!entryQuantityValid && <span>Enter required quantity, then add to list.</span>}
                    </small>
                    : <small className="bom-entry-hint">Select an item, set its quantity, then add it to the list.</small>}
                </div>
              ) : (
                <input
                  id="bom-entry-custom"
                  className="form-control"
                  value={materialEntry.material_name}
                  onChange={(e) => setMaterialEntry((current) => ({ ...current, material_name: e.target.value }))}
                  placeholder="Enter material name"
                  maxLength={150}
                />
              )}
            </div>
            <div className="bom-entry-field">
              <label className="bom-entry-label" htmlFor="bom-entry-quantity">Required Qty *</label>
              <input id="bom-entry-quantity" className="form-control" type="number" min="0.01" step="0.01" value={materialEntry.quantity_required} onChange={(e) => setMaterialEntry((current) => ({ ...current, quantity_required: e.target.value }))} required />
            </div>
            <div className="bom-entry-field">
              <label className="bom-entry-label" htmlFor="bom-entry-unit">Unit</label>
              <input id="bom-entry-unit" className="form-control" value={materialEntry.unit} onChange={(e) => setMaterialEntry((current) => ({ ...current, unit: e.target.value }))} maxLength={20} disabled={materialEntry.material_mode === 'inventory'} />
            </div>
            <div className="bom-entry-field bom-entry-notes">
              <label className="bom-entry-label" htmlFor="bom-entry-notes">Notes</label>
              <input id="bom-entry-notes" className="form-control" value={materialEntry.notes} onChange={(e) => setMaterialEntry((current) => ({ ...current, notes: e.target.value }))} placeholder="Optional" />
            </div>
            <div className="bom-entry-add">
              <button type="button" className="btn btn-primary" onClick={addEntryToStage} disabled={!canAddEntry}>Add to List</button>
              <span>
                {stagedMaterials.length >= 50
                  ? 'Add staged materials to BoM first.'
                  : entryStockShort
                    ? 'Insufficient stock. Reduce the quantity before staging.'
                    : canAddEntry ? 'Ready to stage.' : 'Select or enter a material and quantity.'}
              </span>
            </div>
          </div>

          <div className="bom-staged-heading">
            <h5>Staged Materials</h5><span>{stagedMaterials.length} staged</span>
          </div>
          <div className="bom-staged-table-wrap">
            <table className="bom-staged-table">
              <thead>
                <tr><th>#</th><th>Material Name &amp; Code</th><th>Available Stock</th><th>Required Qty</th><th>Unit</th><th>Notes</th><th><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody>
                {stagedMaterials.map((material, index) => {
                  const inventoryItem = material.item_id ? inventory.find((item) => String(item.id) === material.item_id) : null;
                  const available = Number(inventoryItem?.available_quantity || 0);
                  const reservedQuantity = reservationQuantity(material.quantity_required);
                  const short = inventoryItem && reservedQuantity > available;
                  const editing = editingStageId === material.id;
                  return (
                    <tr key={material.id}>
                      <td className="bom-entry-index">{String(index + 1).padStart(2, '0')}</td>
                      <td>
                        <strong className="bom-stage-name">{material.material_name}</strong>
                        {material.item_code && <small className="bom-item-meta">{material.item_code}</small>}
                      </td>
                      <td>{inventoryItem
                        ? <span className={`bom-stock-badge ${short ? 'short' : 'sufficient'}`}>
                          <span>{available} {inventoryItem.unit || material.unit}</span>
                          {short && <small>Short {reservedQuantity - available}</small>}
                        </span>
                        : <span className="bom-stock-empty">Custom</span>}
                      </td>
                      <td>{editing
                        ? <input className="form-control" type="number" min="0.01" step="0.01" aria-label={`Required quantity for ${material.material_name}`} value={stageEditForm.quantity_required} onChange={(e) => setStageEditForm((current) => ({ ...current, quantity_required: e.target.value }))} />
                        : material.quantity_required}
                      </td>
                      <td>{editing
                        ? <input className="form-control" aria-label={`Unit for ${material.material_name}`} value={stageEditForm.unit} onChange={(e) => setStageEditForm((current) => ({ ...current, unit: e.target.value }))} maxLength={20} disabled={!!material.item_id} />
                        : material.unit}
                      </td>
                      <td>{editing
                        ? <input className="form-control" aria-label={`Notes for ${material.material_name}`} value={stageEditForm.notes} onChange={(e) => setStageEditForm((current) => ({ ...current, notes: e.target.value }))} />
                        : material.notes || <span className="bom-stock-empty">—</span>}
                      </td>
                      <td>
                        <div className="bom-item-actions">
                          {editing ? (
                            <>
                              <button type="button" className="bom-stage-save" onClick={() => saveStageEdit(material)}>Save</button>
                              <button type="button" className="bom-stage-cancel" onClick={() => setEditingStageId(null)}>Cancel</button>
                            </>
                          ) : (
                            <button type="button" className="bom-icon-button" title="Edit staged material" aria-label={`Edit ${material.material_name}`} onClick={() => startStageEdit(material)}><PencilIcon /></button>
                          )}
                          <button type="button" className="bom-icon-button bom-icon-button-danger" title="Delete staged material" aria-label={`Delete ${material.material_name} from staging`} onClick={() => removeStagedMaterial(material.id)}><TrashIcon /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!stagedMaterials.length && <tr><td className="bom-staged-empty" colSpan="7">Materials you select or add will appear here before being sent to the BoM.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="bom-staged-actions">
            {stagedStockIssue && (
              <span className="bom-stock-submit-warning">
                Insufficient stock for {stagedStockIssue.material_name}; reduce its quantity to continue.
              </span>
            )}
            <button type="button" className="btn btn-primary" onClick={addStagedMaterialsToBom} disabled={!stagedMaterials.length || savingBatch || !!stagedStockIssue}>
              {savingBatch ? 'Adding materials…' : `Add ${stagedMaterials.length} Materials to BoM`}
            </button>
          </div>
        </section>
        )}

        <div className="card bom-list-card">
          <div className="bom-list-heading">
            <div><h4>BoM Materials</h4><p>{items.length} material{items.length === 1 ? '' : 's'} in this event list</p></div>
          </div>
          <div className="table-wrap bom-items-table-wrap">
            <table className="data-table bom-items-table">
              <thead>
                <tr>
                  <th scope="col">Material</th>
                  <th scope="col">Source</th>
                  <th scope="col">Required Qty</th>
                  <th scope="col">Prepared Qty</th>
                  <th scope="col">Available Stock</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
              {items.map((m) => (
                <React.Fragment key={m.id}>
                <tr>
                  <td>
                    <div className="bom-item-title">{m.material_name}</div>
                    {m.item_code && <div className="bom-item-meta">{m.item_code}</div>}
                    {m.notes && <div className="bom-item-meta">{m.notes}</div>}
                    {m.prepared_by_name && <div className="bom-item-meta">Prepared by {m.prepared_by_name}</div>}
                  </td>
                  <td>{m.item_id ? 'Inventory' : 'Custom'}</td>
                  <td>{m.quantity_required} {m.unit}</td>
                  <td>
                    <div className="bom-prepared-quick-edit">
                      <input
                        className="form-control"
                        type="number"
                        min="0"
                        step="0.01"
                        aria-label={`Prepared quantity for ${m.material_name}`}
                        value={Object.prototype.hasOwnProperty.call(preparedDrafts, m.id) ? preparedDrafts[m.id] : m.quantity_prepared ?? ''}
                        disabled={readOnly || savingPreparedId === m.id}
                        onChange={(e) => setPreparedDrafts((current) => ({ ...current, [m.id]: e.target.value }))}
                        placeholder="Not entered"
                      />
                      {Object.prototype.hasOwnProperty.call(preparedDrafts, m.id) && String(preparedDrafts[m.id]) !== String(m.quantity_prepared ?? '') && (
                        <button className="bom-quick-save" type="button" onClick={() => savePreparedQty(m)} disabled={readOnly || savingPreparedId === m.id} title="Save prepared quantity">
                          {savingPreparedId === m.id ? '…' : 'Save'}
                        </button>
                      )}
                    </div>
                    {m.quantity_prepared != null && <small className="bom-item-meta">{m.unit}</small>}
                  </td>
                  <td>{m.item_id
                    ? <span className={`bom-stock-list ${reservationQuantity(m.quantity_prepared ?? m.quantity_required) > Number(m.available_quantity) ? 'short' : ''}`}>{m.available_quantity} {m.unit} available</span>
                    : <span className="bom-stock-empty">—</span>}
                  </td>
                  <td><StatusBadge status={m.status} /></td>
                  <td>
                    {!readOnly && (
                    <div className="bom-item-actions">
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => (editingId === m.id ? setEditingId(null) : startEdit(m))}>{editingId === m.id ? 'Cancel' : 'Edit'}</button>
                      <button type="button" className="bom-icon-button bom-icon-button-danger" onClick={() => removeItem(m)} title="Delete material" aria-label={`Delete ${m.material_name}`}><TrashIcon /></button>
                    </div>
                    )}
                  </td>
                </tr>
                {editingId === m.id && !readOnly && (
                <tr>
                  <td colSpan="7" style={{ background: 'var(--ivory,#FFF9F1)' }}>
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
              {!items.length && (
                <tr>
                  <td colSpan="7">
                    <div className="bom-empty-state bom-table-empty-state">
                      <div className="bom-empty-icon"><PackageIcon /></div>
                      <h5>No materials added yet</h5>
                      <p>Stage materials above, then add them to the BoM to see them listed here.</p>
                    </div>
                  </td>
                </tr>
              )}
              </tbody>
            </table>
          </div>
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
          <p style={{ color: 'var(--gray)' }}>{formatEventDate(e.event_date)} · {e.venue || e.location}</p>
          <p style={{ fontSize: 14 }}>
            {e.assigned_role && <><strong>Your role:</strong> {e.assigned_role} · </>}
            <strong>BoM:</strong> {e.ready_items}/{e.total_items} ready
            {e.prepared_items ? `, ${e.prepared_items} prepared` : ''} · <StatusBadge status={e.bom_status || 'Not Submitted'} />
          </p>
          <button className="btn btn-primary" onClick={() => { setMaterialEntry(createMaterialRow()); setStagedMaterials([]); setEditingStageId(null); openEvent(e); }}>Prepare Materials</button>
        </div>
      ))}
      {!myEvents.length && <p>No events assigned yet.</p>}
    </div>
  );
}
