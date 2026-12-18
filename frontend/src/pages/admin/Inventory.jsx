import React, { useEffect, useState, useCallback } from 'react';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import Loading from '../../components/common/Loading';
import Modal from '../../components/common/Modal';

export default function Inventory() {
  const [rows, setRows] = useState([]);
  const [cats, setCats] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [a, b, c] = await Promise.all([
        api.get('/inventory/items', { params: { search, category_id: catFilter } }),
        api.get('/inventory/categories'),
        api.get('/inventory/summary'),
      ]);
      setRows(a.data.data); setCats(b.data.data); setSummary(c.data.data);
    } catch { push('Failed', 'error'); }
    finally { setLoading(false); }
  }, [search, catFilter, push]);
  useEffect(() => { load(); }, [load]);

  const blank = { name: '', item_code: '', category_id: '', description: '', unit: 'pcs', total_quantity: 0, damaged_quantity: 0, maintenance_quantity: 0, minimum_stock_level: 0, purchase_cost: 0, is_consumable: 0 };
  const save = async () => {
    try {
      if (editing.id) await api.put(`/inventory/items/${editing.id}`, editing);
      else await api.post('/inventory/items', editing);
      push('Saved'); setEditing(null); load();
    } catch (e) { push(e.response?.data?.message || 'Failed', 'error'); }
  };

  if (loading && !rows.length) return <Loading />;
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <h2 className="serif" style={{ color: 'var(--burgundy)' }}>Inventory &amp; Equipment</h2>
        <button className="btn btn-primary btn-sm" onClick={() => setEditing(blank)}>+ Add Item</button>
      </div>
      {summary && (
        <div className="stat-grid" style={{ marginTop: 16 }}>
          {[['Items', summary.total_items], ['Total Qty', summary.total_qty], ['Available', summary.available_qty], ['Reserved', summary.reserved_qty], ['Damaged', summary.damaged_qty], ['Maintenance', summary.maintenance_qty], ['Low Stock', summary.low_stock]].map(([l, v]) => (
            <div key={l} className="card stat-card"><div className="num">{v}</div><div className="lbl">{l}</div></div>
          ))}
        </div>
      )}
      <div className="toolbar" style={{ marginTop: 16 }}>
        <input className="form-control search" placeholder="Search items..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="form-control" style={{ maxWidth: 220 }} value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
          <option value="">All categories</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      <div className="card table-wrap">
        <table className="data-table">
          <thead><tr><th>Code</th><th>Name</th><th>Category</th><th>Total</th><th>Avail</th><th>Reserved</th><th>Damaged</th><th>Maint</th><th></th></tr></thead>
          <tbody>
            {rows.map((i) => (
              <tr key={i.id}>
                <td>{i.item_code}</td><td>{i.name}</td><td>{i.category_name}</td>
                <td>{i.total_quantity}</td><td>{i.available_quantity}</td><td>{i.reserved_quantity}</td>
                <td>{i.damaged_quantity}</td><td>{i.maintenance_quantity}</td>
                <td><button className="btn btn-outline btn-sm" onClick={() => setEditing(i)}>Edit</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit Item' : 'Add Item'}>
        {editing && (
          <div>
            <div className="form-group"><label>Name</label><input className="form-control" value={editing.name || ''} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></div>
            <div className="form-group"><label>Category</label>
              <select className="form-control" value={editing.category_id || ''} onChange={(e) => setEditing({ ...editing, category_id: e.target.value })}>
                <option value="">None</option>
                {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="form-row">
              <div className="form-group"><label>Total Qty</label><input className="form-control" type="number" value={editing.total_quantity} onChange={(e) => setEditing({ ...editing, total_quantity: e.target.value })} /></div>
              <div className="form-group"><label>Min Stock</label><input className="form-control" type="number" value={editing.minimum_stock_level} onChange={(e) => setEditing({ ...editing, minimum_stock_level: e.target.value })} /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label>Damaged Qty</label><input className="form-control" type="number" value={editing.damaged_quantity ?? 0} onChange={(e) => setEditing({ ...editing, damaged_quantity: e.target.value })} /></div>
              <div className="form-group"><label>Maintenance Qty</label><input className="form-control" type="number" value={editing.maintenance_quantity ?? 0} onChange={(e) => setEditing({ ...editing, maintenance_quantity: e.target.value })} /></div>
            </div>
            <div className="form-group"><label>Unit</label><input className="form-control" value={editing.unit} onChange={(e) => setEditing({ ...editing, unit: e.target.value })} /></div>
            <div className="form-group"><label>Consumable</label><select className="form-control" value={editing.is_consumable} onChange={(e) => setEditing({ ...editing, is_consumable: Number(e.target.value) })}><option value={0}>No</option><option value={1}>Yes</option></select></div>
            <div className="form-group"><label>Description</label><textarea className="form-control" value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></div>
            <button className="btn btn-primary" onClick={save}>Save</button>
          </div>
        )}
      </Modal>
    </div>
  );
}