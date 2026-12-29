import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  Download,
  Eye,
  UserPlus,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import AppLayout from '../../components/layout/AppLayout';
import { StatusBadge, PriorityBadge, HazardBadge, OverdueBadge } from '../../components/ui/Badges';
import { PageLoader, EmptyState } from '../../components/ui/Loader';
import { Modal } from '../../components/ui/Modal';
import ProgressTimeline, { formatDateTime } from '../../components/ui/ProgressTimeline';

export default function AdminComplaintsPage() {
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const [complaints, setComplaints] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [locations, setLocations] = useState([]);
  const [categories, setCategories] = useState([]);
  const [staffList, setStaffList] = useState([]);

  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '',
    location: '',
    category: '',
    status: '',
    priority: '',
    assigned_staff: '',
    overdue: searchParams.get('overdue') || '',
  });

  // Detail & action state
  const [selected, setSelected] = useState(null);
  const [assignStaffId, setAssignStaffId] = useState('');
  const [assignNotes, setAssignNotes] = useState('');
  const [newPriority, setNewPriority] = useState('medium');
  const [priorityReason, setPriorityReason] = useState('');
  const [newStatus, setNewStatus] = useState('pending');
  const [statusRemarks, setStatusRemarks] = useState('');
  const [acting, setActing] = useState(false);

  useEffect(() => {
    Promise.all([
      api.get('/locations/'),
      api.get('/categories/'),
      api.get('/admin/staff-list/'),
    ]).then(([l, c, s]) => {
      setLocations(l.data || []);
      setCategories(c.data || []);
      setStaffList(s.data || []);
    });
  }, []);

  const fetchComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page };
      Object.entries(filters).forEach(([k, v]) => {
        if (v) params[k] = v;
      });
      const res = await api.get('/complaints/', { params });
      setComplaints(res.data.results || []);
      setTotalCount(res.data.count ?? (res.data.results || []).length);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    const t = setTimeout(fetchComplaints, 250);
    return () => clearTimeout(t);
  }, [fetchComplaints]);

  const openDetail = async (item) => {
    try {
      const res = await api.get(`/complaints/${item.id}/`);
      setSelected(res.data);
      setAssignStaffId(res.data.assigned_staff ? String(res.data.assigned_staff) : '');
      setAssignNotes('');
      setNewPriority(res.data.priority);
      setPriorityReason(res.data.priority_override_reason || '');
      setNewStatus(res.data.status);
      setStatusRemarks('');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleAssign = async () => {
    if (!assignStaffId) {
      toast.warning('Please select a staff member.');
      return;
    }
    setActing(true);
    try {
      const res = await api.post(`/complaints/${selected.id}/assign/`, {
        staff_id: Number(assignStaffId),
        notes: assignNotes,
      });
      setSelected(res.data);
      toast.success('Staff assigned and notified.');
      fetchComplaints();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setActing(false);
    }
  };

  const handlePriorityChange = async () => {
    setActing(true);
    try {
      const res = await api.post(`/complaints/${selected.id}/priority/`, {
        priority: newPriority,
        reason: priorityReason,
      });
      setSelected(res.data);
      toast.success(`Priority updated to ${newPriority.toUpperCase()}.`);
      fetchComplaints();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setActing(false);
    }
  };

  const handleStatusChange = async (overrideStatus = null, overrideRemarks = null) => {
    const targetStatus = overrideStatus || newStatus;
    setActing(true);
    try {
      const res = await api.post(`/complaints/${selected.id}/status/`, {
        status: targetStatus,
        remarks: overrideRemarks ?? statusRemarks,
      });
      setSelected(res.data);
      setStatusRemarks('');
      toast.success(`Status updated to ${res.data.status_display}.`);
      fetchComplaints();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setActing(false);
    }
  };

  const handleEscalate = async () => {
    setActing(true);
    try {
      const res = await api.post(`/complaints/${selected.id}/escalate/`, {
        reason: statusRemarks || 'Escalated by administrator for urgent action.',
      });
      setSelected(res.data);
      toast.success('Complaint escalated and stakeholders notified.');
      fetchComplaints();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setActing(false);
    }
  };

  const exportCsv = async () => {
    try {
      const params = {};
      Object.entries(filters).forEach(([k, v]) => {
        if (v) params[k] = v;
      });
      const res = await api.get('/complaints/export/csv/', { params, responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.setAttribute('download', 'filtered_complaints.csv');
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast.success('Filtered CSV exported.');
    } catch {
      toast.error('CSV export failed.');
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / 20));

  return (
    <AppLayout
      title="Complaints Management"
      subtitle={`Manage, assign, prioritize, escalate, and close all campus complaints (${totalCount} records)`}
    >
      <div className="space-y-5">
        {/* Filters */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={filters.search}
                onChange={(e) => {
                  setPage(1);
                  setFilters({ ...filters, search: e.target.value });
                }}
                placeholder="Search ID, title, student, roll no., location..."
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm outline-none focus:border-teal-600"
              />
            </div>
            <button
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-4 py-2 text-sm font-bold text-white hover:bg-navy-800"
            >
              <Download className="h-4 w-4" /> Export CSV
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            <select
              value={filters.location}
              onChange={(e) => { setPage(1); setFilters({ ...filters, location: e.target.value }); }}
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
            >
              <option value="">All Locations</option>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
            <select
              value={filters.category}
              onChange={(e) => { setPage(1); setFilters({ ...filters, category: e.target.value }); }}
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
            >
              <option value="">All Categories</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select
              value={filters.status}
              onChange={(e) => { setPage(1); setFilters({ ...filters, status: e.target.value }); }}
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
              onChange={(e) => { setPage(1); setFilters({ ...filters, priority: e.target.value }); }}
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
              onChange={(e) => { setPage(1); setFilters({ ...filters, assigned_staff: e.target.value }); }}
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
            >
              <option value="">All Staff</option>
              <option value="unassigned">Unassigned</option>
              {staffList.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
            </select>
            <select
              value={filters.overdue}
              onChange={(e) => { setPage(1); setFilters({ ...filters, overdue: e.target.value }); }}
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
            >
              <option value="">All SLA States</option>
              <option value="1">Overdue Only</option>
            </select>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <PageLoader label="Loading complaints table..." />
        ) : complaints.length === 0 ? (
          <EmptyState title="No complaints found" description="Try adjusting your search or filter criteria." />
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-navy-900 text-white text-xs uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3.5">ID</th>
                    <th className="px-4 py-3.5">Student</th>
                    <th className="px-4 py-3.5">Location</th>
                    <th className="px-4 py-3.5">Category</th>
                    <th className="px-4 py-3.5">Priority</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Assigned Staff</th>
                    <th className="px-4 py-3.5">Submitted</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {complaints.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50 transition">
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="font-extrabold text-teal-700 text-xs bg-teal-50 px-2 py-1 rounded">
                          {c.complaint_id}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-navy-900 text-xs">{c.student_name}</p>
                        <p className="text-[11px] text-slate-500">{c.student_roll_number}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-slate-700 whitespace-nowrap">
                        {c.location_name}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                        {c.category_name}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col items-start gap-1">
                          <PriorityBadge priority={c.priority} />
                          {c.is_safety_hazard && <HazardBadge />}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col items-start gap-1">
                          <StatusBadge status={c.status} />
                          {c.is_overdue && <OverdueBadge />}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700 whitespace-nowrap">
                        {c.assigned_staff_name || <span className="text-slate-400 italic">Unassigned</span>}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                        {formatDateTime(c.created_at)}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <button
                          onClick={() => openDetail(c)}
                          className="inline-flex items-center gap-1 rounded-lg bg-navy-50 px-3 py-1.5 text-xs font-bold text-navy-900 hover:bg-teal-600 hover:text-white transition"
                        >
                          <Eye className="h-3.5 w-3.5" /> Manage
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-3 text-xs text-slate-600">
              <span>
                Page {page} of {totalPages} • {totalCount} total complaints
              </span>
              <div className="flex items-center gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Prev
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold disabled:opacity-40"
                >
                  Next <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Complaint Management Modal */}
      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.complaint_id} — ${selected.title}` : ''}
        subtitle={
          selected
            ? `${selected.location_name} (${selected.location_code}) • ${selected.category_name} • By ${selected.student_name}`
            : ''
        }
        size="xl"
      >
        {selected && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={selected.status} />
              <PriorityBadge priority={selected.priority} />
              {selected.is_safety_hazard && <HazardBadge />}
              {selected.is_overdue && <OverdueBadge />}
              {selected.submitted_via_qr && (
                <span className="rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
                  Submitted via QR
                </span>
              )}
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700">
              <p className="font-semibold text-navy-900 mb-1">Description</p>
              <p>{selected.description}</p>
            </div>

            {(selected.image_url || selected.resolution_proof_url) && (
              <div className="grid sm:grid-cols-2 gap-4">
                {selected.image_url && (
                  <div className="rounded-xl border border-slate-200 p-2.5">
                    <p className="text-xs font-bold text-slate-600 mb-1.5">Issue Photo</p>
                    <img src={selected.image_url} alt="Issue" className="h-44 w-full object-cover rounded-lg" />
                  </div>
                )}
                {selected.resolution_proof_url && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-2.5">
                    <p className="text-xs font-bold text-emerald-800 mb-1.5">Resolution Proof</p>
                    <img src={selected.resolution_proof_url} alt="Proof" className="h-44 w-full object-cover rounded-lg" />
                  </div>
                )}
              </div>
            )}

            {/* Admin Action Controls */}
            <div className="grid md:grid-cols-2 gap-4">
              {/* Assign Staff */}
              <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                <h4 className="text-sm font-bold text-navy-900 flex items-center gap-1.5">
                  <UserPlus className="h-4 w-4 text-teal-600" /> Assign Maintenance Staff
                </h4>
                <select
                  value={assignStaffId}
                  onChange={(e) => setAssignStaffId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="">Select staff member...</option>
                  {staffList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} — {s.specialization} ({s.active_tasks} active)
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={assignNotes}
                  onChange={(e) => setAssignNotes(e.target.value)}
                  placeholder="Optional assignment instructions..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  disabled={acting}
                  onClick={handleAssign}
                  className="w-full rounded-lg bg-teal-600 py-2 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-50"
                >
                  Assign Staff
                </button>
              </div>

              {/* Priority Override */}
              <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                <h4 className="text-sm font-bold text-navy-900">
                  Change Priority (Suggested: {selected.suggested_priority?.toUpperCase()})
                </h4>
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="low">Low (96h SLA)</option>
                  <option value="medium">Medium (48h SLA)</option>
                  <option value="high">High (12h SLA)</option>
                  <option value="critical">Critical (4h SLA)</option>
                </select>
                <input
                  type="text"
                  value={priorityReason}
                  onChange={(e) => setPriorityReason(e.target.value)}
                  placeholder="Reason for override (optional)..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  disabled={acting}
                  onClick={handlePriorityChange}
                  className="w-full rounded-lg bg-navy-900 py-2 text-xs font-bold text-white hover:bg-navy-800 disabled:opacity-50"
                >
                  Update Priority
                </button>
              </div>
            </div>

            {/* Status & Remarks & Escalate/Close */}
            <div className="rounded-xl border border-slate-200 p-4 space-y-3">
              <h4 className="text-sm font-bold text-navy-900">Update Status, Remarks, Escalate or Close</h4>
              <div className="grid sm:grid-cols-3 gap-3">
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="pending">Pending</option>
                  <option value="assigned">Assigned</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                  <option value="reopened">Reopened</option>
                  <option value="escalated">Escalated</option>
                </select>
                <input
                  type="text"
                  value={statusRemarks}
                  onChange={(e) => setStatusRemarks(e.target.value)}
                  placeholder="Add administrative remarks..."
                  className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  disabled={acting}
                  onClick={() => handleStatusChange()}
                  className="rounded-lg bg-navy-900 px-4 py-2 text-xs font-bold text-white hover:bg-navy-800 disabled:opacity-50"
                >
                  Save Status & Remarks
                </button>
                <button
                  disabled={acting}
                  onClick={handleEscalate}
                  className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
                >
                  <AlertTriangle className="h-3.5 w-3.5" /> Escalate
                </button>
                <button
                  disabled={acting}
                  onClick={() => handleStatusChange('closed', statusRemarks || 'Closed by administrator.')}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Close Complaint
                </button>
              </div>
            </div>

            <ProgressTimeline complaint={selected} />
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}
