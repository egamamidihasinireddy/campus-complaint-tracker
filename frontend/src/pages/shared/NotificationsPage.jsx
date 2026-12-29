import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, Check } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import AppLayout from '../../components/layout/AppLayout';
import { PageLoader, EmptyState } from '../../components/ui/Loader';
import { formatDateTime } from '../../components/ui/ProgressTimeline';

export default function NotificationsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/notifications/', {
        params: onlyUnread ? { unread: 1 } : {},
      });
      setItems(res.data.results || []);
      setUnread(res.data.unread_count || 0);
    } finally {
      setLoading(false);
    }
  }, [onlyUnread]);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id) => {
    await api.post(`/notifications/${id}/read/`);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    setUnread((prev) => Math.max(0, prev - 1));
  };

  const markAllRead = async () => {
    await api.post('/notifications/read-all/');
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnread(0);
    toast.success('All notifications marked as read.');
  };

  const openComplaint = (n) => {
    if (!n.is_read) markRead(n.id);
    if (!n.complaint_code) return;
    if (user?.role === 'admin') navigate(`/admin/complaints?search=${n.complaint_code}`);
    else if (user?.role === 'staff') navigate(`/staff/tasks?search=${n.complaint_code}`);
    else navigate(`/student/track?id=${n.complaint_code}`);
  };

  return (
    <AppLayout
      title="Notifications"
      subtitle={`Stay informed on submissions, assignments, escalations, and resolutions (${unread} unread)`}
    >
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex gap-2">
            <button
              onClick={() => setOnlyUnread(false)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                !onlyUnread ? 'bg-navy-900 text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              All Notifications
            </button>
            <button
              onClick={() => setOnlyUnread(true)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                onlyUnread ? 'bg-navy-900 text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              Unread ({unread})
            </button>
          </div>
          {unread > 0 && (
            <button
              onClick={markAllRead}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700"
            >
              <CheckCheck className="h-4 w-4" /> Mark All Read
            </button>
          )}
        </div>

        {loading ? (
          <PageLoader label="Loading notifications..." />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="You're all caught up!"
            description={onlyUnread ? 'No unread notifications right now.' : 'No notifications yet.'}
          />
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm divide-y divide-slate-100 overflow-hidden">
            {items.map((n) => (
              <div
                key={n.id}
                className={`flex items-start justify-between gap-4 p-5 transition hover:bg-slate-50 ${
                  n.is_read ? 'bg-white' : 'bg-teal-50/40'
                }`}
              >
                <button
                  onClick={() => openComplaint(n)}
                  className="flex-1 text-left"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    {!n.is_read && <span className="h-2 w-2 rounded-full bg-teal-600" />}
                    <span className="text-sm font-bold text-navy-900">{n.title}</span>
                    {n.complaint_code && (
                      <span className="rounded bg-navy-100 px-1.5 py-0.5 text-[11px] font-bold text-navy-800">
                        {n.complaint_code}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{n.message}</p>
                  <p className="mt-1 text-xs text-slate-400">{formatDateTime(n.created_at)}</p>
                </button>
                {!n.is_read && (
                  <button
                    onClick={() => markRead(n.id)}
                    className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-teal-50 hover:text-teal-700"
                    title="Mark as read"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
