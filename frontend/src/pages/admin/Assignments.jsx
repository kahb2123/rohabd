import React, { useEffect, useState, useCallback } from 'react';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import Loading from '../../components/common/Loading';
import StatusBadge from '../../components/common/StatusBadge';

const newestFirst = (left, right) => {
  const leftTime = Date.parse(left.created_at || '') || 0;
  const rightTime = Date.parse(right.created_at || '') || 0;
  return rightTime - leftTime || Number(right.id || 0) - Number(left.id || 0);
};

export default function Assignments() {
  const [events, setEvents] = useState([]);
  const [staff, setStaff] = useState([]);
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState({ event_id: '', staff_id: '', assigned_role: '', responsibility: '', start_datetime: '', end_datetime: '' });
  const [loading, setLoading] = useState(true);
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [a, b, c] = await Promise.all([api.get('/events'), api.get('/staff/availability'), api.get('/staff/assignments')]);
      setEvents([...a.data.data].sort(newestFirst));
      setStaff(b.data.data);
      setRows([...c.data.data].sort(newestFirst));
    } catch { push('Failed', 'error'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { load(); }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    try { await api.post('/staff/assignments', form); push('Assigned'); setForm({ event_id: '', staff_id: '', assigned_role: '', responsibility: '', start_datetime: '', end_datetime: '' }); load(); }
    catch (err) { push(err.response?.data?.message || 'Failed (possible conflict)', 'error'); }
  };

  if (loading && !rows.length) return <Loading />;
  return (
    <div>
      <h2 className="serif" style={{ color: 'var(--burgundy)' }}>Staff Assignments</h2>
      <form className="card" style={{ padding: 20, marginTop: 16 }} onSubmit={submit}>
        <div className="form-row">
          <div className="form-group"><label>Event</label>
            <select className="form-control" value={form.event_id} onChange={(e) => setForm({ ...form, event_id: e.target.value })} required>
              <option value="">Select event</option>
              {events.map((e) => <option key={e.id} value={e.id}>{e.event_name} ({e.event_date})</option>)}
            </select>
          </div>
          <div className="form-group"><label>Staff Member</label>
            <select className="form-control" value={form.staff_id} onChange={(e) => setForm({ ...form, staff_id: e.target.value })} required>
              <option value="">Select staff</option>
              {staff.map((s) => <option key={s.id} value={s.id}>{s.full_name} — {s.position} {s.on_leave ? '(on leave)' : s.active_assignments ? '(busy)' : '(available)'}</option>)}
            </select>
          </div>
        </div>
        <div className="form-row">
          <div className="form-group"><label>Assigned Role</label><input className="form-control" value={form.assigned_role} onChange={(e) => setForm({ ...form, assigned_role: e.target.value })} /></div>
          <div className="form-group"><label>Responsibility</label><input className="form-control" value={form.responsibility} onChange={(e) => setForm({ ...form, responsibility: e.target.value })} /></div>
        </div>
        <div className="form-row">
          <div className="form-group"><label>Start</label><input className="form-control" type="datetime-local" value={form.start_datetime} onChange={(e) => setForm({ ...form, start_datetime: e.target.value })} /></div>
          <div className="form-group"><label>End</label><input className="form-control" type="datetime-local" value={form.end_datetime} onChange={(e) => setForm({ ...form, end_datetime: e.target.value })} /></div>
        </div>
        <button className="btn btn-primary">Assign</button>
      </form>

      <div className="card table-wrap" style={{ marginTop: 20 }}>
        <table className="data-table">
          <thead><tr><th>Event</th><th>Staff</th><th>Role</th><th>Responsibility</th><th>Status</th><th>Staff Response</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.event_name}</td><td>{r.staff_name}</td><td>{r.assigned_role}</td><td>{r.responsibility}</td><td>{r.status}</td>
                <td>
                  <StatusBadge status={r.response_status || 'Pending'} />
                  {r.response_status === 'Rejected' && r.rejection_reason && (
                    <div style={{ fontSize: 12, color: 'var(--gray)', marginTop: 4 }}>Reason: {r.rejection_reason}</div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}