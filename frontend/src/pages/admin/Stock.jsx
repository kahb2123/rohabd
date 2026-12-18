import React, { useEffect, useState, useCallback } from 'react';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import Loading from '../../components/common/Loading';

const TYPES = ['Stock In', 'Stock Out', 'Damaged', 'Lost', 'Maintenance Transfer', 'Maintenance Return', 'Inventory Correction'];

export default function Stock() {
  const [items, setItems] = useState([]);
  const [trans, setTrans] = useState([]);
  const [form, setForm] = useState({ item_id: '', quantity: '', movement_type: 'Stock In', notes: '' });
  const [loading, setLoading] = useState(true);
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [a, b] = await Promise.all([api.get('/inventory/items', { params: { limit: 100 } }), api.get('/inventory/transactions', { params: { limit: 50 } })]);
      setItems(a.data.data); setTrans(b.data.data);
    } catch { push('Failed', 'error'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { load(); }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    try { await api.post('/inventory/movements', form); push('Movement recorded'); setForm({ item_id: '', quantity: '', movement_type: 'Stock In', notes: '' }); load(); }
    catch (err) { push(err.response?.data?.message || 'Failed', 'error'); }
  };

  if (loading && !items.length) return <Loading />;
  return (
    <div>
      <h2 className="serif" style={{ color: 'var(--burgundy)' }}>Stock In / Stock Out</h2>
      <form className="card" style={{ padding: 20, marginTop: 16 }} onSubmit={submit}>
        <div className="form-row">
          <div className="form-group"><label>Item</label>
            <select className="form-control" value={form.item_id} onChange={(e) => setForm({ ...form, item_id: e.target.value })} required>
              <option value="">Select item</option>
              {items.map((i) => <option key={i.id} value={i.id}>{i.name} (avail {i.available_quantity})</option>)}
            </select>
          </div>
          <div className="form-group"><label>Quantity</label><input className="form-control" type="number" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} required /></div>
          <div className="form-group"><label>Movement Type</label>
            <select className="form-control" value={form.movement_type} onChange={(e) => setForm({ ...form, movement_type: e.target.value })}>
              {TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
        </div>
        <div className="form-group"><label>Notes</label><input className="form-control" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
        <button className="btn btn-primary">Record Movement</button>
      </form>

      <div className="card table-wrap" style={{ marginTop: 20 }}>
        <table className="data-table">
          <thead><tr><th>Date</th><th>Item</th><th>Qty</th><th>Type</th><th>Notes</th></tr></thead>
          <tbody>
            {trans.map((t) => (
              <tr key={t.id}><td>{new Date(t.date).toLocaleString('en-GB', { timeZone: 'Africa/Addis_Ababa' })}</td><td>{t.item_name}</td><td>{t.quantity}</td><td>{t.movement_type}</td><td>{t.notes}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}