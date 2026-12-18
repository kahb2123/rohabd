import React from 'react';

export default function Loading({ label = 'Loading...' }) {
  return (
    <div className="center-loading">
      <div style={{ textAlign: 'center' }}>
        <div className="spinner" style={{ margin: '0 auto' }} />
        <p style={{ color: 'var(--gray)', marginTop: 12 }}>{label}</p>
      </div>
    </div>
  );
}