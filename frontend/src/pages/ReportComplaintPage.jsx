import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  QrCode,
  MapPin,
  Sparkles,
  AlertTriangle,
  Upload,
  X,
  CheckCircle2,
  Clock,
  ArrowRight,
  PhoneCall,
} from 'lucide-react';
import api, { extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AppLayout from '../components/layout/AppLayout';
import { PriorityBadge } from '../components/ui/Badges';
import { Modal } from '../components/ui/Modal';

export default function ReportComplaintPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const qrLocCode = searchParams.get('loc') || '';

  const [locations, setLocations] = useState([]);
  const [categories, setCategories] = useState([]);
  const [qrLocation, setQrLocation] = useState(null);
  const [qrError, setQrError] = useState('');

  const [form, setForm] = useState({
    location: '',
    category: '',
    title: '',
    description: '',
    priority: 'medium',
  });
  const [priorityTouched, setPriorityTouched] = useState(false);
  const [recommendation, setRecommendation] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdComplaint, setCreatedComplaint] = useState(null);
  const [nowStr, setNowStr] = useState(new Date().toLocaleString('en-IN'));

  useEffect(() => {
    const timer = setInterval(() => setNowStr(new Date().toLocaleString('en-IN')), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    Promise.all([api.get('/locations/'), api.get('/categories/')])
      .then(([locRes, catRes]) => {
        const locs = locRes.data || [];
        const cats = catRes.data || [];
        setLocations(locs);
        setCategories(cats);
        if (cats.length > 0 && !form.category) {
          setForm((prev) => ({ ...prev, category: String(cats[0].id) }));
        }
      })
      .catch(() => toast.error('Failed to load locations or categories.'));
  }, []);

  // Resolve QR location code if present in URL (?loc=LOC-XXX)
  useEffect(() => {
    if (!qrLocCode) return;
    api
      .get(`/locations/lookup/${encodeURIComponent(qrLocCode)}/?scan=1`)
      .then((res) => {
        setQrLocation(res.data);
        setForm((prev) => ({ ...prev, location: String(res.data.id) }));
        setQrError('');
      })
      .catch((err) => {
        setQrError(extractErrorMessage(err, `QR location '${qrLocCode}' could not be found.`));
      });
  }, [qrLocCode]);

  // Live Smart Priority Recommendation (debounced)
  useEffect(() => {
    if (form.title.trim().length < 3 && form.description.trim().length < 5) {
      setRecommendation(null);
      return;
    }
    const timer = setTimeout(() => {
      api
        .post('/complaints/suggest-priority/', {
          title: form.title,
          description: form.description,
          category: form.category,
        })
        .then((res) => {
          setRecommendation(res.data);
          if (!priorityTouched && res.data?.suggested_priority) {
            setForm((prev) => ({ ...prev, priority: res.data.suggested_priority }));
          }
        })
        .catch(() => {});
    }, 350);
    return () => clearTimeout(timer);
  }, [form.title, form.description, form.category, priorityTouched]);

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size must be 5 MB or smaller.');
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.location) {
      setError('Please select a campus location.');
      return;
    }
    if (form.title.trim().length < 5) {
      setError('Complaint title must be at least 5 characters.');
      return;
    }
    if (form.description.trim().length < 10) {
      setError('Please describe the issue in at least 10 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('location', form.location);
      fd.append('category', form.category);
      fd.append('title', form.title.trim());
      fd.append('description', form.description.trim());
      fd.append('priority', form.priority);
      fd.append('submitted_via_qr', qrLocation ? 'true' : 'false');
      if (imageFile) fd.append('image', imageFile);

      const res = await api.post('/complaints/', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setCreatedComplaint(res.data);
      toast.success(`Complaint ${res.data.complaint_id} submitted successfully!`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to submit complaint.'));
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setCreatedComplaint(null);
    setForm((prev) => ({
      ...prev,
      title: '',
      description: '',
      priority: 'medium',
      location: qrLocation ? String(qrLocation.id) : '',
    }));
    setPriorityTouched(false);
    setRecommendation(null);
    setImageFile(null);
    setImagePreview('');
  };

  return (
    <AppLayout
      title="Report a Complaint"
      subtitle={
        qrLocation
          ? `QR Verified Location: ${qrLocation.name} (${qrLocation.location_code})`
          : 'Submit maintenance, safety, sanitation, IT, or infrastructure issues'
      }
    >
      <div className="max-w-4xl mx-auto space-y-5">
        {/* QR Verified Banner */}
        {qrLocation && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-teal-300 bg-teal-50 px-5 py-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-600 text-white shrink-0">
              <QrCode className="h-6 w-6" />
            </div>
            <div className="flex-1 min-w-[200px]">
              <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
                QR Code Location Prefilled
              </p>
              <p className="text-base font-bold text-navy-900">
                {qrLocation.name} ({qrLocation.location_code})
              </p>
              <p className="text-xs text-slate-600">
                {[qrLocation.building, qrLocation.floor, qrLocation.zone].filter(Boolean).join(' • ')}
              </p>
            </div>
          </div>
        )}

        {qrError && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {qrError} You can still select a location manually below.
          </div>
        )}

        {/* Emergency Safety Hazard Warning */}
        {recommendation?.is_safety_hazard && (
          <div className="rounded-2xl border-2 border-red-400 bg-red-50 p-5 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-600 text-white shrink-0">
                <PhoneCall className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold uppercase tracking-wide text-red-900">
                  Immediate Safety Hazard Detected
                </h3>
                <p className="mt-1 text-sm text-red-800 leading-relaxed">
                  {recommendation.emergency_message}
                </p>
              </div>
            </div>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6"
        >
          {/* Auto Student Info Header */}
          <div className="grid sm:grid-cols-3 gap-4 rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Student Name</p>
              <p className="mt-0.5 font-bold text-navy-900">{user?.full_name}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Roll / ID Number</p>
              <p className="mt-0.5 font-bold text-navy-900">
                {user?.roll_number || user?.employee_id || 'N/A'}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Submission Time</p>
              <p className="mt-0.5 inline-flex items-center gap-1.5 font-medium text-slate-700">
                <Clock className="h-3.5 w-3.5 text-teal-600" />
                {nowStr}
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-semibold text-navy-900 mb-1.5">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-teal-600" /> Campus Location *
                </span>
              </label>
              <select
                required
                value={form.location}
                onChange={(e) => setForm((prev) => ({ ...prev, location: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              >
                <option value="">Select campus location...</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name} ({loc.location_code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-navy-900 mb-1.5">
                Complaint Category *
              </label>
              <select
                required
                value={form.category}
                onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-navy-900 mb-1.5">
              Complaint Title *
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="e.g., Water leakage near 2nd floor washbasin"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-navy-900 mb-1.5">
              Detailed Description *
            </label>
            <textarea
              rows={4}
              required
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Describe the exact spot, severity, and when you noticed the issue..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            />
          </div>

          {/* Smart Priority Suggestion Banner */}
          {recommendation && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-3">
              <div className="flex items-start gap-2.5">
                <Sparkles className="h-4 w-4 text-teal-700 mt-0.5 shrink-0" />
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-navy-900">Smart Priority Suggestion:</span>
                    <PriorityBadge priority={recommendation.suggested_priority} />
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">{recommendation.reason}</p>
                </div>
              </div>
              {form.priority !== recommendation.suggested_priority && (
                <button
                  type="button"
                  onClick={() => {
                    setForm((prev) => ({ ...prev, priority: recommendation.suggested_priority }));
                    setPriorityTouched(false);
                  }}
                  className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  Apply Suggestion
                </button>
              )}
            </div>
          )}

          {/* Priority Level */}
          <div>
            <label className="block text-sm font-semibold text-navy-900 mb-2">Priority Level *</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { id: 'low', label: 'Low', desc: 'Minor / Cosmetic', ring: 'border-slate-400 bg-slate-100' },
                { id: 'medium', label: 'Medium', desc: 'Standard Issue', ring: 'border-yellow-500 bg-yellow-50' },
                { id: 'high', label: 'High', desc: 'Major Disruption', ring: 'border-orange-500 bg-orange-50' },
                { id: 'critical', label: 'Critical', desc: 'Urgent / Hazard', ring: 'border-red-500 bg-red-50' },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setForm((prev) => ({ ...prev, priority: p.id }));
                    setPriorityTouched(true);
                  }}
                  className={`rounded-xl border-2 px-3 py-2.5 text-left transition ${
                    form.priority === p.id ? p.ring : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <p className="text-sm font-bold text-navy-900">{p.label}</p>
                  <p className="text-[11px] text-slate-500">{p.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Image Upload */}
          <div>
            <label className="block text-sm font-semibold text-navy-900 mb-1.5">
              Attach Photo (Optional, max 5 MB)
            </label>
            {imagePreview ? (
              <div className="relative inline-block">
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="h-40 w-auto rounded-xl border border-slate-200 object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    setImageFile(null);
                    setImagePreview('');
                  }}
                  className="absolute -top-2 -right-2 rounded-full bg-red-600 p-1 text-white shadow"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 py-7 px-4 text-center hover:border-teal-500 hover:bg-teal-50/30 transition">
                <Upload className="h-6 w-6 text-slate-400 mb-1.5" />
                <span className="text-sm font-medium text-navy-900">
                  Click to upload or capture an image
                </span>
                <span className="text-xs text-slate-500 mt-0.5">JPG, PNG, WEBP, GIF up to 5 MB</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <p className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
              A unique Complaint ID (CMP-XXXX) will be generated automatically.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-6 py-3 text-sm font-bold text-white shadow hover:bg-navy-800 transition disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit Complaint'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>

      {/* Success Modal */}
      <Modal
        open={!!createdComplaint}
        onClose={() => setCreatedComplaint(null)}
        title="Complaint Submitted Successfully!"
        size="sm"
        footer={
          <div className="flex w-full justify-between gap-3">
            <button
              onClick={resetForm}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Report Another
            </button>
            <button
              onClick={() =>
                navigate(
                  user?.role === 'admin'
                    ? `/admin/complaints?search=${createdComplaint.complaint_id}`
                    : `/student/track?id=${createdComplaint.complaint_id}`
                )
              }
              className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-bold text-white hover:bg-teal-700"
            >
              Track Complaint
            </button>
          </div>
        }
      >
        {createdComplaint && (
          <div className="text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Your Tracking ID
              </p>
              <p className="mt-1 text-3xl font-extrabold tracking-tight text-navy-900">
                {createdComplaint.complaint_id}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-left text-sm space-y-1">
              <p><span className="font-semibold">Location:</span> {createdComplaint.location_name}</p>
              <p><span className="font-semibold">Category:</span> {createdComplaint.category_name}</p>
              <p className="flex items-center gap-2">
                <span className="font-semibold">Priority:</span>
                <PriorityBadge priority={createdComplaint.priority} />
              </p>
            </div>
            {createdComplaint.is_safety_hazard && (
              <p className="rounded-lg bg-red-50 border border-red-200 p-2.5 text-xs font-semibold text-red-800">
                Reminder: Please also alert Campus Security immediately for safety hazards.
              </p>
            )}
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}
