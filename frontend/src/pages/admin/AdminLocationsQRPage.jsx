import React, { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  QrCode,
  Download,
  Printer,
  Edit3,
  Power,
  RefreshCw,
  Eye,
  Smartphone,
  MapPin,
} from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import AppLayout from '../../components/layout/AppLayout';
import { PageLoader, EmptyState } from '../../components/ui/Loader';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge, PriorityBadge } from '../../components/ui/Badges';

export default function AdminLocationsQRPage() {
  const toast = useToast();
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [baseUrl, setBaseUrl] = useState(window.location.origin);

  // Add/Edit modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    location_code: '',
    name: '',
    building: '',
    floor: '',
    zone: '',
    description: '',
    is_active: true,
  });
  const [saving, setSaving] = useState(false);

  // QR Preview modal
  const [qrLoc, setQrLoc] = useState(null);
  const [regenerating, setRegenerating] = useState(false);

  // Location complaints modal
  const [locComplaintsTarget, setLocComplaintsTarget] = useState(null);
  const [locComplaints, setLocComplaints] = useState([]);
  const [loadingLocCmp, setLoadingLocCmp] = useState(false);

  const loadLocations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/locations/');
      setLocations(res.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLocations();
  }, [loadLocations]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      location_code: '',
      name: '',
      building: '',
      floor: '',
      zone: '',
      description: '',
      is_active: true,
    });
    setFormOpen(true);
  };

  const openEdit = (loc) => {
    setEditing(loc);
    setForm({
      location_code: loc.location_code,
      name: loc.name,
      building: loc.building || '',
      floor: loc.floor || '',
      zone: loc.zone || '',
      description: loc.description || '',
      is_active: loc.is_active,
    });
    setFormOpen(true);
  };

  const saveLocation = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.patch(`/locations/${editing.id}/`, form);
        toast.success(`Location '${form.name}' updated.`);
      } else {
        await api.post('/locations/', { ...form, base_url: baseUrl.trim() || undefined });
        toast.success(`Location '${form.name}' created with unique QR code!`);
      }
      setFormOpen(false);
      loadLocations();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (loc) => {
    try {
      await api.patch(`/locations/${loc.id}/`, { is_active: !loc.is_active });
      toast.success(`${loc.name} ${!loc.is_active ? 'activated' : 'deactivated'}.`);
      loadLocations();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const regenerateQr = async (loc) => {
    setRegenerating(true);
    try {
      const res = await api.post(`/locations/${loc.id}/qr/generate/`, {
        base_url: baseUrl.trim() || undefined,
      });
      setQrLoc(res.data);
      toast.success('QR code regenerated with updated URL!');
      loadLocations();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setRegenerating(false);
    }
  };

  const downloadQr = async (loc) => {
    try {
      const res = await api.get(`/locations/${loc.id}/qr/download/`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'image/png' }));
      const a = document.createElement('a');
      a.href = url;
      a.setAttribute('download', `QR_${loc.location_code}.png`);
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast.success('QR code PNG downloaded.');
    } catch {
      toast.error('Failed to download QR PNG.');
    }
  };

  const printPoster = () => {
    window.print();
  };

  const viewComplaints = async (loc) => {
    setLocComplaintsTarget(loc);
    setLoadingLocCmp(true);
    try {
      const res = await api.get(`/locations/${loc.id}/complaints/`);
      setLocComplaints(res.data || []);
    } finally {
      setLoadingLocCmp(false);
    }
  };

  return (
    <AppLayout
      title="Campus Locations & QR Codes"
      subtitle="Add campus zones, generate unique scannable QR posters, download PNGs, and track scans"
    >
      <div className="space-y-6 no-print">
        {/* Top Action & Mobile QR Base URL Config */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex-1 space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-navy-900 flex items-center gap-1.5">
              <Smartphone className="h-4 w-4 text-teal-600" /> QR Target Base URL (for Phone Scanning / Production)
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                type="url"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="e.g., http://192.168.1.15:5173 or https://your-app.vercel.app"
                className="flex-1 min-w-[260px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-teal-600"
              />
            </div>
            <p className="text-[11px] text-slate-500">
              For smartphone testing on local Wi-Fi, replace <code>localhost</code> with your PC&apos;s IPv4 address (from <code>ipconfig</code>), then regenerate QR codes.
            </p>
          </div>
          <button
            onClick={openAdd}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-navy-900 px-5 py-3 text-sm font-bold text-white hover:bg-navy-800 shrink-0"
          >
            <Plus className="h-4 w-4" /> Add Location & QR
          </button>
        </div>

        {/* Locations Grid */}
        {loading ? (
          <PageLoader label="Loading campus locations & QR codes..." />
        ) : locations.length === 0 ? (
          <EmptyState title="No locations added yet" description="Add your first campus location to generate a QR code." />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {locations.map((loc) => (
              <div
                key={loc.id}
                className={`rounded-2xl border bg-white p-5 shadow-sm flex flex-col justify-between transition ${
                  loc.is_active ? 'border-slate-200 hover:border-teal-400' : 'border-slate-200 opacity-65'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-block rounded-md bg-navy-100 px-2 py-0.5 text-[11px] font-bold text-navy-900">
                        {loc.location_code}
                      </span>
                      <h3 className="mt-1.5 text-lg font-bold text-navy-900">{loc.name}</h3>
                      <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                        <MapPin className="h-3 w-3" />
                        {[loc.building, loc.floor].filter(Boolean).join(' • ') || 'Campus Zone'}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        loc.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {loc.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  {/* Mini QR Preview */}
                  {loc.qr_code?.image_url && (
                    <button
                      onClick={() => setQrLoc(loc)}
                      className="mt-4 flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5 hover:bg-teal-50/40 transition"
                    >
                      <img
                        src={loc.qr_code.image_url}
                        alt={`QR for ${loc.name}`}
                        className="h-16 w-16 rounded-lg border border-white bg-white object-contain"
                      />
                      <div className="text-left text-xs min-w-0">
                        <p className="font-bold text-navy-900">Preview & Print QR</p>
                        <p className="text-slate-500 truncate">{loc.qr_code.scan_count} total scans</p>
                        <p className="text-teal-700 font-semibold mt-0.5">
                          {loc.complaint_count} complaints ({loc.open_complaint_count} open)
                        </p>
                      </div>
                    </button>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  <button
                    onClick={() => setQrLoc(loc)}
                    className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-700"
                  >
                    <QrCode className="h-3.5 w-3.5" /> QR Code
                  </button>
                  <button
                    onClick={() => viewComplaints(loc)}
                    className="inline-flex items-center gap-1 rounded-lg bg-navy-50 px-3 py-1.5 text-xs font-semibold text-navy-900 hover:bg-navy-100"
                  >
                    <Eye className="h-3.5 w-3.5" /> Issues
                  </button>
                  <button
                    onClick={() => openEdit(loc)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    title="Edit location"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => toggleActive(loc)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                      loc.is_active
                        ? 'border-red-200 text-red-600 hover:bg-red-50'
                        : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                    }`}
                    title={loc.is_active ? 'Deactivate' : 'Activate'}
                  >
                    <Power className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Printable Poster Area (Only visible when printing) */}
      {qrLoc && (
        <div className="hidden print-only p-10 text-center">
          <img
            src={qrLoc.qr_code?.image_url}
            alt={`QR Poster ${qrLoc.name}`}
            className="mx-auto max-w-md border-4 border-navy-900 rounded-2xl"
          />
          <p className="mt-4 text-sm text-slate-600">URL: {qrLoc.qr_code?.target_url}</p>
        </div>
      )}

      {/* Add / Edit Location Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Add Campus Location'}
        subtitle="A unique QR code will be generated automatically for this location."
        size="md"
      >
        <form onSubmit={saveLocation} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">Location Code *</label>
              <input
                type="text"
                required
                value={form.location_code}
                onChange={(e) => setForm({ ...form, location_code: e.target.value.toUpperCase() })}
                placeholder="e.g., LOC-C302"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">Location Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Classroom C302"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">Building / Block</label>
              <input
                type="text"
                value={form.building}
                onChange={(e) => setForm({ ...form, building: e.target.value })}
                placeholder="Academic Block C"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">Floor</label>
              <input
                type="text"
                value={form.floor}
                onChange={(e) => setForm({ ...form, floor: e.target.value })}
                placeholder="3rd Floor"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-navy-900 mb-1">Zone</label>
              <input
                type="text"
                value={form.zone}
                onChange={(e) => setForm({ ...form, zone: e.target.value })}
                placeholder="Academic / Residential / Labs / Outdoor"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-navy-900 mb-1">Description</label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-navy-900 px-5 py-2 text-sm font-bold text-white hover:bg-navy-800 disabled:opacity-60"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create & Generate QR'}
            </button>
          </div>
        </form>
      </Modal>

      {/* QR Code Preview Modal */}
      <Modal
        open={!!qrLoc}
        onClose={() => setQrLoc(null)}
        title={qrLoc ? `QR Code — ${qrLoc.name}` : ''}
        subtitle={qrLoc ? `Location ID: ${qrLoc.location_code} • ${qrLoc.qr_code?.scan_count || 0} scans` : ''}
        size="md"
      >
        {qrLoc && (
          <div className="space-y-4 text-center">
            {qrLoc.qr_code?.image_url ? (
              <img
                src={`${qrLoc.qr_code.image_url}?t=${qrLoc.qr_code.updated_at || Date.now()}`}
                alt={`QR ${qrLoc.name}`}
                className="mx-auto max-h-80 rounded-2xl border border-slate-200 shadow-sm"
              />
            ) : (
              <p className="py-8 text-sm text-slate-500">No QR image generated yet.</p>
            )}

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-left text-xs break-all">
              <p className="font-bold text-navy-900 mb-0.5">Encoded Target URL:</p>
              <a
                href={qrLoc.qr_code?.target_url}
                target="_blank"
                rel="noreferrer"
                className="text-teal-700 hover:underline"
              >
                {qrLoc.qr_code?.target_url}
              </a>
            </div>

            <div className="flex flex-wrap justify-center gap-2.5 pt-2">
              <button
                onClick={() => downloadQr(qrLoc)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-navy-800"
              >
                <Download className="h-4 w-4" /> Download PNG
              </button>
              <button
                onClick={printPoster}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-700"
              >
                <Printer className="h-4 w-4" /> Print Poster
              </button>
              <button
                disabled={regenerating}
                onClick={() => regenerateQr(qrLoc)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${regenerating ? 'animate-spin' : ''}`} /> Regenerate URL
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Location Complaints Modal */}
      <Modal
        open={!!locComplaintsTarget}
        onClose={() => setLocComplaintsTarget(null)}
        title={`Complaints at ${locComplaintsTarget?.name}`}
        subtitle={`${locComplaints.length} complaint(s) recorded`}
        size="lg"
      >
        {loadingLocCmp ? (
          <PageLoader label="Fetching complaints..." />
        ) : locComplaints.length === 0 ? (
          <EmptyState title="No complaints for this location yet" />
        ) : (
          <div className="divide-y divide-slate-100">
            {locComplaints.map((c) => (
              <div key={c.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-teal-700">{c.complaint_id}</span>
                    <StatusBadge status={c.status} />
                    <PriorityBadge priority={c.priority} />
                  </div>
                  <p className="text-sm font-semibold text-navy-900 mt-1">{c.title}</p>
                  <p className="text-xs text-slate-500">
                    {c.category_name} • By {c.student_name}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}
