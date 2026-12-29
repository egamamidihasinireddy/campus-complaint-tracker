import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardList,
  Clock,
  Wrench,
  CheckCircle2,
  FilePlus2,
  SearchCheck,
  Bell,
  ArrowRight,
  MapPin,
} from 'lucide-react';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import AppLayout from '../../components/layout/AppLayout';
import { StatusBadge, PriorityBadge } from '../../components/ui/Badges';
import { PageLoader, EmptyState } from '../../components/ui/Loader';
import { formatDateTime } from '../../components/ui/ProgressTimeline';

export default function StudentDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/dashboard/student/')
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <AppLayout title="Student Dashboard" subtitle={`Welcome, ${user?.full_name}`}>
        <PageLoader label="Loading your dashboard..." />
      </AppLayout>
    );
  }

  const stats = data?.stats || { total: 0, pending: 0, in_progress: 0, resolved: 0 };
  const kpis = [
    { label: 'Total Submitted', value: stats.total, icon: ClipboardList, color: 'bg-navy-50 text-navy-800 border-navy-100' },
    { label: 'Pending', value: stats.pending, icon: Clock, color: 'bg-amber-50 text-amber-700 border-amber-200' },
    { label: 'In Progress', value: stats.in_progress, icon: Wrench, color: 'bg-teal-50 text-teal-700 border-teal-200' },
    { label: 'Resolved', value: stats.resolved, icon: CheckCircle2, color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  ];

  return (
    <AppLayout
      title={`Welcome back, ${user?.full_name?.split(' ')[0]}`}
      subtitle={`${user?.roll_number || ''} • ${user?.department || ''} • ${user?.year || ''}`}
    >
      <div className="space-y-6">
        {/* Quick Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-navy-900 to-navy-800 p-6 text-white shadow-sm">
          <div>
            <h2 className="text-lg sm:text-xl font-bold">Spotted an issue on campus?</h2>
            <p className="mt-1 text-sm text-slate-300">
              Report maintenance, sanitation, IT, or safety problems and track every step live.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/report"
              className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-4 py-2.5 text-sm font-bold text-navy-950 hover:bg-teal-400 transition"
            >
              <FilePlus2 className="h-4 w-4" /> Report Complaint
            </Link>
            <Link
              to="/student/track"
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20 transition"
            >
              <SearchCheck className="h-4 w-4" /> Track by ID
            </Link>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {kpis.map((k) => {
            const Icon = k.icon;
            return (
              <div
                key={k.label}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex items-center justify-between"
              >
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{k.label}</p>
                  <p className="mt-1.5 text-3xl font-extrabold text-navy-900">{k.value}</p>
                </div>
                <div className={`flex h-12 w-12 items-center justify-center rounded-xl border ${k.color}`}>
                  <Icon className="h-6 w-6" />
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Recent Complaints */}
          <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 className="text-base font-bold text-navy-900">Recent Complaints</h3>
              <Link
                to="/student/complaints"
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
              >
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {data?.recent_complaints?.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {data.recent_complaints.map((c) => (
                  <Link
                    key={c.id}
                    to={`/student/track?id=${c.complaint_id}`}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-4 hover:bg-slate-50 transition"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-md">
                          {c.complaint_id}
                        </span>
                        <PriorityBadge priority={c.priority} />
                        <StatusBadge status={c.status} />
                      </div>
                      <p className="mt-1.5 text-sm font-semibold text-navy-900 truncate">{c.title}</p>
                      <p className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                        <MapPin className="h-3 w-3" /> {c.location_name} • {c.category_name} •{' '}
                        {formatDateTime(c.created_at)}
                      </p>
                    </div>
                    <ArrowRight className="hidden sm:block h-4 w-4 text-slate-400 shrink-0" />
                  </Link>
                ))}
              </div>
            ) : (
              <div className="p-6">
                <EmptyState
                  title="No complaints submitted yet"
                  description="Report a campus issue or scan a location QR code to get started."
                />
              </div>
            )}
          </div>

          {/* Notifications Preview */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 className="flex items-center gap-2 text-base font-bold text-navy-900">
                <Bell className="h-4 w-4 text-teal-600" />
                Notifications
              </h3>
              <Link
                to="/student/notifications"
                className="text-xs font-semibold text-teal-700 hover:text-teal-800"
              >
                See all
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {data?.notifications?.length > 0 ? (
                data.notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`px-5 py-3.5 ${n.is_read ? 'bg-white' : 'bg-teal-50/40'}`}
                  >
                    <p className="text-xs font-bold text-navy-900">{n.title}</p>
                    <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">{n.message}</p>
                    <p className="mt-1 text-[10px] text-slate-400">{formatDateTime(n.created_at)}</p>
                  </div>
                ))
              ) : (
                <p className="py-10 text-center text-sm text-slate-500">All caught up!</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
