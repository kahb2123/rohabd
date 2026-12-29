import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, Outlet } from 'react-router-dom';
import Logo from '../common/Logo';
import api from '../../services/api';

export default function PublicLayout() {
  const [settings, setSettings] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const loc = useLocation();
  const isHome = loc.pathname === '/';

  useEffect(() => {
    api.get('/settings/public').then((r) => setSettings(r.data.data)).catch(() => {});
    setMenuOpen(false);
    setIsScrolled(false);
    window.scrollTo(0, 0);
  }, [loc.pathname]);

  useEffect(() => {
    const updateScrollState = () => setIsScrolled(window.scrollY > 24);
    updateScrollState();
    window.addEventListener('scroll', updateScrollState, { passive: true });
    return () => window.removeEventListener('scroll', updateScrollState);
  }, []);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [menuOpen]);

  const s = settings || {};
  const navClassName = ['pub-nav', isHome && 'pub-nav-home', isHome && isScrolled && 'is-scrolled'].filter(Boolean).join(' ');
  return (
    <div className="public-site">
      <header className={navClassName}>
        <div className="container pub-nav-inner">
          <Link to="/"><Logo size={42} light={isHome && !isScrolled} /></Link>
          <button
            className="pub-menu-toggle"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
            aria-controls="public-navigation"
          >
            <span style={{ fontSize: 24 }}>&#9776;</span>
          </button>
          <nav id="public-navigation" className={`pub-links ${menuOpen ? 'open' : ''}`}>
            <div className="pub-mobile-menu-head">
              <Link to="/" className="pub-mobile-brand" aria-label="Rohab Decor & Event home">
                <span>ROHAB</span>
                <small>DECOR &amp; EVENT</small>
              </Link>
              <button
                type="button"
                className="pub-menu-close"
                onClick={() => setMenuOpen(false)}
                aria-label="Close navigation menu"
              >
                <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            <div className="pub-nav-items">
              <NavLink to="/" end>Home</NavLink>
              <NavLink to="/about">About Us</NavLink>
              <NavLink to="/services">Services</NavLink>
              <NavLink to="/gallery">Gallery</NavLink>
              <NavLink to="/how-it-works">How It Works</NavLink>
              <NavLink to="/contact">Contact</NavLink>
            </div>
            <div className="pub-nav-actions">
              <Link to="/book" className="btn btn-gold btn-sm">Book an Event</Link>
              <Link to="/admin/login" className="btn btn-ghost btn-sm pub-admin-icon" title="Admin / Staff Login">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
                  <rect x="5" y="10" width="14" height="11" rx="2" />
                  <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
                </svg>
                <span>Login</span>
              </Link>
            </div>
          </nav>
        </div>
      </header>

      <main><Outlet /></main>

      <footer className="pub-footer">
        <div className="container pub-footer-grid">
          <div>
            <Logo size={40} light />
            <p style={{ color: 'var(--light-gold)', marginTop: 14, maxWidth: 320 }}>
              {s.business_description || 'Premium event planning, wedding decoration, sound systems & celebration entertainment in Addis Ababa, Ethiopia.'}
            </p>
          </div>
          <div>
            <h4>Services</h4>
            <Link to="/services">Wedding Planning & Decoration</Link>
            <Link to="/services">Event Decoration</Link>
            <Link to="/services">Sound System Services</Link>
            <Link to="/services">Celebration Entertainment</Link>
          </div>
          <div>
            <h4>Contact</h4>
            <p>{s.address}</p>
            {s.phone1 && <p>{s.phone1}</p>}
            {s.phone2 && <p>{s.phone2}</p>}
          </div>
          <div>
            <h4>Follow Us</h4>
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
          </div>
        </div>

        <div className="container pub-footer-map">
          <h4>Find Us</h4>
          {s.map_embed ? (
            <div className="pub-map-frame" dangerouslySetInnerHTML={{ __html: s.map_embed }} />
          ) : (
            <div className="pub-map-frame">
              <iframe
                title="Rohab Decor & Event location"
                src="https://maps.google.com/maps?q=Bole%20Medhanialem%2C%20Addis%20Ababa%2C%20Ethiopia&t=&z=15&ie=UTF8&iwloc=&output=embed"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>
          )}
        </div>
        <div className="pub-copy">
          &copy; {new Date().getFullYear()} {s.business_name || 'Rohab Decor & Event'}. All rights reserved.
        </div>
      </footer>
    </div>
  );
}