import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  MapPin,
  Upload,
  CheckCircle2,
  Play,
  ThumbsUp,
  Eye,
  X,
} from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import AppLayout from '../../components/layout/AppLayout';
import { StatusBadge, PriorityBadge, HazardBadge, OverdueBadge } from '../../components/ui/Badges';
import { PageLoader, EmptyState } from '../../components/ui/Loader';
import { Modal } from '../../components/ui/Modal';
import ProgressTimeline, { formatDateTime } from '../../components/ui/ProgressTimeline';

export default function StaffTasksPage() {
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState('');

  const [selected, setSelected] = useState(null);
  const [remarks, setRemarks] = useState('');
  const [proofFile, setProofFile] = useState(null);
  const [proofPreview, setProofPreview] = useState('');
  const [updating, setUpdating] = useState(false);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;
      const res = await api.get('/complaints/', { params });
      setTasks(res.data.results || res.data || []);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    const t = setTimeout(fetchTasks, 250);
    return () => clearTimeout(t);
  }, [fetchTasks]);

  const openTask = async (task) => {
    try {
      const res = await api.get(`/complaints/${task.id}/`);
      setSelected(res.data);
      setRemarks(res.data.resolution_remarks || '');
      setProofFile(null);
      setProofPreview('');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleStatusUpdate = async (newStatus, extra = {}) => {
    if (!selected) return;
    setUpdating(true);
    try {
      const fd = new FormData();
      fd.append('status', newStatus);
      if (remarks.trim()) fd.append('remarks', remarks.trim());
      if (extra.accept) fd.append('accept', 'true');
      if (proofFile) fd.append('resolution_proof', proofFile);

      const res = await api.post(`/complaints/${selected.id}/status/`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setSelected(res.data);
      setProofFile(null);
      setProofPreview('');
      toast.success(`Task updated to ${res.data.status_display}.`);
      fetchTasks();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to update task status.'));
    } finally {
      setUpdating(false);
    }
  };

  return (
    <AppLayout
      title="My Assigned Tasks"
      subtitle="Accept tasks, update progress, upload resolution proof, and close out repairs"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search task ID, title, location..."
              className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm outline-none focus:border-teal-600"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="">All Statuses</option>
            <option value="assigned">Assigned</option>
            <option value="in_progress">In Progress</option>
            <option value="reopened">Reopened</option>
            <option value="escalated">Escalated</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
        </div>

        {loading ? (
          <PageLoader label="Loading assigned tasks..." />
        ) : tasks.length === 0 ? (
          <EmptyState title="No assigned tasks found" description="Try clearing filters or check back later." />
        ) : (
          <div className="grid gap-3.5">
            {tasks.map((t) => (
              <div
                key={t.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-teal-300 transition"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-extrabold text-teal-700 bg-teal-50 px-2.5 py-0.5 rounded-md">
                      {t.complaint_id}
                    </span>
                    <StatusBadge status={t.status} />
                    <PriorityBadge priority={t.priority} />
                    {t.is_safety_hazard && <HazardBadge />}
                    {t.is_overdue && <OverdueBadge />}
                  </div>
                  <h3 className="text-base font-bold text-navy-900">{t.title}</h3>
                  <p className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" /> {t.location_name} ({t.location_code})
                    </span>
                    <span>•</span>
                    <span>{t.category_name}</span>
                    <span>•</span>
                    <span>Reported by {t.student_name}</span>
                    <span>•</span>
                    <span>{formatDateTime(t.created_at)}</span>
                  </p>
                </div>
                <button
                  onClick={() => openTask(t)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 shrink-0"
                >
                  <Eye className="h-4 w-4" /> Open Task
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Task Action Modal */}
      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.complaint_id} — ${selected.title}` : ''}
        subtitle={selected ? `${selected.location_name} (${selected.location_code}) • ${selected.category_name}` : ''}
        size="xl"
      >
        {selected && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={selected.status} />
              <PriorityBadge priority={selected.priority} />
              {selected.is_safety_hazard && <HazardBadge />}
              {selected.is_overdue && <OverdueBadge />}
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700 space-y-2">
              <p><span className="font-bold text-navy-900">Description:</span> {selected.description}</p>
              <p>
                <span className="font-bold text-navy-900">Reported by:</span> {selected.student_name} (
                {selected.student_roll_number}) • {formatDateTime(selected.created_at)}
              </p>
              {selected.admin_remarks && (
                <p className="text-sky-800">
                  <span className="font-bold">Admin Notes:</span> {selected.admin_remarks}
                </p>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              {selected.image_url && (
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-xs font-bold text-slate-600 mb-2">Student Uploaded Photo</p>
                  <img src={selected.image_url} alt="Issue" className="h-44 w-full object-cover rounded-lg" />
                </div>
              )}
              {selected.resolution_proof_url && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3">
                  <p className="text-xs font-bold text-emerald-800 mb-2">Uploaded Proof of Resolution</p>
                  <img
                    src={selected.resolution_proof_url}
                    alt="Resolution proof"
                    className="h-44 w-full object-cover rounded-lg"
                  />
                </div>
              )}
            </div>

            {/* Work Controls */}
            {!['closed'].includes(selected.status) && (
              <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-5 space-y-4">
                <h4 className="text-sm font-bold text-navy-900">Update Work Status & Resolution Proof</h4>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Resolution / Progress Remarks
                  </label>
                  <textarea
                    rows={3}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Enter inspection notes, parts replaced, or repair details..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-teal-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Upload Proof of Resolution (Optional Image)
                  </label>
                  {proofPreview ? (
                    <div className="relative inline-block">
                      <img src={proofPreview} alt="Proof preview" className="h-28 rounded-lg border" />
                      <button
                        type="button"
                        onClick={() => {
                          setProofFile(null);
                          setProofPreview('');
                        }}
                        className="absolute -top-2 -right-2 rounded-full bg-red-600 p-1 text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-teal-500 bg-white px-4 py-2 text-xs font-semibold text-teal-700 hover:bg-teal-50">
                      <Upload className="h-4 w-4" /> Choose Proof Photo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            setProofFile(f);
                            setProofPreview(URL.createObjectURL(f));
                          }
                        }}
                      />
                    </label>
                  )}
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    disabled={updating}
                    onClick={() => handleStatusUpdate('assigned', { accept: true })}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-4 py-2 text-xs font-bold text-sky-900 hover:bg-sky-100 disabled:opacity-50"
                  >
                    <ThumbsUp className="h-3.5 w-3.5" /> Accept Task
                  </button>
                  <button
                    disabled={updating}
                    onClick={() => handleStatusUpdate('in_progress')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-50"
                  >
                    <Play className="h-3.5 w-3.5" /> Mark In Progress
                  </button>
                  <button
                    disabled={updating}
                    onClick={() => handleStatusUpdate('resolved')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Mark as Resolved
                  </button>
                </div>
              </div>
            )}

            <ProgressTimeline complaint={selected} />
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}
