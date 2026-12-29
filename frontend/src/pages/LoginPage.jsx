import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  QrCode,
  Eye,
  EyeOff,
  GraduationCap,
  Wrench,
  ShieldCheck,
  ArrowRight,
  Info,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractErrorMessage } from '../api/client';

const ROLE_TABS = [
  { id: 'student', label: 'Student', icon: GraduationCap, demoEmail: 'student1@campus.edu', demoPass: 'Student@123' },
  { id: 'staff', label: 'Staff', icon: Wrench, demoEmail: 'staff1@campus.edu', demoPass: 'Staff@123' },
  { id: 'admin', label: 'Admin', icon: ShieldCheck, demoEmail: 'admin@campus.edu', demoPass: 'Admin@123' },
];

export default function LoginPage() {
  const { login, getHomePathForRole } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextUrl = searchParams.get('next');

  const [role, setRole] = useState('student');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [showDemo, setShowDemo] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email.trim(), password, role);
      toast.success(`Welcome back, ${user.full_name}!`);
      if (nextUrl && nextUrl.startsWith('/')) {
        navigate(nextUrl, { replace: true });
      } else {
        navigate(getHomePathForRole(user.role), { replace: true });
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid credentials. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (tab) => {
    setRole(tab.id);
    setEmail(tab.demoEmail);
    setPassword(tab.demoPass);
    setError('');
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-slate-50">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex flex-col justify-between bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 p-12 text-white relative overflow-hidden">
        <div className="absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-teal-500/20 blur-3xl" />
        <Link to="/" className="flex items-center gap-3 relative z-10">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-500 text-navy-950">
            <QrCode className="h-6 w-6" />
          </div>
          <div>
            <p className="text-lg font-extrabold tracking-tight">Campus Complaint Tracker</p>
            <p className="text-xs text-teal-300 font-medium">QR-Enabled Maintenance & Safety</p>
          </div>
        </Link>

        <div className="relative z-10 max-w-md space-y-5">
          <h1 className="text-4xl font-extrabold leading-tight">
            Transparent tracking from <span className="text-teal-400">QR scan</span> to resolution.
          </h1>
          <p className="text-slate-300 leading-relaxed">
            Sign in using your assigned campus role to submit complaints, resolve maintenance tasks,
            manage QR posters, or inspect real-time analytics.
          </p>
          <div className="space-y-3 pt-2 text-sm text-slate-200">
            <div className="flex items-center gap-3">
              <span className="h-2 w-2 rounded-full bg-teal-400" />
              Role-based access for Students, Maintenance Staff & Admins
            </div>
            <div className="flex items-center gap-3">
              <span className="h-2 w-2 rounded-full bg-teal-400" />
              Real-time status timelines, proof uploads & notifications
            </div>
            <div className="flex items-center gap-3">
              <span className="h-2 w-2 rounded-full bg-teal-400" />
              Smart priority detection & automated SLA escalation alerts
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          Admin & Maintenance Staff accounts are provisioned by the campus administrator.
        </p>
      </div>

      {/* Right Login Form */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden flex items-center gap-2.5 mb-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900 text-teal-400">
              <QrCode className="h-5 w-5" />
            </div>
            <span className="text-base font-bold text-navy-900">Campus Complaint Tracker</span>
          </div>

          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900">Sign in to Portal</h2>
            <p className="mt-1.5 text-sm text-slate-500">
              {nextUrl?.includes('/report')
                ? 'Please sign in to submit your complaint for the scanned QR location.'
                : 'Select your role and enter your campus credentials.'}
            </p>
          </div>

          {/* Role Tabs */}
          <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-200/70 p-1.5">
            {ROLE_TABS.map((t) => {
              const Icon = t.icon;
              const active = role === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setRole(t.id);
                    setError('');
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs sm:text-sm font-semibold transition ${
                    active
                      ? 'bg-navy-900 text-white shadow-sm'
                      : 'text-slate-600 hover:text-navy-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {t.label}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold text-navy-900 mb-1.5">
                College Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@campus.edu"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-navy-900 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-navy-900 py-3 text-sm font-bold text-white shadow-sm hover:bg-navy-800 transition disabled:opacity-60"
            >
              {submitting ? 'Signing in...' : `Sign in as ${role.charAt(0).toUpperCase() + role.slice(1)}`}
              <ArrowRight className="h-4 w-4" />
            </button>

            <div className="text-center pt-1">
              <p className="text-sm text-slate-600">
                New student?{' '}
                <Link
                  to={nextUrl ? `/register?next=${encodeURIComponent(nextUrl)}` : '/register'}
                  className="font-semibold text-teal-700 hover:text-teal-800"
                >
                  Create student account
                </Link>
              </p>
            </div>
          </form>

          {/* Local Demo Helper */}
          <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-4">
            <button
              type="button"
              onClick={() => setShowDemo((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-bold text-teal-900"
            >
              <span className="inline-flex items-center gap-1.5">
                <Info className="h-4 w-4 text-teal-700" />
                Local Evaluation Demo Credentials
              </span>
              <span>{showDemo ? 'Hide' : 'Show'}</span>
            </button>
            {showDemo && (
              <div className="mt-3 space-y-2">
                <p className="text-[11px] text-teal-800">
                  Click any role below to auto-fill seeded local demo credentials:
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {ROLE_TABS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => fillDemo(t)}
                      className="rounded-lg border border-teal-300 bg-white px-2.5 py-2 text-xs font-semibold text-navy-900 hover:bg-teal-100 transition"
                    >
                      Use {t.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
