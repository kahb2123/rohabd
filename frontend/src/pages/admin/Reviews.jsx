import React, { useEffect, useState, useCallback } from 'react';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import Loading from '../../components/common/Loading';
import Modal from '../../components/common/Modal';
import StatusBadge from '../../components/common/StatusBadge';

export default function Reviews() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [photo, setPhoto] = useState(null);
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await api.get('/reviews'); setRows(r.data.data); }
    catch { push('Failed to load', 'error'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { load(); }, [load]);

  const blank = { customer_name: '', event_type: '', rating: 5, review_text: '', is_approved: 0, is_published: 1, is_featured: 0 };
  const save = async () => {
    try {
      const fd = new FormData();
      Object.entries(editing).forEach(([k, v]) => fd.append(k, v));
      if (photo) fd.append('photo', photo);
      if (editing.id) await api.put(`/reviews/${editing.id}`, fd);
      else await api.post('/reviews', fd);
      push('Saved'); setEditing(null); setPhoto(null); load();
    } catch (e) { push(e.response?.data?.message || 'Failed', 'error'); }
  };
  const remove = async (id) => {
    if (!confirm('Delete this review?')) return;
    try { await api.delete(`/reviews/${id}`); push('Deleted'); load(); } catch { push('Failed', 'error'); }
  };

  if (loading && !rows.length) return <Loading />;
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <h2 className="serif" style={{ color: 'var(--burgundy)' }}>Customer Reviews</h2>
        <button className="btn btn-primary btn-sm" onClick={() => { setEditing(blank); setPhoto(null); }}>+ Add Review</button>
      </div>
      <div className="card table-wrap" style={{ marginTop: 16 }}>
        <table className="data-table">
          <thead><tr><th>Customer</th><th>Event</th><th>Rating</th><th>Approved</th><th>Published</th><th>Featured</th><th>Actions</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.customer_name}</td><td>{r.event_type}</td><td>{'★'.repeat(r.rating)}</td>
                <td>{r.is_approved ? <StatusBadge status="Active" /> : <StatusBadge status="Pending" />}</td>
                <td>{r.is_published ? 'Yes' : 'No'}</td><td>{r.is_featured ? 'Yes' : 'No'}</td>
                <td>
                  <button className="btn btn-outline btn-sm" onClick={() => { setEditing(r); setPhoto(null); }}>Edit</button>{' '}
                  <button className="btn btn-danger btn-sm" onClick={() => remove(r.id)}>Delete</button>
                </td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan="7" style={{ textAlign: 'center' }}>No reviews yet</td></tr>}
          </tbody>
        </table>
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit Review' : 'Add Review'}>
        {editing && (
          <div>
            <div className="form-group"><label>Customer Name</label><input className="form-control" value={editing.customer_name || ''} onChange={(e) => setEditing({ ...editing, customer_name: e.target.value })} /></div>
            <div className="form-row">
              <div className="form-group"><label>Event Type</label><input className="form-control" value={editing.event_type || ''} onChange={(e) => setEditing({ ...editing, event_type: e.target.value })} /></div>
              <div className="form-group"><label>Rating</label>
                <select className="form-control" value={editing.rating} onChange={(e) => setEditing({ ...editing, rating: Number(e.target.value) })}>
                  {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n > 1 ? 's' : ''}</option>)}
                </select>
              </div>
            </div>
            <div className="form-group"><label>Review Text</label><textarea className="form-control" value={editing.review_text || ''} onChange={(e) => setEditing({ ...editing, review_text: e.target.value })} /></div>
            <div className="form-group"><label>Customer Photo (optional)</label><input className="form-control" type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files[0])} /></div>
            {editing.photo_path && <img src={editing.photo_path} alt="current" style={{ height: 60, borderRadius: 8, marginBottom: 10 }} />}
            <div className="form-row">
              <div className="form-group"><label>Approved</label><select className="form-control" value={editing.is_approved} onChange={(e) => setEditing({ ...editing, is_approved: Number(e.target.value) })}><option value={0}>No</option><option value={1}>Yes</option></select></div>
              <div className="form-group"><label>Published</label><select className="form-control" value={editing.is_published} onChange={(e) => setEditing({ ...editing, is_published: Number(e.target.value) })}><option value={0}>No</option><option value={1}>Yes</option></select></div>
            </div>
            <div className="form-group"><label>Featured</label><select className="form-control" value={editing.is_featured} onChange={(e) => setEditing({ ...editing, is_featured: Number(e.target.value) })}><option value={0}>No</option><option value={1}>Yes</option></select></div>
            <button className="btn btn-primary" onClick={save}>Save</button>
          </div>
        )}
      </Modal>
    </div>
  );
}