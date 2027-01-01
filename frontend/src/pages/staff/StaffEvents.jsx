import React, { useEffect, useState, useCallback } from 'react';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import Loading from '../../components/common/Loading';
import StatusBadge from '../../components/common/StatusBadge';

const fmtDateTime = (v) => (v ? new Date(v).toLocaleString('en-GB', { timeZone: 'Africa/Addis_Ababa' }) : '—');
const fmtDate = (v) => (v ? new Date(v).toLocaleDateString('en-GB', { timeZone: 'Africa/Addis_Ababa' }) : '—');

export default function StaffEvents() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [rejectReason, setRejectReason] = useState('');
  const [showReject, setShowReject] = useState(false);
  const [responding, setResponding] = useState(false);
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await api.get('/staff/my-assignments'); setRows(r.data.data); }
    catch { push('Failed', 'error'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { load(); }, [load]);

  const openEvent = async (a) => {
    setSelected(a);
    setShowReject(false);
    setRejectReason('');
    try { const r = await api.get(`/staff/my-events/${a.event_id}/tasks`); setTasks(r.data.data); }
    catch { setTasks([]); }
  };

  const updateTask = async (id, status) => {
    const t = tasks.find((x) => x.id === id);
    try { await api.put(`/staff/my-tasks/${id}`, { status }); push('Task updated'); openEvent(selected); }
    catch (e) { push(e.response?.data?.message || 'Failed', 'error'); }
  };

  const respond = async (action) => {
    if (action === 'reject' && !rejectReason.trim()) { push('Please give a reason for rejecting', 'error'); return; }
    setResponding(true);
    try {
      await api.put(`/staff/my-assignments/${selected.id}/respond`, { action, reason: rejectReason || undefined });
      push(action === 'accept' ? 'Assignment accepted — you can now prepare materials' : 'Assignment rejected');
      setShowReject(false);
      setRejectReason('');
      await load();
      const fresh = rows.find((r) => r.id === selected.id);
      // reload list then reopen with fresh data
      const r = await api.get('/staff/my-assignments');
      setRows(r.data.data);
      const updated = r.data.data.find((x) => x.id === selected.id);
      if (updated) setSelected(updated);
    } catch (e) { push(e.response?.data?.message || 'Failed', 'error'); }
    finally { setResponding(false); }
  };

  if (loading && !rows.length) return <Loading />;
  if (selected) {
    const resp = selected.response_status || 'Pending';
    return (
      <div>
        <button className="btn btn-ghost btn-sm" onClick={() => setSelected(null)}>&larr; Back</button>
        <div className="card staff-event-card" style={{ padding: 18, marginTop: 12 }}>
          <h3>{selected.event_name} {selected.event_code && <span style={{ color: 'var(--gray)', fontSize: 14 }}>({selected.event_code})</span>}</h3>
          <div style={{ lineHeight: 1.8, fontSize: 14 }}>
            {selected.customer_name && <p><strong>Customer:</strong> {selected.customer_name}{selected.customer_phone ? ` · ${selected.customer_phone}` : ''}</p>}
            {selected.event_type && <p><strong>Event Type:</strong> {selected.event_type}</p>}
            <p><strong>Date:</strong> {fmtDate(selected.event_date)}{selected.start_time ? ` · ${String(selected.start_time).slice(0, 5)} – ${String(selected.end_time || '').slice(0, 5)}` : ''}</p>
            <p><strong>Venue:</strong> {selected.venue || selected.location || '—'}{selected.venue && selected.location && selected.venue !== selected.location ? ` · ${selected.location}` : ''}</p>
            <p><strong>Your Role:</strong> {selected.assigned_role}</p>
            {selected.responsibility && <p><strong>Responsibility:</strong> {selected.responsibility}</p>}
            <p><strong>Work Period:</strong> {fmtDateTime(selected.start_datetime)} – {fmtDateTime(selected.end_datetime)}</p>
            {selected.task_deadline && <p><strong>Deadline:</strong> {fmtDateTime(selected.task_deadline)}</p>}
            {selected.instructions && <p><strong>Instructions:</strong> {selected.instructions}</p>}
            <p><strong>Assignment Status:</strong> <StatusBadge status={selected.status} /></p>
            <p><strong>Your Response:</strong> <StatusBadge status={resp} /></p>
          </div>

          {resp === 'Pending' && (
            <div style={{ marginTop: 16, padding: 16, border: '1px solid var(--border)', borderRadius: 10 }}>
              <h4 style={{ marginTop: 0, color: 'var(--burgundy)' }}>Please respond to this assignment</h4>
              {!showReject ? (
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button className="btn btn-primary" disabled={responding} onClick={() => respond('accept')}>Accept Assignment</button>
                  <button className="btn btn-danger" disabled={responding} onClick={() => setShowReject(true)}>Reject</button>
                </div>
              ) : (
                <div>
                  <div className="form-group">
                    <label>Reason for rejecting *</label>
                    <textarea className="form-control" rows="3" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="e.g. I am overbooked that day, health issue, transport problem…" />
                  </div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button className="btn btn-danger" disabled={responding} onClick={() => respond('reject')}>Confirm Reject</button>
                    <button className="btn btn-outline" disabled={responding} onClick={() => setShowReject(false)}>Cancel</button>
                  </div>
                </div>
              )}
            </div>
          )}

          {resp === 'Rejected' && (
            <div style={{ marginTop: 16, padding: 14, borderRadius: 10, background: '#fdf0f0' }}>
              <strong>You rejected this assignment.</strong>
              {selected.rejection_reason && <p style={{ margin: '6px 0 0' }}>Reason: {selected.rejection_reason}</p>}
            </div>
          )}

          {resp === 'Accepted' && (
            <div style={{ marginTop: 16, padding: 14, borderRadius: 10, background: '#f0f7ee' }}>
              <strong>✓ You accepted this assignment.</strong> You can now prepare the materials for this event.
            </div>
          )}

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
            <a href="/staff/progress" className="btn btn-primary">Upload Work Progress</a>
            {resp === 'Accepted' && <a href={`/staff/bom?eventId=${selected.event_id}`} className="btn btn-gold">Prepare Materials (BoM)</a>}
          </div>
        </div>

        <h4 style={{ color: 'var(--burgundy)' }}>My Tasks</h4>
        {tasks.map((t) => (
          <div key={t.id} className="card" style={{ padding: 14, marginBottom: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><strong>{t.title}</strong><StatusBadge status={t.status} /></div>
            {t.description && <p style={{ fontSize: 14, color: 'var(--gray)' }}>{t.description}</p>}
            {resp === 'Accepted' && (
              <div className="staff-actions">
                <button className="btn btn-gold btn-sm" onClick={() => updateTask(t.id, 'In Progress')}>Start</button>
                <button className="btn btn-primary btn-sm" onClick={() => updateTask(t.id, 'Completed')}>Complete</button>
                <button className="btn btn-danger btn-sm" onClick={() => updateTask(t.id, 'Blocked')}>Report Problem</button>
              </div>
            )}
          </div>
        ))}
        {!tasks.length && <p style={{ color: 'var(--gray)' }}>No tasks for this event yet.</p>}
      </div>
    );
  }

  return (
    <div>
      <h2 className="serif" style={{ color: 'var(--burgundy)' }}>My Assigned Events</h2>
      {rows.map((a) => (
        <div key={a.id} className="card staff-event-card" style={{ padding: 18 }}>
          <h3>{a.event_name}</h3>
          <p style={{ color: 'var(--gray)' }}>{fmtDate(a.event_date)} · {a.venue || a.location}</p>
          <p><strong>Role:</strong> {a.assigned_role} <StatusBadge status={a.status} /> <StatusBadge status={a.response_status || 'Pending'} /></p>
          <button className="btn btn-primary" onClick={() => openEvent(a)}>View Details & Tasks</button>
        </div>
      ))}
      {!rows.length && <p>No events assigned yet.</p>}
    </div>
  );
}
