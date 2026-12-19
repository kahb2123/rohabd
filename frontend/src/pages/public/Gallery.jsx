import React, { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import api, { apiUrl, handleGalleryImageError } from '../../services/api';
import Loading from '../../components/common/Loading';

const PLATFORM_LABEL = { upload: 'Uploaded Video', youtube: 'YouTube', tiktok: 'TikTok' };

export default function Gallery() {
  const [items, setItems] = useState([]);
  const [cats, setCats] = useState([]);
  const [active, setActive] = useState('All');
  const [loading, setLoading] = useState(true);
  const [lightbox, setLightbox] = useState(null);
  const [visible, setVisible] = useState(9);
  const observerRef = useRef(null);

  useEffect(() => {
    Promise.all([api.get('/gallery/public'), api.get('/gallery/categories')])
      .then(([a, b]) => { setItems(a.data.data); setCats(b.data.data); })
      .catch(() => {}).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    observerRef.current = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('visible'); observerRef.current?.unobserve(e.target); } });
    }, { threshold: 0.1 });
    document.querySelectorAll('.reveal').forEach((el) => observerRef.current?.observe(el));
    return () => observerRef.current?.disconnect();
  }, [loading]);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setLightbox(null);
      if (e.key === 'ArrowRight') stepLightbox(1);
      if (e.key === 'ArrowLeft') stepLightbox(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox]);

  if (loading) return <Loading />;

  const photos = items.filter((i) => i.media_type === 'image');
  const videos = items.filter((i) => i.media_type === 'video');
  const filteredPhotos = active === 'All' ? photos : photos.filter((i) => i.category_name === active);
  const filteredVideos = active === 'All' ? videos : videos.filter((i) => i.category_name === active);

  const lightboxList = lightbox?.media_type === 'video' ? filteredVideos : filteredPhotos;
  const stepLightbox = (dir) => {
    if (!lightbox) return;
    const idx = lightboxList.findIndex((x) => x.id === lightbox.id);
    const next = (idx + dir + lightboxList.length) % lightboxList.length;
    setLightbox(lightboxList[next]);
  };

  return (
    <>
      {/* HERO */}
      <section className="gallery-hero reveal">
        <div className="gallery-hero-bg" style={{ backgroundImage: 'url(https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1600&q=80)' }} />
        <div className="gallery-hero-overlay" />
        <div className="container gallery-hero-content">
          <h1>Every Celebration Tells a Beautiful Story</h1>
          <p>Explore the beautiful moments, creative decorations, and unforgettable celebrations brought to life by Rohab Decor &amp; Event.</p>
          <div className="hero-accent" aria-hidden="true" />
          <div className="hero-btns">
            <a href="#photos" className="btn btn-gold btn-lg">Explore Our Gallery</a>
            <Link to="/book" className="btn btn-outline-light btn-lg">Book Your Event</Link>
          </div>
        </div>
      </section>

      {/* FILTERS + PHOTOS */}
      <section className="section gallery-photos-section" id="photos">
        <div className="container">
          <div className="section-header reveal">
            <h2 className="section-title serif">Our Event Gallery</h2>
            <p className="section-subtitle">Browse our wedding, decoration, and celebration photography.</p>
          </div>
          <div className="gallery-filters reveal">
            <button className={active === 'All' ? 'active' : ''} onClick={() => { setActive('All'); setVisible(9); }}>All</button>
            {cats.map((c) => (
              <button key={c.id} className={active === c.name ? 'active' : ''} onClick={() => { setActive(c.name); setVisible(9); }}>{c.name}</button>
            ))}
            <button className={active === 'Videos' ? 'active' : ''} onClick={() => { setActive('Videos'); }}>Videos</button>
          </div>

          {active === 'Videos' ? (
            <VideoGrid videos={filteredVideos} onPlay={setLightbox} />
          ) : filteredPhotos.length ? (
            <>
              <div className="gallery-masonry">
                {filteredPhotos.slice(0, visible).map((g, i) => (
                  <figure key={g.id} className="gallery-masonry-item reveal" style={{ transitionDelay: `${(i % 4) * 60}ms` }} onClick={() => setLightbox(g)}>
                    <img src={apiUrl(`/api/gallery/public/${g.id}`)} alt={g.title || g.category_name} loading="lazy" onError={(event) => handleGalleryImageError(event, g)} />
                    <figcaption>
                      {g.title && <span className="gallery-item-title">{g.title}</span>}
                      {g.category_name && <span className="gallery-item-cat">{g.category_name}</span>}
                    </figcaption>
                  </figure>
                ))}
              </div>
              {visible < filteredPhotos.length && (
                <div className="section-cta" style={{ marginTop: 36 }}>
                  <button className="btn btn-outline btn-lg" onClick={() => setVisible((v) => v + 9)}>Load More</button>
                </div>
              )}
            </>
          ) : (
            <div className="card empty-state reveal">
              <p>Our gallery is being updated. Please check back soon for photos of our latest work.</p>
              <Link to="/book" className="btn btn-primary btn-sm">Book Your Event</Link>
            </div>
          )}
        </div>
      </section>

      {/* VIDEO GALLERY */}
      {active !== 'Videos' && filteredVideos.length > 0 && (
        <section className="section gallery-videos-section">
          <div className="container">
            <div className="section-header reveal">
              <h2 className="section-title serif">Watch Our Celebrations Come to Life</h2>
              <p className="section-subtitle">Experience the atmosphere, creativity, and beautiful details of events organized and decorated by Rohab Decor &amp; Event.</p>
            </div>
            <VideoGrid videos={filteredVideos} onPlay={setLightbox} />
          </div>
        </section>
      )}

      {/* SOCIAL */}
      <section className="section gallery-social-section">
        <div className="container">
          <div className="section-header reveal">
            <h2 className="section-title serif">Follow Our Celebrations</h2>
          </div>
          <div className="social-cards-grid">
            <SocialCard platform="TikTok" href="https://www.tiktok.com/@rohabevent" desc="Watch short clips of our latest events and decorations." />
            <SocialCard platform="Facebook" href="https://www.facebook.com/100063609354341/?locale=mk_MK" desc="See albums and updates from our celebrations." />
            <SocialCard platform="YouTube" href="https://www.youtube.com/channel/UCh1gxQsl6wTT0-dgbtCEPGg" desc="Full event videos and wedding mixes." />
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="gallery-final-cta reveal">
        <div className="gallery-final-cta-bg" style={{ backgroundImage: 'url(https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1600&q=80)' }} />
        <div className="gallery-final-cta-overlay" />
        <div className="container gallery-final-cta-content">
          <h2>Inspired by What You See? Let's Create Your Celebration.</h2>
          <p>Contact Rohab Decor &amp; Event and tell us about the event you are planning.</p>
          <div className="hero-btns">
            <Link to="/book" className="btn btn-gold btn-lg">Book Your Event</Link>
            <Link to="/contact" className="btn btn-outline-light btn-lg">Contact Our Team</Link>
          </div>
        </div>
      </section>

      {/* LIGHTBOX */}
      {lightbox && (
        <div className="lightbox" onClick={() => setLightbox(null)}>
          <button className="lightbox-close" onClick={() => setLightbox(null)}>&times;</button>
          {lightboxList.length > 1 && (
            <>
              <button className="lightbox-nav prev" onClick={(e) => { e.stopPropagation(); stepLightbox(-1); }} aria-label="Previous">&#10094;</button>
              <button className="lightbox-nav next" onClick={(e) => { e.stopPropagation(); stepLightbox(1); }} aria-label="Next">&#10095;</button>
            </>
          )}
          {lightbox.media_type === 'video' ? (
            <VideoPlayer item={lightbox} />
          ) : (
            <img src={apiUrl(`/api/gallery/public/${lightbox.id}`)} alt={lightbox.title} onError={(event) => handleGalleryImageError(event, lightbox)} onClick={(e) => e.stopPropagation()} />
          )}
        </div>
      )}
    </>
  );
}

function VideoGrid({ videos, onPlay }) {
  if (!videos.length) return <div className="card empty-state"><p>No videos in this category yet.</p></div>;
  return (
    <div className="video-grid">
      {videos.map((v, i) => {
        const thumb = v.thumbnail_path
          ? (v.thumbnail_path.startsWith('http') ? v.thumbnail_path : apiUrl(`/api/gallery/public/${v.id}/thumb`))
          : apiUrl(`/api/gallery/public/${v.id}/thumb`);
        return (
          <article key={v.id} className="video-card reveal" style={{ transitionDelay: `${(i % 4) * 60}ms` }} onClick={() => onPlay(v)}>
            <div className="video-thumb">
              <img src={thumb} alt={v.title || 'Video'} loading="lazy" onError={(e) => { e.currentTarget.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="240"><rect width="100%25" height="100%25" fill="%23641E35"/><text x="50%25" y="50%25" fill="%23D5AD6D" font-size="20" text-anchor="middle" dominant-baseline="middle">Rohab Decor &amp; Event</text></svg>'; }} />
              <span className="video-play" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
              </span>
              <span className="video-platform">{PLATFORM_LABEL[v.source_type] || 'Video'}</span>
            </div>
            <div className="video-body">
              {v.title && <h3>{v.title}</h3>}
              {v.description && <p>{v.description}</p>}
              {v.category_name && <span className="video-cat">{v.category_name}</span>}
            </div>
          </article>
        );
      })}
    </div>
  );
}

function VideoPlayer({ item }) {
  if (item.source_type === 'youtube' && item.external_video_id) {
    return <iframe className="video-embed" src={`https://www.youtube.com/embed/${item.external_video_id}`} title={item.title || 'YouTube video'} allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowFullScreen onClick={(e) => e.stopPropagation()} />;
  }
  if (item.source_type === 'tiktok') {
    return (
      <div className="video-tiktok" onClick={(e) => e.stopPropagation()}>
        <p style={{ color: '#fff' }}>Open this video on TikTok:</p>
        <a className="btn btn-gold" href={item.external_video_url} target="_blank" rel="noreferrer">Watch on TikTok</a>
      </div>
    );
  }
  return <video src={apiUrl(`/api/gallery/public/${item.id}`)} controls autoPlay onClick={(e) => e.stopPropagation()} />;
}

function SocialCard({ platform, href, desc }) {
  return (
    <article className="social-card">
      <h3>{platform}</h3>
      <p>{desc}</p>
      <a className="btn btn-primary btn-sm" href={href} target="_blank" rel="noreferrer">Visit {platform}</a>
    </article>
  );
}