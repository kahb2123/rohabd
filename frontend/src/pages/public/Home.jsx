import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { apiUrl, handleGalleryImageError } from '../../services/api';
import { useScrollReveal } from '../../hooks/useScrollReveal';

const HERO_IMAGE = 'https://images.unsplash.com/photo-1792015939252-232064694652?auto=format&fit=crop&w=2560&q=95';

const HERO_PARTICLES = [
  [5, 18, 8, 17, -2, 1], [11, 72, 5, 21, -9, 1], [16, 40, 11, 19, -5, 2],
  [21, 86, 6, 23, -12, 1], [26, 24, 4, 18, -7, 1], [31, 61, 9, 22, -3, 2],
  [36, 12, 6, 20, -14, 1], [40, 78, 12, 24, -8, 2], [45, 34, 5, 18, -11, 1],
  [49, 91, 8, 21, -4, 2], [54, 19, 10, 23, -13, 1], [58, 67, 4, 19, -6, 1],
  [63, 43, 7, 22, -10, 2], [68, 84, 11, 20, -1, 2], [72, 11, 5, 24, -9, 1],
  [77, 57, 8, 18, -12, 1], [82, 29, 12, 21, -5, 2], [86, 74, 6, 23, -14, 1],
  [90, 16, 9, 19, -8, 2], [94, 48, 4, 22, -3, 1], [8, 51, 12, 24, -11, 2],
  [70, 93, 7, 20, -6, 1],
];

const WHY = [
  { icon: '🎨', title: 'Creative Decoration', text: 'Beautiful and thoughtfully arranged event decorations.' },
  { icon: '🔊', title: 'Professional Sound Systems', text: 'Sound equipment and setup for different types of celebrations.' },
  { icon: '📋', title: 'Event Planning', text: 'Organized event preparation and coordination.' },
  { icon: '🤝', title: 'Customer-Focused Service', text: 'Services arranged according to customer requirements.' },
  { icon: '✨', title: 'Complete Event Support', text: 'Decoration, sound, and celebration entertainment in one place.' },
];

const STEPS = [
  ['Choose Your Service', 'Explore our event services.'],
  ['Share Your Vision', 'Tell us about your event and requirements.'],
  ['Receive Your Quotation', 'Our team reviews your request and prepares a quotation.'],
  ['Confirm Your Booking', 'Approve the quotation and confirm your event.'],
  ['Enjoy Your Celebration', 'Our team prepares and delivers the agreed services.'],
];

const PREVIEW_STEPS = [
  ['Choose Your Service', 'Explore our event services.'],
  ['Share Your Event Details', 'Tell us about your event and requirements.'],
  ['Receive Your Quotation', 'Our team reviews and prepares a quotation.'],
  ['Confirm Your Booking', 'Approve the quotation and confirm your event.'],
];

const SERVICE_IMAGES = {
  'wedding-planning-decoration': 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=80',
  'event-decoration': 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=800&q=80',
  'sound-system-services': 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=800&q=80',
  'celebration-entertainment': 'https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?auto=format&fit=crop&w=800&q=80',
  'wedding-stage-venue-design': 'https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=800&q=80',
  'complete-event-service-package': 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=800&q=80',
};

const SERVICE_FALLBACKS = [
  { name: 'Wedding Planning & Decoration', slug: 'wedding-planning-decoration', short_description: 'Complete wedding planning and elegant stage decoration tailored to your dream day.' },
  { name: 'Event Decoration', slug: 'event-decoration', short_description: 'Beautiful decoration for birthdays, corporate events, and all celebrations.' },
  { name: 'Sound System Services', slug: 'sound-system-services', short_description: 'Professional sound systems, microphones, and audio for any event size.' },
  { name: 'Celebration Entertainment', slug: 'celebration-entertainment', short_description: 'DJ, lighting, and entertainment to keep your celebration unforgettable.' },
  { name: 'Wedding Stage & Venue Design', slug: 'wedding-stage-venue-design', short_description: 'Elegant wedding stage and venue design with floral arrangements and beautiful lighting.' },
  { name: 'Complete Event Service Package', slug: 'complete-event-service-package', short_description: 'A customized combination of our event services for a seamless celebration.' },
];

function Stars({ n = 5 }) {
  return <span className="stars" aria-label={`${n} out of 5 stars`}>{'★'.repeat(n)}{'☆'.repeat(5 - n)}</span>;
}

export default function Home() {
  const [services, setServices] = useState([]);
  const [settings, setSettings] = useState({});
  const [gallery, setGallery] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [faqs, setFaqs] = useState([]);
  const [openFaq, setOpenFaq] = useState(null);
  const [lightbox, setLightbox] = useState(null);

  useEffect(() => {
    api.get('/services/public').then((r) => setServices(r.data.data)).catch(() => {});
    api.get('/settings/public').then((r) => setSettings(r.data.data)).catch(() => {});
    api.get('/gallery/public').then((r) => setGallery(r.data.data)).catch(() => {});
    api.get('/reviews/public').then((r) => setReviews(r.data.data)).catch(() => {});
    api.get('/faqs/public').then((r) => setFaqs(r.data.data)).catch(() => {});
  }, []);

  useScrollReveal([services, gallery, reviews, faqs]);

  const handleHeroMouseMove = (event) => {
    if (!window.matchMedia('(hover: hover)').matches) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    const style = event.currentTarget.style;

    style.setProperty('--mouse-x', `${-x * 24}px`);
    style.setProperty('--mouse-y', `${-y * 24}px`);
    style.setProperty('--foreground-x', `${-x * 44}px`);
    style.setProperty('--foreground-y', `${-y * 44}px`);
  };

  const resetHeroMouse = (event) => {
    const style = event.currentTarget.style;
    style.removeProperty('--mouse-x');
    style.removeProperty('--mouse-y');
    style.removeProperty('--foreground-x');
    style.removeProperty('--foreground-y');
  };

  const s = settings;
  const galleryCats = ['All', ...Array.from(new Set(gallery.map((g) => g.category_name).filter(Boolean)))];
  const [galleryCat, setGalleryCat] = useState('All');
  const filteredGallery = galleryCat === 'All' ? gallery : gallery.filter((g) => g.category_name === galleryCat);

  const displayServices = (services.length ? services : SERVICE_FALLBACKS).map((sv) => ({
    ...sv,
    image: sv.image_path || SERVICE_IMAGES[sv.slug] || SERVICE_IMAGES[SERVICE_FALLBACKS.find((f) => f.slug === sv.slug)?.slug] || 'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=600&q=80',
  }));

  return (
    <>
      {/* 2. HERO */}
      <section className="pub-hero" onMouseMove={handleHeroMouseMove} onMouseLeave={resetHeroMouse}>
        <div className="pub-hero-bg" aria-hidden="true">
          <div className="pub-hero-bg-image" style={{ '--hero-image': `url('${HERO_IMAGE}')` }} />
        </div>
        <div className="pub-hero-depth" aria-hidden="true" />
        <div className="pub-hero-vignette" aria-hidden="true" />
        <div className="pub-hero-particles" aria-hidden="true">
          {HERO_PARTICLES.map(([left, top, size, duration, delay, blur], index) => (
            <span
              key={index}
              className="pub-hero-particle"
              style={{
                left: `${left}%`,
                top: `${top}%`,
                '--particle-size': `${size}px`,
                '--mobile-particle-size': `${Math.max(3, size * 0.75)}px`,
                animationDuration: `${duration}s`,
                animationDelay: `${delay}s`,
                filter: `blur(${blur}px)`,
              }}
            />
          ))}
        </div>
        <div className="container pub-hero-content">
          <p className="pub-hero-eyebrow">Luxury Event Planning &amp; Production</p>
          <h1 className="pub-hero-title">Make Every Celebration Unforgettable</h1>
          <p className="pub-hero-copy">From intimate gatherings to grand celebrations, we create thoughtfully planned events that feel uniquely yours.</p>
          <div className="hero-btns">
            <Link to="/book" className="btn btn-lg pub-hero-book">Book Your Event</Link>
            <Link to="/services" className="btn btn-lg pub-hero-explore">Explore Our Services</Link>
          </div>
        </div>
      </section>

      {/* WELCOME INTRO */}
      <section className="section welcome-section" data-reveal>
        <div className="container container-narrow" style={{ textAlign: 'center' }}>
          <h2 className="section-title">Welcome to Rohab Decor &amp; Event</h2>
          <p className="section-sub">Your partner in creating beautiful, memorable celebrations in Addis Ababa. Explore who we are, what we do, and how we can help bring your next event to life.</p>
        </div>
      </section>

      {/* 3. SERVICES */}
      <section className="section" id="services">
        <div className="container">
          <div data-reveal>
            <h2 className="section-title">Our Professional Event Services</h2>
            <p className="section-sub">Explore our event planning, wedding decoration, sound system, and celebration entertainment services.</p>
          </div>
          <div className="grid grid-4">
            {displayServices.slice(0, 4).map((sv, i) => (
              <div key={sv.id || sv.slug} className="card service-card" data-reveal style={{ transitionDelay: `${i * 80}ms` }}>
                <img src={sv.image} alt={sv.name} loading="lazy" />
                <div className="service-card-body">
                  <h3>{sv.name}</h3>
                  <p>{sv.short_description}</p>
                  <div className="service-card-actions">
                    <Link to="/book" className="btn btn-primary btn-sm">Request a Quote</Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div style={{ textAlign: 'center', marginTop: 34 }} data-reveal>
            <Link to="/services" className="btn btn-outline btn-lg">Explore All Our Services →</Link>
          </div>
        </div>
      </section>

      {/* 4. ABOUT */}
      <section className="section about-section" id="about">
        <div className="container grid grid-2 about-grid">
          <div className="about-img" data-reveal>
            <img src="https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=900&q=80" alt="Elegant event decoration by Rohab Decor & Event" />
          </div>
          <div className="about-text" data-reveal>
            <h2 className="section-title" style={{ textAlign: 'left' }}>Discover the Story Behind Rohab</h2>
            <p>{s.business_description || 'Rohab Decor & Event is an Addis Ababa-based event planning and decoration company dedicated to making special occasions beautiful and memorable. From wedding decoration to celebration entertainment, we help bring your event ideas to life.'}</p>
            <Link to="/about" className="btn btn-primary">Discover More About Us →</Link>
          </div>
        </div>
      </section>

      {/* 5. WHY CHOOSE US */}
      <section className="section why-section" id="why">
        <div className="container">
          <div data-reveal>
            <h2 className="section-title">Why Choose Us</h2>
            <p className="section-sub">Everything you need for a memorable celebration, in one place.</p>
          </div>
          <div className="why-grid">
            {WHY.map((w, i) => (
              <div key={w.title} className="card why-card" data-reveal style={{ transitionDelay: `${i * 70}ms` }}>
                <div className="why-icon">{w.icon}</div>
                <h3>{w.title}</h3>
                <p>{w.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. GALLERY */}
      <section className="section gallery-section" id="work">
        <div className="container">
          <div data-reveal>
            <h2 className="section-title">A Glimpse of Our Beautiful Events</h2>
            <p className="section-sub">Explore moments from weddings, celebrations, event decorations, and entertainment arrangements.</p>
          </div>
          <div className="gallery-filters" data-reveal>
            {galleryCats.map((c) => (
              <button key={c} className={galleryCat === c ? 'active' : ''} onClick={() => setGalleryCat(c)}>{c}</button>
            ))}
          </div>
          {filteredGallery.length ? (
            <div className="masonry">
              {filteredGallery.slice(0, 6).map((g, i) => (
                <div key={g.id} className="masonry-item" data-reveal style={{ transitionDelay: `${(i % 4) * 60}ms` }} onClick={() => setLightbox(g)}>
                  {g.media_type === 'video'
                    ? <video src={apiUrl(`/api/gallery/public/${g.id}`)} muted />
                    : <img src={apiUrl(`/api/gallery/public/${g.id}`)} alt={g.title || g.category_name} onError={(event) => handleGalleryImageError(event, g)} />}
                  <span className="masonry-overlay">{g.title || g.category_name}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="card empty-state" data-reveal>
              <p>Our portfolio is being updated. Please check back soon for photos of our latest work.</p>
            </div>
          )}
          <div style={{ textAlign: 'center', marginTop: 34 }} data-reveal>
            <Link to="/gallery" className="btn btn-outline btn-lg">View Our Full Gallery →</Link>
          </div>
        </div>
      </section>

      {/* 7. REVIEWS */}
      <section className="section reviews-section" id="reviews">
        <div className="container">
          <div data-reveal>
            <h2 className="section-title">Experiences That Make Us Proud</h2>
            <p className="section-sub">Discover what customers say about their celebrations with Rohab Decor &amp; Event.</p>
          </div>
          {reviews.length ? (
            <>
              <div className="preview-reviews-grid" data-reveal>
                {reviews.slice(0, 3).map((rv) => (
                  <div key={rv.id} className="card preview-review-card">
                    <Stars n={rv.rating} />
                    <p className="preview-review-text">“{rv.review_text}”</p>
                    <div className="preview-review-author">
                      {rv.photo_path ? (
                        <img src={apiUrl(`/api/reviews/public/${rv.id}/photo`)} alt={rv.customer_name} className="review-avatar" />
                      ) : (
                        <div className="review-avatar review-avatar-fallback">{rv.customer_name.charAt(0)}</div>
                      )}
                      <div>
                        <strong>{rv.customer_name}</strong>
                        {rv.event_type && <div className="review-event">{rv.event_type}</div>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ textAlign: 'center', marginTop: 34 }} data-reveal>
                <a href="#reviews" className="btn btn-outline btn-lg">Read More Customer Reviews →</a>
              </div>
            </>
          ) : (
            <div className="card empty-state" data-reveal>
              <p>Your experience matters to us. Be one of the first to share your experience with Rohab Decor &amp; Event.</p>
            </div>
          )}
        </div>
      </section>

      {/* 8. HOW IT WORKS */}
      <section className="section how-section" id="how">
        <div className="container">
          <div data-reveal>
            <h2 className="section-title">Your Dream Event in Four Simple Steps</h2>
            <p className="section-sub">We make planning your celebration simple, clear, and convenient.</p>
          </div>
          <div className="timeline">
            {PREVIEW_STEPS.map(([t, d], i) => (
              <div key={t} className="timeline-item" data-reveal style={{ transitionDelay: `${i * 90}ms` }}>
                <div className="timeline-num">{i + 1}</div>
                <div className="timeline-body">
                  <h3>{t}</h3>
                  <p>{d}</p>
                </div>
              </div>
            ))}
          </div>
          <div style={{ textAlign: 'center', marginTop: 30 }} data-reveal>
            <Link to="/how-it-works" className="btn btn-gold btn-lg">See How It Works →</Link>
          </div>
        </div>
      </section>

      {/* 9. FAQ */}
      <section className="section faq-section" id="faq">
        <div className="container container-narrow">
          <div data-reveal>
            <h2 className="section-title">Frequently Asked Questions</h2>
          </div>
          <div className="faq-list" data-reveal>
            {faqs.length ? faqs.map((f) => (
              <div key={f.id} className={`faq-item ${openFaq === f.id ? 'open' : ''}`}>
                <button className="faq-q" onClick={() => setOpenFaq(openFaq === f.id ? null : f.id)}>
                  <span>{f.question}</span><span className="faq-icon">{openFaq === f.id ? '−' : '+'}</span>
                </button>
                {openFaq === f.id && <div className="faq-a">{f.answer}</div>}
              </div>
            )) : <p style={{ color: 'var(--gray)' }}>No frequently asked questions yet.</p>}
          </div>
        </div>
      </section>

      {/* 10. PLAN YOUR DREAM EVENT (CTA) */}
      <section className="cta-section" id="plan">
        <div className="container" data-reveal>
          <h2 className="serif">Plan Your Dream Event</h2>
          <p>Tell us about your occasion and receive a tailored quotation from Rohab Decor &amp; Event.</p>
          <Link to="/book" className="btn btn-gold btn-lg">Book Your Event</Link>
        </div>
      </section>

      {/* 11. CONTACT */}
      <section className="section contact-section" id="contact">
        <div className="container">
          <div data-reveal>
            <h2 className="section-title">Let's Talk About Your Next Celebration</h2>
            <p className="section-sub">Have an event in mind? Contact our team to discuss your requirements and receive a tailored quotation.</p>
          </div>
          <div className="contact-home-grid" data-reveal>
            <div className="contact-home">
              <p className="contact-name"><strong>Rohab Decor &amp; Event</strong></p>
              <p className="contact-address">{s.address}</p>
              <div className="contact-phones">
                {s.phone1 && <a href={`tel:${s.phone1.replace(/\s/g, '')}`}>📞 {s.phone1}</a>}
                {s.phone2 && <a href={`tel:${s.phone2.replace(/\s/g, '')}`}>📞 {s.phone2}</a>}
              </div>
              <div className="contact-social">
                {s.tiktok && <a className="social-icon" href={s.tiktok} target="_blank" rel="noreferrer" aria-label="TikTok" title="TikTok">
                  <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M16.5 3c.3 2 1.5 3.6 3.5 4v3a8.4 8.4 0 0 1-3.5-.9v6.4a5.5 5.5 0 1 1-4.7-5.4v3.1a2.4 2.4 0 1 0 1.6 2.3V3h3.1z"/></svg>
                </a>}
                {s.facebook && <a className="social-icon" href={s.facebook} target="_blank" rel="noreferrer" aria-label="Facebook" title="Facebook">
                  <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M14 9h3V5h-3c-2.2 0-4 1.8-4 4v2H7v4h3v6h4v-6h3l1-4h-4V9c0-.6.4-1 1-1z"/></svg>
                </a>}
                {s.youtube && <a className="social-icon" href={s.youtube} target="_blank" rel="noreferrer" aria-label="YouTube" title="YouTube">
                  <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M22 8.2a3 3 0 0 0-2.1-2.1C18 5.6 12 5.6 12 5.6s-6 0-7.9.5A3 3 0 0 0 2 8.2 31 31 0 0 0 1.6 12 31 31 0 0 0 2 15.8a3 3 0 0 0 2.1 2.1c1.9.5 7.9.5 7.9.5s6 0 7.9-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 22.4 12 31 31 0 0 0 22 8.2zM10 15V9l5.2 3L10 15z"/></svg>
                </a>}
              </div>
              {s.map_embed && <div className="contact-map" dangerouslySetInnerHTML={{ __html: s.map_embed }} />}
              <div className="contact-preview-btns">
                <Link to="/contact" className="btn btn-primary">Contact Us →</Link>
                {s.phone1 && <a href={`tel:${s.phone1.replace(/\s/g, '')}`} className="btn btn-outline">Call Our Team</a>}
              </div>
            </div>
          </div>
        </div>
      </section>

      {lightbox && (
        <div className="lightbox" onClick={() => setLightbox(null)}>
          <button className="lightbox-close" onClick={() => setLightbox(null)}>&times;</button>
          {lightbox.media_type === 'video'
            ? <video src={apiUrl(`/api/gallery/public/${lightbox.id}`)} controls autoPlay onClick={(e) => e.stopPropagation()} />
            : <img src={apiUrl(`/api/gallery/public/${lightbox.id}`)} alt={lightbox.title} onError={(event) => handleGalleryImageError(event, lightbox)} onClick={(e) => e.stopPropagation()} />}
        </div>
      )}
    </>
  );
}