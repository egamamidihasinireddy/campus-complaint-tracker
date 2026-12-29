import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  QrCode,
  ShieldAlert,
  Clock,
  CheckCircle2,
  BarChart3,
  ArrowRight,
  ScanLine,
  FileText,
  Wrench,
  Star,
  Zap,
  Droplets,
  Wifi,
  Building2,
  Sparkles,
  Bus,
  PhoneCall,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const { isAuthenticated, user, getHomePathForRole } = useAuth();
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    api
      .get('/public/summary/')
      .then((res) => setSummary(res.data))
      .catch(() => {});
  }, []);

  const steps = [
    {
      num: '01',
      title: 'Scan Location QR',
      desc: 'Scan the unique QR code posted in your hostel, classroom, lab, washroom, canteen, or bus.',
      icon: ScanLine,
    },
    {
      num: '02',
      title: 'Submit Issue Details',
      desc: 'Location auto-fills immediately. Describe the problem, upload an optional photo, and get smart priority suggestions.',
      icon: FileText,
    },
    {
      num: '03',
      title: 'Track & Resolve',
      desc: 'Admin assigns the right maintenance technician. Track real-time progress with notifications and resolution proof.',
      icon: Wrench,
    },
    {
      num: '04',
      title: 'Verify & Rate',
      desc: 'Rate resolution from 1 to 5 stars to close the ticket, or reopen it immediately if the issue persists.',
      icon: Star,
    },
  ];

  const categories = [
    { name: 'Electrical', icon: Zap, color: 'bg-amber-50 text-amber-700 border-amber-200' },
    { name: 'Plumbing & Water', icon: Droplets, color: 'bg-sky-50 text-sky-700 border-sky-200' },
    { name: 'IT & Wi-Fi', icon: Wifi, color: 'bg-teal-50 text-teal-700 border-teal-200' },
    { name: 'Safety & Security', icon: ShieldAlert, color: 'bg-red-50 text-red-700 border-red-200' },
    { name: 'Infrastructure', icon: Building2, color: 'bg-navy-50 text-navy-800 border-navy-200' },
    { name: 'Cleanliness', icon: Sparkles, color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    { name: 'Transportation', icon: Bus, color: 'bg-orange-50 text-orange-700 border-orange-200' },
    { name: 'Furniture & More', icon: Wrench, color: 'bg-slate-100 text-slate-700 border-slate-200' },
  ];

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8 py-3.5">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-teal-400 shadow-sm">
              <QrCode className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <span className="block text-base font-extrabold tracking-tight text-navy-900">
                Campus Complaint Tracker
              </span>
              <span className="block text-[11px] font-medium text-teal-700">
                QR-Enabled Issue Resolution
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#how-it-works" className="hover:text-navy-900 transition">How It Works</a>
            <a href="#features" className="hover:text-navy-900 transition">Features</a>
            <a href="#categories" className="hover:text-navy-900 transition">Categories</a>
          </nav>

          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <Link
                to={getHomePathForRole(user?.role)}
                className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 transition"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-navy-900 hover:bg-slate-50 transition"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="rounded-xl bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 transition"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 text-white">
        <div className="absolute -top-24 -right-24 h-96 w-96 rounded-full bg-teal-500/20 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 -left-24 h-80 w-80 rounded-full bg-sky-500/10 blur-3xl pointer-events-none" />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 lg:py-28 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/15 px-3.5 py-1 text-xs font-semibold text-teal-200">
              <QrCode className="h-3.5 w-3.5" />
              Smart Campus Maintenance & Safety Platform
            </span>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.1]">
              Report Campus Issues in <span className="text-teal-400">One QR Scan.</span>
            </h1>
            <p className="max-w-2xl text-base sm:text-lg text-slate-200 leading-relaxed">
              A transparent, accountability-driven complaint tracker connecting students,
              maintenance staff, and campus administrators. Scan location QR codes to report
              electrical, plumbing, sanitation, IT, or safety issues and track resolution in real time.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link
                to="/report"
                className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-6 py-3.5 text-sm font-bold text-navy-950 shadow-lg shadow-teal-900/30 hover:bg-teal-400 transition"
              >
                <FileText className="h-4 w-4" />
                Report a Complaint
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white hover:bg-white/20 transition"
              >
                Portal Login
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-xl px-4 py-3.5 text-sm font-semibold text-teal-300 hover:text-white transition"
              >
                Student Sign Up
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-white/15 bg-white/10 backdrop-blur-md p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/15 pb-4 mb-5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-teal-300">
                    Live Campus Snapshot
                  </p>
                  <p className="text-lg font-bold text-white">Real-Time Database Metrics</p>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-500/20 text-teal-300">
                  <BarChart3 className="h-6 w-6" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-2xl bg-navy-950/50 p-4 border border-white/10">
                  <p className="text-2xl sm:text-3xl font-extrabold text-white">
                    {summary ? summary.total_complaints : '—'}
                  </p>
                  <p className="mt-1 text-xs text-slate-300">Total Complaints Logged</p>
                </div>
                <div className="rounded-2xl bg-navy-950/50 p-4 border border-white/10">
                  <p className="text-2xl sm:text-3xl font-extrabold text-emerald-400">
                    {summary ? `${summary.resolution_rate}%` : '—'}
                  </p>
                  <p className="mt-1 text-xs text-slate-300">Resolution Rate</p>
                </div>
                <div className="rounded-2xl bg-navy-950/50 p-4 border border-white/10">
                  <p className="text-2xl sm:text-3xl font-extrabold text-teal-300">
                    {summary ? summary.active_locations : '—'}
                  </p>
                  <p className="mt-1 text-xs text-slate-300">QR-Tagged Locations</p>
                </div>
                <div className="rounded-2xl bg-navy-950/50 p-4 border border-white/10">
                  <p className="text-2xl sm:text-3xl font-extrabold text-amber-300">
                    {summary ? `${summary.avg_resolution_hours}h` : '—'}
                  </p>
                  <p className="mt-1 text-xs text-slate-300">Avg Resolution Time</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Emergency Notice Strip */}
      <div className="border-b border-red-200 bg-red-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-center gap-2 text-center text-xs sm:text-sm text-red-900">
          <PhoneCall className="h-4 w-4 text-red-600 shrink-0" />
          <span className="font-bold">Immediate Safety Hazard?</span>
          <span>
            For gas leaks, fire, exposed live wires, or medical emergencies, call Campus Security
            (Ext. 100) or Emergency Services (112) immediately.
          </span>
        </div>
      </div>

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs font-bold uppercase tracking-widest text-teal-600">Simple 4-Step Flow</p>
          <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold text-navy-900">How It Works</h2>
          <p className="mt-3 text-slate-600">
            Designed so students can report an issue in under 30 seconds while administrators
            maintain complete SLA visibility.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {steps.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.num}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:shadow-md hover:border-teal-300 transition"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-navy-900 text-teal-400">
                    <Icon className="h-6 w-6" />
                  </div>
                  <span className="text-3xl font-extrabold text-slate-200">{s.num}</span>
                </div>
                <h3 className="text-lg font-bold text-navy-900">{s.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{s.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Key Features */}
      <section id="features" className="bg-slate-50 border-y border-slate-200/80 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-3 gap-8">
            <div className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700 mb-4">
                <QrCode className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold text-navy-900">Unique Location QR Posters</h3>
              <p className="mt-2 text-sm text-slate-600">
                Admins generate, preview, download PNG, and print branded QR codes for every hostel,
                classroom, lab, washroom, canteen, bus, and parking area.
              </p>
            </div>
            <div className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700 mb-4">
                <Clock className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold text-navy-900">Smart Priority & Escalation</h3>
              <p className="mt-2 text-sm text-slate-600">
                Rule-based priority recommendations flag critical safety hazards immediately and
                automatically surface overdue tickets exceeding SLA targets.
              </p>
            </div>
            <div className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 mb-4">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold text-navy-900">Role-Based Accountability</h3>
              <p className="mt-2 text-sm text-slate-600">
                Dedicated portals for Students, Maintenance Staff, and Administrators with proof of
                resolution uploads, audit trails, feedback ratings, and live analytics.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section id="categories" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h2 className="text-3xl font-extrabold text-navy-900">Covered Campus Categories</h2>
          <p className="mt-2 text-slate-600">
            Every maintenance, safety, sanitation, IT, and infrastructure concern under one roof.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {categories.map((c) => {
            const Icon = c.icon;
            return (
              <div
                key={c.name}
                className={`flex items-center gap-3 rounded-xl border px-4 py-3.5 ${c.color}`}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span className="text-sm font-semibold">{c.name}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-navy-950 text-slate-300 py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-500 text-navy-950">
              <QrCode className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold text-white">Campus Complaint Tracker with QR</span>
          </div>
          <p className="text-xs text-slate-400">
            Transparent campus maintenance • React + Tailwind CSS + Django REST Framework
          </p>
        </div>
      </footer>
    </div>
  );
}
