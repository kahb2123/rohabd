import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { useToast } from '../common/Toast';
import Modal from '../common/Modal';

const emptyForm = () => ({ name: '', description: '', permission_ids: [] });
const permissionLabels = {
  'bookings.create': ['Create customer bookings', 'Allow this role to record new walk-in and phone bookings.'],
  'bookings.manage': ['Manage bookings', 'View and manage existing booking records.'],
};

export default function RoleCreatorModal({ open, onClose, onCreated }) {
  const [form, setForm] = useState(emptyForm);
  const [permissions, setPermissions] = useState([]);
  const [loadingPermissions, setLoadingPermissions] = useState(false);
  const [saving, setSaving] = useState(false);
  const { push } = useToast();

  useEffect(() => {
    if (!open) return;
    setForm(emptyForm());
    setLoadingPermissions(true);
    api.get('/users/permissions')
      .then((response) => setPermissions(response.data.data))
      .catch((error) => push(error.response?.data?.message || 'Could not load role permissions', 'error'))
      .finally(() => setLoadingPermissions(false));
  }, [open, push]);

  const togglePermission = (permissionId) => {
    setForm((current) => ({
      ...current,
      permission_ids: current.permission_ids.includes(permissionId)
        ? current.permission_ids.filter((id) => id !== permissionId)
        : [...current.permission_ids, permissionId],
    }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving || !form.name.trim() || !form.permission_ids.length) return;
    setSaving(true);
    try {
      const response = await api.post('/users/roles', { ...form, name: form.name.trim(), description: form.description.trim() });
      push(`Role "${response.data.data.name}" created`);
      onCreated(response.data.data);
      onClose();
    } catch (error) {
      push(error.response?.data?.message || 'Could not create role', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={saving ? () => {} : onClose} title="Create Role">
      <form className="user-role-create-form" onSubmit={submit}>
        <p className="user-role-intro">Create a role and select the access permissions it should have.</p>
        <div className="form-group">
          <label htmlFor="new-role-name">Role name</label>
          <input id="new-role-name" className="form-control" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} maxLength="50" required placeholder="e.g. Sales" />
        </div>
        <div className="form-group">
          <label htmlFor="new-role-description">Description <span className="user-role-optional">(optional)</span></label>
          <input id="new-role-description" className="form-control" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} maxLength="255" placeholder="What this role is responsible for" />
        </div>
        <fieldset className="user-role-permissions">
          <legend>Permissions <span className="user-role-optional">Choose at least one</span></legend>
          {loadingPermissions ? <p className="user-role-permission-message">Loading permissions…</p> : (
            <>
              {!permissions.some((permission) => permission.name === 'bookings.create') && (
                <p className="user-role-permission-warning">
                  The “Create customer bookings” permission is not installed in this database yet. Run <code>npm run seed</code> in the backend, then sign out and back in.
                </p>
              )}
              <div className="user-role-permission-list">
                {permissions.map((permission) => {
                  const [label, description] = permissionLabels[permission.name] || [permission.name, permission.description];
                  return (
                <label key={permission.id} className="user-role-permission">
                  <input type="checkbox" checked={form.permission_ids.includes(permission.id)} onChange={() => togglePermission(permission.id)} />
                  <span><strong>{label}</strong>{description && <small>{description}</small>}</span>
                </label>
                  );
                })}
                {!permissions.length && <p className="user-role-permission-message">No permissions are available for your account.</p>}
              </div>
            </>
          )}
        </fieldset>
        <div className="user-role-actions">
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving || loadingPermissions || !form.name.trim() || !form.permission_ids.length}>
            {saving ? 'Creating…' : 'Create Role'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
