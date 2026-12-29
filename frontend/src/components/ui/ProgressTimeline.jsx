import React from 'react';
import {
  FileText,
  ShieldCheck,
  UserCheck,
  Wrench,
  CheckCircle2,
  Star,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';

const STEPS = [
  { key: 'submitted', label: 'Submitted', icon: FileText },
  { key: 'verified', label: 'Admin Review', icon: ShieldCheck },
  { key: 'assigned', label: 'Assigned', icon: UserCheck },
  { key: 'in_progress', label: 'Work Started', icon: Wrench },
  { key: 'resolved', label: 'Resolved', icon: CheckCircle2 },
  { key: 'feedback', label: 'Feedback', icon: Star },
];

function computeStageIndex(complaint) {
  const s = complaint?.status;
  if (complaint?.feedback || s === 'closed') return 6;
  if (s === 'resolved') return 5;
  if (s === 'in_progress') return 4;
  if (s === 'assigned') return 3;
  if (s === 'pending') return 2;
  if (s === 'submitted') return 1;
  if (s === 'escalated') return complaint?.assigned_staff ? 4 : 2;
  if (s === 'reopened') return complaint?.assigned_staff ? 3 : 2;
  return 1;
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ProgressTimeline({ complaint, showAudit = true }) {
  if (!complaint) return null;
  const activeCount = computeStageIndex(complaint);

  return (
    <div className="space-y-5">
      {/* Status alert for escalated / reopened */}
      {complaint.status === 'escalated' && (
        <div className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
          <span className="font-medium">This complaint has been escalated for urgent administrative attention.</span>
        </div>
      )}
      {complaint.status === 'reopened' && (
        <div className="flex items-center gap-2.5 rounded-xl border border-orange-200 bg-orange-50 px-4 py-2.5 text-sm text-orange-800">
          <RotateCcw className="h-4 w-4 shrink-0 text-orange-600" />
          <span className="font-medium">
            This complaint was reopened ({complaint.reopened_count}x) because the issue remained unresolved.
          </span>
        </div>
      )}

      {/* 6-Step Visual Progress Stepper */}
      <div className="overflow-x-auto pb-2">
        <div className="grid grid-cols-6 min-w-[540px] gap-2">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            const completed = idx + 1 <= activeCount;
            const current = idx + 1 === activeCount;
            return (
              <div key={step.key} className="relative flex flex-col items-center text-center">
                {idx > 0 && (
                  <div
                    className={`absolute top-5 -left-1/2 w-full h-0.5 ${
                      idx < activeCount ? 'bg-teal-500' : 'bg-slate-200'
                    }`}
                  />
                )}
                <div
                  className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 transition ${
                    completed
                      ? 'border-teal-600 bg-teal-600 text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-400'
                  } ${current ? 'ring-4 ring-teal-100' : ''}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <span
                  className={`mt-2 text-xs font-semibold ${
                    completed ? 'text-navy-900' : 'text-slate-400'
                  }`}
                >
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Audit History Trail */}
      {showAudit && complaint.history?.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            Activity & Audit Trail
          </h4>
          <ol className="relative border-l-2 border-slate-200 ml-2 space-y-4">
            {complaint.history.map((item) => (
              <li key={item.id} className="ml-4 relative">
                <span className="absolute -left-[23px] top-1 h-3 w-3 rounded-full border-2 border-white bg-teal-600 shadow-sm" />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-navy-900 capitalize">
                    {item.action_type.replace(/_/g, ' ')}
                    {item.to_status && (
                      <span className="ml-1.5 text-xs font-medium text-teal-700">
                        → {item.to_status.replace(/_/g, ' ')}
                      </span>
                    )}
                  </p>
                  <span className="text-xs text-slate-500">{formatDateTime(item.created_at)}</span>
                </div>
                {item.remarks && <p className="mt-0.5 text-sm text-slate-600">{item.remarks}</p>}
                <p className="mt-0.5 text-xs text-slate-400">
                  By {item.changed_by_name} ({item.changed_by_role})
                </p>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
