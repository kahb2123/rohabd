import React, { useEffect, useState, useCallback } from 'react';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import Loading from '../../components/common/Loading';
import StatusBadge from '../../components/common/StatusBadge';

const CATEGORIES = ['Before Work', 'Work in Progress', 'Installation', 'Decoration Setup', 'Sound System Setup', 'Lighting Setup', 'Final Preparation', 'Completed Work', 'Problem or Damage Report'];
const STATUSES = ['In Progress', 'Completed', 'Delayed', 'Blocked', 'Not Started'];

export default function StaffProgress() {
  const [assignments, setAssignments] = useState([]);
  const [eventId, setEventId] = useState('');
  const [taskId, setTaskId] = useState('');
  const [tasks, setTasks] = useState([]);
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Work in Progress');
  const [progressStatus, setProgressStatus] = useState('In Progress');
  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [myProgress, setMyProgress] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ progress_status: 'In Progress', category: 'Work in Progress', description: '' });
  const [savingEdit, setSavingEdit] = useState(false);
  const [loading, setLoading] = useState(true);
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [a, b] = await Promise.all([api.get('/staff/my-assignments'), api.get('/staff/my-progress')]);
      setAssignments(a.data.data.filter((assignment) => assignment.response_status === 'Accepted')); setMyProgress(b.data.data);
    } catch { push('Failed', 'error'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (eventId) api.get(`/staff/my-events/${eventId}/tasks`).then((r) => setTasks(r.data.data)).catch(() => setTasks([]));
    else setTasks([]);
  }, [eventId]);

  const onFiles = (e) => {
    const f = Array.from(e.target.files);
    setFiles(f);
    setPreviews(f.map((x) => ({ name: x.name, url: URL.createObjectURL(x), type: x.type })));
  };

  const upload = async () => {
    if (!eventId) { push('Select an event', 'error'); return; }
    if (!files.length && !description.trim()) { push('Add a description or file', 'error'); return; }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('event_id', eventId);
      fd.append('staff_id', JSON.parse(sessionStorage.getItem('rohab_user')).staff_id);
      if (taskId) fd.append('task_id', taskId);
      fd.append('description', description);
      fd.append('category', category);
      fd.append('progress_status', progressStatus);
      files.forEach((f) => fd.append('files', f));
      await api.post('/progress/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      push('Upload successful');
      setFiles([]); setPreviews([]); setDescription(''); setProgressStatus('In Progress');
      load();
    } catch (e) {
      push(e.response?.data?.message || 'Upload failed. Please retry.', 'error');
    } finally { setUploading(false); }
  };

  const startEdit = (u) => {
    setEditingId(u.id);
    setEditForm({ progress_status: u.progress_status || 'In Progress', category: u.category || 'Work in Progress', description: u.description || '' });
  };

  const saveEdit = async (u) => {
    setSavingEdit(true);
    try {
      await api.put(`/progress/updates/${u.id}/own`, editForm);
      push('Progress updated'); setEditingId(null); load();
    } catch (e) { push(e.response?.data?.message || 'Update failed', 'error'); }
    finally { setSavingEdit(false); }
  };

  if (loading && !assignments.length) return <Loading />;
  const staffId = JSON.parse(sessionStorage.getItem('rohab_user') || '{}').staff_id;

  return (
    <div>
      <h2 className="serif" style={{ color: 'var(--burgundy)' }}>My Work Progress</h2>
      <p style={{ color: 'var(--gray)', fontSize: 13 }}>Staff work-progress photos and videos are automatically deleted after 7 days.</p>

      <div className="card" style={{ padding: 18, margin: '14px 0' }}>
        <div className="form-group">
          <label>Event</label>
          <select className="form-control" value={eventId} onChange={(e) => setEventId(e.target.value)}>
            <option value="">Select assigned event</option>
            {assignments.map((a) => <option key={a.id} value={a.event_id}>{a.event_name} ({a.event_date})</option>)}
          </select>
        </div>
        {tasks.length > 0 && (
          <div className="form-group">
            <label>Task (optional)</label>
            <select className="form-control" value={taskId} onChange={(e) => setTaskId(e.target.value)}>
              <option value="">None</option>
              {tasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
          </div>
        )}
        <div className="form-group">
          <label>Category</label>
          <select className="form-control" value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label>Status</label>
          <select className="form-control" value={progressStatus} onChange={(e) => setProgressStatus(e.target.value)}>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label>Description</label>
          <textarea className="form-control" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Wedding stage installation started" />
        </div>

        <div className="upload-zone">
          <label style={{ fontWeight: 600 }}>Take Photo / Video or Choose Files</label>
          <div>
            <input type="file" accept="image/*" capture="environment" multiple onChange={onFiles} />
          </div>
          <div>
            <input type="file" accept="video/*" capture="environment" onChange={onFiles} />
          </div>
          <div style={{ fontSize: 13, color: 'var(--gray)' }}>You can select multiple photos. Videos up to 50MB.</div>
          {previews.length > 0 && (
            <div className="media-preview">
              {previews.map((p, i) => (
                p.type.startsWith('video')
                  ? <video key={i} src={p.url} muted />
                  : <img key={i} src={p.url} alt={p.name} />
              ))}
            </div>
          )}
        </div>

        <div className="staff-actions">
          <button className="btn btn-primary" onClick={upload} disabled={uploading}>{uploading ? 'Uploading...' : 'Upload Progress'}</button>
        </div>
      </div>

      <h4 style={{ color: 'var(--burgundy)' }}>My Recent Updates</h4>
      {myProgress.map((u) => (
        <div key={u.id} className="card progress-item">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><strong>{u.event_name}</strong><span style={{ display: 'flex', gap: 6, alignItems: 'center' }}><StatusBadge status={u.progress_status || 'In Progress'} /><span style={{ fontSize: 12, color: 'var(--gray)' }}>{u.category}</span></span></div>
          {editingId === u.id ? (
            <div style={{ marginTop: 10 }}>
              <div className="form-row">
                <div className="form-group"><label>Status</label>
                  <select className="form-control" value={editForm.progress_status} onChange={(e) => setEditForm({ ...editForm, progress_status: e.target.value })}>
                    {STATUSES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div className="form-group"><label>Category</label>
                  <select className="form-control" value={editForm.category} onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}>
                    {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-group"><label>Description / Notes</label>
                <textarea className="form-control" value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-primary btn-sm" disabled={savingEdit} onClick={() => saveEdit(u)}>{savingEdit ? 'Saving…' : 'Save Changes'}</button>
                <button className="btn btn-outline btn-sm" onClick={() => setEditingId(null)}>Cancel</button>
              </div>
            </div>
          ) : (
            <>
              {u.description && <p style={{ fontSize: 14 }}>{u.description}</p>}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, color: 'var(--gray)' }}>{new Date(u.created_at).toLocaleString('en-GB', { timeZone: 'Africa/Addis_Ababa' })}</span>
                <button className="btn btn-primary btn-sm" onClick={() => startEdit(u)}>Edit Status</button>
              </div>
            </>
          )}
        </div>
      ))}
    </div>
  );
}