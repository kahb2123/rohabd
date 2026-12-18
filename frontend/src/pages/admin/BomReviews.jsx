import React, { useEffect, useState, useCallback } from 'react';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import Loading from '../../components/common/Loading';
import StatusBadge from '../../components/common/StatusBadge';

export default function BomReviews() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState(null);
  const [itemsByEvent, setItemsByEvent] = useState({});
  const [issuesByEvent, setIssuesByEvent] = useState({});
  const [notesByEvent, setNotesByEvent] = useState({});
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try { const r = await api.get('/bom/reviews'); setRows(r.data.data); }
    catch (err) {
      if (err.response?.status === 403) {
        setError('You do not have permission to view BoM reviews. This page is for the Material Controller / Admin (Super Administrator, Administrator, Event Manager, or Storekeeper). If you logged in as one of those roles in another tab, log out of this tab and log in again — the session token may be stale.');
      } else {
        setError(err.response?.data?.message || 'Failed to load BoM reviews');
      }
    }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const toggle = async (ev) => {
    if (openId === ev.event_id) { setOpenId(null); return; }
    setOpenId(ev.event_id);
    if (!itemsByEvent[ev.event_id]) {
      try {
        const r = await api.get(`/bom/events/${ev.event_id}`);
        setItemsByEvent((prev) => ({ ...prev, [ev.event_id]: r.data.data.items }));
      } catch { push('Failed to load BoM items', 'error'); }
    }
    if (issuesByEvent[ev.event_id] === undefined) {
      try {
        const r = await api.get(`/bom/events/${ev.event_id}/issues`);
        setIssuesByEvent((prev) => ({ ...prev, [ev.event_id]: r.data.data || [] }));
      } catch { setIssuesByEvent((prev) => ({ ...prev, [ev.event_id]: [] })); }
    }
  };

  const review = async (ev, action) => {
    const notes = notesByEvent[ev.event_id] || '';
    if (action === 'reject' && !notes.trim()) { push('Please give a reason for rejecting', 'error'); return; }
    try {
      await api.post(`/bom/events/${ev.event_id}/review`, { action, notes: notes || undefined });
      push(action === 'approve' ? 'Approved — inventory reserved' : 'Rejected');
      load();
    } catch (err) { push(err.response?.data?.message || 'Failed', 'error'); }
  };

  if (loading && !rows.length && !error) return <Loading />;
  if (error) {
    return (
      <div>
        <h2 className="serif" style={{ color: 'var(--burgundy)' }}>BoM Reviews — Material Controller</h2>
        <div className="card" style={{ padding: 18, marginTop: 16, background: '#fdf0f0' }}>
          <strong>Could not load BoM reviews.</strong>
          <p style={{ margin: '8px 0 0' }}>{error}</p>
          <button className="btn btn-primary btn-sm" style={{ marginTop: 12 }} onClick={load}>Try Again</button>
        </div>
      </div>
    );
  }
  const awaiting = rows.filter((r) => r.bom_status === 'Submitted');
  const history = rows.filter((r) => r.bom_status !== 'Submitted');

  const renderItems = (ev) => {
    const items = itemsByEvent[ev.event_id];
    if (!items) return <p style={{ color: 'var(--gray)', fontSize: 13 }}>Loading items…</p>;
    return items.map((m) => (
      <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px solid var(--border)', fontSize: 14 }}>
        <span>
          <strong>{m.material_name}</strong> × {m.quantity_prepared ?? m.quantity_required} {m.unit}
          {m.item_id ? <span style={{ color: 'var(--gray)' }}> · stock avail: {m.available_quantity}</span> : <span style={{ color: 'var(--gray)' }}> · custom (no stock)</span>}
        </span>
        <StatusBadge status={m.status} />
      </div>
    ));
  };

  const ISSUE_LABELS = { Lost: 'Missing / Lost', Damaged: 'Damaged', 'Maintenance Transfer': 'Needs Maintenance' };

  const renderIssues = (ev) => {
    const issues = issuesByEvent[ev.event_id];
    if (!issues || !issues.length) return null;
    return (
      <div style={{ marginTop: 14 }}>
        <strong style={{ color: 'var(--burgundy)' }}>Reported Issues after completion ({issues.length})</strong>
        {issues.map((i) => (
          <div key={i.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '5px 0', borderBottom: '1px solid var(--border)', fontSize: 14 }}>
            <span>
              <strong>{ISSUE_LABELS[i.movement_type] || i.movement_type}</strong> — {i.item_code ? `${i.item_code} ` : ''}{i.item_name} × {i.quantity}
              {i.notes && <span style={{ color: 'var(--gray)' }}> · {i.notes}</span>}
            </span>
            <span style={{ color: 'var(--gray)', fontSize: 12, whiteSpace: 'nowrap' }}>
              {i.responsible_name || i.recorded_by_name || ''}{i.date ? ` · ${new Date(i.date).toLocaleString('en-GB', { timeZone: 'Africa/Addis_Ababa' })}` : ''}
            </span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div>
      <h2 className="serif" style={{ color: 'var(--burgundy)' }}>BoM Reviews — Material Controller</h2>
      <p style={{ color: 'var(--gray)' }}>Staff submit their prepared Bill of Materials here. Approving deducts the quantities from available inventory (reserved for the event).</p>

      <h4 style={{ marginTop: 20, color: 'var(--burgundy)' }}>Awaiting Review ({awaiting.length})</h4>
      {awaiting.map((ev) => (
        <div key={ev.event_id} className="card" style={{ padding: 16, marginBottom: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
            <div>
              <strong>{ev.event_name}</strong> <span style={{ color: 'var(--gray)' }}>({ev.event_code})</span>
              <div style={{ fontSize: 13, color: 'var(--gray)' }}>
                {ev.event_date} · {ev.venue} · Submitted by {ev.submitted_by_name || '—'}{ev.bom_submitted_at ? ` · ${new Date(ev.bom_submitted_at).toLocaleString('en-GB', { timeZone: 'Africa/Addis_Ababa' })}` : ''}
              </div>
              <div style={{ fontSize: 13 }}>{ev.item_count} materials · {ev.ready_count} ready</div>
            </div>
            <StatusBadge status={ev.bom_status} />
          </div>
          <button className="btn btn-outline btn-sm" style={{ marginTop: 10 }} onClick={() => toggle(ev)}>
            {openId === ev.event_id ? 'Hide Items' : 'View Items & Review'}
          </button>
          {openId === ev.event_id && (
            <div style={{ marginTop: 12 }}>
              {renderItems(ev)}
              {renderIssues(ev)}
              <div className="form-group" style={{ marginTop: 14 }}>
                <label>Review notes (required to reject)</label>
                <input className="form-control" value={notesByEvent[ev.event_id] || ''} onChange={(e) => setNotesByEvent({ ...notesByEvent, [ev.event_id]: e.target.value })} placeholder="Optional note / rejection reason" />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-primary btn-sm" onClick={() => review(ev, 'approve')}>Approve &amp; Deduct Stock</button>
                <button className="btn btn-danger btn-sm" onClick={() => review(ev, 'reject')}>Reject</button>
              </div>
            </div>
          )}
        </div>
      ))}
      {!awaiting.length && <p style={{ color: 'var(--gray)' }}>No BoMs waiting for review.</p>}

      <h4 style={{ marginTop: 24, color: 'var(--burgundy)' }}>Review History</h4>
      <div className="card table-wrap">
        <table className="data-table">
          <thead><tr><th>Event</th><th>Submitted By</th><th>Items</th><th>Status</th><th>Reviewed By</th><th>Notes</th><th></th></tr></thead>
          <tbody>
            {history.map((r) => (
              <React.Fragment key={r.event_id}>
              <tr>
                <td>{r.event_name}</td><td>{r.submitted_by_name || '—'}</td><td>{r.item_count}</td>
                <td>
                  <StatusBadge status={r.bom_status} />
                  {r.bom_returned_at && <div style={{ fontSize: 12, color: '#2e7d32' }}>Materials returned {new Date(r.bom_returned_at).toLocaleDateString('en-GB', { timeZone: 'Africa/Addis_Ababa' })}</div>}
                </td><td>{r.reviewed_by_name || '—'}</td><td>{r.bom_review_notes || '—'}</td>
                <td><button className="btn btn-outline btn-sm" onClick={() => toggle(r)}>{openId === r.event_id ? 'Hide Items' : 'View Items'}</button></td>
              </tr>
              {openId === r.event_id && (
                <tr>
                  <td colSpan="7" style={{ background: 'var(--ivory,#FFF9F1)' }}>
                    <strong style={{ color: 'var(--burgundy)' }}>BoM items — {r.event_name}</strong> <StatusBadge status={r.bom_status} />
                    {r.bom_returned_at && <span style={{ fontSize: 13, color: '#2e7d32' }}> · Materials returned to store on {new Date(r.bom_returned_at).toLocaleString('en-GB', { timeZone: 'Africa/Addis_Ababa' })}</span>}
                    <div style={{ marginTop: 8 }}>{renderItems(r)}</div>
                    {renderIssues(r)}
                  </td>
                </tr>
              )}
              </React.Fragment>
            ))}
            {!history.length && <tr><td colSpan="7" style={{ textAlign: 'center' }}>No reviewed BoMs yet</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
