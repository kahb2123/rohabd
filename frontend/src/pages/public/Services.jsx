import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import api, { apiUrl, handleGalleryImageError } from '../../services/api';
import Loading from '../../components/common/Loading';

const SERVICE_DETAILS = [
  {
    slug: 'wedding-planning-decoration',
    name: 'Wedding Planning & Decoration',
    shortDesc: 'Make your wedding day special with thoughtful planning and elegant decoration designed around your celebration.',
    description: 'Complete wedding planning and elegant stage decoration tailored to your dream day. Our team handles every detail from venue styling to floral arrangements.',
    image: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=80',
    features: ['Wedding decoration', 'Wedding stage decoration', 'Table and venue styling', 'Floral decoration', 'Event setup and arrangement'],
    icon: (
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
      </svg>
    ),
    quoteText: 'Request Wedding Quote'
  },
  {
    slug: 'event-decoration',
    name: 'Event Decoration',
    shortDesc: 'Transform your venue into a beautiful celebration space with creative decoration suitable for different occasions.',
    description: 'Beautiful decoration for birthdays, corporate events, and all celebrations. We create custom venue styling for any occasion.',
    image: 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1200&q=80',
    features: ['Birthday decoration', 'Engagement decoration', 'Traditional celebration decoration', 'Corporate event decoration', 'Customized venue styling'],
    icon: (
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
        <circle cx="12" cy="12" r="3"/>
      </svg>
    ),
    quoteText: 'Request Decoration Quote'
  },
  {
    slug: 'sound-system-services',
    name: 'Sound System Services',
    shortDesc: 'Create the right atmosphere with professional sound equipment and audio setup for your event.',
    description: 'Professional sound systems, microphones, and audio for any event size. High-quality audio equipment and expert setup for crystal-clear sound.',
    image: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=1200&q=80',
    features: ['Professional speakers', 'Microphones', 'Audio mixing equipment', 'Sound setup', 'Event audio support'],
    icon: (
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M11 5v6M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14M2 12h20"/>
      </svg>
    ),
    quoteText: 'Request Sound System Quote'
  },
  {
    slug: 'celebration-entertainment',
    name: 'Celebration Entertainment',
    shortDesc: 'Make your celebration more exciting with entertainment and event atmosphere services.',
    description: 'DJ, lighting, and entertainment to keep your celebration unforgettable. Professional DJ setup with lighting, stage effects, and energetic atmosphere.',
    image: 'https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?auto=format&fit=crop&w=1200&q=80',
    features: ['DJ setup', 'Event lighting', 'Celebration entertainment', 'Music and audio arrangements'],
    icon: (
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
        <path d="M8 14s1.5 2 4 2 4-2 4-2"/>
        <path d="M7 9h10"/>
      </svg>
    ),
    quoteText: 'Request Entertainment Quote'
  },
  {
    slug: 'wedding-stage-venue-design',
    name: 'Wedding Stage & Venue Design',
    shortDesc: 'Create an unforgettable focal point for your special occasion with an attractive stage and venue design.',
    description: 'Elegant wedding stage featuring floral arrangements, decorative backgrounds, luxurious seating, and beautiful lighting.',
    image: 'https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=1200&q=80',
    features: ['Wedding stage decoration', 'Decorative backgrounds', 'Floral arrangements', 'Stage styling', 'Venue presentation'],
    icon: (
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
        <polyline points="9 22 9 12 15 12 15 22"/>
      </svg>
    ),
    quoteText: 'Request Stage Design Quote'
  },
  {
    slug: 'complete-event-service-package',
    name: 'Complete Event Service Package',
    shortDesc: 'Bring your celebration requirements together through a customized combination of our available event services.',
    description: 'A beautiful complete wedding or celebration venue showing stage decoration, guest seating, lighting, and event setup.',
    image: 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1200&q=80',
    features: ['Combined event decoration', 'Wedding planning support', 'Sound system arrangements', 'Celebration entertainment', 'Customized service quotation'],
    icon: (
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M6 9H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h2"/>
        <path d="M18 9h2a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2h-2"/>
        <path d="M4 22h16"/>
        <path d="M10 22V7a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v15"/>
      </svg>
    ),
    quoteText: 'Plan My Event'
  }
];

const WHY_CHOOSE_FEATURES = [
  { title: 'Creative Event Decoration', desc: 'Thoughtful decoration designed around your occasion.' },
  { title: 'Multiple Event Services', desc: 'Decoration, wedding planning, sound, and entertainment services.' },
  { title: 'Attention to Detail', desc: 'Focus on the visual details that make celebrations special.' },
  { title: 'Customer-Focused Approach', desc: 'Services discussed according to each customer\'s requirements.' },
  { title: 'Memorable Celebrations', desc: 'Helping customers create beautiful and enjoyable occasions.' }
];

export default function Services() {
  const [services, setServices] = useState([]);
  const [galleryImages, setGalleryImages] = useState([]);
  const [s, setS] = useState({});
  const [loading, setLoading] = useState(true);
  const [lightboxImage, setLightboxImage] = useState(null);
  const observerRef = useRef(null);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // Pre-select service from URL if coming from service quote button
  useEffect(() => {
    const preSelected = searchParams.get('service');
    if (preSelected) {
      // Store in sessionStorage for booking page to pick up
      sessionStorage.setItem('preSelectedService', preSelected);
    }
  }, [searchParams]);

  useEffect(() => {
    api.get('/services/public').then((r) => setServices(r.data.data)).catch(() => {});
    api.get('/gallery/public').then((r) => setGalleryImages(r.data.data || [])).catch(() => {});
    api.get('/settings/public').then((r) => setS(r.data.data)).catch(() => {});
    setLoading(false);
  }, []);

  useEffect(() => {
    observerRef.current = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observerRef.current.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -50px 0px' }
    );

    document.querySelectorAll('.reveal').forEach((el) => observerRef.current?.observe(el));
    return () => observerRef.current?.disconnect();
  }, []);

  const sectionRef = (node) => {
    if (observerRef.current && node) observerRef.current.observe(node);
  };

  const handleQuoteClick = (serviceSlug) => {
    sessionStorage.setItem('preSelectedService', serviceSlug);
    navigate(`/book?service=${encodeURIComponent(serviceSlug)}`);
  };

  const openLightbox = (src) => setLightboxImage(src);
  const closeLightbox = () => setLightboxImage(null);

  // Merge database services with our detailed service data
  const detailedServices = SERVICE_DETAILS.map((detail) => {
    const dbService = services.find((s) => s.slug === detail.slug);
    return { ...detail, ...dbService };
  });

  const previewImages = galleryImages.slice(0, 8);

  if (loading) return <Loading />;

  return (
    <>
      {/* 1. SERVICES HERO SECTION */}
      <section className="services-hero reveal" ref={sectionRef}>
        <div className="services-hero-bg" style={{
          backgroundImage: 'url(https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1600&q=80)'
        }} />
        <div className="services-hero-overlay" />
        <div className="container services-hero-content">
          <h1>Beautiful Events Begin With Extraordinary Details</h1>
          <p>From elegant wedding decoration to professional sound systems and unforgettable celebrations, Rohab Decor & Event helps bring your special moments to life.</p>
          <div className="hero-accent" aria-hidden="true" />
          <div className="hero-btns">
            <Link to="#services-showcase" className="btn btn-gold btn-lg">Explore Our Services</Link>
            <Link to="/book" className="btn btn-outline-light btn-lg">Book Your Event</Link>
          </div>
        </div>
      </section>

      {/* 2. INTRODUCTION SECTION */}
      <section className="section services-intro reveal" ref={sectionRef}>
        <div className="container">
          <div className="grid grid-2 intro-grid">
            <div className="intro-content">
              <h2 className="section-title serif">Everything You Need for a Memorable Celebration</h2>
              <p>Every celebration deserves thoughtful planning, beautiful decoration, and the right atmosphere. Rohab Decor & Event provides event decoration, wedding planning, sound systems, and celebration entertainment services in Addis Ababa.</p>
              <div className="intro-accent" aria-hidden="true" />
            </div>
            <div className="intro-image-wrapper">
              <img
                src="https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=800&q=80"
                alt="Rohab event decoration"
                className="intro-image"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 3. DETAILED SERVICES SHOWCASE */}
      <section id="services-showcase" className="section services-showcase reveal" ref={sectionRef}>
        <div className="container">
          <div className="section-header">
            <h2 className="section-title serif">Our Services</h2>
            <p className="section-subtitle">Six distinct services to make your celebration extraordinary</p>
          </div>
          <div className="services-detailed">
            {detailedServices.map((service, index) => (
              <article
                key={service.slug}
                className={`service-detail ${index % 2 === 0 ? 'image-left' : 'image-right'} reveal`}
                ref={sectionRef}
                style={{ transitionDelay: `${index * 100}ms` }}
              >
                <div className="service-image-wrapper">
                  <img src={service.image} alt={service.name} loading="lazy" className="service-detail-image" />
                  <div className="service-image-overlay" />
                </div>
                <div className="service-content">
                  <div className="service-icon" aria-hidden="true">{service.icon}</div>
                  <h3>{service.name}</h3>
                  <p>{service.description || service.shortDesc}</p>
                  <ul className="service-features">
                    {service.features.map((feature, i) => (
                      <li key={i}>
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                          <polyline points="20 6 9 17 4 12"/>
                        </svg>
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <button
                    className="btn btn-burgundy"
                    onClick={() => handleQuoteClick(service.slug)}
                  >
                    {service.quoteText}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4. WHY CHOOSE ROHAB */}
      <section className="section why-choose reveal" ref={sectionRef}>
        <div className="container">
          <div className="section-header">
            <h2 className="section-title serif">Why Choose Rohab Decor &amp; Event?</h2>
          </div>
          <div className="why-choose-grid">
            {WHY_CHOOSE_FEATURES.map((feature, index) => (
              <article key={feature.title} className="why-choose-card reveal" ref={sectionRef} style={{ transitionDelay: `${index * 100}ms` }}>
                <div className="why-choose-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                  </svg>
                </div>
                <h3>{feature.title}</h3>
                <p>{feature.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 5. GALLERY PREVIEW */}
      <section className="section gallery-preview reveal" ref={sectionRef}>
        <div className="container">
          <div className="section-header">
            <h2 className="section-title serif">See What Beautiful Celebrations Look Like</h2>
          </div>
          {previewImages.length > 0 ? (
            <div className="gallery-masonry" role="list">
              {previewImages.map((img, idx) => {
                const imgSrc = apiUrl(`/api/gallery/public/${img.id}`);
                return (
                  <figure key={img.id} className="gallery-masonry-item reveal" ref={sectionRef} role="listitem" style={{ gridRowEnd: `span ${idx % 4 === 0 ? 2 : 1}` }}>
                    <img
                      src={imgSrc}
                      alt={img.title || `Gallery image ${img.id}`}
                      loading="lazy"
                      onError={(event) => handleGalleryImageError(event, img)}
                      onClick={() => openLightbox(imgSrc)}
                    />
                    <figcaption>{img.title}</figcaption>
                  </figure>
                );
              })}
            </div>
          ) : (
            <div className="gallery-placeholder-grid" role="list">
              {[
                { title: 'Wedding Decoration', img: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=80' },
                { title: 'Wedding Stage', img: 'https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=800&q=80' },
                { title: 'Birthday Celebration', img: 'https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?auto=format&fit=crop&w=800&q=80' },
                { title: 'Traditional Events', img: 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=800&q=80' },
                { title: 'Sound Systems', img: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=800&q=80' },
                { title: 'Event Lighting', img: 'https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?auto=format&fit=crop&w=800&q=80' },
                { title: 'Wedding Decor Detail', img: 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=800&q=80' },
                { title: 'Celebration', img: 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=800&q=80' }
              ].map((item, idx) => (
                <figure key={idx} className="gallery-placeholder-item reveal" ref={sectionRef} role="listitem" style={{ gridRowEnd: `span ${idx % 4 === 0 ? 2 : 1}` }}>
                  <img src={item.img} alt={item.title} loading="lazy" onClick={() => openLightbox(item.img)} />
                  <figcaption>{item.title}</figcaption>
                </figure>
              ))}
            </div>
          )}
          <div className="section-cta">
            <Link to="/gallery" className="btn btn-burgundy btn-lg">View Full Gallery</Link>
          </div>

          {/* Lightbox */}
          {lightboxImage && (
            <div className="lightbox" onClick={closeLightbox} role="dialog" aria-modal="true" aria-label="Image preview">
              <button className="lightbox-close" onClick={closeLightbox} aria-label="Close">&times;</button>
              <img src={lightboxImage} alt="" />
            </div>
          )}
        </div>
      </section>

      {/* 6. HOW TO BOOK */}
      <section className="section how-to-book reveal" ref={sectionRef}>
        <div className="container">
          <div className="section-header">
            <h2 className="section-title serif">Booking Your Event Is Simple</h2>
            <p className="section-subtitle">Four easy steps to your perfect celebration</p>
          </div>
          <div className="booking-timeline">
            <article className="booking-step-card reveal" ref={sectionRef}>
              <div className="booking-step-number">1</div>
              <h3>Choose Your Service</h3>
              <p>Explore the available services and select what fits your celebration.</p>
            </article>
            <article className="booking-step-card reveal" ref={sectionRef}>
              <div className="booking-step-number">2</div>
              <h3>Tell Us Your Requirements</h3>
              <p>Submit your event date, location, event type, and service preferences.</p>
            </article>
            <article className="booking-step-card reveal" ref={sectionRef}>
              <div className="booking-step-number">3</div>
              <h3>Receive Your Quotation</h3>
              <p>Our team reviews your requirements and prepares a tailored quotation.</p>
            </article>
            <article className="booking-step-card reveal" ref={sectionRef}>
              <div className="booking-step-number">4</div>
              <h3>Confirm Your Booking</h3>
              <p>Confirm the agreed arrangements through our booking process.</p>
            </article>
          </div>
          <div className="section-cta" style={{ marginTop: 40 }}>
            <Link to="/book" className="btn btn-gold btn-lg">Start Your Booking</Link>
          </div>
        </div>
      </section>

      {/* 8. FINAL BOOKING CTA */}
      <section className="final-cta reveal" ref={sectionRef}>
        <div className="final-cta-bg" style={{
          backgroundImage: 'url(https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1600&q=80)'
        }} />
        <div className="final-cta-overlay" />
        <div className="container final-cta-content">
          <h2>Let's Make Your Next Celebration Unforgettable</h2>
          <p>Tell us about your special occasion. Our team is ready to discuss your requirements and prepare a tailored quotation.</p>
          <div className="final-cta-actions">
            <Link to="/book" className="btn btn-gold btn-lg">Book Your Event</Link>
            <Link to="/contact" className="btn btn-outline-light btn-lg">Contact Our Team</Link>
          </div>
        </div>
      </section>
    </>
  );
}