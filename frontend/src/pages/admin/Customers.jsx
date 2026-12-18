import React, { useEffect, useState, useCallback } from 'react';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import Loading from '../../components/common/Loading';
import Modal from '../../components/common/Modal';

export default function Customers() {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await api.get('/customers', { params: { search, limit: 100 } }); setRows(r.data.data); }
    catch { push('Failed', 'error'); }
    finally { setLoading(false); }
  }, [search, push]);
  useEffect(() => { load(); }, [load]);

  const open = async (id) => { const r = await api.get(`/customers/${id}`); setDetail(r.data.data); };

  if (loading && !rows.length) return <Loading />;
  return (
    <div>
      <h2 className="serif" style={{ color: 'var(--burgundy)' }}>Customers</h2>
      <div className="toolbar" style={{ marginTop: 12 }}>
        <input className="form-control search" placeholder="Search name, phone, email..." value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <div className="card table-wrap">
        <table className="data-table">
          <thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Bookings</th><th></th></tr></thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id}><td>{c.full_name}</td><td>{c.phone}</td><td>{c.email}</td><td>{c.booking_count}</td><td><button className="btn btn-outline btn-sm" onClick={() => open(c.id)}>View</button></td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.full_name} wide>
        {detail && (
          <div>
            <p><strong>Phone:</strong> {detail.phone}</p>
            {detail.email && <p><strong>Email:</strong> {detail.email}</p>}
            {detail.address && <p><strong>Address:</strong> {detail.address}</p>}
            <h4 style={{ marginTop: 14 }}>Booking History</h4>
            {detail.bookings.map((b) => <p key={b.id} style={{ fontSize: 14 }}>{b.reference} — {b.event_type} ({b.status})</p>)}
            <h4 style={{ marginTop: 14 }}>Payments</h4>
            {detail.payments.length ? detail.payments.map((p) => <p key={p.id} style={{ fontSize: 14 }}>{p.amount} ETB — {p.payment_method}</p>) : <p style={{ color: 'var(--gray)' }}>No payments</p>}
          </div>
        )}
      </Modal>
    </div>
  );
}