import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { formatDateTime } from './ProgressTimeline';

export default function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const ref = useRef(null);

  const fetchNotifs = useCallback(async () => {
    try {
      const res = await api.get('/notifications/');
      setItems(res.data.results || []);
      setUnread(res.data.unread_count || 0);
    } catch {
      // ignore polling errors
    }
  }, []);

  useEffect(() => {
    fetchNotifs();
    const interval = setInterval(fetchNotifs, 20000);
    return () => clearInterval(interval);
  }, [fetchNotifs]);

  useEffect(() => {
    const onOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const markRead = async (id) => {
    try {
      await api.post(`/notifications/${id}/read/`);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
      setUnread((prev) => Math.max(0, prev - 1));
    } catch {
      // ignore
    }
  };

  const markAllRead = async () => {
    try {
      await api.post('/notifications/read-all/');
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnread(0);
    } catch {
      // ignore
    }
  };

  const notifPath =
    user?.role === 'admin'
      ? '/admin/notifications'
      : user?.role === 'staff'
      ? '/staff/notifications'
      : '/student/notifications';

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => {
          setOpen((v) => !v);
          if (!open) fetchNotifs();
        }}
        className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 hover:text-navy-900 transition"
        aria-label="Notifications"
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white shadow">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-xl z-50 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 bg-navy-50/60">
            <div>
              <h3 className="text-sm font-bold text-navy-900">Notifications</h3>
              <p className="text-xs text-slate-500">{unread} unread</p>
            </div>
            {unread > 0 && (
              <button
                onClick={markAllRead}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-teal-700 hover:bg-teal-50"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {items.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">No notifications yet.</p>
            ) : (
              items.slice(0, 8).map((n) => (
                <button
                  key={n.id}
                  onClick={() => {
                    if (!n.is_read) markRead(n.id);
                    setOpen(false);
                    if (n.complaint_code && user?.role === 'student') {
                      navigate(`/student/track?id=${n.complaint_code}`);
                    } else if (n.complaint_code && user?.role === 'admin') {
                      navigate(`/admin/complaints?search=${n.complaint_code}`);
                    } else if (n.complaint_code && user?.role === 'staff') {
                      navigate(`/staff/tasks?search=${n.complaint_code}`);
                    }
                  }}
                  className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition ${
                    n.is_read ? 'bg-white' : 'bg-teal-50/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className={`text-xs font-semibold ${n.is_read ? 'text-slate-700' : 'text-navy-900'}`}>
                      {n.title}
                    </p>
                    {!n.is_read && <span className="mt-1 h-2 w-2 rounded-full bg-teal-600 shrink-0" />}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">{n.message}</p>
                  <p className="mt-1 text-[10px] text-slate-400">{formatDateTime(n.created_at)}</p>
                </button>
              ))
            )}
          </div>
          <div className="border-t border-slate-100 bg-slate-50 px-4 py-2 text-center">
            <button
              onClick={() => {
                setOpen(false);
                navigate(notifPath);
              }}
              className="text-xs font-semibold text-navy-800 hover:text-teal-700"
            >
              View all notifications
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
