import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardList,
  Clock,
  Wrench,
  CheckCircle2,
  MapPin,
  ArrowRight,
} from 'lucide-react';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import AppLayout from '../../components/layout/AppLayout';
import { StatusBadge, PriorityBadge, HazardBadge, OverdueBadge } from '../../components/ui/Badges';
import { PageLoader, EmptyState } from '../../components/ui/Loader';
import { formatDateTime } from '../../components/ui/ProgressTimeline';

export default function StaffDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/dashboard/staff/')
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <AppLayout title="Maintenance Staff Dashboard">
        <PageLoader label="Loading your assigned tasks..." />
      </AppLayout>
    );
  }

  const stats = data?.stats || { assigned: 0, pending: 0, in_progress: 0, completed: 0 };
  const cards = [
    { label: 'Assigned Tasks', value: stats.assigned, icon: ClipboardList, cls: 'bg-navy-50 text-navy-900 border-navy-200' },
    { label: 'Pending Tasks', value: stats.pending, icon: Clock, cls: 'bg-amber-50 text-amber-700 border-amber-200' },
    { label: 'In-Progress Tasks', value: stats.in_progress, icon: Wrench, cls: 'bg-teal-50 text-teal-700 border-teal-200' },
    { label: 'Completed Tasks', value: stats.completed, icon: CheckCircle2, cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  ];

  return (
    <AppLayout
      title={`Welcome, ${user?.full_name}`}
      subtitle={`${user?.specialization || 'Maintenance'} • ${user?.department || ''}`}
    >
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{c.label}</p>
                  <p className="mt-1.5 text-3xl font-extrabold text-navy-900">{c.value}</p>
                </div>
                <div className={`flex h-12 w-12 items-center justify-center rounded-xl border ${c.cls}`}>
                  <Icon className="h-6 w-6" />
                </div>
              </div>
            );
          })}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h3 className="text-base font-bold text-navy-900">Recent Assigned Complaints</h3>
            <Link
              to="/staff/tasks"
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
            >
              Manage all tasks <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {data?.recent_tasks?.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {data.recent_tasks.map((t) => (
                <Link
                  key={t.id}
                  to={`/staff/tasks?search=${t.complaint_id}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-4 hover:bg-slate-50 transition"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-extrabold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-md">
                        {t.complaint_id}
                      </span>
                      <StatusBadge status={t.status} />
                      <PriorityBadge priority={t.priority} />
                      {t.is_safety_hazard && <HazardBadge />}
                      {t.is_overdue && <OverdueBadge />}
                    </div>
                    <p className="mt-1.5 text-sm font-bold text-navy-900">{t.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                      <MapPin className="h-3 w-3" /> {t.location_name} • {t.category_name} •{' '}
                      {formatDateTime(t.created_at)}
                    </p>
                  </div>
                  <ArrowRight className="hidden sm:block h-4 w-4 text-slate-400" />
                </Link>
              ))}
            </div>
          ) : (
            <div className="p-6">
              <EmptyState
                title="No tasks assigned yet"
                description="Complaints assigned to you by the administrator will appear here."
              />
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
