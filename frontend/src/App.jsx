import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/AuthContext';
import { ToastProvider } from './components/common/Toast';
import ProtectedRoute from './components/common/ProtectedRoute';

import PublicLayout from './components/layout/PublicLayout';
import AdminLayout from './components/layout/AdminLayout';
import StaffLayout from './components/layout/StaffLayout';

import Home from './pages/public/Home';
import About from './pages/public/About';
import Services from './pages/public/Services';
import Gallery from './pages/public/Gallery';
import HowItWorks from './pages/public/HowItWorks';
import Contact from './pages/public/Contact';
import Booking from './pages/public/Booking';
import TrackBooking from './pages/public/TrackBooking';

import Login from './pages/admin/Login';
import PasswordChange from './pages/admin/PasswordChange';
import DashboardOverview from './pages/admin/DashboardOverview';
import Bookings from './pages/admin/Bookings';
import Events from './pages/admin/Events';
import ServicesAdmin from './pages/admin/Services';
import Inventory from './pages/admin/Inventory';
import Stock from './pages/admin/Stock';
import Staff from './pages/admin/Staff';
import Assignments from './pages/admin/Assignments';
import Tasks from './pages/admin/Tasks';
import ProgressAdmin from './pages/admin/ProgressAdmin';
import BomReviews from './pages/admin/BomReviews';
import Vehicles from './pages/admin/Vehicles';
import Customers from './pages/admin/Customers';
import Payments from './pages/admin/Payments';
import Expenses from './pages/admin/Expenses';
import GalleryAdmin from './pages/admin/GalleryAdmin';
import Reports from './pages/admin/Reports';
import Users from './pages/admin/Users';
import Settings from './pages/admin/Settings';
import Reviews from './pages/admin/Reviews';
import Faqs from './pages/admin/Faqs';

import StaffLogin from './pages/staff/StaffLogin';
import StaffEvents from './pages/staff/StaffEvents';
import StaffProgress from './pages/staff/StaffProgress';
import StaffBom from './pages/staff/StaffBom';
import SalesLayout from './components/layout/SalesLayout';
import SalesBooking from './pages/sales/SalesBooking';

export default function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}

function PasswordChangeRedirect() {
  const { user, loading, can } = useAuth();
  const { pathname } = useLocation();
  const isStaff = user?.staff_id && user?.role_name === 'Staff Member';
  const isSales = can('bookings.create') && !can('bookings.manage');
  if (!loading && user && user.must_change_password && (isStaff || isSales) && pathname !== '/admin/change-password') {
    return <Navigate to="/admin/change-password" replace />;
  }
  return null;
}

function AppRouter() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <PasswordChangeRedirect />
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
            <Route path="/services" element={<Services />} />
            <Route path="/gallery" element={<Gallery />} />
            <Route path="/how-it-works" element={<HowItWorks />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/book" element={<Booking />} />
            <Route path="/track" element={<TrackBooking />} />
          </Route>

          <Route path="/admin/login" element={<Login />} />
          <Route path="/staff/login" element={<StaffLogin />} />
          <Route path="/sales/login" element={<Login sales />} />

          <Route path="/admin" element={<ProtectedRoute><AdminLayout /></ProtectedRoute>}>
            <Route index element={<DashboardOverview />} />
            <Route path="bookings" element={<Bookings />} />
            <Route path="events" element={<Events />} />
            <Route path="events/:id" element={<Events />} />
            <Route path="services" element={<ServicesAdmin />} />
            <Route path="inventory" element={<Inventory />} />
            <Route path="stock" element={<Stock />} />
            <Route path="staff" element={<Staff />} />
            <Route path="assignments" element={<Assignments />} />
            <Route path="tasks" element={<Tasks />} />
            <Route path="progress" element={<ProgressAdmin />} />
            <Route path="bom-reviews" element={<BomReviews />} />
            <Route path="vehicles" element={<Vehicles />} />
            <Route path="customers" element={<Customers />} />
            <Route path="payments" element={<Payments />} />
            <Route path="expenses" element={<Expenses />} />
            <Route path="gallery" element={<GalleryAdmin />} />
            <Route path="reports" element={<Reports />} />
            <Route path="reviews" element={<Reviews />} />
            <Route path="faqs" element={<Faqs />} />
            <Route path="users" element={<Users />} />
            <Route path="change-password" element={<PasswordChange />} />
            <Route path="settings" element={<Settings />} />
          </Route>

          <Route path="/staff" element={<ProtectedRoute staff><StaffLayout /></ProtectedRoute>}>
            <Route index element={<StaffEvents />} />
            <Route path="bom" element={<StaffBom />} />
            <Route path="progress" element={<StaffProgress />} />
          </Route>

          <Route path="/sales" element={<ProtectedRoute sales><SalesLayout /></ProtectedRoute>}>
            <Route index element={<SalesBooking />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}