import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  MapPin,
  UserCheck,
  Star,
  RotateCcw,
  CheckCircle2,
  Image as ImageIcon,
} from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import AppLayout from '../../components/layout/AppLayout';
import { StatusBadge, PriorityBadge, HazardBadge, OverdueBadge } from '../../components/ui/Badges';
import { PageLoader, EmptyState } from '../../components/ui/Loader';
import ProgressTimeline, { formatDateTime } from '../../components/ui/ProgressTimeline';
import { Modal } from '../../components/ui/Modal';

export default function TrackComplaintPage() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCode = searchParams.get('id') || '';

  const [queryId, setQueryId] = useState(initialCode);
  const [complaint, setComplaint] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Feedback form
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingFb, setSubmittingFb] = useState(false);

  // Reopen modal
  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [reopening, setReopening] = useState(false);

  const loadComplaint = useCallback(async (code) => {
    const clean = (code || '').trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/complaints/track/${encodeURIComponent(clean)}/`);
      setComplaint(res.data);
      if (res.data.feedback) {
        setRating(res.data.feedback.rating);
        setComment(res.data.feedback.comment || '');
      }
    } catch (err) {
      setComplaint(null);
      setError(extractErrorMessage(err, `No complaint found for '${clean}'.`));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialCode) {
      setQueryId(initialCode);
      loadComplaint(initialCode);
    }
  }, [initialCode, loadComplaint]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (!queryId.trim()) return;
    setSearchParams({ id: queryId.trim().toUpperCase() });
    loadComplaint(queryId.trim().toUpperCase());
  };

  const submitFeedback = async (e) => {
    e.preventDefault();
    if (!complaint) return;
    setSubmittingFb(true);
    try {
      const res = await api.post(`/complaints/${complaint.id}/feedback/`, {
        rating,
        comment,
        confirmed_resolved: true,
      });
      setComplaint(res.data);
      toast.success('Thank you! Feedback saved and complaint confirmed resolved.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to submit feedback.'));
    } finally {
      setSubmittingFb(false);
    }
  };

  const handleReopen = async () => {
    if (!complaint) return;
    setReopening(true);
    try {
      const res = await api.post(`/complaints/${complaint.id}/reopen/`, {
        reason: reopenReason.trim() || 'Issue is still unresolved.',
      });
      setComplaint(res.data);
      setReopenOpen(false);
      setReopenReason('');
      toast.success('Complaint reopened. Admin and assigned staff have been notified.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not reopen complaint.'));
    } finally {
      setReopening(false);
    }
  };

  const canRateOrReopen =
    complaint && (complaint.status === 'resolved' || complaint.status === 'closed');

  return (
    <AppLayout
      title="Track Complaint"
      subtitle="Enter your Complaint ID (e.g., CMP-0001) to view live progress and submit feedback"
    >
      <div className="max-w-5xl mx-auto space-y-6">
        <form
          onSubmit={handleSearch}
          className="flex flex-col sm:flex-row gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryId}
              onChange={(e) => setQueryId(e.target.value)}
              placeholder="Enter Complaint ID (e.g., CMP-0001)"
              className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2.5 text-sm uppercase outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-navy-900 px-6 py-2.5 text-sm font-bold text-white hover:bg-navy-800 transition"
          >
            Track Status
          </button>
        </form>

        {loading && <PageLoader label="Fetching complaint details..." />}

        {!loading && error && (
          <EmptyState title="Unable to find complaint" description={error} />
        )}

        {!loading && !error && !complaint && (
          <EmptyState
            title="Track any of your complaints"
            description="Type your Complaint ID like CMP-0001 above or click a ticket from My Complaints."
          />
        )}

        {!loading && complaint && (
          <div className="space-y-6">
            {/* Complaint Overview Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-extrabold text-teal-700 bg-teal-50 px-3 py-1 rounded-lg">
                      {complaint.complaint_id}
                    </span>
                    <StatusBadge status={complaint.status} />
                    <PriorityBadge priority={complaint.priority} />
                    {complaint.is_safety_hazard && <HazardBadge />}
                    {complaint.is_overdue && <OverdueBadge />}
                  </div>
                  <h2 className="mt-2.5 text-xl font-extrabold text-navy-900">{complaint.title}</h2>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">{complaint.description}</p>
                </div>
                <div className="text-left sm:text-right text-xs text-slate-500 space-y-1 shrink-0">
                  <p><span className="font-semibold text-slate-700">Submitted:</span> {formatDateTime(complaint.created_at)}</p>
                  <p><span className="font-semibold text-slate-700">Target SLA:</span> {formatDateTime(complaint.target_resolution_at)}</p>
                  {complaint.resolved_at && (
                    <p className="text-emerald-700 font-semibold">
                      Resolved: {formatDateTime(complaint.resolved_at)}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4 text-sm">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                  <p className="text-xs font-semibold uppercase text-slate-500 flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-teal-600" /> Location
                  </p>
                  <p className="mt-1 font-bold text-navy-900">{complaint.location_name}</p>
                  <p className="text-xs text-slate-500">{complaint.location_code} • {complaint.category_name}</p>
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                  <p className="text-xs font-semibold uppercase text-slate-500 flex items-center gap-1">
                    <UserCheck className="h-3.5 w-3.5 text-teal-600" /> Assigned Staff
                  </p>
                  <p className="mt-1 font-bold text-navy-900">
                    {complaint.assigned_staff_name || 'Awaiting assignment'}
                  </p>
                  {complaint.assigned_staff_detail?.specialization && (
                    <p className="text-xs text-slate-500">{complaint.assigned_staff_detail.specialization}</p>
                  )}
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                  <p className="text-xs font-semibold uppercase text-slate-500">Resolution Remarks</p>
                  <p className="mt-1 text-xs text-slate-700 leading-relaxed">
                    {complaint.resolution_remarks || complaint.admin_remarks || 'No remarks added yet.'}
                  </p>
                </div>
              </div>

              {/* Images */}
              {(complaint.image_url || complaint.resolution_proof_url) && (
                <div className="grid sm:grid-cols-2 gap-4 pt-2">
                  {complaint.image_url && (
                    <div className="rounded-xl border border-slate-200 p-3">
                      <p className="text-xs font-semibold text-slate-600 mb-2 flex items-center gap-1">
                        <ImageIcon className="h-3.5 w-3.5" /> Reported Issue Photo
                      </p>
                      <img
                        src={complaint.image_url}
                        alt="Reported issue"
                        className="h-48 w-full rounded-lg object-cover"
                      />
                    </div>
                  )}
                  {complaint.resolution_proof_url && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3">
                      <p className="text-xs font-semibold text-emerald-800 mb-2 flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Proof of Resolution
                      </p>
                      <img
                        src={complaint.resolution_proof_url}
                        alt="Proof of resolution"
                        className="h-48 w-full rounded-lg object-cover"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Visual Progress Timeline */}
              <div className="pt-2">
                <h3 className="text-base font-bold text-navy-900 mb-4">Resolution Timeline</h3>
                <ProgressTimeline complaint={complaint} />
              </div>
            </div>

            {/* Feedback & Reopen Section */}
            {canRateOrReopen && (
              <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-navy-900">
                      Resolution Feedback & Verification
                    </h3>
                    <p className="text-sm text-slate-500">
                      Rate the quality of resolution or reopen this ticket if the problem persists.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReopenOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-orange-300 bg-orange-50 px-4 py-2 text-sm font-semibold text-orange-800 hover:bg-orange-100 transition"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Reopen Complaint
                  </button>
                </div>

                {complaint.feedback ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                    <div className="flex items-center gap-1 mb-1">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`h-5 w-5 ${
                            s <= complaint.feedback.rating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-300'
                          }`}
                        />
                      ))}
                      <span className="ml-2 text-sm font-bold text-navy-900">
                        {complaint.feedback.rating}/5 Stars
                      </span>
                    </div>
                    {complaint.feedback.comment && (
                      <p className="text-sm text-slate-700 mt-1">{complaint.feedback.comment}</p>
                    )}
                    <p className="text-xs text-emerald-700 font-semibold mt-2">
                      Resolution confirmed on {formatDateTime(complaint.feedback.created_at)}
                    </p>
                  </div>
                ) : (
                  <form onSubmit={submitFeedback} className="space-y-4">
                    <div>
                      <label className="block text-sm font-semibold text-navy-900 mb-2">
                        Rate Resolution Quality *
                      </label>
                      <div className="flex items-center gap-2">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setRating(s)}
                            className="p-1 transition hover:scale-110"
                            aria-label={`Rate ${s} stars`}
                          >
                            <Star
                              className={`h-8 w-8 ${
                                s <= rating
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-300'
                              }`}
                            />
                          </button>
                        ))}
                        <span className="ml-2 text-sm font-bold text-navy-900">{rating}/5</span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-navy-900 mb-1.5">
                        Feedback Comment (Optional)
                      </label>
                      <textarea
                        rows={3}
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        placeholder="Share how well the issue was resolved..."
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submittingFb}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {submittingFb ? 'Submitting...' : 'Confirm Resolved & Submit Feedback'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Reopen Modal */}
      <Modal
        open={reopenOpen}
        onClose={() => setReopenOpen(false)}
        title={`Reopen ${complaint?.complaint_id}`}
        subtitle="The administrator and assigned maintenance staff will be notified immediately."
        size="sm"
        footer={
          <>
            <button
              onClick={() => setReopenOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              onClick={handleReopen}
              disabled={reopening}
              className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-60"
            >
              {reopening ? 'Reopening...' : 'Reopen Complaint'}
            </button>
          </>
        }
      >
        <div>
          <label className="block text-sm font-semibold text-navy-900 mb-1.5">
            Reason for reopening *
          </label>
          <textarea
            rows={4}
            required
            value={reopenReason}
            onChange={(e) => setReopenReason(e.target.value)}
            placeholder="Describe why the issue is still not resolved..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
          />
        </div>
      </Modal>
    </AppLayout>
  );
}
