'use client';

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  BellRing,
  CheckCheck,
  Truck,
  CheckCircle2,
  AlertTriangle,
  PauseCircle,
  Ban,
  Sparkles,
  Megaphone,
  ChevronRight,
  X,
} from 'lucide-react';
import type { CustomerNotificationItem } from '@/lib/notificationStorage';
import {
  getNotificationActionLabel,
  getNotificationCategoryLabel,
  resolveNotificationTarget,
} from '@/utils/notificationLinks';

interface CustomerNotificationBellProps {
  customerMobile?: string;
  customerName?: string;
  onNavigateTarget?: (actionUrl?: string) => void;
  compact?: boolean;
}

type BellFilterTab = 'all' | 'deliveries' | 'schedule' | 'rewards';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = typeof window !== 'undefined' ? window.atob(base64) : '';
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function getCategoryIcon(category: CustomerNotificationItem['category']) {
  switch (category) {
    case 'out_for_delivery':
      return <Truck className="w-4 h-4 text-[#134E26]" />;
    case 'delivered':
      return <CheckCircle2 className="w-4 h-4 text-emerald-600" />;
    case 'not_delivered':
      return <AlertTriangle className="w-4 h-4 text-red-600" />;
    case 'meal_pause':
      return <PauseCircle className="w-4 h-4 text-amber-600" />;
    case 'cancellation':
      return <Ban className="w-4 h-4 text-red-600" />;
    case 'loyalty':
      return <Sparkles className="w-4 h-4 text-[#D49B35]" />;
    default:
      return <Megaphone className="w-4 h-4 text-[#0B261A]" />;
  }
}

export const CustomerNotificationBell: React.FC<CustomerNotificationBellProps> = ({
  customerMobile,
  customerName,
  onNavigateTarget,
  compact = false,
}) => {
  const router = useRouter();
  const pathname = usePathname() || '/';
  const [open, setOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState<BellFilterTab>('all');
  const [notifications, setNotifications] = useState<CustomerNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [vapidPublicKey, setVapidPublicKey] = useState('');
  const [pushState, setPushState] = useState<'unsupported' | 'prompt' | 'granted' | 'denied'>('prompt');
  const [subscribingPush, setSubscribingPush] = useState(false);
  const [pushMessage, setPushMessage] = useState('');
  const [localReadIds, setLocalReadIds] = useState<string[]>([]);
  const [mounted, setMounted] = useState(false);
  const [popoverStyle, setPopoverStyle] = useState<React.CSSProperties>({});
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const cleanMob = (customerMobile || '').replace(/\D/g, '').slice(-10);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('stuvvy_read_notif_ids') || '[]');
      if (Array.isArray(saved)) setLocalReadIds(saved);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
      setPushState('unsupported');
      return;
    }
    if (Notification.permission === 'granted') setPushState('granted');
    else if (Notification.permission === 'denied') setPushState('denied');
    else setPushState('prompt');
  }, []);

  const fetchNotifications = async () => {
    if (!cleanMob) return;
    try {
      const qs = new URLSearchParams({ mobile: cleanMob, name: customerName || '' });
      const res = await fetch(`/api/notifications?${qs.toString()}`, { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data.success) {
        setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
        if (data.vapidPublicKey) setVapidPublicKey(data.vapidPublicKey);
      }
    } catch {
      // ignore transient network glitches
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

  const updatePopoverPosition = useCallback(() => {
    if (typeof window === 'undefined' || !buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 10;

    if (vw < 640) {
      const spaceBelow = vh - rect.bottom - 14;
      const spaceAbove = rect.top - 14;
      const openAbove = spaceBelow < 240 && spaceAbove > spaceBelow;
      const top = openAbove
        ? Math.max(12, rect.top - Math.min(460, Math.max(240, spaceAbove)) - 8)
        : Math.max(12, Math.min(rect.bottom + 8, vh - 260));
      const maxHeight = openAbove
        ? Math.min(460, Math.max(240, spaceAbove))
        : Math.min(480, Math.max(240, vh - top - 12));
      setPopoverStyle({
        position: 'fixed',
        left: `${pad}px`,
        right: `${pad}px`,
        top: `${top}px`,
        maxHeight: `${maxHeight}px`,
        zIndex: 9999,
      });
      return;
    }

    const width = Math.min(410, vw - pad * 2);
    // Align cleanly under the Alerts button: extend right when space permits (e.g. inside profile toolbar)
    // so customer identity details stay visible, and right-align when near the right viewport edge (e.g. header).
    let left: number;
    if (rect.left + width <= vw - pad && rect.left < vw * 0.62) {
      left = rect.left;
    } else {
      left = rect.right - width;
    }
    left = Math.max(pad, Math.min(left, vw - width - pad));

    const spaceBelow = vh - rect.bottom - 16;
    const spaceAbove = rect.top - 16;
    if (spaceBelow >= 280 || spaceBelow >= spaceAbove) {
      const top = Math.max(12, rect.bottom + 8);
      const maxHeight = Math.min(540, Math.max(240, vh - top - 14));
      setPopoverStyle({
        position: 'fixed',
        left: `${left}px`,
        top: `${top}px`,
        width: `${width}px`,
        maxHeight: `${maxHeight}px`,
        zIndex: 9999,
      });
    } else {
      const bottom = Math.max(12, vh - rect.top + 8);
      const maxHeight = Math.min(540, Math.max(240, spaceAbove));
      setPopoverStyle({
        position: 'fixed',
        left: `${left}px`,
        bottom: `${bottom}px`,
        width: `${width}px`,
        maxHeight: `${maxHeight}px`,
        zIndex: 9999,
      });
    }
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePopoverPosition();
    const handleReposition = () => updatePopoverPosition();
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, updatePopoverPosition]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!popoverRef.current || !popoverRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    const readSet = new Set(localReadIds);
    const count = notifications.filter((n) => !n.readByCustomer && !readSet.has(n.id)).length;
    setUnreadCount(count);
  }, [notifications, localReadIds]);

  // Auto-sync browser push subscription if permission is already granted
  useEffect(() => {
    if (pushState !== 'granted' || !vapidPublicKey || !cleanMob) return;
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;

    navigator.serviceWorker.ready
      .then(async (reg) => {
        let sub = await reg.pushManager.getSubscription();
        if (!sub) {
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
          });
        }
        await fetch('/api/notifications/push-subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mobile: cleanMob,
            name: customerName || '',
            subscription: sub.toJSON(),
          }),
        });
      })
      .catch(() => {});
  }, [pushState, vapidPublicKey, cleanMob]);

  const handleEnablePush = async () => {
    if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
      setPushMessage('Install Stuvvy to your Home Screen to enable lock-screen alerts.');
      return;
    }

    setSubscribingPush(true);
    setPushMessage('');
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setPushState(permission === 'denied' ? 'denied' : 'prompt');
        setPushMessage('Notification permission was not granted. You can still view all updates here.');
        return;
      }

      setPushState('granted');
      let key = vapidPublicKey;
      if (!key) {
        const keyRes = await fetch('/api/notifications/push-subscribe', { cache: 'no-store' });
        const keyJson = await keyRes.json();
        key = keyJson.publicKey || '';
        setVapidPublicKey(key);
      }

      const reg = await navigator.serviceWorker.register('/sw.js').catch(() => navigator.serviceWorker.ready);
      const readyReg = reg || (await navigator.serviceWorker.ready);
      if (key && 'pushManager' in readyReg) {
        let sub = await readyReg.pushManager.getSubscription();
        if (!sub) {
          sub = await readyReg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(key),
          });
        }
        await fetch('/api/notifications/push-subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mobile: cleanMob,
            name: customerName || '',
            subscription: sub.toJSON(),
          }),
        });
        setPushMessage('Free push alerts enabled for meal deliveries and plan updates!');
      }
    } catch {
      setPushMessage('Alerts enabled inside your bell feed. For iOS lock-screen push, use Add to Home Screen.');
    } finally {
      setSubscribingPush(false);
    }
  };

  const handleMarkAllRead = async () => {
    const ids = notifications.map((n) => n.id);
    const mergedRead = Array.from(new Set([...localReadIds, ...ids])).slice(-200);
    setLocalReadIds(mergedRead);
    try {
      localStorage.setItem('stuvvy_read_notif_ids', JSON.stringify(mergedRead));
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

  const navigateToDestination = (targetUrl: string) => {
    setOpen(false);

    if (onNavigateTarget) {
      onNavigateTarget(targetUrl);
      if (typeof window !== 'undefined' && targetUrl.startsWith('/#')) {
        const nextHash = targetUrl.slice(1);
        if (window.location.hash !== nextHash) {
          window.history.pushState({}, '', targetUrl);
        }
      }
      return;
    }

    if (targetUrl.startsWith('/#') && pathname === '/' && typeof window !== 'undefined') {
      const nextHash = targetUrl.slice(1);
      if (window.location.hash !== nextHash) {
        window.history.pushState({}, '', targetUrl);
      }
      window.dispatchEvent(new CustomEvent('stuvvy-navigate', { detail: { url: targetUrl } }));
      window.dispatchEvent(new Event('hashchange'));
      return;
    }

    router.push(targetUrl);
  };

  const handleNotificationClick = async (item: CustomerNotificationItem) => {
    const mergedRead = Array.from(new Set([...localReadIds, item.id])).slice(-200);
    setLocalReadIds(mergedRead);
    try {
      localStorage.setItem('stuvvy_read_notif_ids', JSON.stringify(mergedRead));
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

    const resolvedTarget = resolveNotificationTarget(item);
    navigateToDestination(resolvedTarget);
  };

  const filteredNotifications = useMemo(() => {
    if (activeFilter === 'all') return notifications;
    if (activeFilter === 'deliveries') {
      return notifications.filter((n) =>
        n.category === 'out_for_delivery' || n.category === 'delivered' || n.category === 'not_delivered'
      );
    }
    if (activeFilter === 'schedule') {
      return notifications.filter((n) => n.category === 'meal_pause' || n.category === 'cancellation');
    }
    return notifications.filter((n) => n.category === 'loyalty' || n.category === 'announcement');
  }, [notifications, activeFilter]);

  if (!cleanMob) return null;

  const readSet = new Set(localReadIds);

  return (
    <div className="relative" ref={containerRef}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          fetchNotifications();
        }}
        aria-label="Open notifications"
        className={`relative rounded-xl border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
          compact
            ? 'min-h-[40px] min-w-[40px] p-2 bg-[#FBF7EE] hover:bg-[#F2E9D5] border-[#E4D9C5] text-[#0B261A]'
            : 'min-h-[40px] px-3 py-2 bg-[#FBF7EE] hover:bg-[#F2E9D5] border-[#E4D9C5] text-[#0B261A] text-xs font-black'
        }`}
        title="Notifications: Tap to view deliveries, meal schedule, and rewards"
      >
        {unreadCount > 0 ? (
          <BellRing className="w-4 h-4 text-[#134E26] animate-pulse shrink-0" />
        ) : (
          <Bell className="w-4 h-4 text-[#0B261A] shrink-0" />
        )}
        {!compact && <span className="hidden sm:inline">Alerts</span>}
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EA7317] text-white text-[10px] font-black flex items-center justify-center shadow-xs">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open &&
        mounted &&
        createPortal(
          <div
            ref={popoverRef}
            style={popoverStyle}
            className="bg-white border border-[#E4D9C5] rounded-2xl shadow-2xl overflow-hidden text-left flex flex-col"
          >
          {/* Header (Light Pastel) */}
          <div className="p-3.5 bg-gradient-to-r from-[#EDF7F0] to-[#FEF7E4] text-[#1A3B2A] border-b border-[#CBE2D3] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <BellRing className="w-4 h-4 text-[#8C5B12] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-black tracking-wide text-[#144D2E]">Stuvvy Notification Center</div>
                <div className="text-[10px] text-[#456352] truncate">
                  Tap any alert below to jump directly to that page
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="text-[10px] font-bold bg-white hover:bg-[#DCF2E3] border border-[#C6E1CF] text-[#144D2E] px-2 py-1 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                >
                  <CheckCheck className="w-3 h-3" />
                  <span>Read all</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1 rounded-lg hover:bg-white/70 text-[#1A3B2A] cursor-pointer"
                aria-label="Close notifications"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Free Push Opt-In Banner */}
          <div className="px-3.5 py-2.5 bg-[#FBF7EE] border-b border-[#F2E9D5] flex items-center justify-between gap-2 shrink-0">
            {pushState === 'granted' ? (
              <div className="text-[11px] font-bold text-[#134E26] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Lock-screen push notifications active</span>
              </div>
            ) : pushState === 'denied' ? (
              <div className="text-[11px] text-[#6B726C] font-medium">
                Browser push is blocked. Check the bell feed anytime or allow notifications in site settings.
              </div>
            ) : (
              <>
                <span className="text-[11px] font-bold text-[#0B261A]">
                  Get instant phone alerts for deliveries
                </span>
                <button
                  type="button"
                  disabled={subscribingPush}
                  onClick={handleEnablePush}
                  className="px-2.5 py-1.5 rounded-lg bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] text-[10px] font-black shrink-0 cursor-pointer disabled:opacity-60"
                >
                  {subscribingPush ? 'Enabling...' : 'Turn On Alerts'}
                </button>
              </>
            )}
          </div>

          {pushMessage && (
            <div className="px-3.5 py-2 bg-emerald-50 border-b border-emerald-200 text-[11px] font-bold text-emerald-900 shrink-0">
              {pushMessage}
            </div>
          )}

          {/* Friendly Category Filter Pills */}
          <div className="px-3 py-2 bg-white border-b border-[#F2E9D5] flex items-center gap-1.5 overflow-x-auto shrink-0">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'deliveries', label: 'Deliveries' },
                { id: 'schedule', label: 'Schedule' },
                { id: 'rewards', label: 'Rewards' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveFilter(tab.id)}
                className={`px-2.5 py-1 rounded-full text-[10px] font-black whitespace-nowrap cursor-pointer transition-colors ${
                  activeFilter === tab.id
                    ? 'bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0]'
                    : 'bg-[#FAF8F2] text-[#4D6155] hover:bg-[#EFF7F1]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Notifications List */}
          <div className="overflow-y-auto divide-y divide-[#F2E9D5] flex-1 min-h-0">
            {filteredNotifications.length === 0 ? (
              <div className="p-6 text-center space-y-1.5">
                <Bell className="w-6 h-6 text-zinc-300 mx-auto" />
                <div className="text-xs font-black text-zinc-700">
                  {activeFilter === 'all' ? 'No updates yet' : `No ${activeFilter} alerts`}
                </div>
                <p className="text-[11px] text-zinc-500">
                  When your meal goes Out for Delivery, is Delivered, or your plan updates, alerts appear right here.
                </p>
              </div>
            ) : (
              filteredNotifications.map((item) => {
                const isRead = item.readByCustomer || readSet.has(item.id);
                const resolvedTarget = resolveNotificationTarget(item);
                const actionLabel = getNotificationActionLabel(resolvedTarget, item.category);
                const categoryLabel = getNotificationCategoryLabel(item.category);

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNotificationClick(item)}
                    className={`w-full p-3.5 text-left hover:bg-[#FBF7EE] active:bg-[#F2E9D5]/60 transition-colors flex items-start gap-2.5 cursor-pointer group ${
                      isRead ? 'bg-white' : 'bg-[#EAF7EE]/45'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-xl bg-[#FBF7EE] border border-[#EAE6DF] flex items-center justify-center shrink-0 mt-0.5">
                      {getCategoryIcon(item.category)}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#FBF7EE] border border-[#E4D9C5] text-[#0B261A]">
                          {categoryLabel}
                        </span>
                        <span className="text-[10px] font-semibold text-[#777B70] shrink-0">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>
                      <div className="text-xs font-black text-[#181A18] leading-snug break-words">
                        {item.title}
                      </div>
                      <p className="text-[11px] text-[#525B55] leading-relaxed break-words">
                        {item.message}
                      </p>
                      <div className="pt-0.5 inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0F4F2B] group-hover:underline">
                        <span>{actionLabel}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </div>
                    </div>
                    {!isRead && (
                      <span className="w-2 h-2 rounded-full bg-[#EA7317] shrink-0 mt-1.5" />
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Footer CTA to Full Notification Center */}
          <div className="p-2.5 bg-[#FBF7EE] border-t border-[#F2E9D5] shrink-0">
            <button
              type="button"
              onClick={() => navigateToDestination('/#notifications')}
              className="w-full py-2 px-3 rounded-xl bg-white hover:bg-[#F2E9D5] border border-[#E4D9C5] text-[#0B261A] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Open Notification Center</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>,
          document.body
        )}
    </div>
  );
};
