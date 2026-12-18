import React, { useEffect, useState, useCallback } from 'react';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import Loading from '../../components/common/Loading';
import StatusBadge from '../../components/common/StatusBadge';

const STATUSES = ['Not Started', 'Assigned', 'In Progress', 'Completed', 'Delayed', 'Blocked'];

export default function Tasks() {
  const [events, setEvents] = useState([]);
  const [eventId, setEventId] = useState('');
  const [rows, setRows] = useState([]);
  const [progress, setProgress] = useState(null);
  const [form, setForm] = useState({ title: '', description: '', priority: 'Medium', status: 'Not Started' });
  const [loading, setLoading] = useState(true);
  const { push } = useToast();

  useEffect(() => { api.get('/events').then((r) => setEvents(r.data.data)).catch(() => {}); }, []);

  const load = useCallback(async () => {
    if (!eventId) { setRows([]); setLoading(false); return; }
    setLoading(true);
    try {
      const [a, b] = await Promise.all([api.get('/staff/tasks', { params: { event_id: eventId } }), api.get(`/staff/tasks/progress/${eventId}`)]);
      setRows(a.data.data); setProgress(b.data.data);
    } catch { push('Failed', 'error'); }
    finally { setLoading(false); }
  }, [eventId, push]);
  useEffect(() => { load(); }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    try { await api.post('/staff/tasks', { ...form, event_id: eventId }); push('Task created'); setForm({ title: '', description: '', priority: 'Medium', status: 'Not Started' }); load(); }
    catch (err) { push(err.response?.data?.message || 'Failed', 'error'); }
  };

  const updateStatus = async (id, status) => {
    const t = rows.find((x) => x.id === id);
    try { await api.put(`/staff/tasks/${id}`, { ...t, status }); push('Updated'); load(); }
    catch { push('Failed', 'error'); }
  };

  return (
    <div>
      <h2 className="serif" style={{ color: 'var(--burgundy)' }}>Event Tasks &amp; Preparation</h2>
      <div className="form-group" style={{ maxWidth: 360, marginTop: 12 }}>
        <label>Select Event</label>
        <select className="form-control" value={eventId} onChange={(e) => setEventId(e.target.value)}>
          <option value="">Choose event</option>
          {events.map((e) => <option key={e.id} value={e.id}>{e.event_name} ({e.event_date})</option>)}
        </select>
      </div>

      {progress && (
        <div className="card" style={{ padding: 18, margin: '16px 0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><strong>Preparation Progress</strong><span>{progress.percent}%</span></div>
          <div style={{ height: 12, background: 'var(--beige)', borderRadius: 6, marginTop: 8 }}>
            <div style={{ height: 12, width: `${progress.percent}%`, background: 'var(--gold)', borderRadius: 6 }} />
          </div>
          <p style={{ fontSize: 13, color: 'var(--gray)' }}>{progress.completed} completed · {progress.pending} pending · {progress.delayed} delayed</p>
        </div>
      )}

      {eventId && (
        <form className="card" style={{ padding: 18, marginBottom: 18 }} onSubmit={submit}>
          <div className="form-row">
            <div className="form-group"><label>Task Title</label><input className="form-control" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></div>
            <div className="form-group"><label>Priority</label><select className="form-control" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}><option>Low</option><option>Medium</option><option>High</option></select></div>
          </div>
          <div className="form-group"><label>Description</label><textarea className="form-control" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <button className="btn btn-primary btn-sm">Add Task</button>
        </form>
      )}

      {loading && eventId ? <Loading /> : (
        <div className="card table-wrap">
          <table className="data-table">
            <thead><tr><th>Task</th><th>Priority</th><th>Status</th></tr></thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id}>
                  <td>{t.title}</td><td>{t.priority}</td>
                  <td><select className="form-control" style={{ maxWidth: 160 }} value={t.status} onChange={(e) => updateStatus(t.id, e.target.value)}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan="3" style={{ textAlign: 'center' }}>No tasks</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}