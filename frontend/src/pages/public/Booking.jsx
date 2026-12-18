import React, { useEffect, useState, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';

const EVENT_TYPES = ['Wedding', 'Birthday', 'Engagement', 'Traditional Celebration', 'Corporate Event', 'Other'];

const SERVICE_ICONS = {
  'wedding-planning-decoration': (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 11c0 5.5-7 10-7 10z"/></svg>
  ),
  'event-decoration': (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/></svg>
  ),
  'sound-system-services': (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="19" x2="12" y2="22"/></svg>
  ),
  'celebration-entertainment': (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
  ),
  'wedding-stage-venue-design': (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M3 21h18"/><path d="M5 21V8l7-4 7 4v13"/><path d="M12 12v9"/></svg>
  ),
  'complete-event-service-package': (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M20 7l-8-4-8 4 8 4 8-4z"/><path d="M4 7v10l8 4 8-4V7"/><path d="M12 11v10"/></svg>
  ),
};

const NEXT_STEPS = [
  { title: 'Request Received', desc: 'Our team receives your booking request.' },
  { title: 'Discussion & Quotation', desc: 'We review your requirements and discuss the available services.' },
  { title: 'Booking Confirmation', desc: 'Once arrangements are agreed, we confirm your booking.' },
];

export default function Booking() {
  const formRef = useRef(null);
  const [services, setServices] = useState([]);
  const [packages, setPackages] = useState([]);
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({
    full_name: '', phone: '', email: '', additional_contact: '', preferred_contact_method: 'phone',
    event_type: '', custom_event_type: '', event_date: '', event_start_time: '', event_end_time: '',
    event_venue: '', venue_address: '', expected_guests: '', event_description: '', special_requirements: '',
    decoration_style: '', service_ids: [], estimated_budget: '', preferred_package_id: '', additional_notes: '',
  });
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [result, setResult] = useState(null);
  const [preselected, setPreselected] = useState(false);
  const { push } = useToast();

  useEffect(() => {
    api.get('/services/public').then((r) => setServices(r.data.data || [])).catch(() => {});
  }, []);

  // Pre-select a service from URL (?service=slug) or sessionStorage (from Request Quote buttons)
  useEffect(() => {
    const urlService = searchParams.get('service');
    const storedService = sessionStorage.getItem('preSelectedService');
    const serviceSlug = urlService || storedService;
    if (serviceSlug && services.length > 0) {
      const service = services.find((s) => s.slug === serviceSlug);
      if (service) {
        setForm((f) => ({ ...f, service_ids: f.service_ids.includes(service.id) ? f.service_ids : [...f.service_ids, service.id] }));
        setPreselected(true);
        sessionStorage.removeItem('preSelectedService');
      }
    }
  }, [services, searchParams]);

  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined })); };
  const toggleService = (id) => setForm((f) => ({
    ...f, service_ids: f.service_ids.includes(id) ? f.service_ids.filter((x) => x !== id) : [...f.service_ids, id],
  }));

  const scrollToForm = () => {
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const validate = () => {
    const e = {};
    if (!form.full_name.trim()) e.full_name = 'Full name is required.';
    if (!form.phone.trim()) e.phone = 'Phone number is required.';
    else if (!/^\+?[0-9\s\-()]{7,20}$/.test(form.phone.trim())) e.phone = 'Enter a valid phone number.';
    if (!form.event_type) e.event_type = 'Please select an event type.';
    if (form.event_type === 'Other' && !form.custom_event_type.trim()) e.custom_event_type = 'Please specify the event type.';
    if (!form.event_date) e.event_date = 'Please choose an event date.';
    if (!form.venue_address.trim() && !form.event_venue.trim()) e.venue_address = 'Please provide an event location.';
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) e.email = 'Enter a valid email address.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async () => {
    if (submitting) return;
    if (!validate()) {
      push('Please fix the highlighted fields.', 'error');
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    setSubmitting(true);
    try {
      const eventTypeToSend = form.event_type === 'Other' ? form.custom_event_type : form.event_type;
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (k === 'service_ids') fd.append('service_ids', JSON.stringify(v));
        else if (k !== 'custom_event_type' && k !== 'event_type') fd.append(k, v);
      });
      fd.append('event_type', eventTypeToSend);
      if (file) fd.append('reference_image', file);
      const r = await api.post('/bookings/submit', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setResult(r.data.data);
      window.scrollTo(0, 0);
    } catch (err) {
      push(err.response?.data?.message || 'Submission failed. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <section className="bk-success-section">
        <div className="container">
          <div className="bk-success-card">
            <div className="bk-success-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
            </div>
            <h2 className="serif">Booking Received!</h2>
            <p>Your booking reference is:</p>
            <div className="bk-reference">{result.reference}</div>
            <p className="bk-muted">Keep this reference to track your booking status.</p>
            <div className="bk-success-actions">
              <Link to={`/track?ref=${result.reference}`} className="btn btn-primary">Track Booking</Link>
              <Link to="/" className="btn btn-outline">Back to Home</Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      {/* 1. HERO */}
      <section className="bk-hero">
        <div className="bk-hero-bg" style={{ backgroundImage: 'url(https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1600&q=80)' }} />
        <div className="bk-hero-overlay" />
        <div className="container bk-hero-content">
          <h1>Let's Plan Your Dream Celebration</h1>
          <p>Every beautiful celebration starts with an idea. Tell us about your event and the services you need. Our team will help you plan something special.</p>
          <div className="hero-accent" aria-hidden="true" />
          <div className="hero-btns">
            <button type="button" className="btn btn-gold btn-lg" onClick={scrollToForm}>Start Your Booking</button>
            <Link to="/services" className="btn btn-outline-light btn-lg">Explore Our Services</Link>
          </div>
        </div>
      </section>

      {/* 2. INTRODUCTION */}
      <section className="bk-intro-section">
        <div className="container container-narrow" style={{ textAlign: 'center' }}>
          <h2 className="section-title serif">Tell Us About Your Special Event</h2>
          <div className="hiw-intro-divider" aria-hidden="true" />
          <p className="section-sub">Share a few details about your upcoming celebration. Whether it is a wedding, birthday, engagement, or another special occasion, Rohab Decor &amp; Event is ready to discuss your requirements.</p>
        </div>
      </section>

      {/* 3. FORM + WHAT HAPPENS NEXT */}
      <section className="bk-main-section" ref={formRef}>
        <div className="container">
          <div className="bk-layout">
            {/* FORM */}
            <div className="bk-form-card">
              {preselected && form.service_ids.length > 0 && (
                <div className="bk-preselected">
                  <span aria-hidden="true">✓</span> A service has been pre-selected for you below.
                </div>
              )}

              {/* Section A */}
              <div className="bk-section">
                <h3 className="bk-section-title"><span>1</span> Your Information</h3>
                <div className="bk-grid">
                  <div className={`bk-field ${errors.full_name ? 'has-error' : ''}`}>
                    <label>Full Name <span className="req">*</span></label>
                    <input className="bk-input" value={form.full_name} onChange={(e) => set('full_name', e.target.value)} placeholder="Your full name" />
                    {errors.full_name && <small className="bk-error">{errors.full_name}</small>}
                  </div>
                  <div className={`bk-field ${errors.phone ? 'has-error' : ''}`}>
                    <label>Phone Number <span className="req">*</span></label>
                    <input className="bk-input" value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+251 9X XXX XXXX" />
                    {errors.phone && <small className="bk-error">{errors.phone}</small>}
                  </div>
                  <div className={`bk-field ${errors.email ? 'has-error' : ''}`}>
                    <label>Email Address <span className="bk-optional">(optional)</span></label>
                    <input className="bk-input" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="you@example.com" />
                    {errors.email && <small className="bk-error">{errors.email}</small>}
                  </div>
                  <div className="bk-field">
                    <label>Additional Contact <span className="bk-optional">(optional)</span></label>
                    <input className="bk-input" value={form.additional_contact} onChange={(e) => set('additional_contact', e.target.value)} placeholder="Alternative phone or contact" />
                  </div>
                  <div className="bk-field">
                    <label>Preferred Contact Method</label>
                    <select className="bk-input" value={form.preferred_contact_method} onChange={(e) => set('preferred_contact_method', e.target.value)}>
                      <option value="phone">Phone</option><option value="email">Email</option><option value="whatsapp">WhatsApp</option><option value="telegram">Telegram</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Section B */}
              <div className="bk-section">
                <h3 className="bk-section-title"><span>2</span> Your Event</h3>
                <div className="bk-grid">
                  <div className={`bk-field ${errors.event_type ? 'has-error' : ''}`}>
                    <label>Event Type <span className="req">*</span></label>
                    <select className="bk-input" value={form.event_type} onChange={(e) => set('event_type', e.target.value)}>
                      <option value="">Select event type...</option>
                      {EVENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                    {errors.event_type && <small className="bk-error">{errors.event_type}</small>}
                  </div>
                  {form.event_type === 'Other' && (
                    <div className={`bk-field ${errors.custom_event_type ? 'has-error' : ''}`}>
                      <label>Please Specify Event Type <span className="req">*</span></label>
                      <input className="bk-input" value={form.custom_event_type} onChange={(e) => set('custom_event_type', e.target.value)} placeholder="e.g. Graduation, Anniversary, Baby Shower..." />
                      {errors.custom_event_type && <small className="bk-error">{errors.custom_event_type}</small>}
                    </div>
                  )}
                  <div className={`bk-field ${errors.event_date ? 'has-error' : ''}`}>
                    <label>Event Date <span className="req">*</span></label>
                    <input className="bk-input" type="date" value={form.event_date} onChange={(e) => set('event_date', e.target.value)} />
                    {errors.event_date && <small className="bk-error">{errors.event_date}</small>}
                  </div>
                  <div className={`bk-field ${errors.venue_address ? 'has-error' : ''}`}>
                    <label>Event Location <span className="req">*</span></label>
                    <input className="bk-input" value={form.venue_address} onChange={(e) => set('venue_address', e.target.value)} placeholder="Address or venue name" />
                    {errors.venue_address && <small className="bk-error">{errors.venue_address}</small>}
                  </div>
                  <div className="bk-field">
                    <label>Event Venue <span className="bk-optional">(optional)</span></label>
                    <input className="bk-input" value={form.event_venue} onChange={(e) => set('event_venue', e.target.value)} placeholder="Venue name" />
                  </div>
                  <div className="bk-field">
                    <label>Expected Number of Guests <span className="bk-optional">(optional)</span></label>
                    <input className="bk-input" type="number" min="1" value={form.expected_guests} onChange={(e) => set('expected_guests', e.target.value)} placeholder="e.g. 200" />
                  </div>
                  <div className="bk-field">
                    <label>Start Time <span className="bk-optional">(optional)</span></label>
                    <input className="bk-input" type="time" value={form.event_start_time} onChange={(e) => set('event_start_time', e.target.value)} />
                  </div>
                  <div className="bk-field">
                    <label>End Time <span className="bk-optional">(optional)</span></label>
                    <input className="bk-input" type="time" value={form.event_end_time} onChange={(e) => set('event_end_time', e.target.value)} />
                  </div>
                </div>
                <div className="bk-field">
                  <label>Additional Event Details <span className="bk-optional">(optional)</span></label>
                  <textarea className="bk-input bk-textarea" rows="3" value={form.event_description} onChange={(e) => set('event_description', e.target.value)} placeholder="Tell us more about your event..." />
                </div>
                <div className="bk-field">
                  <label>Special Requirements <span className="bk-optional">(optional)</span></label>
                  <textarea className="bk-input bk-textarea" rows="2" value={form.special_requirements} onChange={(e) => set('special_requirements', e.target.value)} placeholder="Any special requirements we should know about?" />
                </div>
              </div>

              {/* Section C */}
              <div className="bk-section">
                <h3 className="bk-section-title"><span>3</span> Select Your Services</h3>
                <p className="bk-section-hint">Select one or more services. Leave blank if you are not sure yet.</p>
                <div className="bk-services">
                  {services.map((s) => {
                    const selected = form.service_ids.includes(s.id);
                    return (
                      <button
                        type="button"
                        key={s.id}
                        className={`bk-service ${selected ? 'selected' : ''}`}
                        onClick={() => toggleService(s.id)}
                        aria-pressed={selected}
                      >
                        <span className="bk-service-icon" aria-hidden="true">{SERVICE_ICONS[s.slug] || SERVICE_ICONS['event-decoration']}</span>
                        <span className="bk-service-text">
                          <strong>{s.name}</strong>
                          <small>{s.short_description}</small>
                        </span>
                        <span className="bk-service-check" aria-hidden="true">{selected ? '✓' : ''}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Section D */}
              <div className="bk-section">
                <h3 className="bk-section-title"><span>4</span> Additional Requirements</h3>
                <div className="bk-field">
                  <label>Tell us more about what you need <span className="bk-optional">(optional)</span></label>
                  <textarea
                    className="bk-input bk-textarea"
                    rows="4"
                    value={form.decoration_style}
                    onChange={(e) => set('decoration_style', e.target.value)}
                    placeholder="Describe your decoration preferences, sound requirements, event ideas, or anything else we should know."
                  />
                </div>
                <div className="bk-grid">
                  <div className="bk-field">
                    <label>Estimated Budget (ETB) <span className="bk-optional">(optional)</span></label>
                    <input className="bk-input" type="number" min="0" value={form.estimated_budget} onChange={(e) => set('estimated_budget', e.target.value)} placeholder="Your budget" />
                  </div>
                  {packages.length > 0 && (
                    <div className="bk-field">
                      <label>Preferred Package <span className="bk-optional">(if available)</span></label>
                      <select className="bk-input" value={form.preferred_package_id} onChange={(e) => set('preferred_package_id', e.target.value)}>
                        <option value="">None</option>
                        {packages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                    </div>
                  )}
                  <div className="bk-field">
                    <label>Additional Notes <span className="bk-optional">(optional)</span></label>
                    <input className="bk-input" value={form.additional_notes} onChange={(e) => set('additional_notes', e.target.value)} placeholder="Anything else?" />
                  </div>
                  <div className="bk-field">
                    <label>Reference Image <span className="bk-optional">(optional)</span></label>
                    <input className="bk-input" type="file" accept="image/*" onChange={(e) => setFile(e.target.files[0])} />
                  </div>
                </div>
              </div>

              <button type="button" className="btn btn-primary bk-submit" onClick={submit} disabled={submitting}>
                {submitting ? (
                  <><span className="bk-spinner" aria-hidden="true" /> Submitting...</>
                ) : 'Submit Booking Request'}
              </button>
            </div>

            {/* WHAT HAPPENS NEXT */}
            <aside className="bk-next-card">
              <h3 className="serif">What Happens Next?</h3>
              <div className="bk-next-list">
                {NEXT_STEPS.map((s, i) => (
                  <div key={s.title} className="bk-next-item">
                    <span className="bk-next-num">{i + 1}</span>
                    <div>
                      <strong>{s.title}</strong>
                      <p>{s.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* 4. CONTACT SUPPORT */}
      <section className="bk-support-section">
        <div className="container">
          <h2 className="section-title serif">Need Help With Your Booking?</h2>
          <div className="bk-support-card">
            <div className="bk-support-item">
              <span className="bk-support-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
              </span>
              <div>
                <span className="bk-support-label">Call Us</span>
                <a href="tel:+251911047243">+251 91 104 7243</a>
              </div>
            </div>
            <div className="bk-support-item">
              <span className="bk-support-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
              </span>
              <div>
                <span className="bk-support-label">Alternative</span>
                <a href="tel:+251911177517">+251 91 117 7517</a>
              </div>
            </div>
            <div className="bk-support-cta">
              <Link to="/contact" className="btn btn-outline">Contact Our Team</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}