import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { QrCode, ArrowRight, Eye, EyeOff, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractErrorMessage } from '../api/client';

const DEPARTMENTS = [
  'CSE',
  'IT',
  'ECE',
  'EEE',
  'ME',
  'CE',
  'AI & DS',
  'MBA',
  'Science & Humanities',
];

const YEARS = ['1st Year', '2nd Year', '3rd Year', '4th Year', 'PG / Masters'];

export default function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextUrl = searchParams.get('next');

  const [form, setForm] = useState({
    full_name: '',
    roll_number: '',
    email: '',
    department: 'CSE',
    year: '1st Year',
    phone: '',
    password: '',
    confirm_password: '',
  });
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const update = (k, v) => setForm((prev) => ({ ...prev, [k]: v }));

  const pwdValid = form.password.length >= 8;
  const pwdMatch = form.password && form.password === form.confirm_password;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!pwdValid) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (!pwdMatch) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await register(form);
      toast.success('Registration complete! Welcome to Campus Complaint Tracker.');
      navigate(nextUrl && nextUrl.startsWith('/') ? nextUrl : '/student', { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Registration failed. Please check the fields.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-2xl">
        <div className="mb-6 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-teal-400">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-extrabold text-navy-900">Campus Complaint Tracker</p>
              <p className="text-xs text-teal-700 font-medium">Student Account Registration</p>
            </div>
          </Link>
          <Link to="/login" className="text-sm font-semibold text-navy-800 hover:text-teal-700">
            Already registered? Login
          </Link>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-5"
        >
          <div>
            <h1 className="text-2xl font-extrabold text-navy-900">Create Student Account</h1>
            <p className="mt-1 text-sm text-slate-500">
              Register with your roll number and college email to report and track campus issues.
              Staff & Admin accounts are created by the administrator.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-navy-900 mb-1.5">Full Name *</label>
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) => update('full_name', e.target.value)}
                placeholder="e.g., Aarav Mehta"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-navy-900 mb-1.5">Roll Number *</label>
              <input
                type="text"
                required
                value={form.roll_number}
                onChange={(e) => update('roll_number', e.target.value.toUpperCase())}
                placeholder="e.g., 2024CSE042"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm uppercase outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold text-navy-900 mb-1.5">College Email *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => update('email', e.target.value)}
                placeholder="student@campus.edu"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-navy-900 mb-1.5">Department *</label>
              <select
                value={form.department}
                onChange={(e) => update('department', e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100 bg-white"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-navy-900 mb-1.5">Academic Year *</label>
              <select
                value={form.year}
                onChange={(e) => update('year', e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100 bg-white"
              >
                {YEARS.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold text-navy-900 mb-1.5">Phone (Optional)</label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => update('phone', e.target.value)}
                placeholder="10-digit mobile number"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-navy-900 mb-1.5">Password *</label>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  required
                  value={form.password}
                  onChange={(e) => update('password', e.target.value)}
                  placeholder="Min. 8 characters"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-navy-900 mb-1.5">Confirm Password *</label>
              <input
                type={showPwd ? 'text' : 'password'}
                required
                value={form.confirm_password}
                onChange={(e) => update('confirm_password', e.target.value)}
                placeholder="Re-enter password"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 text-xs">
            <span className={`inline-flex items-center gap-1 ${pwdValid ? 'text-emerald-700 font-semibold' : 'text-slate-400'}`}>
              <CheckCircle2 className="h-3.5 w-3.5" /> At least 8 characters
            </span>
            <span className={`inline-flex items-center gap-1 ${pwdMatch ? 'text-emerald-700 font-semibold' : 'text-slate-400'}`}>
              <CheckCircle2 className="h-3.5 w-3.5" /> Passwords match
            </span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-navy-900 py-3.5 text-sm font-bold text-white hover:bg-navy-800 transition disabled:opacity-60"
          >
            {submitting ? 'Creating account...' : 'Register Student Account'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
