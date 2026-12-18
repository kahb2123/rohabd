import React from 'react';

const map = {
  Pending: 'pending', 'Under Review': 'pending', 'Quotation Sent': 'quotation',
  'Awaiting Customer Confirmation': 'awaiting', Confirmed: 'confirmed',
  'In Preparation': 'preparation', 'In Progress': 'preparation', Completed: 'completed',
  Cancelled: 'cancelled', Rejected: 'cancelled',
  Active: 'active', 'Fully Paid': 'fully-paid', 'Partially Paid': 'partially-paid',
  Unpaid: 'pending', Refunded: 'cancelled', Assigned: 'assigned',
  Available: 'active', 'In Use': 'progress', 'Under Maintenance': 'pending',
  Reserved: 'progress', Returned: 'completed', Delayed: 'cancelled', Blocked: 'cancelled',
  'Not Started': 'pending',
  Preparing: 'preparation', Prepared: 'preparation', Ready: 'active',
  Accepted: 'active',
  'Not Submitted': 'pending', Submitted: 'quotation', Approved: 'active',
};

export default function StatusBadge({ status, className }) {
  const cls = className || map[status] || 'pending';
  return <span className={`badge badge-${cls}`}>{status}</span>;
}