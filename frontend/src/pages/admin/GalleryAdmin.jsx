import React, { useEffect, useState, useCallback } from 'react';
import api, { apiUrl, handleGalleryImageError } from '../../services/api';
import { useToast } from '../../components/common/Toast';
import Loading from '../../components/common/Loading';

const TABS = [
  { key: 'photo', label: 'Upload Photos' },
  { key: 'video', label: 'Upload Videos' },
  { key: 'youtube', label: 'YouTube' },
  { key: 'tiktok', label: 'TikTok' },
];

export default function GalleryAdmin() {
  const [items, setItems] = useState([]);
  const [cats, setCats] = useState([]);
  const [tab, setTab] = useState('photo');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [filterCat, setFilterCat] = useState('');
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [a, b] = await Promise.all([api.get('/gallery'), api.get('/gallery/categories')]);
      setItems(a.data.data); setCats(b.data.data);
    } catch { push('Failed to load', 'error'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { load(); }, [load]);

  const filtered = items.filter((g) => {
    if (search && !(`${g.title || ''}`.toLowerCase().includes(search.toLowerCase()))) return false;
    if (filterType !== 'all' && g.media_type !== filterType) return false;
    if (filterCat && String(g.category_id) !== filterCat) return false;
    return true;
  });

  const remove = async (id) => {
    if (!confirm('Delete this item permanently?')) return;
    try { await api.delete(`/gallery/${id}`); push('Deleted'); if (editing?.id === id) setEditing(null); load(); }
    catch { push('Failed', 'error'); }
  };

  const saveEdit = async () => {
    setBusy(true);
    try {
      await api.put(`/gallery/${editing.id}`, {
        title: editing.title, description: editing.description, category_id: editing.category_id,
        is_approved: editing.is_approved, thumbnail_path: editing.thumbnail_path, external_video_url: editing.external_video_url,
      });
      push('Saved'); setEditing(null); load();
    } catch (e) { push(e.response?.data?.message || 'Failed', 'error'); }
    finally { setBusy(false); }
  };

  const thumbUpload = async (id, file) => {
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData(); fd.append('thumb', file);
      await api.post(`/gallery/${id}/thumb`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      push('Thumbnail updated'); load();
    } catch { push('Failed', 'error'); }
    finally { setBusy(false); }
  };

  if (loading && !items.length) return <Loading />;
  return (
    <div>
      <h2 className="serif" style={{ color: 'var(--burgundy)' }}>Gallery Management</h2>

      <div className="card" style={{ padding: 18, margin: '14px 0' }}>
        <div className="gallery-admin-tabs">
          {TABS.map((t) => <button key={t.key} className={tab === t.key ? 'active' : ''} onClick={() => setTab(t.key)}>{t.label}</button>)}
        </div>
        {tab === 'photo' && <UploadForm kind="photo" cats={cats} onDone={load} push={push} />}
        {tab === 'video' && <UploadForm kind="video" cats={cats} onDone={load} push={push} />}
        {(tab === 'youtube' || tab === 'tiktok') && <ExternalForm platform={tab} cats={cats} onDone={load} push={push} />}
      </div>

      <div className="card" style={{ padding: 14, margin: '14px 0', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <input className="form-control" style={{ maxWidth: 240 }} placeholder="Search by title..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="form-control" style={{ maxWidth: 180 }} value={filterType} onChange={(e) => setFilterType(e.target.value)}>
          <option value="all">All types</option><option value="image">Images</option><option value="video">Videos</option>
        </select>
        <select className="form-control" style={{ maxWidth: 200 }} value={filterCat} onChange={(e) => setFilterCat(e.target.value)}>
          <option value="">All categories</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      <div className="gallery-grid">
        {filtered.map((g) => {
          const thumb = g.thumbnail_path
            ? (g.thumbnail_path.startsWith('http') ? g.thumbnail_path : apiUrl(`/api/gallery/public/${g.id}/thumb`))
            : (g.media_type === 'image' ? apiUrl(`/api/gallery/public/${g.id}`) : apiUrl(`/api/gallery/public/${g.id}/thumb`));
          return (
            <div key={g.id} className="card" style={{ overflow: 'hidden', position: 'relative' }}>
              <img src={thumb} alt={g.title} style={{ width: '100%', height: 160, objectFit: 'cover' }} onError={(event) => { if (!handleGalleryImageError(event, g)) event.currentTarget.style.opacity = 0.3; }} />
              <div style={{ padding: 10 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{g.title || g.category_name || 'Untitled'}</div>
                <div style={{ fontSize: 11, color: 'var(--gray)', margin: '2px 0 6px' }}>
                  {g.media_type === 'image' ? 'Image' : (g.source_type === 'youtube' ? 'YouTube' : g.source_type === 'tiktok' ? 'TikTok' : 'Uploaded Video')}
                  {' · '}{g.is_approved ? 'Published' : 'Hidden'}
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button className="btn btn-outline btn-sm" onClick={() => setEditing({ ...g })}>Edit</button>
                  <button className="btn btn-danger btn-sm" onClick={() => remove(g.id)}>Delete</button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {!filtered.length && <div className="card empty-state"><p>No gallery items match your filters.</p></div>}

      {editing && (
        <div className="modal-overlay" onClick={() => setEditing(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="serif" style={{ color: 'var(--burgundy)', marginTop: 0 }}>Edit Gallery Item</h3>
            <div className="form-group"><label>Title</label><input className="form-control" value={editing.title || ''} onChange={(e) => setEditing({ ...editing, title: e.target.value })} /></div>
            <div className="form-group"><label>Description</label><textarea className="form-control" value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></div>
            <div className="form-row">
              <div className="form-group"><label>Category</label><select className="form-control" value={editing.category_id || ''} onChange={(e) => setEditing({ ...editing, category_id: e.target.value })}><option value="">None</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
              <div className="form-group"><label>Status</label><select className="form-control" value={editing.is_approved ? '1' : '0'} onChange={(e) => setEditing({ ...editing, is_approved: e.target.value === '1' })}><option value="1">Published</option><option value="0">Hidden</option></select></div>
            </div>
            {editing.media_type === 'video' && editing.source_type === 'upload' && (
              <div className="form-group">
                <label>Replace Thumbnail</label>
                <input className="form-control" type="file" accept="image/*" onChange={(e) => thumbUpload(editing.id, e.target.files[0])} />
              </div>
            )}
            {editing.source_type && editing.source_type !== 'upload' && (
              <div className="form-group"><label>Video URL</label><input className="form-control" value={editing.external_video_url || ''} onChange={(e) => setEditing({ ...editing, external_video_url: e.target.value })} /></div>
            )}
            <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
              <button className="btn btn-primary" onClick={saveEdit} disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
              <button className="btn btn-outline" onClick={() => setEditing(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function UploadForm({ kind, cats, onDone, push }) {
  const [files, setFiles] = useState([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [isApproved, setIsApproved] = useState(true);
  const [busy, setBusy] = useState(false);
  const accept = kind === 'photo' ? 'image/*' : 'video/mp4,video/webm';

  const submit = async (e) => {
    e.preventDefault();
    if (!files.length) { push('Select files', 'error'); return; }
    setBusy(true);
    try {
      const fd = new FormData();
      files.forEach((f) => fd.append('files', f));
      fd.append('category_id', categoryId);
      fd.append('title', title);
      fd.append('description', description);
      fd.append('is_approved', isApproved ? '1' : '0');
      await api.post('/gallery', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      push('Uploaded'); setFiles([]); setTitle(''); setDescription(''); onDone();
    } catch (err) { push(err.response?.data?.message || 'Failed', 'error'); }
    finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit}>
      <div className="form-row">
        <div className="form-group"><label>Category</label><select className="form-control" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}><option value="">None</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div className="form-group"><label>Title</label><input className="form-control" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
      </div>
      <div className="form-group"><label>Description</label><textarea className="form-control" value={description} onChange={(e) => setDescription(e.target.value)} /></div>
      <div className="form-group"><label>Files ({kind === 'photo' ? 'images' : 'MP4/WebM videos'})</label><input className="form-control" type="file" multiple accept={accept} onChange={(e) => setFiles(Array.from(e.target.files))} /></div>
      {kind === 'video' && <p style={{ fontSize: 12, color: 'var(--gray)' }}>After uploading, use Edit to add a poster/thumbnail image.</p>}
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}><input type="checkbox" checked={isApproved} onChange={(e) => setIsApproved(e.target.checked)} /> Publish immediately</label>
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Uploading...' : 'Upload'}</button>
    </form>
  );
}

function ExternalForm({ platform, cats, onDone, push }) {
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [isApproved, setIsApproved] = useState(true);
  const [busy, setBusy] = useState(false);
  const ytId = url.match(/(?:youtu\.be\/|v=)([A-Za-z0-9_-]{6,})/)?.[1] || url.match(/shorts\/([A-Za-z0-9_-]{6,})/)?.[1];

  const submit = async (e) => {
    e.preventDefault();
    if (!url) { push('Enter a URL', 'error'); return; }
    setBusy(true);
    try {
      await api.post('/gallery/external', { platform, url, title, description, category_id: categoryId, is_approved: isApproved });
      push('Added'); setUrl(''); setTitle(''); setDescription(''); onDone();
    } catch (err) { push(err.response?.data?.message || 'Failed', 'error'); }
    finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit}>
      <div className="form-group"><label>{platform} URL</label><input className="form-control" value={url} onChange={(e) => setUrl(e.target.value)} placeholder={platform === 'youtube' ? 'https://youtube.com/watch?v=...' : 'https://tiktok.com/@user/video/...'} /></div>
      {platform === 'youtube' && ytId && (
        <div className="form-group">
          <label>Thumbnail Preview</label>
          <img src={`https://img.youtube.com/vi/${ytId}/hqdefault.jpg`} alt="preview" style={{ maxWidth: 240, borderRadius: 8 }} />
        </div>
      )}
      <div className="form-row">
        <div className="form-group"><label>Category</label><select className="form-control" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}><option value="">None</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div className="form-group"><label>Title</label><input className="form-control" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
      </div>
      <div className="form-group"><label>Description</label><textarea className="form-control" value={description} onChange={(e) => setDescription(e.target.value)} /></div>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}><input type="checkbox" checked={isApproved} onChange={(e) => setIsApproved(e.target.checked)} /> Publish immediately</label>
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Adding...' : `Add ${platform} Video`}</button>
    </form>
  );
}