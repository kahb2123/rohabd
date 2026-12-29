import React from 'react';

// Uses the official logo asset; falls back to a styled text mark if the asset is missing.
export default function Logo({ size = 48, showText = true, light = false, transparent = false }) {
  const [imgOk, setImgOk] = React.useState(true);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      {imgOk ? (
        <div style={{
          height: transparent ? size * 1.35 : size, width: size,
          borderRadius: transparent ? 0 : '50%', overflow: transparent ? 'visible' : 'hidden',
          background: transparent ? 'transparent' : '#242124',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          border: transparent ? 'none' : '2px solid var(--gold)', flexShrink: 0,
        }}>
          <img
            src="/assets/Logo.png"
            alt="Rohab Decor & Event logo"
            style={{
              width: '100%', height: '100%', objectFit: 'contain',
              padding: transparent ? 0 : size * 0.08,
              mixBlendMode: transparent ? 'screen' : undefined,
            }}
            onError={() => setImgOk(false)}
          />
        </div>
      ) : (
        <div style={{
          height: transparent ? size * 1.35 : size, width: size,
          borderRadius: transparent ? 0 : '50%',
          background: transparent ? 'transparent' : 'linear-gradient(135deg,#242124,#641E35)',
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