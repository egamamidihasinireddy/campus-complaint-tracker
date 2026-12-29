import React, { useState } from 'react';
import { Save, Lock } from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import AppLayout from '../../components/layout/AppLayout';
import { RoleBadge } from '../../components/ui/Badges';

export default function ProfilePage() {
  const { user, refreshProfile } = useAuth();
  const toast = useToast();

  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    department: user?.department || '',
    year: user?.year || '',
    phone: user?.phone || '',
    specialization: user?.specialization || '',
  });
  const [saving, setSaving] = useState(false);

  const [pwdForm, setPwdForm] = useState({
    old_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [changingPwd, setChangingPwd] = useState(false);

  const saveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch('/auth/me/', form);
      await refreshProfile();
      toast.success('Profile updated successfully.');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (pwdForm.new_password !== pwdForm.confirm_password) {
      toast.error('New passwords do not match.');
      return;
    }
    setChangingPwd(true);
    try {
      await api.post('/auth/change-password/', pwdForm);
      setPwdForm({ old_password: '', new_password: '', confirm_password: '' });
      toast.success('Password changed successfully.');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setChangingPwd(false);
    }
  };

  return (
    <AppLayout title="My Profile" subtitle="Manage your personal information and account password">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-navy-900 text-teal-400 text-xl font-extrabold uppercase shrink-0">
            {user?.full_name?.slice(0, 2)}
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-navy-900">{user?.full_name}</h2>
            <p className="text-sm text-slate-500">{user?.email}</p>
            <div className="mt-1.5 flex items-center gap-2 flex-wrap">
              <RoleBadge role={user?.role} />
              {user?.roll_number && (
                <span className="text-xs font-semibold text-slate-600">Roll: {user.roll_number}</span>
              )}
              {user?.employee_id && (
                <span className="text-xs font-semibold text-slate-600">ID: {user.employee_id}</span>
              )}
            </div>
          </div>
        </div>

        <form onSubmit={saveProfile} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-navy-900">Account Details</h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
              <input
                type="text"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600"
              />
            </div>
            {user?.role === 'student' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Academic Year</label>
                <input
                  type="text"
                  value={form.year}
                  onChange={(e) => setForm({ ...form, year: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Specialization</label>
                <input
                  type="text"
                  value={form.specialization}
                  onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600"
                />
              </div>
            )}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-navy-800 disabled:opacity-60"
          >
            <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>

        <form onSubmit={changePassword} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-navy-900 flex items-center gap-2">
            <Lock className="h-4 w-4 text-teal-600" /> Change Password
          </h3>
          <div className="grid sm:grid-cols-3 gap-4">
            <input
              type="password"
              required
              placeholder="Current password"
              value={pwdForm.old_password}
              onChange={(e) => setPwdForm({ ...pwdForm, old_password: e.target.value })}
              className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600"
            />
            <input
              type="password"
              required
              placeholder="New password (8+ chars)"
              value={pwdForm.new_password}
              onChange={(e) => setPwdForm({ ...pwdForm, new_password: e.target.value })}
              className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600"
            />
            <input
              type="password"
              required
              placeholder="Confirm new password"
              value={pwdForm.confirm_password}
              onChange={(e) => setPwdForm({ ...pwdForm, confirm_password: e.target.value })}
              className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600"
            />
          </div>
          <button
            type="submit"
            disabled={changingPwd}
            className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-60"
          >
            {changingPwd ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </AppLayout>
  );
}
