import React, { useEffect, useState, useCallback } from 'react';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import Loading from '../../components/common/Loading';

export default function Vehicles() {
  const [rows, setRows] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [events, setEvents] = useState([]);
  const [form, setForm] = useState({ event_id: '', vehicle_id: '', driver_name: '', departure_time: '', return_time: '' });
  const [loading, setLoading] = useState(true);
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [a, b, c] = await Promise.all([api.get('/vehicles'), api.get('/vehicles/assignments'), api.get('/events')]);
      setRows(a.data.data); setAssignments(b.data.data); setEvents(c.data.data);
    } catch { push('Failed', 'error'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { load(); }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    try { await api.post('/vehicles/assignments', form); push('Vehicle assigned'); setForm({ event_id: '', vehicle_id: '', driver_name: '', departure_time: '', return_time: '' }); load(); }
    catch (err) { push(err.response?.data?.message || 'Failed (possible conflict)', 'error'); }
  };

  if (loading && !rows.length) return <Loading />;
  return (
    <div>
      <h2 className="serif" style={{ color: 'var(--burgundy)' }}>Vehicle &amp; Transportation</h2>
      <div className="card table-wrap" style={{ marginTop: 16 }}>
        <table className="data-table">
          <thead><tr><th>Code</th><th>Name</th><th>Plate</th><th>Type</th><th>Driver</th><th>Status</th></tr></thead>
          <tbody>
            {rows.map((v) => <tr key={v.id}><td>{v.vehicle_code}</td><td>{v.name}</td><td>{v.plate_number}</td><td>{v.vehicle_type}</td><td>{v.driver_name}</td><td>{v.status}</td></tr>)}
            {!rows.length && <tr><td colSpan="6" style={{ textAlign: 'center' }}>No vehicles registered (system works without vehicles)</td></tr>}
          </tbody>
        </table>
      </div>

      <form className="card" style={{ padding: 20, marginTop: 20 }} onSubmit={submit}>
        <h3 style={{ color: 'var(--burgundy)' }}>Assign Vehicle to Event</h3>
        <div className="form-row">
          <div className="form-group"><label>Event</label><select className="form-control" value={form.event_id} onChange={(e) => setForm({ ...form, event_id: e.target.value })} required><option value="">Select</option>{events.map((e) => <option key={e.id} value={e.id}>{e.event_name}</option>)}</select></div>
          <div className="form-group"><label>Vehicle</label><select className="form-control" value={form.vehicle_id} onChange={(e) => setForm({ ...form, vehicle_id: e.target.value })} required><option value="">Select</option>{rows.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></div>
        </div>
        <div className="form-row">
          <div className="form-group"><label>Departure</label><input className="form-control" type="datetime-local" value={form.departure_time} onChange={(e) => setForm({ ...form, departure_time: e.target.value })} /></div>
          <div className="form-group"><label>Return</label><input className="form-control" type="datetime-local" value={form.return_time} onChange={(e) => setForm({ ...form, return_time: e.target.value })} /></div>
        </div>
        <button className="btn btn-primary">Assign</button>
      </form>

      <div className="card table-wrap" style={{ marginTop: 20 }}>
        <table className="data-table">
          <thead><tr><th>Event</th><th>Vehicle</th><th>Departure</th><th>Return</th><th>Status</th></tr></thead>
          <tbody>
            {assignments.map((a) => <tr key={a.id}><td>{a.event_name}</td><td>{a.vehicle_name}</td><td>{a.departure_time}</td><td>{a.return_time}</td><td>{a.status}</td></tr>)}
          </tbody>
        </table>
      </div>
    </div>
  );
}