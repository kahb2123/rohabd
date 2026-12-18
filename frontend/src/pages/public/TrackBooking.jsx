import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import StatusBadge from '../../components/common/StatusBadge';

const TIMELINE = ['Pending', 'Under Review', 'Quotation Sent', 'Awaiting Customer Confirmation', 'Confirmed', 'In Preparation', 'In Progress', 'Completed'];

export default function TrackBooking() {
  const [params] = useSearchParams();
  const [reference, setReference] = useState(params.get('ref') || '');
  const [phone, setPhone] = useState('');
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { push } = useToast();

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      const r = await api.post('/bookings/track', { reference, phone });
      setBooking(r.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Booking not found');
      setBooking(null);
    } finally { setLoading(false); }
  };

  const currentIdx = booking ? TIMELINE.indexOf(booking.status) : -1;

  return (
    <section className="section">
      <div className="container-narrow">
        <h2 className="section-title">Track Your Booking</h2>
        <p className="section-sub">Enter your booking reference and phone number to view your status.</p>
        <form className="card" style={{ padding: 26 }} onSubmit={submit}>
          <div className="form-group"><label>Booking Reference</label><input className="form-control" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="BK-..." required /></div>
          <div className="form-group"><label>Phone Number</label><input className="form-control" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+251..." required /></div>
          {error && <p className="form-error">{error}</p>}
          <button className="btn btn-primary" disabled={loading}>{loading ? 'Checking...' : 'Track Booking'}</button>
        </form>

        {booking && (
          <div className="card" style={{ padding: 26, marginTop: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ color: 'var(--burgundy)', margin: 0 }}>{booking.reference}</h3>
              <StatusBadge status={booking.status} />
            </div>
            <div className="booking-progress" style={{ marginTop: 18 }}>
              {TIMELINE.map((s, i) => (
                <div key={s} className={`booking-step ${i < currentIdx ? 'done' : i === currentIdx ? 'active' : ''} ${booking.status === 'Cancelled' || booking.status === 'Rejected' ? '' : ''}`}>
                  <div className="dot" />
                  <span>{s}</span>
                </div>
              ))}
            </div>
            {(booking.status === 'Cancelled' || booking.status === 'Rejected') && (
              <p style={{ color: 'var(--danger)', marginTop: 14 }}>This booking has been {booking.status.toLowerCase()}.</p>
            )}
            <div style={{ marginTop: 18, lineHeight: 1.8 }}>
              <p><strong>Customer:</strong> {booking.full_name}</p>
              <p><strong>Event Type:</strong> {booking.event_type}</p>
              {booking.event_date && <p><strong>Date:</strong> {booking.event_date}</p>}
              {booking.event_venue && <p><strong>Venue:</strong> {booking.event_venue}</p>}
              {booking.services?.length > 0 && <p><strong>Services:</strong> {booking.services.join(', ')}</p>}
              {booking.estimated_budget && <p><strong>Estimated Budget:</strong> {booking.estimated_budget} ETB</p>}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}