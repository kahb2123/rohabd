import React, { useEffect, useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  AreaChart,
  Area,
  XAxis as AreaXAxis,
  YAxis as AreaYAxis,
  CartesianGrid as AreaCartesianGrid,
} from 'recharts';
import api from '../../services/api';
import Loading from '../../components/common/Loading';

const TABS = [
  ['bookings', 'Bookings'], ['events', 'Events'], ['inventory', 'Inventory'],
  ['staff', 'Staff'], ['work-progress', 'Work Progress'], ['financial', 'Financial'],
];

// Slice colors for donut chart (burgundy, gold, bronze, taupe family)
const DONUT_COLORS = ['#4A151B', '#C8A96E', '#B07B3D', '#C9AC90', '#7A4A50', '#D4B89E'];

const BAR_COLOR = '#C8A96E';
const BAR_HIGHLIGHT = '#4A151B';

function downloadCSV(name, rows) {
  if (!rows || !rows.length) return;
  const keys = Object.keys(rows[0]);
  const csv = [keys.join(','), ...rows.map((r) => keys.map((k) => `"${(r[k] ?? '').toString().replace(/"/g, '""')}"`).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `${name}.csv`; a.click();
}

function fmtMonth(value) {
  if (!value) return '—';
  const d = new Date(String(value));
  if (!isNaN(d.getTime())) return d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
  return String(value);
}

function StatCard({ label, value, sub, icon }) {
  return (
    <div className="rp-card stat-card">
      <div className="stat-body">
        <p className="stat-tag">{label}</p>
        <div className="stat-value-wrap">
          <span className="stat-value">{value}</span>
          <span className="stat-badge">{icon}</span>
        </div>
        <p className="stat-sub">{sub}</p>
      </div>
    </div>
  );
}

// Custom tooltip styled with cream/burgundy theme
function CustomTooltip({ active, payload, label }) {
  if (active && payload && payload.length) {
    const datum = payload[0].payload;
    const value = datum.count ?? datum.value ?? datum.profitability ?? datum;
    return (
      <div className="rp-tooltip">
        <p className="rp-tooltip-label">{label}</p>
        <div className="rp-tooltip-value">{value}</div>
      </div>
    );
  }
  return null;
}

function EventTypeBarChart({ rows, total }) {
  const data = rows.slice().sort((a, b) => Number(b.count) - Number(a.count));
  const maxVal = Math.max(1, ...data.map((r) => Number(r.count) || 0));

  return (
    <div className="rp-card rp-chart-card">
      <h3>Bookings by Event Type</h3>
      <div className="rp-chart-wrapper">
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={data} margin={{ top: 20, right: 30, bottom: 20, left: 10 }}>
            <defs>
              <linearGradient id="barGold" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#D4B89E" />
                <stop offset="100%" stopColor="#C8A96E" />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="#EAE2D8" strokeDasharray="2 2" />
            <XAxis dataKey="event_type" tick={{ fontSize: 12, fill: '#6b6b6b' }} axisLine={false} tickMargin={10} />
            <YAxis hide domain={[0, maxVal * 1.1]} />
            <Tooltip content={<CustomTooltip />}/>
            <Bar dataKey="count" radius={[6, 6, 0, 0]} fill="#C8A96E" animationDuration={800} isAnimationActive={true}>
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={index === 0 ? BAR_HIGHLIGHT : 'url(#barGold)'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function StatusDonutChart({ rows, total }) {
  const pieData = rows.filter((r) => Number(r.count) > 0).map((r, i) => ({
    ...r,
    color: DONUT_COLORS[i % DONUT_COLORS.length],
  }));
  const sum = pieData.reduce((acc, r) => acc + Number(r.count), 0);

  return (
    <div className="rp-card rp-chart-card donut-card">
      <h3>Bookings by Status</h3>
      <div className="rp-chart-wrapper">
        <div style={{ display: 'flex', gap: 24, alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap' }}>
          <ResponsiveContainer width={260} height={260}>
            <PieChart>
              <Pie
                data={pieData}
                dataKey="count"
                cx="50%"
                cy="50%"
                innerRadius={70}
                outerRadius={110}
                fill="#888"
                label={({ name, value, percent }) => {
                  if (percent < 0.08) return null;
                  return `${value}`;
                }}
                labelLine={false}
                animationDuration={1000}
              >
                {pieData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <div className="donut-center">
            <p className="donut-total">{sum}</p>
            <p className="donut-sub">total bookings</p>
          </div>
          <ul className="donut-legend">
            {pieData.map((r) => (
              <li key={r.status}>
                <span className="donut-dot" style={{ background: r.color }} />
                <span>{r.status}</span>
                <span style={{ marginLeft: 'auto', color: '#6b6b6b', fontWeight: 600 }}>{r.count}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function MonthlyTrendChart({ rows }) {
  const sorted = [...rows].sort((a, b) => new Date(String(a.month)) - new Date(String(b.month)));

  return (
    <div className="rp-card rp-chart-card trend-card">
      <h3>Bookings by Month</h3>
      <div className="rp-chart-wrapper">
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={sorted} margin={{ top: 10, right: 20, bottom: 20, left: 10 }}>
            <defs>
              <linearGradient id="areaGold" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#C8A96E" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#C8A96E" stopOpacity="0.0" />
              </linearGradient>
            </defs>
            <AreaCartesianGrid vertical={false} stroke="#EAE2D8" strokeDasharray="2 2" />
            <AreaXAxis dataKey="month" tick={{ fontSize: 11, fill: '#6b6b6b', formatter: fmtMonth }} axisLine={false} tickMargin={10} />
            <AreaYAxis hide domain={[0, 1]} />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey="count"
              stroke="#4A151B"
              strokeWidth={3}
              fillOpacity={1}
              fill="url(#areaGold)"
              animationDuration={1200}
              isAnimationActive={true}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function SimpleTable({ title, columns, rows, empty = 'No data' }) {
  if (!rows || !rows.length) return <p className="no-data">{empty}</p>;
  return (
    <div className="rp-card months-table-wrap" style={{ paddingTop: 18 }}>
      <h3>{title}</h3>
      <table className="rp-table">
        <thead><tr>{columns.map((c) => <th key={c.key || c.label}>{c.label}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>{columns.map((c) => <td key={c.key || c.label}>{c.render ? c.render(r) : (r[c.key ?? c.label] ?? '-')}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Reports() {
  const [tab, setTab] = useState('bookings');
  const [data, setData] = useState(null);
  const [dataTab, setDataTab] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api.get(`/reports/${tab}`).then((r) => { setData(r.data.data); setDataTab(tab); }).catch(() => { setData(null); setDataTab(tab); }).finally(() => setLoading(false));
  }, [tab]);

  const totalBookings = useMemo(() => {
    if (!data) return 0;
    return Number(data.total || data.by_status?.reduce((a, s) => a + Number(s.count || 0), 0) || 0);
  }, [data]);

  const exportRows = () => {
    if (!data) return;
    if (tab === 'bookings') return downloadCSV('bookings', data.by_type);
    if (tab === 'events') return downloadCSV('events', data.by_status);
    if (tab === 'inventory') return downloadCSV('inventory', data.current);
    if (tab === 'staff') return downloadCSV('staff', data.assignments);
    if (tab === 'work-progress') return downloadCSV('work-progress', data.by_event);
    if (tab === 'financial') return downloadCSV('financial', data.profitability);
  };

  if (loading || dataTab !== tab) return <Loading />;

  return (
    <div className="reports-page">
      <header className="reports-header">
        <h1 className="reports-title">Reports &amp; Analytics</h1>
        <button className="reports-export" onClick={exportRows} title="Export CSV">Export CSV</button>
      </header>

      <div className="reports-tabs">
        {TABS.map(([k, l]) => (
          <button key={k} className={`reports-tab ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      {tab === 'bookings' && data && (
        <>
          <div className="reports-grid">
            <StatCard label="Total Bookings" value={totalBookings} sub="All time" icon="📅" />
            <StatCard label="Pending" value={data.by_status.find((s) => s.status === 'Pending')?.count || 0} sub="Requires action" icon="⏳" />
            <StatCard label="Confirmed" value={data.by_status.find((s) => s.status === 'Confirmed')?.count || 0} sub="of total" icon="✓" />
            <StatCard label="Cancelled" value={data.by_status.find((s) => s.status === 'Cancelled')?.count || 0} sub="Needs review" icon="✕" />
          </div>

          <div className="middle-row">
            <EventTypeBarChart rows={data.by_type || []} total={totalBookings} />
            <StatusDonutChart rows={data.by_status || []} total={totalBookings} />
          </div>

          <MonthlyTrendChart rows={data.by_month || []} />
        </>
      )}

      {tab === 'events' && data && (
        <>
          <div className="reports-grid" style={{ marginBottom: 24 }}>
            <StatCard label="Upcoming" value={data.upcoming ?? 0} sub="Future dates" icon="🗓" />
            <StatCard label="Completed" value={data.completed ?? 0} sub="Finished events" icon="✓" />
          </div>
          <div style={{ marginBottom: 24 }}>
            <SimpleTable title="Events by Status" columns={[{ label: 'Status', key: 'status' }, { label: 'Count', key: 'count' }]} rows={data.by_status || []} />
          </div>
        </>
      )}

      {tab === 'inventory' && data && (
        <>
          <SimpleTable title="Stock Movements" columns={[{ label: 'Movement Type', key: 'movement_type' }, { label: 'Count', key: 'count' }]} rows={data.movements || []} />
          <div style={{ marginTop: 24 }}>
            <SimpleTable title={`Low Stock (${(data.low_stock || []).length})`} columns={[{ label: 'Item', key: 'name' }, { label: 'Available', key: 'available_quantity' }, { label: 'Min Level', key: 'minimum_stock_level' }]} rows={data.low_stock || []} empty="All items above minimum level" />
          </div>
          <div style={{ marginTop: 24 }}>
            <SimpleTable title="Current Inventory" columns={[
              { label: 'Item', key: 'name' }, { label: 'Total', key: 'total_quantity' },
              { label: 'Available', key: 'available_quantity' }, { label: 'Reserved', key: 'reserved_quantity' },
              { label: 'Damaged', key: 'damaged_quantity' }, { label: 'Maintenance', key: 'maintenance_quantity' },
            ]} rows={data.current || []} />
          </div>
        </>
      )}

      {tab === 'staff' && data && (
        <>
          <SimpleTable title="Staff Assignments" columns={[{ label: 'Staff', key: 'full_name' }, { label: 'Assignments', key: 'assignment_count' }]} rows={data.assignments || []} />
          <div style={{ marginTop: 24 }}>
            <SimpleTable title="Tasks by Status" columns={[{ label: 'Status', key: 'status' }, { label: 'Count', key: 'count' }]} rows={data.tasks || []} />
          </div>
        </>
      )}

      {tab === 'work-progress' && data && (
        <>
          <div className="reports-grid" style={{ marginBottom: 24 }}>
            <StatCard label="Active Media" value={data.active_media ?? 0} sub="Not expired" icon="🖼" />
          </div>
          <SimpleTable title="Progress Updates by Event" columns={[{ label: 'Event', key: 'event_name' }, { label: 'Updates', key: 'update_count' }]} rows={data.by_event || []} />
        </>
      )}

      {tab === 'financial' && data && (
        <>
          <div className="reports-grid" style={{ marginBottom: 24 }}>
            <StatCard label="Payments Received" value={`${Number(data.total_payments || 0).toFixed(0)} ETB`} sub="Collected" icon="💳" />
            <StatCard label="Total Expenses" value={`${Number(data.total_expenses || 0).toFixed(0)} ETB`} sub="Spent" icon="🧾" />
            <StatCard label="Total Quoted" value={`${Number(data.total_quoted || 0).toFixed(0)} ETB`} sub="Quoted" icon="📄" />
            <StatCard label="Outstanding" value={`${Number(data.outstanding || 0).toFixed(0)} ETB`} sub="Unpaid" icon="⏳" />
          </div>
          <SimpleTable title="Event Profitability (Revenue − Cost)" columns={[
            { label: 'Event', key: 'event_name' },
            { label: 'Revenue (ETB)', key: 'revenue', render: (r) => Number(r.revenue || 0).toFixed(0) },
            { label: 'Cost (ETB)', key: 'cost', render: (r) => Number(r.cost || 0).toFixed(0) },
            { label: 'Profit (ETB)', key: 'profit', render: (r) => <span style={{ color: Number(r.profit || 0) >= 0 ? '#1b5e20' : '#b23b3b', fontWeight: 600 }}>{Number(r.profit || 0).toFixed(0)}</span> },
          ]} rows={data.profitability || []} empty="No events yet" />
        </>
      )}
    </div>
  );
}
