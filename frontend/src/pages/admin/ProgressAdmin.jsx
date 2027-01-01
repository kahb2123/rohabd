import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import Loading from '../../components/common/Loading';
import Modal from '../../components/common/Modal';
import StatusBadge from '../../components/common/StatusBadge';

export default function ProgressAdmin() {
  const [searchParams] = useSearchParams();
  const [events, setEvents] = useState([]);
  const [rows, setRows] = useState([]);
  const [eventId, setEventId] = useState(() => searchParams.get('event') || '');
  const [category, setCategory] = useState('');
  const [media, setMedia] = useState(null);
  const [blobUrls, setBlobUrls] = useState({});
  const [lightbox, setLightbox] = useState(null);
  const [loading, setLoading] = useState(true);
  const { push } = useToast();

  useEffect(() => { api.get('/events').then((r) => setEvents(r.data.data)).catch(() => {}); }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await api.get('/progress/updates', { params: { event_id: eventId, category, limit: 100 } }); setRows(r.data.data); }
    catch { push('Failed', 'error'); }
    finally { setLoading(false); }
  }, [eventId, category, push]);
  useEffect(() => { load(); }, [load]);
  // Refetch when returning to this tab so staff status changes show without a manual reload
  useEffect(() => {
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [load]);

  const openDetail = async (update) => {
    try {
      const r = await api.get(`/progress/updates/${update.id}/media`);
      const items = r.data.data;
      const next = { ...blobUrls };
      await Promise.all(items.map(async (m) => {
        if (next[m.id]) return;
        try {
          const res = await api.get(`/progress/media/${m.id}`, { responseType: 'blob' });
          next[m.id] = URL.createObjectURL(res.data);
        } catch (e) { /* keep empty */ }
      }));
      setBlobUrls(next);
      setMedia({ update, items });
    } catch { push('Failed', 'error'); }
  };

  const getUrl = (id) => blobUrls[id] || '';

  const runCleanup = async () => {
    try { const r = await api.post('/progress/cleanup/run'); push(`Cleanup: ${r.data.data.deleted} deleted, ${r.data.data.failed} failed`); load(); }
    catch (e) { push(e.response?.data?.message || 'Failed', 'error'); }
  };

  if (loading && !rows.length) return <Loading />;
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 className="serif" style={{ color: 'var(--burgundy)' }}>Work Progress &amp; Media</h2>
        <span style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-gold btn-sm" onClick={load}>Refresh</button>
          <button className="btn btn-outline btn-sm" onClick={runCleanup}>Run Cleanup Now</button>
        </span>
      </div>
      <p style={{ color: 'var(--gray)', fontSize: 13 }}>Staff work-progress photos and videos are automatically deleted after 7 days.</p>
      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', padding: '4px 2px 12px' }}>
        <button className={`btn btn-sm ${!eventId ? 'btn-primary' : 'btn-outline'}`} style={{ whiteSpace: 'nowrap' }} onClick={() => setEventId('')}>All Events</button>
        {events.map((e) => (
          <button key={e.id} className={`btn btn-sm ${String(eventId) === String(e.id) ? 'btn-primary' : 'btn-outline'}`} style={{ whiteSpace: 'nowrap' }} onClick={() => setEventId(String(e.id))}>
            {e.event_name}
          </button>
        ))}
      </div>
      <div className="toolbar">
        <input className="form-control" style={{ maxWidth: 220 }} placeholder="Category" value={category} onChange={(e) => setCategory(e.target.value)} />
      </div>

      <div className="card table-wrap">
        <table className="data-table">
          <thead>
            <tr><th>Event</th><th>Staff</th><th>Category</th><th>Status</th><th>Date</th><th>Notes</th><th>Media</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id}>
                <td><strong>{u.event_name}</strong></td>
                <td>{u.staff_name}</td>
                <td>{u.category}</td>
                <td>
                  <StatusBadge status={u.progress_status || 'In Progress'} />
                  {u.flagged ? <span className="badge badge-pending" style={{ marginLeft: 6 }}>Flagged</span> : null}
                </td>
                <td style={{ whiteSpace: 'nowrap' }}>{new Date(u.created_at).toLocaleString('en-GB', { timeZone: 'Africa/Addis_Ababa' })}</td>
                <td>{u.description || <span style={{ color: 'var(--gray)' }}>—</span>}</td>
                <td>{u.media_count || 0}</td>
                <td>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button className="btn btn-primary btn-sm" onClick={() => openDetail(u)}>View Detail</button>
                  </div>
                </td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan="8" style={{ textAlign: 'center' }}>No progress updates yet.</td></tr>}
          </tbody>
        </table>
      </div>

      <Modal open={!!media} onClose={() => setMedia(null)} title={media ? `Work Progress — ${media.update.event_name}` : 'Media'} wide>
        {media && (
          <div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
              <StatusBadge status={media.update.progress_status || 'In Progress'} />
              <span style={{ fontSize: 13, color: 'var(--gray)' }}>
                {media.update.staff_name} · {media.update.category} · {new Date(media.update.created_at).toLocaleString('en-GB', { timeZone: 'Africa/Addis_Ababa' })}
              </span>
              {media.update.flagged ? <span className="badge badge-pending">Flagged</span> : null}
            </div>
            <h4 style={{ margin: '0 0 6px', color: 'var(--burgundy)' }}>Work Progress Notes</h4>
            {media.update.description ? <p style={{ marginTop: 0 }}>{media.update.description}</p> : <p style={{ color: 'var(--gray)', marginTop: 0 }}>No notes (media only).</p>}
            {media.update.management_comment && (
              <>
                <h4 style={{ margin: '14px 0 6px', color: 'var(--burgundy)' }}>Management Comment</h4>
                <p style={{ marginTop: 0 }}>{media.update.management_comment}</p>
              </>
            )}
            <h4 style={{ margin: '14px 0 8px', color: 'var(--burgundy)' }}>Photo / Video</h4>
            <div className="gallery-grid">
              {media.items.map((m) => (
                <div key={m.id} className="gallery-item" onClick={() => setLightbox(m)}>
                  {m.media_type === 'video'
                    ? <video src={getUrl(m.id)} muted />
                    : <img src={getUrl(m.id)} alt="progress" />}
                  <div style={{ position: 'absolute', bottom: 4, left: 6, color: '#fff', fontSize: 11, textShadow: '0 1px 3px #000' }}>{m.expiry_label}</div>
                </div>
              ))}
              {!media.items.length && <p style={{ color: 'var(--gray)' }}>No photo/video for this update (media is optional, or it may have expired).</p>}
            </div>
          </div>
        )}
      </Modal>

      {lightbox && (
        <div className="lightbox" onClick={() => setLightbox(null)}>
          <button className="lightbox-close" onClick={() => setLightbox(null)}>&times;</button>
          {lightbox.media_type === 'video'
            ? <video src={getUrl(lightbox.id)} controls autoPlay onClick={(e) => e.stopPropagation()} />
            : <img src={getUrl(lightbox.id)} alt="progress" onClick={(e) => e.stopPropagation()} />}
        </div>
      )}
    </div>
  );
}