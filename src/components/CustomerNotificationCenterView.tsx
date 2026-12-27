'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  CheckCheck,
  CheckCircle2,
  ChevronRight,
  PauseCircle,
  RefreshCw,
  Sparkles,
  Truck,
  AlertTriangle,
  Ban,
  Megaphone,
} from 'lucide-react';
import type { CustomerNotificationItem } from '@/lib/notificationStorage';
import {
  getNotificationActionLabel,
  getNotificationCategoryLabel,
  resolveNotificationTarget,
} from '@/utils/notificationLinks';

interface CustomerNotificationCenterViewProps {
  customerMobile: string;
  customerName: string;
  onNavigateTarget: (actionUrl: string) => void;
}

type CenterFilter = 'all' | 'unread' | 'deliveries' | 'schedule' | 'rewards';

function formatRelative(iso: string): string {
  const secs = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (secs < 60) return 'Just now';
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function getIcon(category: CustomerNotificationItem['category']) {
  switch (category) {
    case 'out_for_delivery':
      return <Truck className="w-5 h-5 text-[#134E26]" />;
    case 'delivered':
      return <CheckCircle2 className="w-5 h-5 text-emerald-600" />;
    case 'not_delivered':
      return <AlertTriangle className="w-5 h-5 text-red-600" />;
    case 'meal_pause':
      return <PauseCircle className="w-5 h-5 text-amber-600" />;
    case 'cancellation':
      return <Ban className="w-5 h-5 text-red-600" />;
    case 'loyalty':
      return <Sparkles className="w-5 h-5 text-[#D49B35]" />;
    default:
      return <Megaphone className="w-5 h-5 text-[#0B261A]" />;
  }
}

export const CustomerNotificationCenterView: React.FC<CustomerNotificationCenterViewProps> = ({
  customerMobile,
  customerName,
  onNavigateTarget,
}) => {
  const [notifications, setNotifications] = useState<CustomerNotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<CenterFilter>('all');
  const [localReadIds, setLocalReadIds] = useState<string[]>([]);

  const cleanMob = (customerMobile || '').replace(/\D/g, '').slice(-10);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('stuvvy_read_notif_ids') || '[]');
      if (Array.isArray(saved)) setLocalReadIds(saved);
    } catch {
      // ignore
    }
  }, []);

  const fetchNotifications = async () => {
    if (!cleanMob) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const qs = new URLSearchParams({ mobile: cleanMob, name: customerName || '' });
      const res = await fetch(`/api/notifications?${qs.toString()}`, { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data.success) {
        setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        fetchNotifications();
      }
    }, 10000);
    const onRefresh = () => fetchNotifications();
    window.addEventListener('stuvvy-customer-notifications-refresh', onRefresh);
    window.addEventListener('focus', onRefresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('stuvvy-customer-notifications-refresh', onRefresh);
      window.removeEventListener('focus', onRefresh);
    };
  }, [cleanMob, customerName]);

  const readSet = useMemo(() => new Set(localReadIds), [localReadIds]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.readByCustomer && !readSet.has(n.id)).length,
    [notifications, readSet]
  );

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      const isRead = n.readByCustomer || readSet.has(n.id);
      if (filter === 'unread') return !isRead;
      if (filter === 'deliveries') {
        return n.category === 'out_for_delivery' || n.category === 'delivered' || n.category === 'not_delivered';
      }
      if (filter === 'schedule') {
        return n.category === 'meal_pause' || n.category === 'cancellation';
      }
      if (filter === 'rewards') {
        return n.category === 'loyalty' || n.category === 'announcement';
      }
      return true;
    });
  }, [notifications, filter, readSet]);

  const handleMarkAllRead = async () => {
    const ids = notifications.map((n) => n.id);
    const merged = Array.from(new Set([...localReadIds, ...ids])).slice(-200);
    setLocalReadIds(merged);
    try {
      localStorage.setItem('stuvvy_read_notif_ids', JSON.stringify(merged));
    } catch {
      // ignore
    }
    if (!cleanMob) return;
    await fetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'mark_read',
        mobile: cleanMob,
        name: customerName || '',
        notificationIds: ids,
      }),
    }).catch(() => {});
    fetchNotifications();
  };

  const handleOpenNotification = (item: CustomerNotificationItem) => {
    const merged = Array.from(new Set([...localReadIds, item.id])).slice(-200);
    setLocalReadIds(merged);
    try {
      localStorage.setItem('stuvvy_read_notif_ids', JSON.stringify(merged));
    } catch {
      // ignore
    }

    if (!item.readByCustomer && cleanMob) {
      fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'mark_read',
          mobile: cleanMob,
          name: customerName || '',
          notificationIds: [item.id],
        }),
      }).catch(() => {});
    }

    const targetUrl = resolveNotificationTarget(item);
    onNavigateTarget(targetUrl);
  };

  return (
    <div className="bg-white border border-[#E4D9C5] rounded-2xl p-4 sm:p-8 shadow-sm space-y-5 text-left">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-100 pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#EAF7EE] text-[#134E26] border border-[#C9E7D2] mb-1">
            <BellRing className="w-3 h-3" />
            <span>Customer Notification Center</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black font-heading text-zinc-950">
            Notifications
          </h2>
          <p className="text-xs text-zinc-500 font-medium mt-0.5">
            Tap any notification card to open your live delivery tracker, meal scheduler, Stuvvy Card, or subscription ledger.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap self-start sm:self-center">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="px-3.5 py-2 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark All Read ({unreadCount})</span>
            </button>
          )}
          <button
            type="button"
            onClick={fetchNotifications}
            className="px-3.5 py-2 rounded-xl bg-[#F2E9D5] hover:bg-[#F2E9D5] border border-[#E4D9C5] text-[#0B261A] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Category Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        {(
          [
            { id: 'all', label: `All (${notifications.length})` },
            { id: 'unread', label: `Unread (${unreadCount})` },
            { id: 'deliveries', label: 'Deliveries' },
            { id: 'schedule', label: 'Meal Schedule' },
            { id: 'rewards', label: 'Rewards & Announcements' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3 py-1.5 rounded-full text-xs font-black cursor-pointer transition-colors border ${
              filter === tab.id
                ? 'bg-[#DCF2E3] text-[#144D2E] border-[#82CAA0]'
                : 'bg-[#FAF8F2] text-[#4D6155] border-[#E4DCCB] hover:bg-[#EFF7F1]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Cards List */}
      {loading && notifications.length === 0 ? (
        <div className="py-12 text-center space-y-2 text-xs text-zinc-500 font-bold">
          <RefreshCw className="w-6 h-6 animate-spin text-[#0B261A] mx-auto" />
          <div>Loading your notifications...</div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-12 text-center space-y-2 bg-[#FBF7EE] rounded-2xl border border-[#F2E9D5]">
          <Bell className="w-8 h-8 text-zinc-300 mx-auto" />
          <div className="text-sm font-black text-zinc-800">No Notifications Here</div>
          <p className="text-xs text-zinc-500 max-w-md mx-auto">
            Delivery dispatches, meal schedule extensions, and reward alerts will appear here with direct links.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const isRead = item.readByCustomer || readSet.has(item.id);
            const targetUrl = resolveNotificationTarget(item);
            const actionLabel = getNotificationActionLabel(targetUrl, item.category);
            const categoryLabel = getNotificationCategoryLabel(item.category);

            return (
              <div
                key={item.id}
                onClick={() => handleOpenNotification(item)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleOpenNotification(item);
                  }
                }}
                className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isRead
                    ? 'bg-white border-[#EAE6DF] hover:border-[#82CAA0]/50'
                    : 'bg-[#EAF7EE]/55 border-[#BBF7D0] hover:border-[#82CAA0] shadow-2xs'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] flex items-center justify-center shrink-0">
                    {getIcon(item.category)}
                  </div>
                  <div className="min-w-0 space-y-1 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-white border border-[#E4D9C5] text-[#0B261A]">
                        {categoryLabel}
                      </span>
                      {!isRead && (
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#EA7317] text-white">
                          New
                        </span>
                      )}
                      <span className="text-[11px] font-semibold text-[#777B70]">
                        {formatRelative(item.createdAt)} •{' '}
                        {new Date(item.createdAt).toLocaleString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <h3 className="text-sm font-black text-[#181A18] break-words">{item.title}</h3>
                    <p className="text-xs text-[#525B55] leading-relaxed break-words">{item.message}</p>
                  </div>
                </div>

                <span className="px-3.5 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-xs font-black inline-flex items-center justify-center gap-1.5 shrink-0 self-start sm:self-center">
                  <span>{actionLabel}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
