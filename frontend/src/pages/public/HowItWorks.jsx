import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

const STEPS = [
  {
    num: '01',
    icon: (
      <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
    ),
    title: "Tell Us What You're Planning",
    desc: 'Explore our services and choose what you need for your special occasion.',
    examples: ['Wedding Planning & Decoration', 'Event Decoration', 'Sound System Services', 'Celebration Entertainment'],
    btn: 'Explore Services',
    to: '/services',
  },
  {
    num: '02',
    icon: (
      <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M9 2h6a2 2 0 0 1 2 2v1H7V4a2 2 0 0 1 2-2z"/><rect x="4" y="5" width="16" height="16" rx="2"/><line x1="8" y1="11" x2="16" y2="11"/><line x1="8" y1="15" x2="14" y2="15"/></svg>
    ),
    title: 'Tell Us About Your Event',
    desc: 'Submit your event details, preferred date, location, event type, and decoration or entertainment requirements through our booking form.',
    btn: 'Submit Your Requirements',
    to: '/book',
  },
  {
    num: '03',
    icon: (
      <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>
    ),
    title: 'Get Your Personalized Quotation',
    desc: 'Our team reviews your requirements and prepares a quotation based on the services you request.',
    show: ['Requested services', 'Event requirements', 'Quotation details', 'Customer communication'],
    btn: 'Contact Our Team',
    to: '/contact',
  },
  {
    num: '04',
    icon: (
      <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
    ),
    title: "Let's Make It Happen!",
    desc: 'After reviewing and agreeing on the quotation and arrangements, confirm your booking with our team and prepare for your special celebration.',
    btn: 'Book Your Event',
    to: '/book',
  },
];

const AFTER = [
  { title: 'Event Preparation', desc: 'Review the agreed requirements.' },
  { title: 'Team Coordination', desc: 'Coordinate the necessary event services.' },
  { title: 'Celebration Day', desc: 'Deliver the agreed arrangements for your event.' },
];

export default function HowItWorks() {
  const observerRef = useRef(null);

  useEffect(() => {
    observerRef.current = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('visible'); observerRef.current?.unobserve(e.target); } });
    }, { threshold: 0.1 });
    document.querySelectorAll('.reveal').forEach((el) => observerRef.current?.observe(el));
    return () => observerRef.current?.disconnect();
  }, []);

  return (
    <>
      {/* 1. HERO */}
      <section className="hiw-hero reveal">
        <div className="hiw-hero-bg" style={{ backgroundImage: 'url(https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1600&q=80)' }} />
        <div className="hiw-hero-overlay" />
        <div className="container hiw-hero-content">
          <h1>From Your Dream to a Beautiful Celebration</h1>
          <p>Planning your special occasion should be simple and enjoyable. Follow our easy steps and let Rohab Decor &amp; Event help bring your celebration to life.</p>
          <div className="hero-accent" aria-hidden="true" />
          <div className="hero-btns">
            <Link to="/book" className="btn btn-gold btn-lg">Start Your Booking</Link>
            <Link to="/services" className="btn btn-outline-light btn-lg">Explore Our Services</Link>
          </div>
        </div>
      </section>

      {/* 2. INTRODUCTION */}
      <section className="section hiw-intro-section reveal">
        <div className="container container-narrow" style={{ textAlign: 'center' }}>
          <h2 className="section-title serif">Making Your Event Planning Simple</h2>
          <div className="hiw-intro-divider" aria-hidden="true" />
          <p className="section-sub">At Rohab Decor &amp; Event, we make it easy to plan your wedding, birthday, engagement, or special celebration. From your first inquiry to the final event arrangements, we guide you through each step.</p>
        </div>
      </section>

      {/* 3. FOUR-STEP PROCESS */}
      <section className="section hiw-steps-section">
        <div className="container">
          <div className="section-header reveal">
            <h2 className="section-title serif">Your Event in Four Simple Steps</h2>
            <p className="section-subtitle">A simple journey from your first idea to an unforgettable celebration.</p>
          </div>
          <div className="hiw-timeline">
            {STEPS.map((step, i) => (
              <article key={step.num} className="hiw-step reveal" style={{ transitionDelay: `${i * 100}ms` }}>
                <div className="hiw-step-marker"><span>{step.num}</span></div>
                <div className="hiw-step-card">
                  <div className="hiw-step-icon" aria-hidden="true">{step.icon}</div>
                  <h3>{step.title}</h3>
                  <p>{step.desc}</p>
                  {step.examples && (
                    <ul className="hiw-examples">
                      {step.examples.map((ex) => <li key={ex}>{ex}</li>)}
                    </ul>
                  )}
                  {step.show && (
                    <ul className="hiw-examples">
                      {step.show.map((ex) => <li key={ex}>{ex}</li>)}
                    </ul>
                  )}
                  <Link to={step.to} className="btn btn-primary btn-sm">{step.btn}</Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4. AFTER BOOKING */}
      <section className="section hiw-after-section reveal">
        <div className="container">
          <div className="section-header">
            <h2 className="section-title serif">We Stay Connected With You</h2>
            <p className="section-subtitle">Our team communicates with you about your event arrangements and requirements so that everyone understands the agreed plan.</p>
          </div>
          <div className="hiw-after-grid">
            {AFTER.map((a, i) => (
              <article key={a.title} className="hiw-after-card reveal" style={{ transitionDelay: `${i * 90}ms` }}>
                <span className="hiw-after-num">{i + 1}</span>
                <h3>{a.title}</h3>
                <p>{a.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 6. FINAL CTA */}
      <section className="hiw-final-cta reveal">
        <div className="hiw-final-cta-bg" style={{ backgroundImage: 'url(https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1600&q=80)' }} />
        <div className="hiw-final-cta-overlay" />
        <div className="container hiw-final-cta-content">
          <h2>Ready to Plan Your Special Day?</h2>
          <p>Let's discuss your ideas and create a celebration worth remembering.</p>
          <div className="hero-btns">
            <Link to="/book" className="btn btn-gold btn-lg">Book Your Event</Link>
            <Link to="/contact" className="btn btn-outline-light btn-lg">Contact Our Team</Link>
          </div>
        </div>
      </section>
    </>
  );
}