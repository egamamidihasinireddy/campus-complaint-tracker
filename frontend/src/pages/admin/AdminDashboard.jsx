import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardList,
  Clock,
  Wrench,
  CheckCircle2,
  Flame,
  AlertTriangle,
  Timer,
  TrendingUp,
  Filter,
  RotateCcw,
  Download,
  ArrowRight,
  Zap,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LineChart,
  Line,
} from 'recharts';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import AppLayout from '../../components/layout/AppLayout';
import { PageLoader } from '../../components/ui/Loader';
import { PriorityBadge, StatusBadge } from '../../components/ui/Badges';

const NAVY_TEAL_PALETTE = [
  '#0f2544',
  '#0d9488',
  '#0284c7',
  '#f59e0b',
  '#f97316',
  '#10b981',
  '#6366f1',
  '#ef4444',
  '#64748b',
  '#14b8a6',
];

const STATUS_COLORS = {
  submitted: '#64748b',
  pending: '#f59e0b',
  assigned: '#0284c7',
  in_progress: '#0d9488',
  resolved: '#10b981',
  closed: '#059669',
  reopened: '#f97316',
  escalated: '#ef4444',
};

const PRIORITY_COLORS = {
  low: '#94a3b8',
  medium: '#eab308',
  high: '#f97316',
  critical: '#ef4444',
};

export default function AdminDashboard() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [escalating, setEscalating] = useState(false);

  const [locations, setLocations] = useState([]);
  const [categories, setCategories] = useState([]);
  const [staffList, setStaffList] = useState([]);

  const [filters, setFilters] = useState({
    date_from: '',
    date_to: '',
    location: '',
    category: '',
    status: '',
    priority: '',
    assigned_staff: '',
  });

  useEffect(() => {
    Promise.all([
      api.get('/locations/'),
      api.get('/categories/'),
      api.get('/admin/staff-list/'),
    ])
      .then(([l, c, s]) => {
        setLocations(l.data || []);
        setCategories(c.data || []);
        setStaffList(s.data || []);
      })
      .catch(() => {});
  }, []);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      Object.entries(filters).forEach(([k, v]) => {
        if (v) params[k] = v;
      });
      const res = await api.get('/dashboard/admin/', { params });
      setData(res.data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load dashboard data.'));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const resetFilters = () =>
    setFilters({
      date_from: '',
      date_to: '',
      location: '',
      category: '',
      status: '',
      priority: '',
      assigned_staff: '',
    });

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const params = {};
      Object.entries(filters).forEach(([k, v]) => {
        if (v) params[k] = v;
      });
      const res = await api.get('/complaints/export/csv/', {
        params,
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'campus_complaints_report.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('CSV report downloaded.');
    } catch {
      toast.error('Failed to export CSV report.');
    } finally {
      setExporting(false);
    }
  };

  const runAutoEscalation = async () => {
    setEscalating(true);
    try {
      const res = await api.post('/escalation-rules/run/');
      toast.success(`Escalation check complete: ${res.data.escalated_count} complaint(s) escalated.`);
      fetchDashboard();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setEscalating(false);
    }
  };

  const k = data?.kpis || {};
  const ch = data?.charts || {};

  const kpiCards = [
    { label: 'Total Complaints', value: k.total_complaints ?? 0, icon: ClipboardList, accent: 'border-l-navy-900', iconCls: 'bg-navy-50 text-navy-900' },
    { label: 'Pending', value: k.pending_complaints ?? 0, icon: Clock, accent: 'border-l-amber-500', iconCls: 'bg-amber-50 text-amber-600' },
    { label: 'In Progress', value: k.in_progress_complaints ?? 0, icon: Wrench, accent: 'border-l-teal-500', iconCls: 'bg-teal-50 text-teal-600' },
    { label: 'Resolved', value: k.resolved_complaints ?? 0, icon: CheckCircle2, accent: 'border-l-emerald-500', iconCls: 'bg-emerald-50 text-emerald-600' },
    { label: 'Critical', value: k.critical_complaints ?? 0, icon: Flame, accent: 'border-l-red-500', iconCls: 'bg-red-50 text-red-600' },
    { label: 'Escalated', value: k.escalated_complaints ?? 0, icon: AlertTriangle, accent: 'border-l-red-700', iconCls: 'bg-red-100 text-red-700' },
    { label: 'Avg Resolution Time', value: `${k.avg_resolution_hours ?? 0}h`, icon: Timer, accent: 'border-l-sky-500', iconCls: 'bg-sky-50 text-sky-700' },
    { label: 'Resolution Rate', value: `${k.resolution_rate ?? 0}%`, icon: TrendingUp, accent: 'border-l-emerald-600', iconCls: 'bg-emerald-50 text-emerald-700' },
  ];

  return (
    <AppLayout
      title="Admin Command Dashboard"
      subtitle="Real-time campus maintenance analytics, SLA monitoring, and complaint overview"
    >
      <div className="space-y-6">
        {/* Global Filters Bar */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-navy-900">
              <Filter className="h-3.5 w-3.5 text-teal-600" />
              Global Filters (Updates All KPIs & Charts)
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={runAutoEscalation}
                disabled={escalating}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
              >
                <Zap className="h-3.5 w-3.5" /> {escalating ? 'Checking...' : 'Check SLA Escalations'}
              </button>
              <button
                onClick={handleExportCsv}
                disabled={exporting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-navy-800 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" /> {exporting ? 'Exporting...' : 'Export CSV'}
              </button>
              <button
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5">
            <input
              type="date"
              value={filters.date_from}
              onChange={(e) => setFilters({ ...filters, date_from: e.target.value })}
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
              title="Date from"
            />
            <input
              type="date"
              value={filters.date_to}
              onChange={(e) => setFilters({ ...filters, date_to: e.target.value })}
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
              title="Date to"
            />
            <select
              value={filters.location}
              onChange={(e) => setFilters({ ...filters, location: e.target.value })}
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
            >
              <option value="">All Locations</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
            <select
              value={filters.category}
              onChange={(e) => setFilters({ ...filters, category: e.target.value })}
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
            >
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="assigned">Assigned</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
              <option value="reopened">Reopened</option>
              <option value="escalated">Escalated</option>
            </select>
            <select
              value={filters.priority}
              onChange={(e) => setFilters({ ...filters, priority: e.target.value })}
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
            >
              <option value="">All Priorities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <select
              value={filters.assigned_staff}
              onChange={(e) => setFilters({ ...filters, assigned_staff: e.target.value })}
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
            >
              <option value="">All Staff</option>
              <option value="unassigned">Unassigned</option>
              {staffList.map((s) => (
                <option key={s.id} value={s.id}>{s.full_name}</option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <PageLoader label="Calculating live KPIs and charts..." />
        ) : (
          <>
            {/* Overdue Alert Banner */}
            {(k.overdue_complaints ?? 0) > 0 && (
              <div className="rounded-2xl border border-red-300 bg-red-50 p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2.5">
                    <AlertTriangle className="h-5 w-5 text-red-600 shrink-0" />
                    <h3 className="text-sm font-extrabold text-red-900">
                      {k.overdue_complaints} Overdue Complaint(s) Exceeding Target SLA Time
                    </h3>
                  </div>
                  <Link
                    to="/admin/complaints?overdue=1"
                    className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                  >
                    View All Overdue <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {(data?.overdue_list || []).slice(0, 3).map((item) => (
                    <Link
                      key={item.id}
                      to={`/admin/complaints?search=${item.complaint_id}`}
                      className="rounded-xl border border-red-200 bg-white px-3.5 py-2.5 hover:border-red-400 transition"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-red-700">{item.complaint_id}</span>
                        <PriorityBadge priority={item.priority} />
                      </div>
                      <p className="mt-1 text-xs font-semibold text-navy-900 truncate">{item.title}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 flex items-center justify-between">
                        <span>{item.location_name}</span>
                        <StatusBadge status={item.status} />
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* 8 KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {kpiCards.map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.label}
                    className={`rounded-2xl border border-slate-200 border-l-4 ${card.accent} bg-white p-4 sm:p-5 shadow-sm flex items-center justify-between`}
                  >
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {card.label}
                      </p>
                      <p className="mt-1 text-2xl sm:text-3xl font-extrabold text-navy-900">
                        {card.value}
                      </p>
                    </div>
                    <div className={`flex h-11 w-11 items-center justify-center rounded-xl shrink-0 ${card.iconCls}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Row 1: Trends Line Chart + Status Donut */}
            <div className="grid lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-base font-bold text-navy-900 mb-4">Complaint Trends (Submitted vs Resolved)</h3>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={ch.trends || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="total" name="Submitted" stroke="#0f2544" strokeWidth={3} dot={{ r: 4 }} />
                      <Line type="monotone" dataKey="resolved" name="Resolved" stroke="#0d9488" strokeWidth={3} dot={{ r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-base font-bold text-navy-900 mb-4">Status Distribution (Donut)</h3>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={ch.by_status || []}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="46%"
                        innerRadius={55}
                        outerRadius={88}
                        paddingAngle={3}
                      >
                        {(ch.by_status || []).map((entry, idx) => (
                          <Cell
                            key={entry.status}
                            fill={STATUS_COLORS[entry.status] || NAVY_TEAL_PALETTE[idx % NAVY_TEAL_PALETTE.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Row 2: Category Pie + Location Bar */}
            <div className="grid lg:grid-cols-2 gap-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-base font-bold text-navy-900 mb-4">Complaints by Category (Pie)</h3>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={ch.by_category || []}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="46%"
                        outerRadius={90}
                      >
                        {(ch.by_category || []).map((entry, idx) => (
                          <Cell key={entry.name} fill={NAVY_TEAL_PALETTE[idx % NAVY_TEAL_PALETTE.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-base font-bold text-navy-900 mb-4">Complaints by Location</h3>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={ch.by_location || []} layout="vertical" margin={{ left: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                      <YAxis type="category" dataKey="name" width={115} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" name="Complaints" fill="#0d9488" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Row 3: Priority Bar + Staff Performance + Resolution Time Analysis */}
            <div className="grid lg:grid-cols-3 gap-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-base font-bold text-navy-900 mb-4">Priority-wise Complaints</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={ch.by_priority || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="count" name="Complaints" radius={[6, 6, 0, 0]}>
                        {(ch.by_priority || []).map((entry) => (
                          <Cell key={entry.priority} fill={PRIORITY_COLORS[entry.priority] || '#0f2544'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-base font-bold text-navy-900 mb-4">Staff Performance</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={ch.staff_performance || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="name"
                        tickFormatter={(v) => v.split(' ')[0]}
                        tick={{ fontSize: 11 }}
                      />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="assigned" name="Assigned" fill="#0f2544" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="resolved" name="Resolved" fill="#10b981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-base font-bold text-navy-900 mb-4">Resolution Time vs Target (hrs)</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={ch.resolution_time || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="avg_hours" name="Actual Avg (h)" fill="#0d9488" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="target_hours" name="SLA Target (h)" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
