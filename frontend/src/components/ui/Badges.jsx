import React from 'react';
import { AlertTriangle, Flame, Clock } from 'lucide-react';

const STATUS_STYLES = {
  submitted: 'bg-slate-100 text-slate-700 border-slate-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  assigned: 'bg-sky-50 text-sky-800 border-sky-200',
  in_progress: 'bg-teal-50 text-teal-800 border-teal-200',
  resolved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  closed: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  reopened: 'bg-orange-50 text-orange-800 border-orange-200',
  escalated: 'bg-red-50 text-red-800 border-red-200',
};

const STATUS_LABELS = {
  submitted: 'Submitted',
  pending: 'Pending',
  assigned: 'Assigned',
  in_progress: 'In Progress',
  resolved: 'Resolved',
  closed: 'Closed',
  reopened: 'Reopened',
  escalated: 'Escalated',
};

const PRIORITY_STYLES = {
  low: 'bg-slate-100 text-slate-700 border-slate-200',
  medium: 'bg-yellow-50 text-yellow-800 border-yellow-200',
  high: 'bg-orange-50 text-orange-800 border-orange-200',
  critical: 'bg-red-50 text-red-800 border-red-300',
};

export function StatusBadge({ status, label }) {
  const cls = STATUS_STYLES[status] || STATUS_STYLES.pending;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${cls}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {label || STATUS_LABELS[status] || status}
    </span>
  );
}

export function PriorityBadge({ priority, label }) {
  const cls = PRIORITY_STYLES[priority] || PRIORITY_STYLES.medium;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize whitespace-nowrap ${cls}`}
    >
      {priority === 'critical' && <Flame className="h-3 w-3" />}
      {label || priority}
    </span>
  );
}

export function HazardBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-red-300 bg-red-600 px-2.5 py-0.5 text-[11px] font-bold text-white whitespace-nowrap">
      <AlertTriangle className="h-3 w-3" />
      Safety Hazard
    </span>
  );
}

export function OverdueBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 whitespace-nowrap">
      <Clock className="h-3 w-3" />
      Overdue
    </span>
  );
}

export function RoleBadge({ role }) {
  const map = {
    admin: 'bg-navy-900 text-white',
    staff: 'bg-teal-700 text-white',
    student: 'bg-navy-100 text-navy-900',
  };
  const labels = {
    admin: 'Admin',
    staff: 'Maintenance Staff',
    student: 'Student',
  };
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ${map[role] || map.student}`}>
      {labels[role] || role}
    </span>
  );
}
