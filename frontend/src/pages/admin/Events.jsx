import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useParams } from 'react-router-dom';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import Loading from '../../components/common/Loading';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import '../../styles/event-details.css';

const STATUSES = ['Planned', 'Confirmed', 'In Preparation', 'In Progress', 'Completed', 'Cancelled'];
const ISSUE_LABELS = { Lost: 'Missing / Lost', Damaged: 'Damaged', 'Maintenance Transfer': 'Needs Maintenance' };
const currency = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const formatMoney = (value) => {
  const amount = Number(value);
  return Number.isFinite(amount) ? `${currency.format(amount)} ETB` : '—';
};

const formatTime = (value) => {
  if (!value) return '';
  const match = String(value).match(/^(\d{1,2}):(\d{2})/);
  if (!match) return String(value);
  const date = new Date(2000, 0, 1, Number(match[1]), Number(match[2]));
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
};

const formatEventDate = (dateValue, startTime, endTime) => {
  if (!dateValue) return 'Date to be confirmed';
  const dateText = dateValue instanceof Date ? dateValue.toISOString().slice(0, 10) : String(dateValue).slice(0, 10);
  const [year, month, day] = dateText.split('-').map(Number);
  if (!year || !month || !day) return String(dateValue);
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  const dateLabel = new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  }).format(date);
  const start = formatTime(startTime);
  const end = formatTime(endTime);
  return `${dateLabel}${start ? ` at ${start}${end ? ` – ${end}` : ''}` : ''}`;
};

const formatTimestamp = (value) => value
  ? new Date(value).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
    timeZone: 'Africa/Addis_Ababa',
  })
  : '';

const getVenue = (venueValue, locationValue) => {
  const venue = String(venueValue || '').trim();
  const location = String(locationValue || '').trim();
  if (!venue) return location || 'Venue to be confirmed';
  if (!location || venue.toLocaleLowerCase() === location.toLocaleLowerCase()) return venue;
  return `${venue} — ${location}`;
};

const getInitials = (name) => String(name || '')
  .trim()
  .split(/\s+/)
  .slice(0, 2)
  .map((part) => part[0])
  .join('')
  .toUpperCase();

const getTaskTone = (status) => ({
  Blocked: 'blocked',
  Delayed: 'blocked',
  Assigned: 'assigned',
  Completed: 'completed',
  'In Progress': 'progress',
  'Not Started': 'pending',
}[status] || 'pending');

function EventDetailsModal({ detail, onClose, onRefresh, onStatusChange, children }) {
  if (!detail) return null;
  return (
    <div className="event-detail-overlay" onClick={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="event-detail-modal" role="dialog" aria-modal="true" aria-labelledby="event-detail-title">
        <header className="event-detail-header">
          <div className="event-detail-title-wrap">
            <h2 id="event-detail-title">{detail.event_name}</h2>
            <StatusBadge status={detail.status} />
          </div>
          <div className="event-detail-header-actions">
            <button type="button" className="event-refresh-button" onClick={onRefresh} aria-label="Refresh event details" title="Refresh event details">
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16.5 9.2A6.6 6.6 0 0 0 4.7 6.6L3 8.3M3 8.3V4.7M3 8.3h3.6M3.5 10.8a6.6 6.6 0 0 0 11.8 2.6l1.7-1.7m0 0v3.6m0-3.6h-3.6" /></svg>
              <span>Refresh</span>
            </button>
            <label className="sr-only" htmlFor="event-detail-status">Event status</label>
            <select id="event-detail-status" className="event-status-select" value={detail.status} onChange={(event) => onStatusChange(detail.id, event.target.value)}>
              {STATUSES.map((status) => <option key={status}>{status}</option>)}
            </select>
            <button type="button" className="event-close-button" onClick={onClose} aria-label="Close event details">
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" /></svg>
            </button>
          </div>
        </header>
        <div className="event-detail-body">{children}</div>
      </section>
    </div>
  );
}

export default function Events() {
  const { id: routeEventId } = useParams();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null);
  const [progressUpdates, setProgressUpdates] = useState([]);
  const [progressLoading, setProgressLoading] = useState(false);
  const [selectedProgress, setSelectedProgress] = useState(null);
  const [progressMediaLoading, setProgressMediaLoading] = useState(false);
  const [mediaPreview, setMediaPreview] = useState(null);
  const [mediaPreviewLoading, setMediaPreviewLoading] = useState(null);
  const mediaPreviewRef = useRef(null);
  const progressRequestRef = useRef(0);
  const attachmentRequestRef = useRef(0);
  const previewRequestRef = useRef(0);
  const [bom, setBom] = useState(null);
  const [bomIssues, setBomIssues] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [bomForm, setBomForm] = useState({ item_id: '', material_name: '', quantity_required: 1, unit: 'pcs' });
  const [reviewNotes, setReviewNotes] = useState('');
  const [bulkQty, setBulkQty] = useState(1);
  const [addingAll, setAddingAll] = useState(false);
  const { push } = useToast();

  useEffect(() => { mediaPreviewRef.current = mediaPreview; }, [mediaPreview]);
  useEffect(() => () => {
    if (mediaPreviewRef.current?.url) URL.revokeObjectURL(mediaPreviewRef.current.url);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await api.get('/events'); setRows(r.data.data); }
    catch { push('Failed', 'error'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (routeEventId) openDetail(Number(routeEventId));
  }, [routeEventId]);

  const loadBom = async (eventId) => {
    try {
      const [b, inv, iss] = await Promise.all([
        api.get(`/bom/events/${eventId}`),
        api.get('/inventory/items', { params: { limit: 100 } }),
        api.get(`/bom/events/${eventId}/issues`).catch(() => ({ data: { data: [] } })),
      ]);
      setBom(b.data.data); setInventory(inv.data.data); setBomIssues(iss.data.data || []);
    } catch { setBom(null); setBomIssues([]); }
  };

  const clearMediaPreview = () => {
    previewRequestRef.current += 1;
    setMediaPreview((current) => {
      if (current?.url) URL.revokeObjectURL(current.url);
      return null;
    });
  };

  const viewProgressMedia = async (update) => {
    const requestId = ++attachmentRequestRef.current;
    clearMediaPreview();
    setSelectedProgress({ update, items: [] });
    setProgressMediaLoading(true);
    try {
      const r = await api.get(`/progress/updates/${update.id}/media`);
      if (requestId === attachmentRequestRef.current) setSelectedProgress({ update, items: r.data.data });
    } catch (e) {
      if (requestId === attachmentRequestRef.current) {
        setSelectedProgress(null);
        push(e.response?.data?.message || 'Failed to load progress attachments', 'error');
      }
    } finally {
      if (requestId === attachmentRequestRef.current) setProgressMediaLoading(false);
    }
  };

  const previewProgressMedia = async (item) => {
    const requestId = ++previewRequestRef.current;
    setMediaPreviewLoading(item.id);
    try {
      const r = await api.get(`/progress/media/${item.id}`, { responseType: 'blob' });
      if (requestId !== previewRequestRef.current) return;
      const url = URL.createObjectURL(r.data);
      setMediaPreview((current) => {
        if (current?.url) URL.revokeObjectURL(current.url);
        return { ...item, url };
      });
    } catch (e) {
      if (requestId === previewRequestRef.current) push(e.response?.data?.message || 'Failed to load attachment', 'error');
    } finally {
      if (requestId === previewRequestRef.current) setMediaPreviewLoading(null);
    }
  };

  const closeProgressMedia = () => {
    attachmentRequestRef.current += 1;
    clearMediaPreview();
    setSelectedProgress(null);
    setProgressMediaLoading(false);
  };

  const loadProgress = async (eventId) => {
    const requestId = ++progressRequestRef.current;
    setProgressLoading(true);
    try {
      const r = await api.get('/progress/updates', { params: { event_id: eventId, limit: 100 } });
      if (requestId === progressRequestRef.current) setProgressUpdates(r.data.data);
    } catch (e) {
      if (requestId === progressRequestRef.current) {
        push(e.response?.data?.message || 'Failed to load staff progress updates', 'error');
        setProgressUpdates([]);
      }
    } finally {
      if (requestId === progressRequestRef.current) setProgressLoading(false);
    }
  };

  const openDetail = async (id) => {
    try {
      const r = await api.get(`/events/${id}`);
      setDetail(r.data.data);
      loadBom(id);
      loadProgress(id);
    } catch (e) { push(e.response?.data?.message || 'Failed to load event details', 'error'); }
  };
  const setStatus = async (id, status) => {
    try { await api.put(`/events/${id}`, { ...detail, status }); push('Updated'); openDetail(id); load(); }
    catch (e) { push(e.response?.data?.message || 'Failed', 'error'); }
  };

  const addBomItem = async (e) => {
    e.preventDefault();
    if (!detail) return;
    if (!bomForm.item_id && !bomForm.material_name.trim()) { push('Select an item or enter a material name', 'error'); return; }
    try {
      await api.post(`/bom/events/${detail.id}/items`, {
        item_id: bomForm.item_id || null,
        material_name: bomForm.material_name || undefined,
        quantity_required: Number(bomForm.quantity_required),
        unit: bomForm.unit || undefined,
      });
      push('Material added'); setBomForm({ item_id: '', material_name: '', quantity_required: 1, unit: 'pcs' }); loadBom(detail.id);
    } catch (err) { push(err.response?.data?.message || 'Failed', 'error'); }
  };

  const addAllBomItems = async () => {
    if (!detail) return;
    const qty = Number(bulkQty) || 1;
    if (!confirm(`Add ALL ${inventory.length} inventory items to this BoM at quantity ${qty} each? Items already listed will be skipped.`)) return;
    setAddingAll(true);
    try {
      const r = await api.post(`/bom/events/${detail.id}/items/bulk`, { all: true, quantity_required: qty });
      const { added, skipped } = r.data.data || {};
      push(added ? `${added} item(s) added${skipped ? `, ${skipped} already present (skipped)` : ''}` : 'All inventory items are already in this BoM');
      loadBom(detail.id);
    } catch (err) { push(err.response?.data?.message || 'Failed', 'error'); }
    finally { setAddingAll(false); }
  };

  const bomQuickStatus = async (item, status) => {
    try { await api.put(`/bom/items/${item.id}`, { status, quantity_prepared: item.quantity_required }); push('Updated'); if (detail) loadBom(detail.id); }
    catch (err) { push(err.response?.data?.message || 'Failed', 'error'); }
  };

  const bomRemove = async (item) => {
    try { await api.delete(`/bom/items/${item.id}`); push('Removed'); if (detail) loadBom(detail.id); }
    catch (err) { push(err.response?.data?.message || 'Failed', 'error'); }
  };

  const reviewBom = async (action) => {
    if (!detail) return;
    if (action === 'reject' && !reviewNotes.trim()) { push('Please give a reason for rejecting', 'error'); return; }
    try {
      await api.post(`/bom/events/${detail.id}/review`, { action, notes: reviewNotes || undefined });
      push(action === 'approve' ? 'BoM approved — inventory reserved' : 'BoM rejected');
      setReviewNotes(''); loadBom(detail.id);
    } catch (err) { push(err.response?.data?.message || 'Failed', 'error'); }
  };

  if (loading && !rows.length) return <Loading />;
  return (
    <div>
      <h2 className="serif" style={{ color: 'var(--burgundy)' }}>Events Management</h2>
      <div className="card table-wrap" style={{ marginTop: 16 }}>
        <table className="data-table">
          <thead><tr><th>Code</th><th>Event</th><th>Customer</th><th>Date</th><th>Venue</th><th>Staff</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id}>
                <td>{e.event_code}</td><td>{e.event_name}</td><td>{e.customer_name}</td><td>{e.event_date}</td>
                <td>{e.venue}</td><td>{e.staff_count}</td><td><StatusBadge status={e.status} /></td>
                <td><button className="btn btn-outline btn-sm" onClick={() => openDetail(e.id)}>Details</button></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan="8" style={{ textAlign: 'center' }}>No events</td></tr>}
          </tbody>
        </table>
      </div>

      <EventDetailsModal
        detail={detail}
        onClose={() => setDetail(null)}
        onRefresh={() => detail && openDetail(detail.id)}
        onStatusChange={setStatus}
      >
        {detail && (
          <div className="event-details-content">
            <section className="event-overview-card">
              <div className="event-overview-heading">
                <span className="event-section-kicker">Event overview</span>
                <span className="event-code">{detail.event_code}</span>
              </div>
              <div className="event-overview-grid">
                <div className="event-overview-item">
                  <span className="event-overview-label">Customer</span>
                  <strong>{detail.customer_name || '—'}</strong>
                  {detail.customer_phone && (
                    <div className="event-contact-actions">
                      <a href={`tel:${String(detail.customer_phone).replace(/[^\d+]/g, '')}`} className="event-contact-link">
                        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.2 2.8h2.3l1.1 3.4-1.5 1.4a12 12 0 0 0 5.3 5.3l1.4-1.5 3.4 1.1v2.3a1.4 1.4 0 0 1-1.5 1.4A13.2 13.2 0 0 1 3.8 4.3a1.4 1.4 0 0 1 1.4-1.5Z" /></svg>
                        {detail.customer_phone}
                      </a>
                      <a href={`https://wa.me/${String(detail.customer_phone).replace(/\D/g, '').replace(/^0/, '251')}`} target="_blank" rel="noreferrer" className="event-whatsapp-link">WhatsApp</a>
                    </div>
                  )}
                </div>
                <div className="event-overview-item">
                  <span className="event-overview-label">Date &amp; time</span>
                  <strong>{formatEventDate(detail.event_date, detail.start_time, detail.end_time)}</strong>
                </div>
                <div className="event-overview-item">
                  <span className="event-overview-label">Venue</span>
                  <strong>{getVenue(detail.venue, detail.location)}</strong>
                </div>
                <div className="event-overview-item event-services-item">
                  <span className="event-overview-label">Services</span>
                  {detail.services?.length ? (
                    <div className="event-service-tags">
                      {[...new Map(detail.services.map((service) => [service.name.toLocaleLowerCase(), service.name])).values()].map((service) => (
                        <span className="event-service-tag" key={service}>{service}</span>
                      ))}
                    </div>
                  ) : <strong>—</strong>}
                </div>
                <div className="event-overview-item">
                  <span className="event-overview-label">Budget</span>
                  <strong>{detail.event_budget !== null && detail.event_budget !== undefined ? formatMoney(detail.event_budget) : '—'}</strong>
                </div>
              </div>
            </section>

            <section className="event-detail-section">
              <div className="event-section-heading">
                <div>
                  <span className="event-section-kicker">Team</span>
                  <h3>Staff assignments &amp; responses</h3>
                </div>
                <span className="event-section-count">{detail.staff.length} assigned</span>
              </div>
              {detail.staff.length ? (
                <div className="event-staff-grid">
                  {detail.staff.map((staffMember) => {
                    const meta = [staffMember.assigned_role, staffMember.responsibility]
                      .map((value) => String(value || '').trim())
                      .filter((value, index, values) => value && values.findIndex((other) => other.toLocaleLowerCase() === value.toLocaleLowerCase()) === index);
                    return (
                      <article key={staffMember.id} className="event-staff-card">
                        <div className="event-staff-avatar">{getInitials(staffMember.full_name)}</div>
                        <div className="event-staff-copy">
                          <strong>{staffMember.full_name}</strong>
                          {meta.length > 0 && <span className="event-staff-meta">{meta.join(' · ')}</span>}
                          <span className="event-response-time">
                            {staffMember.response_status === 'Pending'
                              ? 'Awaiting response'
                              : `Responded ${formatTimestamp(staffMember.responded_at)}`}
                          </span>
                          {staffMember.response_status === 'Rejected' && (
                            <span className="event-rejection-reason">{staffMember.rejection_reason || 'No reason provided'}</span>
                          )}
                        </div>
                        <StatusBadge status={staffMember.response_status || 'Pending'} />
                      </article>
                    );
                  })}
                </div>
              ) : <p className="event-empty-state">No staff assigned yet.</p>}
            </section>

            <section className="event-detail-section">
              <div className="event-section-heading event-task-heading">
                <div>
                  <span className="event-section-kicker">Execution</span>
                  <h3>Tasks ({detail.tasks.filter((task) => task.status === 'Completed').length}/{detail.tasks.length} completed)</h3>
                </div>
                <div className="event-task-progress" aria-label={`${detail.tasks.filter((task) => task.status === 'Completed').length} of ${detail.tasks.length} tasks completed`}>
                  <div className="event-task-progress-track">
                    <span style={{ width: `${detail.tasks.length ? (detail.tasks.filter((task) => task.status === 'Completed').length / detail.tasks.length) * 100 : 0}%` }} />
                  </div>
                </div>
              </div>
              {detail.tasks.length ? (
                <div className="event-task-list">
                  {detail.tasks.map((task) => {
                    const tone = getTaskTone(task.status);
                    return (
                      <div key={task.id} className="event-task-row">
                        <span className={`event-task-check event-task-check--${tone}`} aria-hidden="true">
                          {task.status === 'Completed' ? '✓' : task.status === 'Blocked' ? '!' : ''}
                        </span>
                        <span className="event-task-title">{task.title}</span>
                        <span className={`event-task-status event-task-status--${tone}`}>{task.status}</span>
                      </div>
                    );
                  })}
                </div>
              ) : <p className="event-empty-state">No tasks assigned to this event.</p>}
            </section>

            <section className="event-detail-section">
              <div className="event-section-heading">
                <div>
                  <span className="event-section-kicker">Field updates</span>
                  <h3>Staff work progress</h3>
                </div>
                <span className="event-section-count">{progressUpdates.length} updates</span>
              </div>
              {progressLoading ? <p className="event-empty-state">Loading staff updates…</p> : progressUpdates.length ? (
                <div className="event-progress-timeline">
                  {progressUpdates.map((update) => (
                    <article key={update.id} className="event-progress-card">
                      <span className="event-progress-marker" aria-hidden="true" />
                      <div className="event-progress-card-header">
                        <div>
                          <strong>{update.staff_name}</strong>
                          <span className="event-progress-category">{update.category}</span>
                        </div>
                        <div className="event-progress-badges">
                          <StatusBadge status={update.progress_status || 'In Progress'} />
                          {update.flagged ? <span className="event-flagged-badge">Flagged</span> : null}
                        </div>
                      </div>
                      <time className="event-progress-time">{formatTimestamp(update.created_at)}</time>
                      {update.description ? <p className="event-progress-description">{update.description}</p> : <p className="event-progress-description event-progress-muted">No notes provided.</p>}
                      {update.management_comment && <p className="event-management-comment"><strong>Management:</strong> {update.management_comment}</p>}
                      {update.media_count > 0 && <button className="btn btn-outline btn-sm" onClick={() => viewProgressMedia(update)}>View photos/videos ({update.media_count})</button>}
                    </article>
                  ))}
                </div>
              ) : <p className="event-empty-state">No staff progress updates yet.</p>}
            </section>

            <section className="event-detail-section event-compact-section">
              <h3>Equipment</h3>
            {detail.reservations.length ? detail.reservations.map((r) => <p key={r.id} style={{ fontSize: 14 }}>{r.item_name} × {r.quantity} ({r.status})</p>) : <p style={{ color: 'var(--gray)' }}>None reserved</p>}
            <h3>Bill of Materials (BoM)</h3>
            {bom ? (
              <div>
                <p style={{ fontSize: 13, color: 'var(--gray)' }}>
                  {bom.summary.total_items} materials · {bom.summary.pending} pending · {bom.summary.preparing} preparing · {bom.summary.prepared} prepared · {bom.summary.ready} ready · <StatusBadge status={bom.event?.bom_status || 'Not Submitted'} />
                </p>
                {bom.event?.bom_status === 'Rejected' && bom.event?.bom_review_notes && (
                  <p style={{ fontSize: 13, color: '#a33' }}>Rejection reason: {bom.event.bom_review_notes}</p>
                )}
                {bom.event?.bom_returned_at && (
                  <p style={{ fontSize: 13, color: '#2e7d32' }}>✓ Materials returned to store on {new Date(bom.event.bom_returned_at).toLocaleString('en-GB', { timeZone: 'Africa/Addis_Ababa' })} ({bom.event.status === 'Cancelled' ? 'event cancelled' : 'event completed'}).</p>
                )}
                {bomIssues.length > 0 && (
                  <div style={{ marginTop: 10, padding: 12, border: '1px solid var(--border)', borderRadius: 10, background: '#fdf6ec' }}>
                    <strong style={{ color: 'var(--burgundy)' }}>Reported Issues after completion ({bomIssues.length})</strong>
                    {bomIssues.map((i) => (
                      <p key={i.id} style={{ fontSize: 13, margin: '5px 0' }}>
                        <strong>{ISSUE_LABELS[i.movement_type] || i.movement_type}</strong> — {i.item_code ? `${i.item_code} ` : ''}{i.item_name} × {i.quantity}
                        {i.notes && <span style={{ color: 'var(--gray)' }}> · {i.notes}</span>}
                        <span style={{ color: 'var(--gray)', fontSize: 12 }}> ({i.responsible_name || i.recorded_by_name || ''}{i.date ? ` · ${new Date(i.date).toLocaleString('en-GB', { timeZone: 'Africa/Addis_Ababa' })}` : ''})</span>
                      </p>
                    ))}
                  </div>
                )}
                {bom.items.map((m) => (
                  <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                    <span style={{ fontSize: 14 }}>
                      <strong>{m.material_name}</strong> × {m.quantity_required} {m.unit}
                      {m.item_id ? <span style={{ color: 'var(--gray)' }}> · stock avail: {m.available_quantity}</span> : null}
                      {m.prepared_by_name ? <span style={{ color: 'var(--gray)' }}> · prepared by {m.prepared_by_name}</span> : null}
                    </span>
                    <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexShrink: 0 }}>
                      <StatusBadge status={m.status} />
                      {bom.event?.bom_status !== 'Submitted' && bom.event?.bom_status !== 'Approved' && m.status === 'Pending' && <button className="btn btn-gold btn-sm" onClick={() => bomQuickStatus(m, 'Preparing')}>Start</button>}
                      {bom.event?.bom_status !== 'Submitted' && bom.event?.bom_status !== 'Approved' && m.status === 'Preparing' && <button className="btn btn-gold btn-sm" onClick={() => bomQuickStatus(m, 'Prepared')}>Prepared</button>}
                      {bom.event?.bom_status !== 'Submitted' && bom.event?.bom_status !== 'Approved' && m.status === 'Prepared' && <button className="btn btn-primary btn-sm" onClick={() => bomQuickStatus(m, 'Ready')}>Ready</button>}
                      {bom.event?.bom_status !== 'Submitted' && bom.event?.bom_status !== 'Approved' && <button className="btn btn-danger btn-sm" onClick={() => bomRemove(m)}>Remove</button>}
                    </span>
                  </div>
                ))}
                {!bom.items.length && <p style={{ fontSize: 14, color: 'var(--gray)' }}>No materials yet.</p>}
                {bom.event?.bom_status === 'Submitted' && (
                  <div style={{ marginTop: 14, padding: 14, border: '1px solid var(--border)', borderRadius: 10 }}>
                    <strong style={{ color: 'var(--burgundy)' }}>Review this BoM</strong>
                    <p style={{ fontSize: 13, color: 'var(--gray)' }}>Approving reserves the BoM quantities from available inventory stock.</p>
                    <div className="form-group"><label>Review notes (required to reject)</label>
                      <input className="form-control" value={reviewNotes} onChange={(e) => setReviewNotes(e.target.value)} placeholder="Optional note / rejection reason" />
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="btn btn-primary btn-sm" onClick={() => reviewBom('approve')}>Approve &amp; Deduct Stock</button>
                      <button className="btn btn-danger btn-sm" onClick={() => reviewBom('reject')}>Reject</button>
                    </div>
                  </div>
                )}
                {bom.event?.bom_status !== 'Submitted' && bom.event?.bom_status !== 'Approved' && (
                <form onSubmit={addBomItem} style={{ marginTop: 12 }}>
                  <div className="form-row">
                    <div className="form-group"><label>Inventory Item (optional)</label>
                      <select className="form-control" value={bomForm.item_id} onChange={(e) => {
                        const inv = inventory.find((i) => String(i.id) === e.target.value);
                        setBomForm({ ...bomForm, item_id: e.target.value, material_name: inv ? inv.name : '', unit: inv?.unit || 'pcs' });
                      }}>
                        <option value="">Custom material</option>
                        {inventory.map((i) => <option key={i.id} value={i.id}>{i.item_code} — {i.name} (avail: {i.available_quantity})</option>)}
                      </select>
                    </div>
                    <div className="form-group"><label>Material Name</label>
                      <input className="form-control" value={bomForm.material_name} onChange={(e) => setBomForm({ ...bomForm, material_name: e.target.value })} disabled={!!bomForm.item_id} />
                    </div>
                  </div>
                  <div className="form-row">
                    <div className="form-group"><label>Quantity Required *</label><input className="form-control" type="number" min="0.01" step="any" value={bomForm.quantity_required} onChange={(e) => setBomForm({ ...bomForm, quantity_required: e.target.value })} required /></div>
                    <div className="form-group"><label>Unit</label><input className="form-control" value={bomForm.unit} onChange={(e) => setBomForm({ ...bomForm, unit: e.target.value })} /></div>
                  </div>
                  <button className="btn btn-primary btn-sm">Add Material</button>
                  <span style={{ marginLeft: 12, display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 8 }}>
                    <button type="button" className="btn btn-gold btn-sm" disabled={addingAll || !inventory.length} onClick={addAllBomItems}>
                      {addingAll ? 'Adding all…' : `Add All ${inventory.length} Inventory Items`}
                    </button>
                    <label style={{ fontSize: 13, color: 'var(--gray)' }}>Qty each
                      <input className="form-control" type="number" min="0.01" step="any" value={bulkQty} onChange={(e) => setBulkQty(e.target.value)} style={{ width: 80, display: 'inline-block', marginLeft: 6, padding: '6px 8px' }} />
                    </label>
                  </span>
                </form>
                )}
              </div>
            ) : <p style={{ fontSize: 14, color: 'var(--gray)' }}>Loading BoM…</p>}
            <h4 style={{ marginTop: 16 }}>Vehicles</h4>
            {detail.vehicles.length ? detail.vehicles.map((v) => <p key={v.id} style={{ fontSize: 14 }}>Vehicle #{v.vehicle_id} — {v.status}</p>) : <p style={{ color: 'var(--gray)' }}>None assigned</p>}
            </section>
          </div>
        )}
      </EventDetailsModal>

      <Modal
        open={!!selectedProgress}
        onClose={closeProgressMedia}
        title={selectedProgress ? `Progress attachments — ${selectedProgress.update.staff_name}` : 'Progress attachments'}
        wide
      >
        {selectedProgress && (
          <div>
            {progressMediaLoading ? <p>Loading attachments…</p> : selectedProgress.items.length ? (
              <div style={{ display: 'grid', gap: 8 }}>
                {selectedProgress.items.map((item) => (
                  <div key={item.id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: 10 }}>
                    <span>{item.original_filename} <span style={{ color: 'var(--gray)', fontSize: 12 }}>· {item.expiry_label}</span></span>
                    <button className="btn btn-outline btn-sm" disabled={mediaPreviewLoading !== null} onClick={() => previewProgressMedia(item)}>
                      {mediaPreviewLoading === item.id ? 'Loading…' : 'Preview'}
                    </button>
                  </div>
                ))}
                {mediaPreview && (
                  <div style={{ marginTop: 8, textAlign: 'center' }}>
                    {mediaPreview.media_type === 'video'
                      ? <video src={mediaPreview.url} controls style={{ maxWidth: '100%', maxHeight: '55vh' }} />
                      : <img src={mediaPreview.url} alt={mediaPreview.original_filename} style={{ maxWidth: '100%', maxHeight: '55vh', objectFit: 'contain' }} />}
                  </div>
                )}
              </div>
            ) : <p style={{ color: 'var(--gray)' }}>No active attachments found. Files may have expired.</p>}
          </div>
        )}
      </Modal>
    </div>
  );
}