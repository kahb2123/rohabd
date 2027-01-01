import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import { useAuth } from '../../context/AuthContext';

export default function PasswordChange() {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { push } = useToast();
  const { user, setUser, logout, can } = useAuth();
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 6) {
      push('Password must be at least 6 characters', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      push('Passwords do not match', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/auth/change-password-first', { new_password: newPassword });
      push('Password changed successfully');
      // Clear the forced-change flag in context and sessionStorage
      const updated = { ...user, must_change_password: false };
      sessionStorage.setItem('rohab_user', JSON.stringify(updated));
      setUser(updated);
      if (can('bookings.create') && !can('bookings.manage')) {
        navigate('/sales');
      } else if (updated.staff_id && updated.role_name === 'Staff Member') {
        navigate('/staff');
      } else {
        navigate('/admin');
      }
    } catch (err) {
      push(err.response?.data?.message || 'Failed to change password', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg,#242124,#641E35)' }}>
      <div style={{ width: 'min(420px,92%)', padding: 36, background: '#fff', borderRadius: 16, boxShadow: '0 12px 40px rgba(0,0,0,.3)' }}>
        <div style={{ textAlign: 'center', marginBottom: 22 }}>
          <h2 style={{ color: 'var(--burgundy)', marginTop: 0, marginBottom: 8 }}>Change Your Password</h2>
          <p style={{ color: 'var(--gray)', margin: 0, fontSize: 14 }}>You are logging in for the first time. Please set a new password.</p>
        </div>
        <form onSubmit={submit}>
          <div className="form-group"><label>New Password</label><input className="form-control" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required /></div>
          <div className="form-group"><label>Confirm New Password</label><input className="form-control" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required /></div>
          <button className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>{submitting ? 'Changing...' : 'Change Password'}</button>
        </form>
        <div style={{ textAlign: 'center', marginTop: 18, fontSize: 13, color: 'var(--gray)' }}>
          <Link to="/">Back to website</Link>
        </div>
      </div>
    </div>
  );
}
