import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Logo from '../../components/common/Logo';

const NAV = [
  ['/admin', 'Dashboard Overview', '📊', null],
  ['/admin/bookings', 'Bookings & Reservations', '📅', 'bookings.manage'],
  ['/admin/events', 'Events Management', '🎉', 'events.manage'],
  ['/admin/services', 'Services & Packages', '💼', 'services.manage'],
  ['/admin/inventory', 'Inventory & Equipment', '📦', 'inventory.manage'],
  ['/admin/stock', 'Stock In / Stock Out', '🔄', 'stock.manage'],
  ['/admin/staff', 'Staff Management', '👥', 'staff.manage'],
  ['/admin/assignments', 'Staff Assignments', '🗂️', 'assignments.manage'],
  ['/admin/tasks', 'Event Tasks & Preparation', '✅', 'tasks.manage'],
  ['/admin/progress', 'Work Progress & Media', '📸', 'progress.view'],
  ['/admin/bom-reviews', 'BoM Reviews', '📋', 'bom.manage'],
  ['/admin/vehicles', 'Vehicle & Transportation', '🚚', 'vehicles.manage'],
  ['/admin/customers', 'Customers', '🤝', 'customers.manage'],
  ['/admin/payments', 'Payments & Invoices', '💰', 'payments.manage'],
  ['/admin/expenses', 'Expenses', '🧾', 'expenses.manage'],
  ['/admin/gallery', 'Gallery Management', '🖼️', 'gallery.manage'],
  ['/admin/reports', 'Reports & Analytics', '📈', 'reports.view'],
  ['/admin/reviews', 'Customer Reviews', '⭐', 'reviews.manage'],
  ['/admin/faqs', 'FAQs Management', '❓', 'faqs.manage'],
  ['/admin/users', 'User Management', '🔐', 'users.manage'],
  ['/admin/settings', 'Business Settings', '⚙️', 'settings.manage'],
];

export default function AdminLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 760px)').matches);
  const { user, logout, can } = useAuth();
  const navigate = useNavigate();
  const visibleNav = NAV.filter(([, , , perm]) => !perm || can(perm));

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 760px)');
    const updateViewport = () => {
      setIsMobile(mediaQuery.matches);
      if (!mediaQuery.matches) setMobileOpen(false);
    };

    mediaQuery.addEventListener('change', updateViewport);
    return () => mediaQuery.removeEventListener('change', updateViewport);
  }, []);

  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="admin-brand">
          <Logo size={34} showText={!collapsed || mobileOpen} />
        </div>
        <nav>
          {visibleNav.map(([to, label, icon]) => (
            <NavLink key={to} to={to} end={to === '/admin'} onClick={() => setMobileOpen(false)} className={({ isActive }) => 'admin-nav-link' + (isActive ? ' active' : '')}>
              <span className="ico">{icon}</span>
              <span className="lbl">{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>
      {mobileOpen && <button className="admin-sidebar-backdrop" aria-label="Close navigation menu" onClick={() => setMobileOpen(false)} />}

      <div className="admin-main">
        <header className="admin-topbar">
          <button
            className="btn btn-ghost btn-sm admin-menu-toggle"
            aria-label="Toggle navigation menu"
            aria-expanded={isMobile ? mobileOpen : !collapsed}
            onClick={() => {
              if (isMobile) {
                setMobileOpen((open) => !open);
              } else {
                setCollapsed((c) => !c);
              }
            }}
          >
            &#9776;
          </button>
          <div style={{ flex: 1 }} />
          <span className="admin-user-label">{user?.full_name} <span style={{ color: 'var(--gray)' }}>({user?.role_name})</span></span>
          <button className="btn btn-outline btn-sm" onClick={() => { logout(); navigate('/admin/login'); }}>Logout</button>
        </header>
        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}