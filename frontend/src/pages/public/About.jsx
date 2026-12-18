import React, { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';

export default function About() {
  const [s, setS] = useState({});
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const observerRef = useRef(null);

  useEffect(() => {
    api.get('/settings/public').then((r) => setS(r.data.data)).catch(() => {});
    api.get('/reviews/public').then((r) => setReviews(r.data.data || [])).catch(() => {});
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

    document.querySelectorAll('.reveal').forEach((el) => observerRef.current.observe(el));

    return () => observerRef.current?.disconnect();
  }, []);

  const sectionRef = (node) => {
    if (observerRef.current && node) {
      observerRef.current.observe(node);
    }
  };

  if (loading) {
    return <div className="section" style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Loading...</div>;
  }

  const featuredReviews = reviews.filter((r) => r.is_featured).slice(0, 3);

  return (
    <>
      {/* 1. ABOUT HERO SECTION */}
      <section className="about-hero reveal" ref={sectionRef}>
        <div className="about-hero-bg" style={{
          backgroundImage: 'url(https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1600&q=80)'
        }} />
        <div className="about-hero-overlay" />
        <div className="container about-hero-content">
          <h1>Creating Beautiful Moments, Making Memories Last</h1>
          <p>Discover Rohab Decor & Event – your partner in creating unforgettable celebrations in Addis Ababa.</p>
          <div className="hero-accent" aria-hidden="true" />
          <Link to="/services" className="btn btn-gold btn-lg">Explore Our Services</Link>
        </div>
      </section>

      {/* 2. COMPANY INTRODUCTION */}
      <section className="section company-intro reveal" ref={sectionRef}>
        <div className="container">
          <div className="grid grid-2 company-intro-grid">
            <div className="company-image-wrapper">
              <img
                src="https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=800&q=80"
                alt="Rohab Decor & Event team at work"
                className="company-image"
              />
            </div>
            <div className="company-content">
              <span className="section-label">WHO WE ARE</span>
              <h2 className="serif">Rohab Decor &amp; Event</h2>
              <p>{s.about_content || 'Rohab Decor & Event is a full-service event planning and decoration company based in Addis Ababa, Ethiopia. We specialize in comprehensive event coordination, custom wedding and celebration styling, floral arrangements, venue setups, professional sound systems, and celebration entertainment for weddings, cultural gatherings, and special occasions. Located on the 2nd Floor, Room 206 of Beza Building, directly across from Bole Medhanialem. Contact us at +251 91 104 7243 or +251 91 117 7517.'}</p>
              <p>Our dedicated team brings creativity and professionalism to every celebration, ensuring your special moments are beautifully crafted and seamlessly executed.</p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. MISSION & VISION */}
      <section className="section mission-vision reveal" ref={sectionRef}>
        <div className="container">
          <div className="section-header">
            <h2 className="section-title serif">Our Mission &amp; Vision</h2>
            <p className="section-subtitle">The guiding principles behind every celebration we create</p>
          </div>
          <div className="grid grid-2 mv-grid">
            <article className="mv-card">
              <div className="mv-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                </svg>
              </div>
              <h3>Our Mission</h3>
              <p>To help customers celebrate their important moments through creative event decoration, thoughtful planning, and professional event services.</p>
            </article>
            <article className="mv-card">
              <div className="mv-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                  <circle cx="12" cy="12" r="3"/>
                </svg>
              </div>
              <h3>Our Vision</h3>
              <p>To become a trusted event planning and decoration service provider known for beautiful celebrations, quality service, and memorable customer experiences.</p>
            </article>
          </div>
        </div>
      </section>

      {/* 4. WHAT MAKES US SPECIAL */}
      <section className="section special-features reveal" ref={sectionRef}>
        <div className="container">
          <div className="section-header">
            <h2 className="section-title serif">The Details That Make Every Celebration Special</h2>
          </div>
          <div className="features-grid">
            <article className="feature-card">
              <div className="feature-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                </svg>
              </div>
              <h3>Creative Event Decoration</h3>
              <p>Bespoke designs that transform venues into stunning celebrations, tailored to your theme and style.</p>
            </article>
            <article className="feature-card">
              <div className="feature-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M21 12V7H5V6H5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v2c0 1.1-.9 2-2 2h0"/>
                  <path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/>
                  <path d="M12 12a1 1 0 0 0 0 2"/>
                  <path d="M18 12a1 1 0 0 0 0 2"/>
                </svg>
              </div>
              <h3>Wedding Planning</h3>
              <p>Complete wedding coordination from concept to celebration, ensuring your dream day unfolds flawlessly.</p>
            </article>
            <article className="feature-card">
              <div className="feature-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M11 5v6M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14M2 12h20"/>
                </svg>
              </div>
              <h3>Professional Sound Systems</h3>
              <p>High-quality audio equipment and expert setup for crystal-clear sound at events of any size.</p>
            </article>
            <article className="feature-card">
              <div className="feature-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                  <circle cx="12" cy="12" r="3"/>
                </svg>
              </div>
              <h3>Celebration Entertainment</h3>
              <p>DJ services, lighting, and entertainment to keep your guests dancing and the atmosphere electric.</p>
            </article>
            <article className="feature-card">
              <div className="feature-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                </svg>
              </div>
              <h3>Customer-Focused Service</h3>
              <p>Your vision guides every decision. We listen, adapt, and deliver beyond expectations.</p>
            </article>
          </div>
        </div>
      </section>

      {/* 5. OUR SERVICES IN ACTION */}
      <section className="section services-action reveal" ref={sectionRef}>
        <div className="container">
          <div className="section-header">
            <h2 className="section-title serif">We Bring Your Celebration to Life</h2>
            <p className="section-subtitle">A glimpse into the events we craft with passion and precision</p>
          </div>
          <div className="services-grid">
            <article className="service-action-card">
              <img src="https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=80" alt="Wedding decoration sample" loading="lazy" />
              <div className="service-action-overlay">
                <h3>Wedding Decoration</h3>
                <p>Elegant stage designs, floral arches, and romantic ambiance for your special day.</p>
              </div>
            </article>
            <article className="service-action-card">
              <img src="https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=800&q=80" alt="Wedding stage design sample" loading="lazy" />
              <div className="service-action-overlay">
                <h3>Wedding Stage Design</h3>
                <p>Custom-built stages that become the centerpiece of your celebration.</p>
              </div>
            </article>
            <article className="service-action-card">
              <img src="https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?auto=format&fit=crop&w=800&q=80" alt="Traditional celebration sample" loading="lazy" />
              <div className="service-action-overlay">
                <h3>Traditional Celebrations</h3>
                <p>Authentic cultural decor honoring Ethiopian traditions with modern elegance.</p>
              </div>
            </article>
            <article className="service-action-card">
              <img src="https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=800&q=80" alt="Birthday celebration sample" loading="lazy" />
              <div className="service-action-overlay">
                <h3>Birthday Celebrations</h3>
                <p>Fun, vibrant themes and decorations for memorable birthday parties.</p>
              </div>
            </article>
            <article className="service-action-card">
              <img src="https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=800&q=80" alt="Sound and entertainment sample" loading="lazy" />
              <div className="service-action-overlay">
                <h3>Sound &amp; Entertainment</h3>
                <p>Professional audio, lighting, and DJ services that energize every celebration.</p>
              </div>
            </article>
          </div>
          <div className="section-cta" style={{ marginTop: 40 }}>
            <Link to="/gallery" className="btn btn-outline btn-lg">View Our Gallery</Link>
          </div>
        </div>
      </section>

      {/* 6. OUR EVENT PLANNING APPROACH */}
      <section className="section planning-approach reveal" ref={sectionRef}>
        <div className="container">
          <div className="section-header">
            <h2 className="section-title serif">From Your Idea to a Beautiful Celebration</h2>
            <p className="section-subtitle">Our five-step process ensures every detail is perfect</p>
          </div>
          <div className="timeline" role="list">
            <article className="timeline-step" role="listitem">
              <div className="timeline-marker" aria-hidden="true"><span>1</span></div>
              <div className="timeline-content">
                <h3>Listen</h3>
                <p>Understand your event ideas, requirements, and vision for the celebration.</p>
              </div>
            </article>
            <article className="timeline-step" role="listitem">
              <div className="timeline-marker" aria-hidden="true"><span>2</span></div>
              <div className="timeline-content">
                <h3>Plan</h3>
                <p>Discuss event details, decoration themes, sound requirements, and entertainment options.</p>
              </div>
            </article>
            <article className="timeline-step" role="listitem">
              <div className="timeline-marker" aria-hidden="true"><span>3</span></div>
              <div className="timeline-content">
                <h3>Prepare</h3>
                <p>Organize agreed services, source materials, coordinate logistics, and confirm timelines.</p>
              </div>
            </article>
            <article className="timeline-step" role="listitem">
              <div className="timeline-marker" aria-hidden="true"><span>4</span></div>
              <div className="timeline-content">
                <h3>Deliver</h3>
                <p>Set up decorations, sound systems, and entertainment on-site with precision and care.</p>
              </div>
            </article>
            <article className="timeline-step" role="listitem">
              <div className="timeline-marker" aria-hidden="true"><span>5</span></div>
              <div className="timeline-content">
                <h3>Celebrate</h3>
                <p>Support your event day to ensure everything runs smoothly and memorably.</p>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* 8. CUSTOMER EXPERIENCE */}
      <section className="section customer-experience reveal" ref={sectionRef}>
        <div className="container">
          <div className="section-header">
            <h2 className="section-title serif">Every Celebration Deserves Special Care</h2>
          </div>
          <div className="grid grid-2 cx-grid">
            <div className="cx-image-wrapper">
              <img
                src="https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=800&q=80"
                alt="Happy clients at an event"
                className="cx-image"
              />
              <div className="cx-overlay">
                <div className="cx-value">
                  <span className="cx-number">1</span>
                  <span className="cx-label">Understanding Your Vision</span>
                </div>
                <div className="cx-value">
                  <span className="cx-number">2</span>
                  <span className="cx-label">Attention to Every Detail</span>
                </div>
                <div className="cx-value">
                  <span className="cx-number">3</span>
                  <span className="cx-label">Making Your Celebration Memorable</span>
                </div>
              </div>
            </div>
            <div className="cx-content">
              <p>At Rohab Decor & Event, we believe every celebration is unique and deserves personalized attention. Our approach centers on three core values that guide everything we do.</p>
              <div className="cx-values">
                <article className="cx-value-card">
                  <div className="cx-value-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <path d="M18 11V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0"/>
                      <path d="M14 10V4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v10"/>
                      <path d="M10 10.5V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v8"/>
                      <path d="M18 18a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v0"/>
                    </svg>
                  </div>
                  <h4>Understanding Your Vision</h4>
                  <p>We take time to listen to your ideas, preferences, and dreams for your celebration.</p>
                </article>
                <article className="cx-value-card">
                  <div className="cx-value-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"/>
                      <path d="M12 6v6l4 2"/>
                    </svg>
                  </div>
                  <h4>Attention to Every Detail</h4>
                  <p>From color coordination to timing, we meticulously plan each element of your event.</p>
                </article>
                <article className="cx-value-card">
                  <div className="cx-value-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                    </svg>
                  </div>
                  <h4>Making Your Celebration Memorable</h4>
                  <p>Our goal is to create moments you and your guests will cherish for years to come.</p>
                </article>
              </div>
            </div>
          </div>

          {(featuredReviews.length > 0) && (
            <div className="reviews-preview" style={{ marginTop: 60 }}>
              <h3 className="serif" style={{ textAlign: 'center', color: 'var(--burgundy)', marginBottom: 24 }}>What Our Clients Say</h3>
              <div className="reviews-grid">
                {featuredReviews.map((review) => (
                  <article key={review.id} className="review-card">
                    <div className="review-stars" aria-label={`${review.rating} out of 5 stars`}>
                      {[...Array(5)].map((_, i) => (
                        <span key={i} className={i < review.rating ? 'filled' : ''}>★</span>
                      ))}
                    </div>
                    <p className="review-text">"{review.review_text}"</p>
                    <div className="review-author">
                      <strong>{review.customer_name}</strong>
                      {review.event_type && <span> • {review.event_type}</span>}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 9. FINAL BOOKING CTA */}
      <section className="booking-cta reveal" ref={sectionRef}>
        <div className="container">
          <div className="booking-cta-content">
            <h2>Let's Create Something Beautiful Together</h2>
            <p>Have a wedding, birthday, or special celebration coming up? Let Rohab Decor & Event help you bring your vision to life.</p>
            <div className="booking-cta-actions">
              <Link to="/book" className="btn btn-gold btn-lg">Book Your Event</Link>
              <Link to="/contact" className="btn btn-outline-light btn-lg">Contact Our Team</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}