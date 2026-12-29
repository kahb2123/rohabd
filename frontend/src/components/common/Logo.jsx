import React from 'react';

// Uses the official logo asset; falls back to a styled text mark if the asset is missing.
export default function Logo({ size = 48, showText = true, light = false }) {
  const [imgOk, setImgOk] = React.useState(true);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      {imgOk ? (
        <div style={{
          height: size, width: size, borderRadius: '50%', overflow: 'hidden',
          background: '#242124',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          border: '2px solid var(--gold)', flexShrink: 0,
        }}>
          <img
            src="/assets/Logo.png"
            alt="Rohab Decor & Event logo"
            style={{ width: '100%', height: '100%', objectFit: 'contain', padding: size * 0.08 }}
            onError={() => setImgOk(false)}
          />
        </div>
      ) : (
        <div style={{
          height: size, width: size, borderRadius: '50%',
          background: 'linear-gradient(135deg,#242124,#641E35)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: 'var(--gold)', fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: size * 0.5,
        }}>R</div>
      )}
      {showText && (
        <div style={{ lineHeight: 1.1 }}>
          <div style={{ fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: size * 0.5, color: light ? '#fff' : 'var(--gold)' }}>ROHAB</div>
          <div style={{ fontSize: size * 0.22, letterSpacing: 2, color: light ? 'var(--light-gold)' : 'var(--burgundy)' }}>DECOR AND EVENT</div>
        </div>
      )}
    </div>
  );
}