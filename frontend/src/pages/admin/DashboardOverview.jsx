import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../../services/api';
import Loading from '../../components/common/Loading';
import StatusBadge from '../../components/common/StatusBadge';

const STATUS_COLORS = ['#4A151B', '#C8A96E'];

export default function DashboardOverview() {
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/dashboard').then((r) => setData(r.data.data)).catch(() => {}); }, []);
  if (!data) return <Loading />;
  const s = data.stats;
  const a = data.analytics;
  const monthlyBookings = (a?.bookings_by_month || [])
    .slice(0, 6)
    .reverse()
    .map((item) => ({ ...item, count: Number(item.count) || 0 }));
  const bookingsByType = (a?.bookings_by_type || [])
    .map((item) => ({ ...item, count: Number(item.count) || 0 }));
  const bookingStatuses = [
    { status: 'Confirmed', count: Number(a?.confirmed_vs_pending?.confirmed) || 0 },
    { status: 'Pending', count: Number(a?.confirmed_vs_pending?.pending) || 0 },
  ].filter((item) => item.count > 0);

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

      <div className="dashboard-chart-grid">
        <section className="card dashboard-chart-card dashboard-chart-trend">
          <h3>Bookings Trend</h3>
          {monthlyBookings.length ? (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={monthlyBookings} margin={{ top: 12, right: 16, bottom: 8, left: 0 }}>
                <CartesianGrid vertical={false} stroke="#EAE2D8" strokeDasharray="3 3" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#6b6b6b' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} width={32} tick={{ fontSize: 12, fill: '#6b6b6b' }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Line type="monotone" dataKey="count" name="Bookings" stroke="#4A151B" strokeWidth={3} dot={{ r: 4, fill: '#C8A96E' }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : <p className="dashboard-chart-empty">No monthly booking data yet.</p>}
        </section>

        <section className="card dashboard-chart-card">
          <h3>Bookings by Type</h3>
          {bookingsByType.length ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={bookingsByType} layout="vertical" margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
                <CartesianGrid horizontal={false} stroke="#EAE2D8" strokeDasharray="3 3" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#6b6b6b' }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="type" width={90} tick={{ fontSize: 12, fill: '#6b6b6b' }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="count" name="Bookings" fill="#C8A96E" radius={[0, 5, 5, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <p className="dashboard-chart-empty">No booking type data yet.</p>}
        </section>

        <section className="card dashboard-chart-card">
          <h3>Booking Status</h3>
          {bookingStatuses.length ? (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={bookingStatuses} dataKey="count" nameKey="status" cx="50%" cy="48%" outerRadius={88} label={({ status, count }) => `${status}: ${count}`}>
                  {bookingStatuses.map((item, index) => (
                    <Cell key={item.status} fill={STATUS_COLORS[index % STATUS_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend verticalAlign="bottom" height={28} />
              </PieChart>
            </ResponsiveContainer>
          ) : <p className="dashboard-chart-empty">No booking status data yet.</p>}
        </section>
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
          <div className="dashboard-alert-grid" style={{ padding: 20, display: 'grid', gap: 16 }}>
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
      <div className="dashboard-columns" style={{ marginTop: 24 }}>

        {/* Booking Pipeline */}
        <div className="card" style={{ padding: 0, display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', background: 'var(--ivory)' }}>
            <h3 style={{ color: 'var(--burgundy)', margin: 0 }}>Booking Pipeline</h3>
          </div>
          <div className="dashboard-pipeline-grid" style={{ padding: 20, display: 'grid', gap: 12 }}>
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
        </div>

        {/* Event Status & Revenue */}
        <div className="card" style={{ padding: 0, display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', background: 'var(--ivory)' }}>
            <h3 style={{ color: 'var(--burgundy)', margin: 0 }}>Event Status & Revenue</h3>
          </div>
          <div className="dashboard-status-grid" style={{ padding: 20, display: 'grid', gap: 16 }}>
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
        </div>

      </div>
    </div>
  );
}