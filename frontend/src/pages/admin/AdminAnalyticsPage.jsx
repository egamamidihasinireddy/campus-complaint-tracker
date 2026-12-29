import React, { useEffect, useState } from 'react';
import {
  Download,
  RefreshCw,
  Star,
  AlertTriangle,
  Repeat,
  Save,
} from 'lucide-react';
import {
  ResponsiveContainer,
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

export default function AdminAnalyticsPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingRuleId, setSavingRuleId] = useState(null);
  const [runningEsc, setRunningEsc] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [aRes, rRes] = await Promise.all([
        api.get('/analytics/'),
        api.get('/escalation-rules/'),
      ]);
      setData(aRes.data);
      setRules(rRes.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const updateRuleField = (id, field, value) => {
    setRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: value } : r))
    );
  };

  const saveRule = async (rule) => {
    setSavingRuleId(rule.id);
    try {
      await api.patch(`/escalation-rules/${rule.id}/`, {
        target_hours: Number(rule.target_hours),
        escalate_after_hours: Number(rule.escalate_after_hours),
        auto_escalate: rule.auto_escalate,
      });
      toast.success(`Updated SLA rule for ${rule.priority_display}.`);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSavingRuleId(null);
    }
  };

  const runEscalations = async () => {
    setRunningEsc(true);
    try {
      const res = await api.post('/escalation-rules/run/');
      toast.success(`Auto-escalation finished: ${res.data.escalated_count} complaint(s) escalated.`);
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setRunningEsc(false);
    }
  };

  const exportCsv = async () => {
    const res = await api.get('/complaints/export/csv/', { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', 'campus_analytics_complaints.csv');
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast.success('Report exported.');
  };

  if (loading) {
    return (
      <AppLayout title="Analytics & Reports">
        <PageLoader label="Aggregating database analytics..." />
      </AppLayout>
    );
  }

  const s = data?.summary || {};

  return (
    <AppLayout
      title="Analytics & Reports"
      subtitle="Live metrics calculated directly from database records, recurring issue hotspots, and SLA rules"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap justify-end gap-2.5">
          <button
            onClick={runEscalations}
            disabled={runningEsc}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${runningEsc ? 'animate-spin' : ''}`} /> Run SLA Escalation Check
          </button>
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-4 py-2 text-xs font-bold text-white hover:bg-navy-800"
          >
            <Download className="h-3.5 w-3.5" /> Export Full CSV Report
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase text-slate-500">Resolution Rate</p>
            <p className="mt-1 text-3xl font-extrabold text-emerald-600">{s.resolution_percentage}%</p>
            <p className="text-xs text-slate-500 mt-1">{s.resolved_complaints} of {s.total_complaints} resolved</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase text-slate-500">Reopened Rate</p>
            <p className="mt-1 text-3xl font-extrabold text-orange-600">{s.reopened_rate}%</p>
            <p className="text-xs text-slate-500 mt-1">{s.reopened_complaints} reopened tickets</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase text-slate-500">Avg Resolution Time</p>
            <p className="mt-1 text-3xl font-extrabold text-navy-900">{s.avg_resolution_hours}h</p>
            <p className="text-xs text-slate-500 mt-1">{s.safety_hazards} safety hazard alerts</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase text-slate-500">Avg Student Rating</p>
            <p className="mt-1 text-3xl font-extrabold text-amber-500 flex items-center gap-1">
              {s.avg_feedback_rating} <Star className="h-6 w-6 fill-amber-400 text-amber-400" />
            </p>
            <p className="text-xs text-slate-500 mt-1">Out of 5.0 stars</p>
          </div>
        </div>

        {/* Monthly Trends + Top Categories */}
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-base font-bold text-navy-900 mb-4">Monthly Complaint Trends</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data?.monthly_trends || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="total" name="Total" stroke="#0f2544" strokeWidth={3} />
                  <Line type="monotone" dataKey="resolved" name="Resolved" stroke="#10b981" strokeWidth={3} />
                  <Line type="monotone" dataKey="escalated" name="Escalated" stroke="#ef4444" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-base font-bold text-navy-900 mb-4">Most Common Complaint Categories</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.top_categories || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="category__name" tick={{ fontSize: 10 }} interval={0} angle={-20} textAnchor="end" height={60} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="total" name="Total" fill="#0f2544" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="resolved" name="Resolved" fill="#0d9488" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Top Locations & Recurring Infrastructure Issues */}
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-base font-bold text-navy-900 mb-4">Most Frequently Reported Locations</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2 text-left">Location</th>
                    <th className="px-3 py-2 text-right">Total</th>
                    <th className="px-3 py-2 text-right">Resolved</th>
                    <th className="px-3 py-2 text-right">Critical</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data?.top_locations || []).map((loc) => (
                    <tr key={loc.location__id}>
                      <td className="px-3 py-2.5 font-semibold text-navy-900">
                        {loc.location__name}{' '}
                        <span className="text-[11px] font-normal text-slate-400">({loc.location__location_code})</span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold">{loc.total}</td>
                      <td className="px-3 py-2.5 text-right text-emerald-700 font-semibold">{loc.resolved}</td>
                      <td className="px-3 py-2.5 text-right text-red-600 font-semibold">{loc.critical}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-base font-bold text-navy-900 mb-4 flex items-center gap-2">
              <Repeat className="h-4 w-4 text-orange-600" /> Recurring Infrastructure Hotspots
            </h3>
            <div className="space-y-2.5">
              {(data?.recurring_issues || []).length === 0 ? (
                <p className="text-sm text-slate-500">No recurring patterns detected yet.</p>
              ) : (
                data.recurring_issues.map((item, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between rounded-xl border border-orange-200 bg-orange-50/50 px-4 py-2.5 text-sm"
                  >
                    <div>
                      <p className="font-bold text-navy-900">{item.location__name}</p>
                      <p className="text-xs text-slate-600">Repeated Category: {item.category__name}</p>
                    </div>
                    <span className="rounded-full bg-orange-600 px-3 py-1 text-xs font-extrabold text-white">
                      {item.count}x
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Staff Workload & Performance Table */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-base font-bold text-navy-900 mb-4">Staff Workload & Resolution Performance</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-navy-900 text-white text-xs uppercase">
                <tr>
                  <th className="px-4 py-3 text-left">Staff Member</th>
                  <th className="px-4 py-3 text-left">Specialization</th>
                  <th className="px-4 py-3 text-right">Assigned</th>
                  <th className="px-4 py-3 text-right">Completed</th>
                  <th className="px-4 py-3 text-right">Active Load</th>
                  <th className="px-4 py-3 text-right">Rate</th>
                  <th className="px-4 py-3 text-right">Avg Time</th>
                  <th className="px-4 py-3 text-right">Rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.staff_metrics || []).map((st) => (
                  <tr key={st.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-navy-900">{st.name}</td>
                    <td className="px-4 py-3 text-slate-600 text-xs">{st.specialization || 'General'}</td>
                    <td className="px-4 py-3 text-right font-semibold">{st.assigned}</td>
                    <td className="px-4 py-3 text-right text-emerald-700 font-semibold">{st.completed}</td>
                    <td className="px-4 py-3 text-right text-amber-700 font-semibold">{st.active_workload}</td>
                    <td className="px-4 py-3 text-right font-bold">{st.resolution_rate}%</td>
                    <td className="px-4 py-3 text-right">{st.avg_resolution_hours}h</td>
                    <td className="px-4 py-3 text-right font-semibold text-amber-600">
                      {st.avg_rating ? `${st.avg_rating}/5` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Configurable Escalation Rules */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-base font-bold text-navy-900 mb-1 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-red-600" /> Configurable SLA & Escalation Rules
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Adjust target resolution time and automatic escalation thresholds per priority level.
          </p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {rules.map((r) => (
              <div key={r.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <p className="text-sm font-extrabold text-navy-900">{r.priority_display} Priority</p>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">Target SLA (hrs)</label>
                  <input
                    type="number"
                    min="1"
                    value={r.target_hours}
                    onChange={(e) => updateRuleField(r.id, 'target_hours', e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">Escalate After (hrs)</label>
                  <input
                    type="number"
                    min="1"
                    value={r.escalate_after_hours}
                    onChange={(e) => updateRuleField(r.id, 'escalate_after_hours', e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={r.auto_escalate}
                    onChange={(e) => updateRuleField(r.id, 'auto_escalate', e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Auto-escalate overdue
                </label>
                <button
                  disabled={savingRuleId === r.id}
                  onClick={() => saveRule(r)}
                  className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-navy-900 py-1.5 text-xs font-bold text-white hover:bg-navy-800 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" /> {savingRuleId === r.id ? 'Saving...' : 'Save Rule'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
