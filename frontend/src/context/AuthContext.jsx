import { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem('rohab_user')); } catch { return null; }
  });
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Auth is kept in sessionStorage (per tab) so admin and staff can be
    // tested side-by-side in different tabs; drop any legacy shared keys.
    localStorage.removeItem('rohab_token');
    localStorage.removeItem('rohab_user');
    const token = sessionStorage.getItem('rohab_token');
    if (!token) { setLoading(false); return; }
    api.get('/auth/me').then((r) => {
      setUser(r.data.data.user);
      setPermissions(r.data.data.permissions || []);
    }).catch(() => {
      sessionStorage.removeItem('rohab_token');
      sessionStorage.removeItem('rohab_user');
      setUser(null);
    }).finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    const r = await api.post('/auth/login', { email, password });
    const { token, user: u, must_change_password } = r.data.data;
    const userWithFlag = { ...u, must_change_password };
    sessionStorage.setItem('rohab_token', token);
    sessionStorage.setItem('rohab_user', JSON.stringify(userWithFlag));
    setUser(userWithFlag);
    // fetch permissions
    const me = await api.get('/auth/me');
    const userPermissions = me.data.data.permissions || [];
    setPermissions(userPermissions);
    return { ...u, must_change_password, permissions: userPermissions };
  };

  const logout = () => {
    sessionStorage.removeItem('rohab_token');
    sessionStorage.removeItem('rohab_user');
    setUser(null);
    setPermissions([]);
  };

  const can = (perm) => user?.role_name === 'Super Administrator' || permissions.includes(perm);

  return (
    <AuthContext.Provider value={{ user, setUser, permissions, loading, login, logout, can }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);