import React from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Logo from '../common/Logo';

export default function SalesLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="sales-shell">
      <header className="sales-header">
        <Logo size={38} />
        <div className="sales-header-title">
          <strong>Sales &amp; Contact Center</strong>
          <span>Customer booking desk</span>
        </div>
        <div className="sales-header-spacer" />
        <span className="sales-user-name">{user?.full_name}</span>
        <button className="btn btn-outline btn-sm" onClick={() => { logout(); navigate('/sales/login'); }}>Logout</button>
      </header>
      <main className="sales-content"><Outlet /></main>
    </div>
  );
}
