import React, { useState } from 'react';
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
  const { user, logout, can } = useAuth();
  const navigate = useNavigate();
  const visibleNav = NAV.filter(([, , , perm]) => !perm || can(perm));

  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar ${collapsed ? 'collapsed' : ''}`}>
        <div className="admin-brand">
          <Logo size={34} showText={!collapsed} />
        </div>
        <nav>
          {visibleNav.map(([to, label, icon]) => (
            <NavLink key={to} to={to} end={to === '/admin'} className={({ isActive }) => 'admin-nav-link' + (isActive ? ' active' : '')}>
              <span className="ico">{icon}</span>
              {!collapsed && <span className="lbl">{label}</span>}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <button className="btn btn-ghost btn-sm" onClick={() => setCollapsed((c) => !c)}>&#9776;</button>
          <div style={{ flex: 1 }} />
          <span style={{ marginRight: 14, fontSize: 14 }}>{user?.full_name} <span style={{ color: 'var(--gray)' }}>({user?.role_name})</span></span>
          <button className="btn btn-outline btn-sm" onClick={() => { logout(); navigate('/admin/login'); }}>Logout</button>
        </header>
        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}