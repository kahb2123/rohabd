import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/common/Toast';
import Logo from '../../components/common/Logo';

export default function Login({ staff = false, sales = false }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const { push } = useToast();

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const u = await login(email, password);
      const isStaff = u.staff_id && u.role_name === 'Staff Member';
      const isSales = u.permissions?.includes('bookings.create') && !u.permissions?.includes('bookings.manage');
      if (u.must_change_password && (isStaff || isSales)) {
        navigate('/admin/change-password');
      } else if (isSales) {
        navigate('/sales');
      } else if (isStaff) {
        navigate('/staff');
      } else {
        navigate('/admin');
      }
    } catch (err) {
      push(err.response?.data?.message || 'Login failed', 'error');
    } finally { setLoading(false); }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg,#242124,#641E35)' }}>
      <div className="card" style={{ width: 'min(420px,92%)', padding: 36 }}>
        <div style={{ textAlign: 'center', marginBottom: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'center' }}><Logo size={52} /></div>
          <h2 style={{ color: 'var(--burgundy)', marginTop: 16, marginBottom: 0 }}>
            {sales ? 'Sales & Contact Center Login' : staff ? 'Staff Login' : 'Admin Login'}
          </h2>
        </div>
        <form onSubmit={submit}>
          <div className="form-group"><label htmlFor="login-email">Email</label><input id="login-email" className="form-control" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
          <div className="form-group">
            <label htmlFor="login-password">Password</label>
            <div className="password-input-wrap">
              <input
                id="login-password"
                className="form-control"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                className="password-visibility-toggle"
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((visible) => !visible)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>
          <button className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>{loading ? 'Signing in...' : 'Sign In'}</button>
        </form>
        <div style={{ textAlign: 'center', marginTop: 18, fontSize: 13, color: 'var(--gray)' }}>
          <Link to="/">Back to website</Link>
          {!staff && !sales && <><span> &middot; <Link to="/staff/login">Staff login</Link></span><span> &middot; <Link to="/sales/login">Sales login</Link></span></>}
          {staff && <span> &middot; <Link to="/admin/login">Admin login</Link></span>}
          {sales && <span> &middot; <Link to="/admin/login">Admin login</Link></span>}
        </div>
      </div>
    </div>
  );
}