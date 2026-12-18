import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Loading from './Loading';

export default function ProtectedRoute({ children, staff = false }) {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  if (loading) return <Loading />;
  if (!user) return <Navigate to={staff ? '/staff/login' : '/admin/login'} replace />;
  if (staff && user.role_name !== 'Staff Member' && !user.staff_id) return <Navigate to="/admin" replace />;
  // Staff members belong in the staff area (except the forced password-change page)
  if (!staff && user.role_name === 'Staff Member' && pathname !== '/admin/change-password') return <Navigate to="/staff" replace />;
  return children;
}