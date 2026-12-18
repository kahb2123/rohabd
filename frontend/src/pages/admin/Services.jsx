import React, { useEffect, useState, useCallback } from 'react';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import Loading from '../../components/common/Loading';
import Modal from '../../components/common/Modal';

// Services & Packages management with price support
export default function Services() {
  const [tab, setTab] = useState('services');
  const [services, setServices] = useState([]);
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [editingType, setEditingType] = useState('services');
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, p] = await Promise.all([
        api.get('/services'),
        api.get('/packages'),
      ]);
      setServices(s.data.data);
      setPackages(p.data.data);
    } catch { push('Failed to load', 'error'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { load(); }, [load]);

  const save = async () => {
    try {
      if (editingType === 'services') {
        if (editing.id) await api.put(`/services/${editing.id}`, editing);
        else await api.post('/services', editing);
      } else {
        if (editing.id) await api.put(`/packages/${editing.id}`, editing);
        else await api.post('/packages', editing);
      }
      push('Saved'); setEditing(null); setEditingType('services'); load();
    } catch (e) { push(e.response?.data?.message || 'Failed', 'error'); }
  };
  const remove = async (id) => {
    if (!confirm('Delete this item?')) return;
    try {
      if (editingType === 'services') await api.delete(`/services/${id}`);
      else await api.delete(`/packages/${id}`);
      push('Deleted'); load();
    } catch { push('Failed', 'error'); }
  };

  const rows = tab === 'services' ? services : packages;
  const isServiceTab = tab === 'services';

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h2 className="serif" style={{ color: 'var(--burgundy)' }}>Services &amp; Packages</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            className={`btn btn-sm ${isServiceTab ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => { setTab('services'); setEditingType('services'); }}
          >
            Services
          </button>
          <button
            className={`btn btn-sm ${!isServiceTab ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => { setTab('packages'); setEditingType('packages'); }}
          >
            Packages
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => {
            setEditing(isServiceTab
              ? { name: '', slug: '', short_description: '', description: '', image_path: '', price: '', is_active: 1, sort_order: 0 }
              : { name: '', description: '', price: '', is_active: 1 });
            setEditingType(tab);
          }}>
            + Add Item
          </button>
        </div>
      </div>
      <div className="card table-wrap" style={{ marginTop: 16 }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Price</th>
              {isServiceTab && <th>Short Description</th>}
              <th>Active</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item) => (
              <tr key={item.id}>
                <td>{item.name}</td>
                <td>{item.price ? Number(item.price).toFixed(0) + ' ETB' : '—'}</td>
                {isServiceTab && <td>{item.short_description}</td>}
                <td>{item.is_active ? 'Yes' : 'No'}</td>
                <td>
                  <button className="btn btn-outline btn-sm" onClick={() => setEditing(item)}>Edit</button>
                  <button className="btn btn-danger btn-sm" onClick={() => remove(item.id)}>Delete</button>
                </td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan="5" style={{ textAlign: 'center' }}>No {isServiceTab ? 'services' : 'packages'}</td></tr>}
          </tbody>
        </table>
      </div>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? `Edit ${isServiceTab ? 'Service' : 'Package'}` : `Add ${isServiceTab ? 'Service' : 'Package'}`}>
        {editing && (
          <div>
            <div className="form-group"><label>Name</label><input className="form-control" value={editing.name || ''} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></div>
            {isServiceTab && (
              <div className="form-group"><label>Slug</label><input className="form-control" value={editing.slug || ''} onChange={(e) => setEditing({ ...editing, slug: e.target.value })} /></div>
            )}
            <div className="form-group"><label>Description</label><textarea className="form-control" value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></div>
            {isServiceTab && (
              <>
                <div className="form-group"><label>Short Description</label><textarea className="form-control" value={editing.short_description || ''} onChange={(e) => setEditing({ ...editing, short_description: e.target.value })} /></div>
                <div className="form-group"><label>Image Path / URL</label><input className="form-control" value={editing.image_path || ''} onChange={(e) => setEditing({ ...editing, image_path: e.target.value })} /></div>
              </>
            )}
            <div className="form-group"><label>Price (optional)</label><input className="form-control" type="number" min="0" value={editing.price || ''} onChange={(e) => setEditing({ ...editing, price: e.target.value })} /></div>
            <div className="form-group"><label>Active</label><select className="form-control" value={editing.is_active} onChange={(e) => setEditing({ ...editing, is_active: Number(e.target.value) })}><option value={1}>Yes</option><option value={0}>No</option></select></div>
            {isServiceTab && (
              <div className="form-group"><label>Sort Order</label><input className="form-control" type="number" value={editing.sort_order || ''} onChange={(e) => setEditing({ ...editing, sort_order: e.target.value })} /></div>
            )}
            <button className="btn btn-primary" onClick={save}>Save</button>
          </div>
        )}
      </Modal>
    </div>
  );
}
