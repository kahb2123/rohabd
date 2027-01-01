import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import Loading from '../../components/common/Loading';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import { writeQuotationPrintDocument } from '../../utils/quotationPdf';

const STATUSES = ['Pending', 'Under Review', 'Quotation Sent', 'Awaiting Customer Confirmation', 'Confirmed', 'In Preparation', 'In Progress', 'Completed', 'Cancelled', 'Rejected'];
const BOOKING_ADMIN_STATUSES = ['Pending', 'Under Review', 'Quotation Sent', 'Awaiting Customer Confirmation', 'Confirmed', 'Cancelled', 'Rejected'];
const newQuotationItem = () => ({ service_name: '', description: '', quantity: '', unit_price: '' });
const formatMoney = (value) => new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
const newestFirst = (left, right) => {
  const leftTime = Date.parse(left.created_at || '') || 0;
  const rightTime = Date.parse(right.created_at || '') || 0;
  return rightTime - leftTime || Number(right.id || 0) - Number(left.id || 0);
};

// Status -> Actions mapping
const getActionsForStatus = (status, hasQuotation, hasEvent = false) => {
  const base = ['View Details', ...(hasQuotation ? ['Print / Save PDF'] : [])];
  switch (status) {
    case 'Pending':
    case 'Under Review':
      return [...base, 'Create Quotation', 'Confirm Booking', 'Cancel Booking'];
    case 'Quotation Sent':
      return [...base, hasQuotation ? 'Edit Quotation' : 'Create Quotation', 'Confirm Booking', 'Cancel Booking'];
    case 'Awaiting Customer Confirmation':
      return [...base, 'Confirm Booking', 'Cancel Booking'];
    case 'Confirmed':
      return [...base, 'Convert to Event', 'Cancel Booking'];
    case 'In Preparation':
    case 'In Progress':
      return [...base, 'Manage Event', 'Update Progress'];
    case 'Completed':
      return [...base, 'View Event Summary'];
    case 'Cancelled':
    case 'Rejected':
      return [...base, hasEvent ? 'View Event Summary' : 'Restore Booking'];
    default:
      return base;
  }
};

// Status badge color classes
const getStatusClass = (status) => {
  switch (status) {
    case 'Pending':
    case 'Under Review':
      return 'badge-pending';
    case 'Quotation Sent':
      return 'badge-quotation';
    case 'Awaiting Customer Confirmation':
      return 'badge-awaiting';
    case 'Confirmed':
      return 'badge-confirmed';
    case 'In Preparation':
    case 'In Progress':
      return 'badge-preparation';
    case 'Completed':
      return 'badge-completed';
    case 'Cancelled':
    case 'Rejected':
      return 'badge-cancelled';
    default:
      return 'badge-pending';
  }
};

// Dropdown portal component
function ActionDropdown({ booking, actions, position, onClose, onAction, isLoading }) {
  if (!booking || !position) return null;

  const menuRef = useRef(null);

  // Reposition on scroll/resize
  useEffect(() => {
    const updatePosition = () => {
      const button = document.querySelector(`[data-booking-action-btn="${booking.id}"]`);
      if (!button || !menuRef.current) return;
      const rect = button.getBoundingClientRect();
      const menuWidth = 200;
      const menuHeight = menuRef.current.offsetHeight || 220;
      const padding = 8;
      let left = rect.right - menuWidth;
      let top = rect.bottom + 4;

      if (left + menuWidth > window.innerWidth - padding) left = window.innerWidth - menuWidth - padding;
      if (left < padding) left = padding;
      if (top + menuHeight > window.innerHeight - padding) top = rect.top - menuHeight - 4;
      if (top < padding) top = padding;

      menuRef.current.style.left = `${left}px`;
      menuRef.current.style.top = `${top}px`;
    };

    updatePosition();
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [booking.id]);

  return createPortal(
    <div
      ref={menuRef}
      style={{
        position: 'fixed',
        left: position.left,
        top: position.top,
        background: '#fff',
        border: '1px solid var(--border)',
        borderRadius: 8,
        boxShadow: '0 8px 24px rgba(0,0,0,.15)',
        zIndex: 9999,
        minWidth: 200,
        overflow: 'hidden',
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {actions.map((action) => (
        <button
          key={action}
          className="btn btn-sm"
          style={{
            width: '100%',
            textAlign: 'left',
            padding: '10px 14px',
            border: 'none',
            background: 'none',
            cursor: 'pointer',
            color: action.includes('Cancel') || action.includes('Restore') ? 'var(--danger)' : 'inherit',
            opacity: isLoading ? 0.6 : 1,
          }}
          onClick={() => { onAction(action, booking); onClose(); }}
          disabled={isLoading}
        >
          {action}
        </button>
      ))}
    </div>,
    document.body
  );
}

export default function Bookings() {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [detail, setDetail] = useState(null);
  const [quoteForm, setQuoteForm] = useState(null);
  const [openBookingId, setOpenBookingId] = useState(null);
  const [dropdownPosition, setDropdownPosition] = useState(null);
  const [loadingAction, setLoadingAction] = useState(null);
  const { push } = useToast();

  const closeDropdown = () => {
    setOpenBookingId(null);
    setDropdownPosition(null);
  };

  // Calculate dropdown position relative to button
  const calculatePosition = (buttonRect) => {
    const menuWidth = 200;
    const menuHeight = 220;
    const padding = 8;
    let left = buttonRect.right - menuWidth;
    let top = buttonRect.bottom + 4;

    if (left + menuWidth > window.innerWidth - padding) left = window.innerWidth - menuWidth - padding;
    if (left < padding) left = padding;
    if (top + menuHeight > window.innerHeight - padding) top = buttonRect.top - menuHeight - 4;
    if (top < padding) top = padding;

    return { left, top };
  };

  const handleActionClick = (e, booking) => {
    e.stopPropagation();
    e.preventDefault();
    if (openBookingId === booking.id) {
      closeDropdown();
    } else {
      const rect = e.currentTarget.getBoundingClientRect();
      const pos = calculatePosition(rect);
      setOpenBookingId(booking.id);
      setDropdownPosition(pos);
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get('/bookings', { params: { search, status: statusFilter } });
      setRows([...r.data.data].sort(newestFirst));
    } catch { push('Failed to load bookings', 'error'); }
    finally { setLoading(false); }
  }, [search, statusFilter, push]);

  useEffect(() => { load(); }, [load]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClick = () => closeDropdown();
    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, []);

  const openDetail = async (id) => {
    const r = await api.get(`/bookings/${id}`);
    setDetail(r.data.data);
  };

  const changeStatus = async (id, newStatus, reason = '') => {
    setLoadingAction(id);
    try {
      await api.put(`/bookings/${id}/status`, { status: newStatus, internal_notes: reason });
      push(`Status updated to ${newStatus}`);
      load();
      if (detail?.id === id) openDetail(id);
    } catch (e) { push(e.response?.data?.message || 'Failed', 'error'); }
    finally { setLoadingAction(null); }
  };

  const confirmBooking = (b) => {
    if (window.confirm(`Confirm booking ${b.reference}?`)) {
      changeStatus(b.id, 'Confirmed');
    }
  };

  const cancelBooking = (b) => {
    const reason = window.prompt('Cancellation reason (optional):');
    if (reason !== null) {
      changeStatus(b.id, 'Cancelled', reason);
    }
  };

  const printQuotationPdf = async (quotationId) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      push('Allow pop-ups for this site to print or save the quotation as PDF.', 'error');
      return;
    }
    printWindow.document.write('<p style="font:16px Arial;padding:24px">Preparing quotation...</p>');
    try {
      const response = await api.get(`/quotations/${quotationId}`);
      writeQuotationPrintDocument(printWindow, response.data.data);
    } catch (e) {
      printWindow.close();
      push(e.response?.data?.message || 'Failed to prepare quotation PDF.', 'error');
    }
  };

  const restoreBooking = (b) => {
    if (window.confirm(`Restore booking ${b.reference} to Pending?`)) {
      changeStatus(b.id, 'Pending');
    }
  };

  const convertToEvent = async (id) => {
    setLoadingAction(id);
    try {
      await api.post(`/events/from-booking/${id}`);
      push('Event created from booking');
      load();
    } catch (e) { push(e.response?.data?.message || 'Failed to create event', 'error'); }
    finally { setLoadingAction(null); }
  };

  const sendQuotation = (b) => {
    setQuoteForm({
      booking_id: b.id, discount: 0, additional_costs: 0, deposit_required: 0,
      payment_terms: '', expiry_date: '', notes: '', status: 'Draft',
      items: [newQuotationItem()],
    });
  };

  const editQuotation = async (quotationId) => {
    const r = await api.get(`/quotations/${quotationId}`);
    const q = r.data.data;
    setQuoteForm({
      id: q.id,
      booking_id: q.booking_id,
      status: q.status,
      discount: q.discount,
      additional_costs: q.additional_costs,
      deposit_required: q.deposit_required,
      payment_terms: q.payment_terms,
      expiry_date: q.expiry_date ? q.expiry_date.split('T')[0] : '',
      notes: q.notes,
      items: q.items?.map(it => ({
        service_name: it.service_name,
        description: it.description,
        quantity: it.quantity,
        unit_price: it.unit_price,
      })) || [newQuotationItem()],
    });
  };

  const updateQuoteItem = (index, field, value) => {
    setQuoteForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) => itemIndex === index ? { ...item, [field]: value } : item),
    }));
  };

  const submitQuote = async () => {
    if (!quoteForm.items.length) {
      push('Add at least one quotation item.', 'error');
      return;
    }
    let subtotal = 0;
    for (let index = 0; index < quoteForm.items.length; index += 1) {
      const item = quoteForm.items[index];
      const quantity = Number(item.quantity);
      const unitPrice = Number(item.unit_price);
      if (!item.service_name.trim()) {
        push(`Enter a service for item ${index + 1}.`, 'error');
        return;
      }
      if (item.quantity === '' || !Number.isFinite(quantity) || quantity <= 0) {
        push(`Enter a quantity greater than zero for item ${index + 1}.`, 'error');
        return;
      }
      if (item.unit_price === '' || !Number.isFinite(unitPrice) || unitPrice < 0) {
        push(`Enter a valid unit price for item ${index + 1}.`, 'error');
        return;
      }
      subtotal += quantity * unitPrice;
    }
    const discount = Number(quoteForm.discount) || 0;
    const additionalCosts = Number(quoteForm.additional_costs) || 0;
    const deposit = Number(quoteForm.deposit_required) || 0;
    const total = Math.max(0, subtotal - discount + additionalCosts);
    if (![subtotal, discount, additionalCosts, deposit, total].every(Number.isFinite) ||
      discount < 0 || additionalCosts < 0 || deposit < 0) {
      push('Enter valid non-negative values for discount, additional costs, and deposit.', 'error');
      return;
    }
    if (discount > subtotal) {
      push('Discount cannot exceed the item subtotal.', 'error');
      return;
    }
    if (deposit > total) {
      push('Deposit required cannot exceed the quotation total.', 'error');
      return;
    }
    setLoadingAction(quoteForm.booking_id);
    try {
      if (quoteForm.id) {
        await api.put(`/quotations/${quoteForm.id}`, quoteForm);
        push('Quotation updated');
      } else {
        await api.post('/quotations', quoteForm);
        push('Quotation created');
      }
      setQuoteForm(null);
      load();
    } catch (e) { push(e.response?.data?.message || 'Failed', 'error'); }
    finally { setLoadingAction(null); }
  };

  const manageEvent = async (bookingId) => {
    const r = await api.get(`/bookings/${bookingId}`);
    const booking = r.data.data;
    if (booking.events?.length) {
      navigate(`/admin/events/${booking.events[0].id}`);
    } else {
      push('No event found for this booking', 'error');
    }
  };

  const updateProgress = async (bookingId) => {
    const r = await api.get(`/bookings/${bookingId}`);
    const booking = r.data.data;
    if (booking.events?.length) {
      navigate(`/admin/progress?event=${booking.events[0].id}`);
    } else {
      push('No event found for this booking', 'error');
    }
  };

  const viewEventSummary = async (bookingId) => {
    const r = await api.get(`/bookings/${bookingId}`);
    const booking = r.data.data;
    if (booking.events?.length) {
      navigate(`/admin/events/${booking.events[0].id}`);
    } else {
      openDetail(bookingId);
    }
  };

  const executeAction = (action, booking) => {
    switch (action) {
      case 'View Details': openDetail(booking.id); break;
      case 'Create Quotation': sendQuotation(booking); break;
      case 'Edit Quotation':
        if (booking.latest_quotation_id) editQuotation(booking.latest_quotation_id);
        break;
      case 'Print / Save PDF':
        if (booking.latest_quotation_id) printQuotationPdf(booking.latest_quotation_id);
        break;
      case 'Confirm Booking': confirmBooking(booking); break;
      case 'Convert to Event': convertToEvent(booking.id); break;
      case 'Cancel Booking': cancelBooking(booking); break;
      case 'Restore Booking': restoreBooking(booking); break;
      case 'Manage Event': manageEvent(booking.id); break;
      case 'Update Progress': updateProgress(booking.id); break;
      case 'View Event Summary': viewEventSummary(booking.id); break;
    }
  };

  if (loading && !rows.length) return <Loading />;

  // Find the currently open booking for dropdown
  const openBooking = rows.find(b => b.id === openBookingId);
  const openBookingActions = openBooking ? getActionsForStatus(openBooking.status, Number(openBooking.quotation_count || 0) > 0, Number(openBooking.event_count || 0) > 0) : [];
  const isOpenBookingLoading = loadingAction === openBookingId;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 className="serif" style={{ color: 'var(--burgundy)' }}>Bookings &amp; Reservations</h2>
      </div>
      <div className="toolbar">
        <input className="form-control search" placeholder="Search reference, name, phone..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="form-control" style={{ maxWidth: 220 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <div className="card table-wrap">
        <table className="data-table">
          <thead><tr><th>Reference</th><th>Customer</th><th>Phone</th><th>Type</th><th>Date</th><th>Services</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            {rows.map((b) => {
              const actions = getActionsForStatus(b.status, Number(b.quotation_count || 0) > 0, Number(b.event_count || 0) > 0);
              const isLoading = loadingAction === b.id;
              const isOpen = openBookingId === b.id;
              return (
                <tr key={b.id}>
                  <td><strong>{b.reference}</strong></td>
                  <td>{b.full_name}</td>
                  <td>{b.customer_phone}</td>
                  <td>{b.event_type}</td>
                  <td>{b.event_date ? new Date(b.event_date).toLocaleDateString('en-GB', { timeZone: 'Africa/Addis_Ababa', day: 'numeric', month: 'short', year: 'numeric' }) : ''}</td>
                  <td style={{ maxWidth: 180 }}>{b.services}</td>
                  <td><StatusBadge status={b.status} className={getStatusClass(b.status)} /></td>
                  <td>
                    <div style={{ position: 'relative' }}>
                      <button
                        data-booking-action-btn={b.id}
                        className="btn btn-outline btn-sm"
                        disabled={isLoading}
                        onClick={(e) => handleActionClick(e, b)}
                      >
                        {isLoading ? '⏳' : 'Actions'} <span style={{ marginLeft: 4 }}>{isOpen ? '▲' : '▼'}</span>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {!rows.length && <tr><td colSpan="8" style={{ textAlign: 'center' }}>No bookings</td></tr>}
          </tbody>
        </table>
      </div>

      {/* Dropdown Portal - rendered once at body level */}
      <ActionDropdown
        booking={openBooking}
        actions={openBookingActions}
        position={dropdownPosition}
        onClose={closeDropdown}
        onAction={executeAction}
        isLoading={isOpenBookingLoading}
      />

      {/* Detail Modal */}
      <Modal open={!!detail} onClose={() => setDetail(null)} title={`Booking ${detail?.reference}`} wide>
        {detail && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
              <StatusBadge status={detail.status} className={getStatusClass(detail.status)} />
              <select className="form-control" style={{ maxWidth: 240 }} value={detail.status} disabled={detail.events?.length > 0} onChange={(e) => changeStatus(detail.id, e.target.value)}>
                {Array.from(new Set([...BOOKING_ADMIN_STATUSES, detail.status])).map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div style={{ lineHeight: 1.9 }}>
              <p><strong>Customer:</strong> {detail.full_name} ({detail.customer_phone})</p>
              <p><strong>Event:</strong> {detail.event_type} — {detail.event_date ? new Date(detail.event_date).toLocaleDateString('en-GB', { timeZone: 'Africa/Addis_Ababa' }) : ''}</p>
              {detail.event_venue && <p><strong>Venue:</strong> {detail.event_venue}, {detail.venue_address}</p>}
              {detail.expected_guests && <p><strong>Guests:</strong> {detail.expected_guests}</p>}
              {detail.event_description && <p><strong>Description:</strong> {detail.event_description}</p>}
              {detail.estimated_budget && <p><strong>Budget:</strong> {detail.estimated_budget} ETB</p>}
              <p><strong>Services:</strong> {detail.services?.map((s) => s.name).join(', ')}</p>
              {detail.reference_image_path && <img src={detail.reference_image_path} alt="ref" style={{ maxHeight: 200, borderRadius: 8, marginTop: 10 }} />}
            </div>
            {detail.quotations?.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <h4>Quotations</h4>
                {detail.quotations.map((q) => (
                  <p key={q.id}>{q.reference} — {q.total_amount} ETB <StatusBadge status={q.status} /></p>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Quotation Modal */}
      <Modal open={!!quoteForm} onClose={() => setQuoteForm(null)} title={quoteForm?.id ? 'Edit Quotation' : 'Create Quotation'} wide>
        {quoteForm && (
          <div>
            {quoteForm.items.map((it, idx) => (
              <div key={idx} className="grid grid-4" style={{ marginBottom: 10 }}>
                <input className="form-control" placeholder="Service" aria-label={`Item ${idx + 1} service`} value={it.service_name} onChange={(e) => updateQuoteItem(idx, 'service_name', e.target.value)} />
                <input className="form-control" placeholder="Description" aria-label={`Item ${idx + 1} description`} value={it.description} onChange={(e) => updateQuoteItem(idx, 'description', e.target.value)} />
                <input className="form-control" type="number" min="0.01" step="0.01" placeholder="Enter quantity" aria-label={`Item ${idx + 1} quantity`} value={it.quantity} onChange={(e) => updateQuoteItem(idx, 'quantity', e.target.value)} />
                <input className="form-control" type="number" min="0" step="0.01" placeholder="Enter unit price (ETB)" aria-label={`Item ${idx + 1} unit price`} value={it.unit_price} onChange={(e) => updateQuoteItem(idx, 'unit_price', e.target.value)} />
              </div>
            ))}
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setQuoteForm({ ...quoteForm, items: [...quoteForm.items, newQuotationItem()] })}>+ Add Item</button>
            <div className="form-row" style={{ marginTop: 14 }}>
              <div className="form-group"><label>Discount (ETB)</label><input className="form-control" type="number" min="0" step="0.01" value={quoteForm.discount} onChange={(e) => setQuoteForm({ ...quoteForm, discount: e.target.value })} /></div>
              <div className="form-group"><label>Additional Costs (ETB)</label><input className="form-control" type="number" min="0" step="0.01" value={quoteForm.additional_costs} onChange={(e) => setQuoteForm({ ...quoteForm, additional_costs: e.target.value })} /></div>
              <div className="form-group"><label>Deposit Required (ETB)</label><input className="form-control" type="number" min="0" step="0.01" value={quoteForm.deposit_required} onChange={(e) => setQuoteForm({ ...quoteForm, deposit_required: e.target.value })} /></div>
              <div className="form-group"><label>Expiry Date</label><input className="form-control" type="date" value={quoteForm.expiry_date} onChange={(e) => setQuoteForm({ ...quoteForm, expiry_date: e.target.value })} /></div>
            </div>
            <div className="card" style={{ padding: 14, marginBottom: 14, background: 'var(--beige,#F1E7DA)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Subtotal</span><strong>{formatMoney(quoteForm.items.reduce((sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unit_price) || 0), 0))} ETB</strong></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Discount</span><span>− {formatMoney(Number(quoteForm.discount) || 0)} ETB</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Additional costs</span><span>+ {formatMoney(Number(quoteForm.additional_costs) || 0)} ETB</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border)', color: 'var(--burgundy)' }}><strong>Total</strong><strong>{formatMoney(Math.max(0, quoteForm.items.reduce((sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unit_price) || 0), 0) - (Number(quoteForm.discount) || 0) + (Number(quoteForm.additional_costs) || 0)))} ETB</strong></div>
            </div>
            <div className="form-group"><label>Payment Terms</label><input className="form-control" value={quoteForm.payment_terms} onChange={(e) => setQuoteForm({ ...quoteForm, payment_terms: e.target.value })} /></div>
            <div className="form-group"><label>Notes</label><textarea className="form-control" value={quoteForm.notes} onChange={(e) => setQuoteForm({ ...quoteForm, notes: e.target.value })} /></div>
            <button className="btn btn-primary" onClick={submitQuote} disabled={loadingAction === quoteForm.booking_id}>
              {loadingAction === quoteForm.booking_id ? 'Saving...' : (quoteForm.id ? 'Update Quotation' : 'Create Quotation')}
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}