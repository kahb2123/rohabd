import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import Loading from '../../components/common/Loading';
import StatusBadge from '../../components/common/StatusBadge';

export default function DashboardOverview() {
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/dashboard').then((r) => setData(r.data.data)).catch(() => {}); }, []);
  if (!data) return <Loading />;
  const s = data.stats;
  const a = data.analytics;

  const kpis = [
    ['Total Bookings', s.total_bookings, 'var(--burgundy)'],
    ['Total Customers', s.total_customers, 'var(--gold)'],
    ['Total Staff', s.total_staff, 'var(--burgundy)'],
    ['Outstanding Payments', `${Number(s.outstanding_payments).toFixed(0)} ETB`, 'var(--danger)'],
  ];

  return (
    <div>
      <h2 className="serif" style={{ color: 'var(--burgundy)' }}>Dashboard Overview</h2>

      {/* KPI Row - only unique metrics */}
      <div className="stat-grid" style={{ marginTop: 18, gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
        {kpis.map(([l, v, c]) => (
          <div key={l} className="card stat-card" style={{ borderTop: `4px solid ${c}` }}>
            <div className="num" style={{ color: c }}>{v}</div>
            <div className="lbl">{l}</div>
          </div>
        ))}
      </div>

      {/* Upcoming Events & Inventory Alerts - stacked column */}
      <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>

        {/* Upcoming Events */}
        <div className="card" style={{ padding: 0, display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', background: 'var(--ivory)' }}>
            <h3 style={{ color: 'var(--burgundy)', margin: 0 }}>Upcoming Events</h3>
          </div>
          <div className="table-wrap" style={{ flex: 1, overflow: 'auto', padding: 12 }}>
            <table className="data-table">
              <thead><tr><th>Event</th><th>Customer</th><th>Date</th><th>Staff</th><th>Status</th></tr></thead>
              <tbody>
                {data.upcoming_events.length ? data.upcoming_events.slice(0, 8).map((e) => (
                  <tr key={e.id}>
                    <td>{e.event_name}</td><td>{e.customer}</td>
                    <td>{new Date(e.event_date).toLocaleDateString('en-GB', { timeZone: 'Africa/Addis_Ababa', day: 'numeric', month: 'short', year: 'numeric' })}</td>
                    <td>{e.assigned_staff || '-'}</td><td><StatusBadge status={e.booking_status} /></td>
                  </tr>
                )) : <tr><td colSpan="5" style={{ textAlign: 'center', color: 'var(--gray)' }}>No upcoming events</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        {/* Inventory Alerts + Quick Stats */}
        <div className="card" style={{ padding: 0, display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', background: 'var(--ivory)' }}>
            <h3 style={{ color: 'var(--burgundy)', margin: 0 }}>Inventory Alerts</h3>
          </div>
          <div style={{ padding: 20, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div>
              <h4 style={{ color: 'var(--burgundy)', marginBottom: 10 }}>Low Stock</h4>
              {data.inventory_alerts.low_stock.length ? data.inventory_alerts.low_stock.slice(0, 6).map((i) => (
                <p key={i.id} style={{ fontSize: 13, margin: '6px 0', padding: '8px', background: 'var(--ivory)', borderRadius: 8 }}>
                  {i.name} <span style={{ color: 'var(--gold)' }}>{i.available_quantity}</span> / {i.minimum_stock_level}
                </p>
              )) : <p style={{ color: 'var(--gray)' }}>None</p>}
            </div>
            <div>
              <h4 style={{ color: 'var(--danger)', marginBottom: 10 }}>Out of Stock</h4>
              {data.inventory_alerts.out_of_stock.length ? data.inventory_alerts.out_of_stock.slice(0, 6).map((i) => (
                <p key={i.id} style={{ fontSize: 13, margin: '6px 0', padding: '8px', background: '#fdecea', borderRadius: 8, color: 'var(--danger)' }}>
                  {i.name}
                </p>
              )) : <p style={{ color: 'var(--gray)' }}>None</p>}
            </div>
          </div>
          {/* Total Items only - avoids duplicate counts */}
          <div style={{ padding: '0 20px 20px', borderTop: '1px solid var(--border)' }}>
            <div style={{ textAlign: 'center', padding: '12px', background: 'var(--ivory)', borderRadius: 8, display: 'inline-block' }}>
              <div className="num" style={{ color: 'var(--burgundy)', fontSize: 20 }}>{s.inventory_items}</div>
              <div className="lbl" style={{ fontSize: 12 }}>Total Inventory Items</div>
            </div>
          </div>
        </div>

      </div>

      {/* Booking Pipeline & Event Status - side by side grid */}
      <div style={{ marginTop: 24, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))', gap: 20 }}>

        {/* Booking Pipeline */}
        <div className="card" style={{ padding: 0, display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', background: 'var(--ivory)' }}>
            <h3 style={{ color: 'var(--burgundy)', margin: 0 }}>Booking Pipeline</h3>
          </div>
          <div style={{ padding: 20, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
            <div style={{ textAlign: 'center', padding: '16px', background: 'var(--ivory)', borderRadius: 8, borderTop: '3px solid var(--gold)' }}>
              <div className="num" style={{ color: 'var(--burgundy)', fontSize: 28 }}>{s.pending_bookings}</div>
              <div className="lbl">Pending</div>
            </div>
            <div style={{ textAlign: 'center', padding: '16px', background: 'var(--ivory)', borderRadius: 8, borderTop: '3px solid var(--burgundy)' }}>
              <div className="num" style={{ color: 'var(--burgundy)', fontSize: 28 }}>{a?.confirmed_vs_pending?.confirmed || 0}</div>
              <div className="lbl">Confirmed</div>
            </div>
            <div style={{ textAlign: 'center', padding: '16px', background: 'var(--ivory)', borderRadius: 8, borderTop: '3px solid var(--success)' }}>
              <div className="num" style={{ color: 'var(--success)', fontSize: 28 }}>{a?.completed_vs_cancelled?.completed || 0}</div>
              <div className="lbl">Completed</div>
            </div>
            <div style={{ textAlign: 'center', padding: '16px', background: 'var(--ivory)', borderRadius: 8, borderTop: '3px solid var(--danger)' }}>
              <div className="num" style={{ color: 'var(--danger)', fontSize: 28 }}>{a?.completed_vs_cancelled?.cancelled || 0}</div>
              <div className="lbl">Cancelled</div>
            </div>
          </div>
          <div style={{ padding: '0 20px 20px', borderTop: '1px solid var(--border)' }}>
            <h4 style={{ color: 'var(--burgundy)', marginBottom: 12 }}>Bookings by Type</h4>
            {a?.bookings_by_type?.length ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
                {a.bookings_by_type.map((b) => (
                  <div key={b.type} style={{ padding: '10px', background: '#fff', border: '1px solid var(--border)', borderRadius: 8, display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 13 }}>{b.type}</span>
                    <strong style={{ color: 'var(--burgundy)' }}>{b.count}</strong>
                  </div>
                ))}
              </div>
            ) : <p style={{ color: 'var(--gray)' }}>No data</p>}
          </div>
        </div>

        {/* Event Status & Revenue */}
        <div className="card" style={{ padding: 0, display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', background: 'var(--ivory)' }}>
            <h3 style={{ color: 'var(--burgundy)', margin: 0 }}>Event Status & Revenue</h3>
          </div>
          <div style={{ padding: 20, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div>
              <h4 style={{ color: 'var(--burgundy)', marginBottom: 10 }}>Event Status</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px', background: 'var(--ivory)', borderRadius: 8 }}>
                  <span>In Progress</span>
                  <strong style={{ color: 'var(--gold)' }}>{s.events_in_progress}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px', background: 'var(--ivory)', borderRadius: 8 }}>
                  <span>Upcoming</span>
                  <strong>{s.upcoming_events}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px', background: 'var(--ivory)', borderRadius: 8 }}>
                  <span>Completed</span>
                  <strong style={{ color: 'var(--success)' }}>{a?.completed_vs_cancelled?.completed || 0}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px', background: 'var(--ivory)', borderRadius: 8 }}>
                  <span>Cancelled</span>
                  <strong style={{ color: 'var(--danger)' }}>{a?.completed_vs_cancelled?.cancelled || 0}</strong>
                </div>
              </div>
            </div>
            <div>
              <h4 style={{ color: 'var(--burgundy)', marginBottom: 10 }}>Revenue Snapshot</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px', background: 'var(--ivory)', borderRadius: 8 }}>
                  <span>Outstanding</span>
                  <strong style={{ color: 'var(--danger)' }}>{Number(s.outstanding_payments).toFixed(0)} ETB</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px', background: 'var(--ivory)', borderRadius: 8 }}>
                  <span>Total Bookings</span>
                  <strong>{s.total_bookings}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px', background: 'var(--ivory)', borderRadius: 8 }}>
                  <span>Confirmed Events</span>
                  <strong>{s.confirmed_events}</strong>
                </div>
              </div>
            </div>
          </div>
          {/* Monthly trend mini chart placeholder */}
          <div style={{ padding: '0 20px 20px', borderTop: '1px solid var(--border)' }}>
            <h4 style={{ color: 'var(--burgundy)', marginBottom: 10 }}>Bookings Trend (Last 6 Months)</h4>
            <div style={{ height: 60, background: 'var(--ivory)', borderRadius: 8, display: 'flex', alignItems: 'flex-end', padding: '0 12px', gap: 4 }}>
              {a?.bookings_by_month?.slice(0, 6).reverse().map((m, i) => (
                <div key={m.month} style={{ flex: 1, height: `${Math.max(20, (m.count / Math.max(...a.bookings_by_month.slice(0,6).map(x=>x.count), 1)) * 50)}px`, background: i === 5 ? 'var(--burgundy)' : 'var(--gold)', borderRadius: '3px 3px 0 0', transition: 'height .3s' }} title={`${m.month}: ${m.count}`} />
              ))}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}