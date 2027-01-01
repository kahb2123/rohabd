import React, { useEffect, useState, useCallback } from 'react';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import Loading from '../../components/common/Loading';
import Modal from '../../components/common/Modal';
import StatusBadge from '../../components/common/StatusBadge';
import RoleCreatorModal from '../../components/admin/RoleCreatorModal';
import { useAuth } from '../../context/AuthContext';

export default function Staff() {
  const [rows, setRows] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [showRoleCreator, setShowRoleCreator] = useState(false);
  const { push } = useToast();
  const { can } = useAuth();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [a, b] = await Promise.all([
        api.get('/staff', { params: { limit: 100 } }),
        api.get('/users/roles')
      ]);
      setRows(a.data.data);
      setRoles(b.data.data);
    } catch { push('Failed', 'error'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { load(); }, [load]);

  const blank = { full_name: '', phone: '', email: '', position: '', department: '', employment_status: 'Active', password: '', role_id: '' };
  const save = async () => {
    try {
      if (editing.id) await api.put(`/staff/${editing.id}`, editing);
      else await api.post('/staff', editing);
      push('Saved'); setEditing(null); load();
    } catch (e) { push(e.response?.data?.message || 'Failed', 'error'); }
  };

  if (loading && !rows.length) return <Loading />;
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <h2 className="serif" style={{ color: 'var(--burgundy)' }}>Staff Management</h2>
        <button className="btn btn-primary btn-sm" onClick={() => setEditing({ ...blank, id: null })}>+ Add Staff</button>
      </div>
      <div className="card table-wrap" style={{ marginTop: 16 }}>
        <table className="data-table">
          <thead><tr><th>Code</th><th>Name</th><th>Position</th><th>Department</th><th>Phone</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id}><td>{s.employee_code}</td><td>{s.full_name}</td><td>{s.position}</td><td>{s.department}</td><td>{s.phone}</td><td><StatusBadge status={s.employment_status} /></td><td><button className="btn btn-outline btn-sm" onClick={() => setEditing(s)}>Edit</button></td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit Staff' : 'Add Staff'}>
        {editing && (
          <div>
            <div className="form-group"><label>Full Name</label><input className="form-control" value={editing.full_name || ''} onChange={(e) => setEditing({ ...editing, full_name: e.target.value })} /></div>
            <div className="form-group"><label>Phone</label><input className="form-control" value={editing.phone || ''} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} /></div>
            <div className="form-group"><label>Email</label><input className="form-control" value={editing.email || ''} onChange={(e) => setEditing({ ...editing, email: e.target.value })} /></div>
            <div className="form-row">
              <div className="form-group"><label>Position</label><input className="form-control" value={editing.position || ''} onChange={(e) => setEditing({ ...editing, position: e.target.value })} /></div>
              <div className="form-group"><label>Department</label><input className="form-control" value={editing.department || ''} onChange={(e) => setEditing({ ...editing, department: e.target.value })} /></div>
            </div>
            {!editing.id && (
              <div className="form-row">
                <div className="form-group staff-role-field">
                  <div className="staff-role-label-row">
                    <label>Role</label>
                    {can('roles.manage') && <button type="button" className="btn btn-outline btn-sm staff-add-role-button" onClick={() => setShowRoleCreator(true)}>+ Add Role</button>}
                  </div>
                  <select className="form-control" value={editing.role_id || ''} onChange={(e) => setEditing({ ...editing, role_id: e.target.value })}>
                    <option value="">Select role</option>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </div>
                <div className="form-group"><label>Password</label><input className="form-control" type="password" value={editing.password || ''} onChange={(e) => setEditing({ ...editing, password: e.target.value })} /></div>
              </div>
            )}
            <div className="form-group"><label>Status</label><select className="form-control" value={editing.employment_status} onChange={(e) => setEditing({ ...editing, employment_status: e.target.value })}><option>Active</option><option>On Leave</option><option>Inactive</option></select></div>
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
    </div>
  );
}
