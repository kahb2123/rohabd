import React, { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';

const EVENT_TYPES = ['Wedding', 'Birthday', 'Engagement', 'Traditional Celebration', 'Corporate Event', 'Other'];

export default function Contact() {
  const [s, setS] = useState({});
  const [form, setForm] = useState({ name: '', phone: '', email: '', subject: '', event_type: '', event_date: '', message: '' });
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const observerRef = useRef(null);
  const { push } = useToast();

  useEffect(() => { api.get('/settings/public').then((r) => setS(r.data.data)).catch(() => {}); }, []);

  useEffect(() => {
    observerRef.current = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('visible'); observerRef.current?.unobserve(e.target); } });
    }, { threshold: 0.1 });
    document.querySelectorAll('.reveal').forEach((el) => observerRef.current?.observe(el));
    return () => observerRef.current?.disconnect();
  }, []);

  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Full name is required';
    if (!form.phone.trim()) e.phone = 'Phone number is required';
    else if (!/^[+\d][\d\s-]{6,}$/.test(form.phone.trim())) e.phone = 'Enter a valid phone number';
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Enter a valid email address';
    if (!form.subject.trim()) e.subject = 'Subject is required';
    if (!form.message.trim()) e.message = 'Message is required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (sending) return;
    if (!validate()) return;
    setSending(true);
    try {
      await api.post('/contact', form);
      push('Message sent successfully');
      setSent(true);
      setForm({ name: '', phone: '', email: '', subject: '', event_type: '', event_date: '', message: '' });
    } catch (err) {
      push(err.response?.data?.message || 'Failed to send message', 'error');
    } finally { setSending(false); }
  };

  const mapQuery = encodeURIComponent(s.address || 'Beza Building, Bole Medhanialem, Addis Ababa, Ethiopia');
  const mapEmbed = `https://maps.google.com/maps?q=${mapQuery}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
  const directionsLink = `https://www.google.com/maps/dir/?api=1&destination=${mapQuery}`;

  return (
    <>
      {/* 1. HERO */}
      <section className="contact-hero reveal">
        <div className="contact-hero-bg" style={{ backgroundImage: 'url(https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1600&q=80)' }} />
        <div className="contact-hero-overlay" />
        <div className="container contact-hero-content">
          <h1>Let's Make Your Next Celebration Unforgettable</h1>
          <p>Have a wedding, birthday, engagement, or special celebration coming up? We'd love to hear your ideas. Contact Rohab Decor &amp; Event and let's start planning something beautiful together.</p>
          <div className="hero-accent" aria-hidden="true" />
          <div className="hero-btns">
            <a href="#contact-form" className="btn btn-gold btn-lg">Contact Our Team</a>
            <Link to="/book" className="btn btn-outline-light btn-lg">Book Your Event</Link>
          </div>
        </div>
      </section>

      {/* 2. INTRODUCTION */}
      <section className="section contact-intro-section reveal">
        <div className="container container-narrow" style={{ textAlign: 'center' }}>
          <h2 className="section-title serif">We'd Love to Hear From You</h2>
          <div className="contact-intro-divider" aria-hidden="true" />
          <p className="section-sub">Whether you are planning an elegant wedding, a birthday celebration, or a special event, our team is ready to discuss your requirements and help you find the right services.</p>
        </div>
      </section>

      {/* 3. CONTACT INFO CARDS */}
      <section className="section contact-cards-section">
        <div className="container">
          <div className="contact-cards-grid">
            <article className="contact-info-card reveal">
              <div className="contact-info-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
              </div>
              <h3>Our Location</h3>
              <p>{s.address || 'Beza Building, 2nd Floor, Room 206, directly across from Bole Medhanialem, Addis Ababa, Ethiopia.'}</p>
            </article>
            <article className="contact-info-card reveal">
              <div className="contact-info-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
              </div>
              <h3>Call Our Team</h3>
              {s.phone1 && <a href={`tel:${s.phone1.replace(/\s/g, '')}`}>{s.phone1}</a>}
              {s.phone2 && <a href={`tel:${s.phone2.replace(/\s/g, '')}`}>{s.phone2}</a>}
            </article>
            <article className="contact-info-card reveal">
              <div className="contact-info-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
              </div>
              <h3>Follow Our Celebrations</h3>
              <div className="contact-social">
                {s.tiktok && <a className="social-icon" href={s.tiktok} target="_blank" rel="noreferrer" aria-label="TikTok" title="TikTok"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M16.5 3c.3 2 1.5 3.6 3.5 4v3a8.4 8.4 0 0 1-3.5-.9v6.4a5.5 5.5 0 1 1-4.7-5.4v3.1a2.4 2.4 0 1 0 1.6 2.3V3h3.1z"/></svg></a>}
                {s.facebook && <a className="social-icon" href={s.facebook} target="_blank" rel="noreferrer" aria-label="Facebook" title="Facebook"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M14 9h3V5h-3c-2.2 0-4 1.8-4 4v2H7v4h3v6h4v-6h3l1-4h-4V9c0-.6.4-1 1-1z"/></svg></a>}
                {s.youtube && <a className="social-icon" href={s.youtube} target="_blank" rel="noreferrer" aria-label="YouTube" title="YouTube"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M22 8.2a3 3 0 0 0-2.1-2.1C18 5.6 12 5.6 12 5.6s-6 0-7.9.5A3 3 0 0 0 2 8.2 31 31 0 0 0 1.6 12 31 31 0 0 0 2 15.8a3 3 0 0 0 2.1 2.1c1.9.5 7.9.5 7.9.5s6 0 7.9-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 22.4 12 31 31 0 0 0 22 8.2zM10 15V9l5.2 3L10 15z"/></svg></a>}
              </div>
            </article>
            <article className="contact-info-card reveal">
              <div className="contact-info-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              </div>
              <h3>Plan Your Event</h3>
              <p>Tell us about your upcoming celebration and request a tailored quotation.</p>
              <Link to="/book" className="btn btn-primary btn-sm">Book Your Event</Link>
            </article>
          </div>
        </div>
      </section>

      {/* 4. CONTACT FORM */}
      <section className="section contact-form-section" id="contact-form">
        <div className="container">
          <div className="contact-form-layout">
            <div className="contact-form-intro reveal">
              <h2 className="section-title serif" style={{ textAlign: 'left' }}>Send Us a Message</h2>
              <p>Share your questions or event requirements. Our team will review your message and get back to you.</p>
              <div className="contact-form-points">
                <div><span>1</span> Quick response to your inquiries</div>
                <div><span>2</span> Personalized event consultation</div>
                <div><span>3</span> Tailored service quotations</div>
              </div>
            </div>
            <div className="card contact-form-card reveal">
              {sent ? (
                <div className="contact-success">
                  <div className="contact-success-icon" aria-hidden="true">&#10004;</div>
                  <h3>Message Sent!</h3>
                  <p>Thank you for contacting Rohab Decor &amp; Event. Our team will get back to you shortly.</p>
                  <button className="btn btn-outline" onClick={() => setSent(false)}>Send Another Message</button>
                </div>
              ) : (
                <form onSubmit={submit} noValidate>
                  <div className="form-row">
                    <div className="form-group">
                      <label>Full Name *</label>
                      <input className={`form-control ${errors.name ? 'invalid' : ''}`} value={form.name} onChange={(e) => set('name', e.target.value)} />
                      {errors.name && <span className="field-error">{errors.name}</span>}
                    </div>
                    <div className="form-group">
                      <label>Phone Number *</label>
                      <input className={`form-control ${errors.phone ? 'invalid' : ''}`} value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+251..." />
                      {errors.phone && <span className="field-error">{errors.phone}</span>}
                    </div>
                  </div>
                  <div className="form-group">
                    <label>Email Address</label>
                    <input className={`form-control ${errors.email ? 'invalid' : ''}`} type="email" value={form.email} onChange={(e) => set('email', e.target.value)} />
                    {errors.email && <span className="field-error">{errors.email}</span>}
                  </div>
                  <div className="form-group">
                    <label>Subject *</label>
                    <input className={`form-control ${errors.subject ? 'invalid' : ''}`} value={form.subject} onChange={(e) => set('subject', e.target.value)} />
                    {errors.subject && <span className="field-error">{errors.subject}</span>}
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label>Event Type</label>
                      <select className="form-control" value={form.event_type} onChange={(e) => set('event_type', e.target.value)}>
                        <option value="">Select...</option>
                        {EVENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                    <div className="form-group">
                      <label>Event Date</label>
                      <input className="form-control" type="date" value={form.event_date} onChange={(e) => set('event_date', e.target.value)} />
                    </div>
                  </div>
                  <div className="form-group">
                    <label>Message *</label>
                    <textarea className={`form-control ${errors.message ? 'invalid' : ''}`} value={form.message} onChange={(e) => set('message', e.target.value)} />
                    {errors.message && <span className="field-error">{errors.message}</span>}
                  </div>
                  <button className="btn btn-primary" disabled={sending}>{sending ? 'Sending...' : 'Send Message'}</button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 5. MAP */}
      <section className="section contact-map-section reveal">
        <div className="container">
          <div className="section-header">
            <h2 className="section-title serif">Find Us in Addis Ababa</h2>
            <p className="section-subtitle">{s.address || 'Beza Building, 2nd Floor, Room 206, directly across from Bole Medhanialem, Addis Ababa, Ethiopia.'}</p>
          </div>
          <div className="contact-map-wrap">
            <iframe
              title="Rohab Decor & Event location"
              src={s.map_embed || mapEmbed}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
          <div className="section-cta" style={{ marginTop: 24 }}>
            <a className="btn btn-outline btn-lg" href={directionsLink} target="_blank" rel="noreferrer">Get Directions</a>
          </div>
        </div>
      </section>

      {/* 6. SOCIAL CONNECTION */}
      <section className="section contact-social-section">
        <div className="container">
          <div className="section-header reveal">
            <h2 className="section-title serif">Stay Connected With Rohab</h2>
            <p className="section-subtitle">Follow our social media pages to discover beautiful decorations, event highlights, and celebration inspiration.</p>
          </div>
          <div className="social-cards-grid">
            <SocialCard platform="TikTok" href={s.tiktok || 'https://www.tiktok.com/@rohabevent'} desc="Short clips of our latest events and decorations." />
            <SocialCard platform="Facebook" href={s.facebook || 'https://www.facebook.com/100063609354341/?locale=mk_MK'} desc="Albums and updates from our celebrations." />
            <SocialCard platform="YouTube" href={s.youtube || 'https://www.youtube.com/channel/UCh1gxQsl6wTT0-dgbtCEPGg'} desc="Full event videos and wedding mixes." />
          </div>
        </div>
      </section>

      {/* 7. FINAL CTA */}
      <section className="contact-final-cta reveal">
        <div className="contact-final-cta-bg" style={{ backgroundImage: 'url(https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1600&q=80)' }} />
        <div className="contact-final-cta-overlay" />
        <div className="container contact-final-cta-content">
          <h2>Your Special Day Deserves Something Beautiful</h2>
          <p>Let's discuss your ideas and create a celebration worth remembering.</p>
          <div className="hero-btns">
            <Link to="/book" className="btn btn-gold btn-lg">Book Your Event</Link>
            <Link to="/services" className="btn btn-outline-light btn-lg">Explore Our Services</Link>
          </div>
        </div>
      </section>
    </>
  );
}

function SocialCard({ platform, href, desc }) {
  return (
    <article className="social-card reveal">
      <h3>{platform}</h3>
      <p>{desc}</p>
      <a className="btn btn-primary btn-sm" href={href} target="_blank" rel="noreferrer">Visit Page</a>
    </article>
  );
}