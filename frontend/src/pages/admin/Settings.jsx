import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import Loading from '../../components/common/Loading';

const FIELDS = [
  ['business_name', 'Business Name'], ['business_description', 'Business Description'],
  ['about_content', 'About Page Content'],
  ['address', 'Address'], ['phone1', 'Phone 1'], ['phone2', 'Phone 2'],
  ['tiktok', 'TikTok URL'], ['facebook', 'Facebook URL'], ['youtube', 'YouTube URL'],
  ['map_embed', 'Map Embed HTML'], ['logo_path', 'Logo Path'],
];

export default function Settings() {
  const [values, setValues] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { push } = useToast();

  useEffect(() => { api.get('/settings').then((r) => setValues(r.data.data)).catch(() => {}).finally(() => setLoading(false)); }, []);

  const save = async () => {
    setSaving(true);
    try { await api.put('/settings', values); push('Settings saved'); }
    catch (e) { push(e.response?.data?.message || 'Failed', 'error'); }
    finally { setSaving(false); }
  };

  if (loading) return <Loading />;
  return (
    <div>
      <h2 className="serif" style={{ color: 'var(--burgundy)' }}>Business Settings</h2>
      <div className="card" style={{ padding: 24, marginTop: 16, maxWidth: 720 }}>
        {FIELDS.map(([k, label]) => (
          <div key={k} className="form-group">
            <label>{label}</label>
            {k === 'business_description' || k === 'map_embed' || k === 'about_content'
              ? <textarea className="form-control" rows={6} value={values[k] || ''} onChange={(e) => setValues({ ...values, [k]: e.target.value })} />
              : <input className="form-control" value={values[k] || ''} onChange={(e) => setValues({ ...values, [k]: e.target.value })} />}
          </div>
        ))}
        <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving...' : 'Save Settings'}</button>
      </div>
    </div>
  );
}