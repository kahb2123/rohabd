import React, { useEffect, useState, useCallback } from 'react';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import Loading from '../../components/common/Loading';
import StatusBadge from '../../components/common/StatusBadge';

const fmtDateTime = (v) => (v ? new Date(v).toLocaleString('en-GB', { timeZone: 'Africa/Addis_Ababa' }) : '—');
const fmtDate = (v) => (v ? new Date(v).toLocaleDateString('en-GB', { timeZone: 'Africa/Addis_Ababa' }) : '—');
const getWorkGroup = (assignment) => {
  const taskCount = Number(assignment.task_count || 0);
  const completedTaskCount = Number(assignment.completed_task_count || 0);
  if (assignment.status === 'Completed' || assignment.event_status === 'Completed' || (taskCount > 0 && completedTaskCount >= taskCount)) return 'completed';
  if (assignment.response_status === 'Rejected') return 'rejected';
  if (assignment.response_status === 'Pending') return 'new';
  return 'in-progress';
};

export default function StaffEvents() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [rejectReason, setRejectReason] = useState('');
  const [showReject, setShowReject] = useState(false);
  const [responding, setResponding] = useState(false);
  const [updatingTaskId, setUpdatingTaskId] = useState(null);
  const { push } = useToast();
  const workGroups = [
    { id: 'new', title: 'New Assignment', description: 'Review and respond to work assigned to you.', items: rows.filter((assignment) => getWorkGroup(assignment) === 'new') },
    { id: 'in-progress', title: 'In Progress', description: 'Accepted assignments that are underway or ready to continue.', items: rows.filter((assignment) => getWorkGroup(assignment) === 'in-progress') },
    { id: 'completed', title: 'Completed', description: 'Finished assignments and completed events.', items: rows.filter((assignment) => getWorkGroup(assignment) === 'completed') },
  ];
  const rejectedAssignments = rows.filter((assignment) => getWorkGroup(assignment) === 'rejected');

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
    if (updatingTaskId !== null) return;
    setUpdatingTaskId(id);
    try {
      await api.put(`/staff/my-tasks/${id}`, { status });
      const updatedTasks = tasks.map((task) => task.id === id ? { ...task, status } : task);
      setTasks(updatedTasks);
      setRows((current) => current.map((assignment) => assignment.event_id === selected.event_id
        ? { ...assignment, task_count: updatedTasks.length, completed_task_count: updatedTasks.filter((task) => task.status === 'Completed').length }
        : assignment));
      push(status === 'Completed' ? 'Task completed' : status === 'Blocked' ? 'Problem reported for this task' : status === 'In Progress' ? 'Task started' : 'Task updated');
    }
    catch (e) { push(e.response?.data?.message || 'Failed', 'error'); }
    finally { setUpdatingTaskId(null); }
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
                {['Not Started', 'Assigned'].includes(t.status || 'Not Started') && (
                  <button className="btn btn-gold btn-sm" disabled={updatingTaskId !== null} onClick={() => updateTask(t.id, 'In Progress')}>
                    {updatingTaskId === t.id ? 'Updating…' : 'Start'}
                  </button>
                )}
                {['Blocked', 'Delayed'].includes(t.status) && (
                  <button className="btn btn-gold btn-sm" disabled={updatingTaskId !== null} onClick={() => updateTask(t.id, 'In Progress')}>
                    {updatingTaskId === t.id ? 'Updating…' : 'Resume'}
                  </button>
                )}
                {t.status !== 'Completed' && (
                  <button className="btn btn-primary btn-sm" disabled={updatingTaskId !== null} onClick={() => updateTask(t.id, 'Completed')}>
                    {updatingTaskId === t.id ? 'Updating…' : 'Complete'}
                  </button>
                )}
                {!['Completed', 'Blocked'].includes(t.status) && (
                  <button className="btn btn-danger btn-sm" disabled={updatingTaskId !== null} onClick={() => updateTask(t.id, 'Blocked')}>
                    {updatingTaskId === t.id ? 'Updating…' : 'Report Problem'}
                  </button>
                )}
                {t.status === 'Completed' && <span className="task-complete-note">Task complete — no further action needed.</span>}
              </div>
            )}
          </div>
        ))}
        {!tasks.length && <p style={{ color: 'var(--gray)' }}>No tasks for this event yet.</p>}
      </div>
    );
  }

  return (
    <div className="staff-work-page">
      <header className="staff-work-heading">
        <div>
          <span className="staff-work-eyebrow">YOUR WORKSPACE</span>
          <h2 className="serif">My Assigned Work</h2>
          <p>Review new assignments, continue active work, and revisit completed events.</p>
        </div>
        <div className="staff-work-total"><strong>{rows.length}</strong><span>total assignments</span></div>
      </header>

      {!rows.length ? (
        <div className="staff-work-empty card">
          <span className="staff-work-empty-icon" aria-hidden="true">✦</span>
          <h3>No assignments yet</h3>
          <p>New work assigned to you will appear here.</p>
        </div>
      ) : (
        <div className="staff-work-groups">
          {workGroups.map((group) => (
            <section key={group.id} className={`staff-work-group staff-work-group-${group.id}`}>
              <div className="staff-work-group-heading">
                <div className="staff-work-group-title">
                  <span className="staff-work-group-marker" aria-hidden="true" />
                  <h3>{group.title}</h3>
                  <span className="staff-work-count">{group.items.length}</span>
                </div>
                <p>{group.description}</p>
              </div>
              <div className="staff-work-list">
                {group.items.map((assignment) => (
                  <article key={assignment.id} className="staff-work-card">
                    <div className="staff-work-card-top">
                      <div className="staff-work-event-title">
                        {assignment.event_code && <span className="staff-work-event-code">{assignment.event_code}</span>}
                        <h4>{assignment.event_name}</h4>
                      </div>
                      <span className={`staff-work-status staff-work-status-${group.id}`}>
                        {group.id === 'new' ? 'New assignment' : group.id === 'completed' ? 'Completed' : 'In progress'}
                      </span>
                    </div>
                    <div className="staff-work-meta">
                      <span><strong>Date</strong>{fmtDate(assignment.event_date)}</span>
                      <span><strong>Venue</strong>{assignment.venue || assignment.location || 'Not specified'}</span>
                    </div>
                    <div className="staff-work-role">
                      <span className="staff-work-role-icon" aria-hidden="true">✦</span>
                      <span><strong>{assignment.assigned_role || 'Event Staff'}</strong>{assignment.responsibility || 'Assigned event support'}</span>
                    </div>
                    <div className="staff-work-card-footer">
                      <span className="staff-work-response">
                        Response: <StatusBadge status={assignment.response_status || 'Pending'} />
                      </span>
                      <button className="btn btn-primary btn-sm" onClick={() => openEvent(assignment)}>
                        {group.id === 'new' ? 'Review assignment' : group.id === 'completed' ? 'View details' : 'Continue work'}
                        <span aria-hidden="true">→</span>
                      </button>
                    </div>
                  </article>
                ))}
                {!group.items.length && <div className="staff-work-group-empty">No {group.title.toLowerCase()} right now.</div>}
              </div>
            </section>
          ))}
        </div>
      )}

      {!!rejectedAssignments.length && (
        <details className="staff-work-rejected">
          <summary>Rejected assignments <span>{rejectedAssignments.length}</span></summary>
          <div className="staff-work-rejected-list">
            {rejectedAssignments.map((assignment) => (
              <div key={assignment.id} className="staff-work-rejected-item">
                <strong>{assignment.event_name}</strong>
                <span>{fmtDate(assignment.event_date)} · {assignment.rejection_reason || 'No reason provided'}</span>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
