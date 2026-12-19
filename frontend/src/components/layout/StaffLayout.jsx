import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Logo from '../../components/common/Logo';

export default function StaffLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="staff-shell">
      <header className="staff-header">
        <Logo size={34} />
        <div style={{ flex: 1 }} />
        <span className="staff-user-label">{user?.full_name}</span>
        <button className="btn btn-outline btn-sm" onClick={() => { logout(); navigate('/staff/login'); }}>Logout</button>
      </header>
      <nav className="staff-nav" aria-label="Staff navigation">
        <NavLink to="/staff" end>My Events</NavLink>
        <NavLink to="/staff/bom">Materials (BoM)</NavLink>
        <NavLink to="/staff/progress">My Work Progress</NavLink>
      </nav>
      <main className="staff-content">
        <Outlet />
      </main>
    </div>
  );
}