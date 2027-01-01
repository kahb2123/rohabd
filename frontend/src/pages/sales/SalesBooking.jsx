import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';

const EVENT_TYPES = ['Wedding', 'Birthday', 'Engagement', 'Traditional Celebration', 'Corporate Event', 'Other'];
const initialForm = {
  source: '', full_name: '', phone: '', email: '', additional_contact: '', preferred_contact_method: 'phone',
  event_type: '', custom_event_type: '', event_date: '', event_start_time: '', event_end_time: '',
  event_venue: '', venue_address: '', expected_guests: '', event_description: '', special_requirements: '',
  decoration_style: '', estimated_budget: '', additional_notes: '', service_ids: [],
};

export default function SalesBooking() {
  const [form, setForm] = useState(initialForm);
  const [services, setServices] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const { push } = useToast();

  useEffect(() => {
    api.get('/services/public')
      .then((response) => setServices(response.data.data || []))
      .catch(() => push('Could not load available services. You can still record the booking.', 'error'));
  }, [push]);

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const toggleService = (serviceId) => setForm((current) => ({
    ...current,
    service_ids: current.service_ids.includes(serviceId)
      ? current.service_ids.filter((id) => id !== serviceId)
      : [...current.service_ids, serviceId],
  }));

  const submit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (!form.source || !form.full_name.trim() || !form.phone.trim() || !form.event_type || !form.event_date || (!form.event_venue.trim() && !form.venue_address.trim())) {
      push('Complete all required fields before saving.', 'error');
      return;
    }
    if (form.event_type === 'Other' && !form.custom_event_type.trim()) {
      push('Please specify the event type.', 'error');
      return;
    }
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) {
      push('Enter a valid email address.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...form,
        event_type: form.event_type === 'Other' ? form.custom_event_type.trim() : form.event_type,
      };
      delete payload.custom_event_type;
      const response = await api.post('/bookings/staff', payload);
      setResult(response.data.data);
      push('Booking recorded and sent to the admin review queue.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      push(error.response?.data?.message || 'Could not save this booking.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const startAnother = () => {
    setForm(initialForm);
    setResult(null);
  };

  if (result) {
    return (
      <section className="sales-booking-success">
        <div className="sales-success-mark" aria-hidden="true">✓</div>
        <span className="sales-eyebrow">BOOKING RECEIVED</span>
        <h1>Request recorded</h1>
        <p>The booking is saved as <strong>Pending</strong> for the admin team to review.</p>
        <div className="sales-reference">
          <span>Booking reference</span>
          <strong>{result.reference}</strong>
        </div>
        <button className="btn btn-primary" onClick={startAnother}>Record another booking</button>
      </section>
    );
  }

  return (
    <div className="sales-booking-page">
      <header className="sales-page-heading">
        <div>
          <span className="sales-eyebrow">CUSTOMER INTAKE</span>
          <h1>Record a booking</h1>
          <p>Use this form for customers visiting in person or contacting Rohab by phone.</p>
        </div>
        <div className="sales-pending-note"><span aria-hidden="true">i</span> New requests enter the admin review queue as Pending.</div>
      </header>

      <form className="sales-form" onSubmit={submit}>
        <section className="sales-form-section">
          <div className="sales-section-heading">
            <span>01</span><div><h2>Customer &amp; contact</h2><p>Capture how the customer reached us and their contact details.</p></div>
          </div>
          <div className="sales-fields-grid">
            <label className="sales-field">
              <span>Booking received via <b>*</b></span>
              <select className="form-control" value={form.source} onChange={(event) => set('source', event.target.value)} required>
                <option value="">Select contact channel</option><option value="Walk-in">Walk-in</option><option value="Phone">Phone call</option>
              </select>
            </label>
            <label className="sales-field">
              <span>Customer full name <b>*</b></span>
              <input className="form-control" value={form.full_name} onChange={(event) => set('full_name', event.target.value)} autoComplete="name" required placeholder="Customer name" />
            </label>
            <label className="sales-field">
              <span>Phone number <b>*</b></span>
              <input className="form-control" type="tel" value={form.phone} onChange={(event) => set('phone', event.target.value)} autoComplete="tel" required placeholder="+251 9X XXX XXXX" />
            </label>
            <label className="sales-field">
              <span>Email <small>Optional</small></span>
              <input className="form-control" type="email" value={form.email} onChange={(event) => set('email', event.target.value)} autoComplete="email" placeholder="name@example.com" />
            </label>
            <label className="sales-field">
              <span>Additional contact <small>Optional</small></span>
              <input className="form-control" value={form.additional_contact} onChange={(event) => set('additional_contact', event.target.value)} placeholder="Alternative number or contact" />
            </label>
            <label className="sales-field">
              <span>Preferred follow-up method</span>
              <select className="form-control" value={form.preferred_contact_method} onChange={(event) => set('preferred_contact_method', event.target.value)}>
                <option value="phone">Phone</option><option value="whatsapp">WhatsApp</option><option value="email">Email</option><option value="telegram">Telegram</option>
              </select>
            </label>
          </div>
        </section>

        <section className="sales-form-section">
          <div className="sales-section-heading">
            <span>02</span><div><h2>Event details</h2><p>Add the essential information needed to follow up with the customer.</p></div>
          </div>
          <div className="sales-fields-grid">
            <label className="sales-field">
              <span>Event type <b>*</b></span>
              <select className="form-control" value={form.event_type} onChange={(event) => set('event_type', event.target.value)} required>
                <option value="">Select event type</option>{EVENT_TYPES.map((type) => <option key={type}>{type}</option>)}
              </select>
            </label>
            {form.event_type === 'Other' && (
              <label className="sales-field"><span>Specify event type <b>*</b></span><input className="form-control" value={form.custom_event_type} onChange={(event) => set('custom_event_type', event.target.value)} required placeholder="e.g. Graduation" /></label>
            )}
            <label className="sales-field"><span>Event date <b>*</b></span><input className="form-control" type="date" value={form.event_date} onChange={(event) => set('event_date', event.target.value)} required /></label>
            <label className="sales-field"><span>Event venue <small>Optional</small></span><input className="form-control" value={form.event_venue} onChange={(event) => set('event_venue', event.target.value)} placeholder="Venue name" /></label>
            <label className="sales-field"><span>Location / address {!form.event_venue && <b>*</b>}<small>Optional if venue is entered</small></span><input className="form-control" value={form.venue_address} onChange={(event) => set('venue_address', event.target.value)} placeholder="Area, venue address or landmark" /></label>
            <label className="sales-field"><span>Expected guests <small>Optional</small></span><input className="form-control" type="number" min="1" value={form.expected_guests} onChange={(event) => set('expected_guests', event.target.value)} placeholder="e.g. 200" /></label>
            <label className="sales-field"><span>Start time <small>Optional</small></span><input className="form-control" type="time" value={form.event_start_time} onChange={(event) => set('event_start_time', event.target.value)} /></label>
            <label className="sales-field"><span>End time <small>Optional</small></span><input className="form-control" type="time" value={form.event_end_time} onChange={(event) => set('event_end_time', event.target.value)} /></label>
            <label className="sales-field"><span>Estimated budget (ETB) <small>Optional</small></span><input className="form-control" type="number" min="0" step="0.01" value={form.estimated_budget} onChange={(event) => set('estimated_budget', event.target.value)} placeholder="0.00" /></label>
          </div>
          <div className="sales-fields-grid sales-fields-wide">
            <label className="sales-field"><span>Event details <small>Optional</small></span><textarea className="form-control" rows="3" value={form.event_description} onChange={(event) => set('event_description', event.target.value)} placeholder="Customer's event plans and key details" /></label>
            <label className="sales-field"><span>Special requirements <small>Optional</small></span><textarea className="form-control" rows="3" value={form.special_requirements} onChange={(event) => set('special_requirements', event.target.value)} placeholder="Accessibility, timing, or other requests" /></label>
          </div>
        </section>

        <section className="sales-form-section">
          <div className="sales-section-heading">
            <span>03</span><div><h2>Services &amp; notes</h2><p>Select what the customer is interested in; details can be confirmed during follow-up.</p></div>
          </div>
          {services.length ? (
            <div className="sales-service-list">
              {services.map((service) => (
                <label key={service.id} className={`sales-service-choice ${form.service_ids.includes(service.id) ? 'selected' : ''}`}>
                  <input type="checkbox" checked={form.service_ids.includes(service.id)} onChange={() => toggleService(service.id)} />
                  <span><strong>{service.name}</strong>{service.short_description && <small>{service.short_description}</small>}</span>
                </label>
              ))}
            </div>
          ) : <p className="sales-service-empty">Services are optional; you can save the booking without selecting one.</p>}
          <div className="sales-fields-grid sales-fields-wide sales-notes-fields">
            <label className="sales-field"><span>Decoration style or additional requirements <small>Optional</small></span><textarea className="form-control" rows="3" value={form.decoration_style} onChange={(event) => set('decoration_style', event.target.value)} placeholder="Style, colors, sound, or other ideas" /></label>
            <label className="sales-field"><span>Follow-up notes <small>Optional</small></span><textarea className="form-control" rows="3" value={form.additional_notes} onChange={(event) => set('additional_notes', event.target.value)} placeholder="Anything the team should confirm with the customer" /></label>
          </div>
          <div className="sales-form-footer">
            <p><b>*</b> Required information. The booking will be saved as Pending.</p>
            <button type="submit" className="btn btn-primary" disabled={submitting}>{submitting ? 'Saving booking…' : 'Save booking request'}</button>
          </div>
        </section>
      </form>
    </div>
  );
}
