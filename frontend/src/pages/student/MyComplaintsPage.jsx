import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, FilePlus2, MapPin, ArrowRight, Star } from 'lucide-react';
import api from '../../api/client';
import AppLayout from '../../components/layout/AppLayout';
import { StatusBadge, PriorityBadge, HazardBadge } from '../../components/ui/Badges';
import { PageLoader, EmptyState } from '../../components/ui/Loader';
import { formatDateTime } from '../../components/ui/ProgressTimeline';

export default function MyComplaintsPage() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');

  const fetchComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;
      if (priorityFilter) params.priority = priorityFilter;
      const res = await api.get('/complaints/', { params });
      setComplaints(res.data.results || res.data || []);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, priorityFilter]);

  useEffect(() => {
    const t = setTimeout(fetchComplaints, 250);
    return () => clearTimeout(t);
  }, [fetchComplaints]);

  return (
    <AppLayout
      title="My Complaints"
      subtitle="View, filter, and track every complaint you have submitted"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, title, or location..."
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm outline-none focus:border-teal-600"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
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
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">All Priorities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
          <Link
            to="/report"
            className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800"
          >
            <FilePlus2 className="h-4 w-4" /> New Complaint
          </Link>
        </div>

        {loading ? (
          <PageLoader label="Loading your complaints..." />
        ) : complaints.length === 0 ? (
          <EmptyState
            title="No complaints match your filters"
            description="Submit a new complaint or clear your search filters."
            action={
              <Link
                to="/report"
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
              >
                Report Complaint
              </Link>
            }
          />
        ) : (
          <div className="grid gap-3.5">
            {complaints.map((c) => (
              <Link
                key={c.id}
                to={`/student/track?id=${c.complaint_id}`}
                className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-teal-400 hover:shadow transition flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-extrabold text-teal-700 bg-teal-50 px-2.5 py-0.5 rounded-md">
                      {c.complaint_id}
                    </span>
                    <StatusBadge status={c.status} />
                    <PriorityBadge priority={c.priority} />
                    {c.is_safety_hazard && <HazardBadge />}
                    {c.feedback_rating && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {c.feedback_rating}/5
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-navy-900 group-hover:text-teal-700 transition">
                    {c.title}
                  </h3>
                  <p className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" /> {c.location_name}
                    </span>
                    <span>•</span>
                    <span>{c.category_name}</span>
                    <span>•</span>
                    <span>{formatDateTime(c.created_at)}</span>
                    {c.assigned_staff_name && (
                      <>
                        <span>•</span>
                        <span className="font-medium text-navy-800">Staff: {c.assigned_staff_name}</span>
                      </>
                    )}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-800 group-hover:text-teal-700 shrink-0">
                  Track Status <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
