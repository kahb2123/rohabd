import React, { useEffect, useState, useCallback } from 'react';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import Loading from '../../components/common/Loading';

export default function Expenses() {
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState(null);
  const [events, setEvents] = useState([]);
  const [form, setForm] = useState({ event_id: '', category: 'Decoration Materials', description: '', amount: '', expense_date: '' });
  const [loading, setLoading] = useState(true);
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [a, b, c] = await Promise.all([api.get('/expenses', { params: { limit: 100 } }), api.get('/expenses/summary'), api.get('/events')]);
      setRows(a.data.data); setSummary(b.data.data); setEvents(c.data.data);
    } catch { push('Failed', 'error'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { load(); }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    try { await api.post('/expenses', form); push('Expense recorded'); setForm({ event_id: '', category: 'Decoration Materials', description: '', amount: '', expense_date: '' }); load(); }
    catch (err) { push(err.response?.data?.message || 'Failed', 'error'); }
  };

  if (loading && !rows.length) return <Loading />;
  return (
    <div>
      <h2 className="serif" style={{ color: 'var(--burgundy)' }}>Expenses</h2>
      {summary && <div className="card" style={{ padding: 18, margin: '14px 0' }}><strong>Total Expenses: {Number(summary.total).toFixed(0)} ETB</strong></div>}
      <form className="card" style={{ padding: 18, marginBottom: 18 }} onSubmit={submit}>
        <div className="form-row">
          <div className="form-group"><label>Event (optional)</label><select className="form-control" value={form.event_id} onChange={(e) => setForm({ ...form, event_id: e.target.value })}><option value="">General</option>{events.map((e) => <option key={e.id} value={e.id}>{e.event_name}</option>)}</select></div>
          <div className="form-group"><label>Category</label><select className="form-control" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{['Equipment Purchase', 'Decoration Materials', 'Transportation', 'Fuel', 'Staff Expenses', 'Maintenance', 'Other'].map((c) => <option key={c}>{c}</option>)}</select></div>
        </div>
        <div className="form-row">
          <div className="form-group"><label>Amount (ETB)</label><input className="form-control" type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required /></div>
          <div className="form-group"><label>Date</label><input className="form-control" type="date" value={form.expense_date} onChange={(e) => setForm({ ...form, expense_date: e.target.value })} /></div>
        </div>
        <div className="form-group"><label>Description</label><input className="form-control" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
        <button className="btn btn-primary">Record Expense</button>
      </form>
      <div className="card table-wrap">
        <table className="data-table">
          <thead><tr><th>Date</th><th>Event</th><th>Category</th><th>Description</th><th>Amount</th></tr></thead>
          <tbody>
            {rows.map((e) => <tr key={e.id}><td>{e.expense_date}</td><td>{e.event_name || 'General'}</td><td>{e.category}</td><td>{e.description}</td><td>{e.amount} ETB</td></tr>)}
          </tbody>
        </table>
      </div>
    </div>
  );
}