import React, { useCallback, useEffect, useState } from 'react';
import { UserPlus, Search, Power, CheckCircle2 } from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import AppLayout from '../../components/layout/AppLayout';
import { PageLoader, EmptyState } from '../../components/ui/Loader';
import { RoleBadge } from '../../components/ui/Badges';
import { Modal } from '../../components/ui/Modal';

export default function AdminUsersPage() {
  const toast = useToast();
  const [roleTab, setRoleTab] = useState('staff');
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    role: 'staff',
    employee_id: '',
    department: 'Maintenance',
    specialization: 'Electrical',
    phone: '',
    password: '',
  });
  const [saving, setSaving] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = { role: roleTab };
      if (search.trim()) params.search = search.trim();
      const res = await api.get('/admin/users/', { params });
      setUsers(res.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [roleTab, search]);

  useEffect(() => {
    const t = setTimeout(loadUsers, 250);
    return () => clearTimeout(t);
  }, [loadUsers]);

  const toggleActive = async (u) => {
    try {
      await api.patch(`/admin/users/${u.id}/`, { is_active: !u.is_active });
      toast.success(`${u.full_name} ${!u.is_active ? 'activated' : 'deactivated'}.`);
      loadUsers();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const approveUser = async (u) => {
    try {
      await api.patch(`/admin/users/${u.id}/`, { is_approved: true });
      toast.success(`${u.full_name} approved.`);
      loadUsers();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/admin/users/', { ...form, is_approved: true, is_active: true });
      toast.success(`${form.role === 'admin' ? 'Admin' : 'Staff'} account created!`);
      setCreateOpen(false);
      setForm({
        full_name: '',
        email: '',
        role: 'staff',
        employee_id: '',
        department: 'Maintenance',
        specialization: 'Electrical',
        phone: '',
        password: '',
      });
      loadUsers();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout
      title="Users & Staff Management"
      subtitle="Create maintenance staff accounts, approve access, and manage registered students"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            {['staff', 'student', 'admin'].map((tab) => (
              <button
                key={tab}
                onClick={() => setRoleTab(tab)}
                className={`rounded-xl px-4 py-2 text-xs font-bold capitalize transition ${
                  roleTab === tab ? 'bg-navy-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab === 'staff' ? 'Maintenance Staff' : tab === 'student' ? 'Students' : 'Admins'}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 flex-1 justify-end min-w-[240px]">
            <div className="relative flex-1 max-w-xs">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email, roll/ID..."
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm outline-none focus:border-teal-600"
              />
            </div>
            <button
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-sm font-bold text-white hover:bg-teal-700"
            >
              <UserPlus className="h-4 w-4" /> Add Staff / Admin
            </button>
          </div>
        </div>

        {loading ? (
          <PageLoader label="Loading users..." />
        ) : users.length === 0 ? (
          <EmptyState title="No users found" />
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-navy-900 text-white text-xs uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3.5">User</th>
                    <th className="px-4 py-3.5">ID / Roll No.</th>
                    <th className="px-4 py-3.5">Department / Spec.</th>
                    <th className="px-4 py-3.5">Activity</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-navy-900">{u.full_name}</p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-slate-700">
                        {u.roll_number || u.employee_id || '—'}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        <p>{u.department || '—'}</p>
                        <p className="text-slate-400">{u.specialization || u.year || ''}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        {u.role === 'student' ? (
                          <span className="font-semibold text-navy-800">{u.submitted_count} submitted</span>
                        ) : u.role === 'staff' ? (
                          <span className="font-semibold text-teal-700">
                            {u.resolved_count}/{u.assigned_count} resolved
                          </span>
                        ) : (
                          <RoleBadge role={u.role} />
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            !u.is_approved
                              ? 'bg-amber-100 text-amber-800'
                              : u.is_active
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {!u.is_approved ? 'Pending Approval' : u.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right space-x-2 whitespace-nowrap">
                        {!u.is_approved && (
                          <button
                            onClick={() => approveUser(u)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </button>
                        )}
                        <button
                          onClick={() => toggleActive(u)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                            u.is_active
                              ? 'border-red-200 text-red-600 hover:bg-red-50'
                              : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                          }`}
                        >
                          <Power className="h-3.5 w-3.5" /> {u.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Create Staff/Admin Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Staff or Admin Account"
        subtitle="Admin and maintenance staff accounts are provisioned directly by the administrator."
        size="md"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">Role *</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="staff">Maintenance Staff</option>
                <option value="admin">Administrator</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">Employee ID *</label>
              <input
                type="text"
                required
                value={form.employee_id}
                onChange={(e) => setForm({ ...form, employee_id: e.target.value.toUpperCase() })}
                placeholder="EMP-201"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-navy-900 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-navy-900 mb-1">Email Address *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">Department</label>
              <input
                type="text"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">Specialization</label>
              <input
                type="text"
                value={form.specialization}
                onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                placeholder="Electrical / Plumbing / IT"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">Phone</label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">Initial Password *</label>
              <input
                type="password"
                required
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Min. 8 chars"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-navy-900 px-5 py-2 text-sm font-bold text-white hover:bg-navy-800 disabled:opacity-50"
            >
              {saving ? 'Creating...' : 'Create Account'}
            </button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  );
}
