import React, { useEffect, useState, useCallback } from 'react';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import Loading from '../../components/common/Loading';
import Modal from '../../components/common/Modal';

export default function Faqs() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await api.get('/faqs'); setRows(r.data.data); }
    catch { push('Failed to load', 'error'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { load(); }, [load]);

  const blank = { question: '', answer: '', sort_order: 0, is_active: 1 };
  const save = async () => {
    try {
      if (editing.id) await api.put(`/faqs/${editing.id}`, editing);
      else await api.post('/faqs', editing);
      push('Saved'); setEditing(null); load();
    } catch (e) { push(e.response?.data?.message || 'Failed', 'error'); }
  };
  const remove = async (id) => {
    if (!confirm('Delete this FAQ?')) return;
    try { await api.delete(`/faqs/${id}`); push('Deleted'); load(); } catch { push('Failed', 'error'); }
  };

  if (loading && !rows.length) return <Loading />;
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <h2 className="serif" style={{ color: 'var(--burgundy)' }}>FAQs Management</h2>
        <button className="btn btn-primary btn-sm" onClick={() => setEditing(blank)}>+ Add FAQ</button>
      </div>
      <div className="card table-wrap" style={{ marginTop: 16 }}>
        <table className="data-table">
          <thead><tr><th>Order</th><th>Question</th><th>Active</th><th>Actions</th></tr></thead>
          <tbody>
            {rows.map((f) => (
              <tr key={f.id}>
                <td>{f.sort_order}</td><td>{f.question}</td><td>{f.is_active ? 'Yes' : 'No'}</td>
                <td><button className="btn btn-outline btn-sm" onClick={() => setEditing(f)}>Edit</button>{' '}<button className="btn btn-danger btn-sm" onClick={() => remove(f.id)}>Delete</button></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan="4" style={{ textAlign: 'center' }}>No FAQs yet</td></tr>}
          </tbody>
        </table>
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit FAQ' : 'Add FAQ'}>
        {editing && (
          <div>
            <div className="form-group"><label>Question</label><input className="form-control" value={editing.question || ''} onChange={(e) => setEditing({ ...editing, question: e.target.value })} /></div>
            <div className="form-group"><label>Answer</label><textarea className="form-control" value={editing.answer || ''} onChange={(e) => setEditing({ ...editing, answer: e.target.value })} /></div>
            <div className="form-row">
              <div className="form-group"><label>Sort Order</label><input className="form-control" type="number" value={editing.sort_order} onChange={(e) => setEditing({ ...editing, sort_order: e.target.value })} /></div>
              <div className="form-group"><label>Active</label><select className="form-control" value={editing.is_active} onChange={(e) => setEditing({ ...editing, is_active: Number(e.target.value) })}><option value={1}>Yes</option><option value={0}>No</option></select></div>
            </div>
            <button className="btn btn-primary" onClick={save}>Save</button>
          </div>
        )}
      </Modal>
    </div>
  );
}