import React, { useEffect, useState, useCallback } from 'react';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import Loading from '../../components/common/Loading';
import Modal from '../../components/common/Modal';
import RoleCreatorModal from '../../components/admin/RoleCreatorModal';
import { useAuth } from '../../context/AuthContext';

export default function Users() {
  const [rows, setRows] = useState([]);
  const [roles, setRoles] = useState([]);
  const [editing, setEditing] = useState(null);
  const [showRoleCreator, setShowRoleCreator] = useState(false);
  const [tempPassword, setTempPassword] = useState(null); // { id, full_name, email } for temp password modal
  const [tempPasswordValue, setTempPasswordValue] = useState('');
  const [loading, setLoading] = useState(true);
  const { push } = useToast();
  const { can } = useAuth();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [a, b] = await Promise.all([api.get('/users'), api.get('/users/roles')]);
      setRows(a.data.data);
      setRoles(b.data.data);
    }
    catch { push('Failed', 'error'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { load(); }, [load]);

  const blank = { full_name: '', email: '', phone: '', password: '', role_id: '', is_active: 1, must_change_password: 0 };
  const save = async () => {
    try {
      if (editing.id) await api.put(`/users/${editing.id}`, editing);
      else await api.post('/users', editing);
      push('Saved'); setEditing(null); load();
    } catch (e) { push(e.response?.data?.message || 'Failed', 'error'); }
  };
  const remove = async (id) => {
    if (!confirm('Delete user?')) return;
    try { await api.delete(`/users/${id}`); push('Deleted'); load(); } catch { push('Failed', 'error'); }
  };

  const setTemporaryPassword = async (id) => {
    if (!tempPasswordValue || tempPasswordValue.length < 6) {
      push('Temporary password must be at least 6 characters', 'error');
      return;
    }
    try {
      await api.put(`/users/${id}`, { password: tempPasswordValue, must_change_password: 1 });
      push('Temporary password set. User must change it on next login.');
      setTempPassword(null);
      setTempPasswordValue('');
      load();
    } catch (e) { push(e.response?.data?.message || 'Failed', 'error'); }
  };

  if (loading && !rows.length) return <Loading />;
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <h2 className="serif" style={{ color: 'var(--burgundy)' }}>User Management</h2>
        <button className="btn btn-primary btn-sm" onClick={() => setEditing(blank)}>+ Add User</button>
      </div>
      <div className="card table-wrap" style={{ marginTop: 16 }}>
        <table className="data-table">
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Active</th><th>Temp Password</th><th>Actions</th></tr></thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id}>
                <td>{u.full_name}</td>
                <td>{u.email}</td>
                <td>{u.role_name}</td>
                <td>{u.is_active ? 'Yes' : 'No'}</td>
                <td>{u.must_change_password ? <span style={{ color: 'var(--burgundy)', fontWeight: 600 }}>Yes</span> : 'No'}</td>
                <td>
                  <button className="btn btn-outline btn-sm" onClick={() => setEditing(u)}>Edit</button>
                  <button className="btn btn-gold btn-sm" onClick={() => { setTempPassword(u); setTempPasswordValue(''); }}>Set Temp Password</button>
                  <button className="btn btn-danger btn-sm" onClick={() => remove(u.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add/Edit User Modal */}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit User' : 'Add User'}>
        {editing && (
          <div>
            <div className="form-group"><label>Full Name</label><input className="form-control" value={editing.full_name || ''} onChange={(e) => setEditing({ ...editing, full_name: e.target.value })} /></div>
            <div className="form-group"><label>Email</label><input className="form-control" value={editing.email || ''} onChange={(e) => setEditing({ ...editing, email: e.target.value })} /></div>
            {!editing.id && <div className="form-group"><label>Password</label><input className="form-control" type="password" value={editing.password || ''} onChange={(e) => setEditing({ ...editing, password: e.target.value })} /></div>}
            <div className="user-role-field">
              <div className="form-group">
                <label>Role</label>
                <select className="form-control" value={editing.role_id || ''} onChange={(e) => setEditing({ ...editing, role_id: e.target.value })}>
                  <option value="">Select</option>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>
              {can('roles.manage') && <button type="button" className="btn btn-outline btn-sm user-add-role-button" onClick={() => setShowRoleCreator(true)}>+ Add Role</button>}
            </div>
            <div className="form-group"><label>Active</label><select className="form-control" value={editing.is_active} onChange={(e) => setEditing({ ...editing, is_active: Number(e.target.value) })}><option value={1}>Yes</option><option value={0}>No</option></select></div>
            {editing.id && (
              <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input type="checkbox" checked={editing.must_change_password === 1} onChange={(e) => setEditing({ ...editing, must_change_password: e.target.checked ? 1 : 0 })} />
                <label style={{ margin: 0, fontSize: 14, color: 'var(--charcoal)' }}>Force password change on next login</label>
              </div>
            )}
            <button className="btn btn-primary" onClick={save}>Save</button>
          </div>
        )}
      </Modal>

      <RoleCreatorModal
        open={showRoleCreator}
        onClose={() => setShowRoleCreator(false)}
        onCreated={(createdRole) => {
          setRoles((current) => [...current, createdRole].sort((a, b) => a.name.localeCompare(b.name)));
          setEditing((current) => current ? { ...current, role_id: createdRole.id } : current);
        }}
      />

      {/* Set Temporary Password Modal */}
      <Modal open={!!tempPassword} onClose={() => { setTempPassword(null); setTempPasswordValue(''); }} title={`Set Temporary Password — ${tempPassword?.full_name}`}>
        {tempPassword && (
          <div>
            <p style={{ marginBottom: 16 }}>Set a temporary password for <strong>{tempPassword.full_name}</strong> ({tempPassword.email}). The user will be required to change it on their first login.</p>
            <div className="form-group"><label>Temporary Password</label><input className="form-control" type="password" value={tempPasswordValue} onChange={(e) => setTempPasswordValue(e.target.value)} required /></div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn btn-primary" onClick={() => setTemporaryPassword(tempPassword.id)} disabled={!tempPasswordValue || tempPasswordValue.length < 6}>Set Password</button>
              <button className="btn btn-outline" onClick={() => { setTempPassword(null); setTempPasswordValue(''); }}>Cancel</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
