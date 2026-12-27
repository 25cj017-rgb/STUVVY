'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Bell,
  CheckCheck,
  Search,
  Trash2,
  Settings,
  Megaphone,
  ExternalLink,
  Mail,
  Smartphone,
  ShieldCheck,
  Check,
  RotateCcw,
  ChevronDown,
} from 'lucide-react';
import {
  ADMIN_CATEGORY_LABELS,
  ALL_ADMIN_NOTIFICATION_CATEGORIES,
  type AdminNotificationCategory,
  type AdminNotificationItem,
  type AdminNotificationSettings,
  type AdminTargetScreen,
} from '@/utils/adminNotificationTypes';
import { AdminNotificationCenterCard } from './AdminNotificationCenterCard';

interface AdminNotificationBellProps {
  unreadCount: number;
  recentNotifications: AdminNotificationItem[];
  onOpenCentre: () => void;
  onMarkRead: (id: string) => Promise<void>;
  onNavigateTarget: (item: AdminNotificationItem) => void;
}

export const AdminNotificationBell: React.FC<AdminNotificationBellProps> = ({
  unreadCount,
  recentNotifications,
  onOpenCentre,
  onMarkRead,
  onNavigateTarget,
}) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="relative min-h-[36px] px-2.5 py-1.5 rounded-xl bg-white hover:bg-[#F3F0EA] text-[#181A18] border border-[#EAE6DF] transition-colors cursor-pointer flex items-center gap-1.5"
        title="Admin Notification Centre"
      >
        <Bell className={`w-4 h-4 ${unreadCount > 0 ? 'text-[#EA7317]' : 'text-[#134E26]'}`} />
        <span className="hidden md:inline text-xs font-black text-[#0B261A]">Alerts</span>
        {unreadCount > 0 && (
          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#EA7317] text-white text-[10px] font-black flex items-center justify-center">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-11 z-50 w-[92vw] sm:w-96 bg-white border border-[#EAE6DF] rounded-2xl shadow-2xl overflow-hidden text-left">
            <div className="px-4 py-3 bg-[#FAF9F6] border-b border-[#EAE6DF] flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-black text-zinc-950">Admin Alerts</div>
                <div className="text-[10px] font-bold text-zinc-500">
                  {unreadCount} unread notification{unreadCount === 1 ? '' : 's'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenCentre();
                }}
                className="text-[11px] font-black text-[#134E26] hover:underline cursor-pointer"
              >
                Open Notification Centre
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-zinc-100">
              {recentNotifications.length === 0 ? (
                <div className="p-6 text-center text-xs text-zinc-500">
                  No notifications yet.
                </div>
              ) : (
                recentNotifications.slice(0, 8).map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={async () => {
                      setOpen(false);
                      if (!n.read) await onMarkRead(n.id);
                      onNavigateTarget(n);
                    }}
                    className={`w-full p-3.5 text-left hover:bg-zinc-50 transition-colors cursor-pointer space-y-1 ${
                      !n.read ? 'bg-[#FFFDF7]' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#EAF7EE] text-[#134E26] border border-[#C9E7D2]">
                        {ADMIN_CATEGORY_LABELS[n.category] || n.category}
                      </span>
                      <span className="text-[10px] text-zinc-400 font-semibold">
                        {n.metadata?.submittedAtIst || n.dateIst}
                      </span>
                    </div>
                    <div className="text-xs font-black text-zinc-950 flex items-center gap-1.5">
                      {!n.read && <span className="w-2 h-2 rounded-full bg-[#EA7317] shrink-0" />}
                      <span className="truncate">{sanitizeNotificationDisplayText(n.title)}</span>
                    </div>
                    <p className="text-[11px] text-zinc-600 line-clamp-2">{sanitizeNotificationDisplayText(n.message)}</p>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

interface AdminCentralNotificationCentreProps {
  notifications: AdminNotificationItem[];
  unreadCount: number;
  settings: AdminNotificationSettings | null;
  pushPublicKey: string | null;
  pushSubscribersCount: number;
  emailConfigured: boolean;
  customers: Array<{ name: string; mobile: string }>;
  onRefresh: () => Promise<void>;
  onNavigateScreen: (screen: AdminTargetScreen, opts?: { targetDate?: string; searchMobile?: string }) => void;
  onShowToast: (msg: string) => void;
}

const PRIORITY_BADGES: Record<string, string> = {
  urgent: 'bg-red-50 text-red-700 border-red-200',
  high: 'bg-amber-50 text-amber-800 border-amber-200',
  normal: 'bg-zinc-100 text-zinc-600 border-zinc-200',
  low: 'bg-zinc-50 text-zinc-500 border-zinc-200',
};

function sanitizeNotificationDisplayText(raw?: string): string {
  return (raw || '').replace(/\s+—\s+/g, ': ').replace(/—/g, '-').trim();
}

function getTodayIstIso(): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value || '2026';
    const m = parts.find((p) => p.type === 'month')?.value || '01';
    const d = parts.find((p) => p.type === 'day')?.value || '01';
    return `${y}-${m}-${d}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function shiftIsoDate(iso: string, deltaDays: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

function formatShortDateGroupLabel(dateIso: string, todayIso: string, yesterdayIso: string): string {
  if (!dateIso) return 'Recent Activity';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  const nice = m
    ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : dateIso;
  if (dateIso === todayIso) return `Today • ${nice}`;
  if (dateIso === yesterdayIso) return `Yesterday • ${nice}`;
  return nice;
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export const AdminCentralNotificationCentre: React.FC<AdminCentralNotificationCentreProps> = ({
  notifications,
  unreadCount,
  settings,
  pushPublicKey,
  pushSubscribersCount,
  emailConfigured,
  customers,
  onRefresh,
  onNavigateScreen,
  onShowToast,
}) => {
  const [subTab, setSubTab] = useState<'inbox' | 'settings' | 'broadcast'>('inbox');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [quickFilter, setQuickFilter] = useState<'all' | 'unread' | 'priority' | 'today'>('all');
  const [visibleLimit, setVisibleLimit] = useState<number>(20);

  // Settings form state
  const [localSettings, setLocalSettings] = useState<AdminNotificationSettings | null>(settings);
  const [emailsInput, setEmailsInput] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [enablingPush, setEnablingPush] = useState(false);
  const [otpCaps, setOtpCaps] = useState<{
    smsConfigured: boolean;
    emailConfigured: boolean;
    smsProvider: string | null;
    emailProvider: string | null;
  } | null>(null);

  useEffect(() => {
    if (settings) {
      setLocalSettings(settings);
      setEmailsInput((settings.adminEmails || []).join(', '));
    }
  }, [settings]);

  useEffect(() => {
    if (subTab !== 'settings') return;
    fetch('/api/auth/otp', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (data?.success) {
          setOtpCaps({
            smsConfigured: Boolean(data.smsConfigured),
            emailConfigured: Boolean(data.emailConfigured),
            smsProvider: data.smsProvider || null,
            emailProvider: data.emailProvider || null,
          });
        }
      })
      .catch(() => {});
  }, [subTab]);

  const todayIso = useMemo(() => getTodayIstIso(), []);
  const yesterdayIso = useMemo(() => shiftIsoDate(todayIso, -1), [todayIso]);

  const highPriorityCount = useMemo(
    () => notifications.filter((n) => n.priority === 'urgent' || n.priority === 'high').length,
    [notifications]
  );
  const todayCount = useMemo(
    () => notifications.filter((n) => n.dateIst === todayIso).length,
    [notifications, todayIso]
  );

  const filteredList = useMemo(() => {
    return notifications.filter((n) => {
      if (quickFilter === 'unread' && n.read) return false;
      if (quickFilter === 'priority' && n.priority !== 'urgent' && n.priority !== 'high') return false;
      if (quickFilter === 'today' && n.dateIst !== todayIso) return false;
      if (categoryFilter !== 'ALL' && n.category !== categoryFilter) return false;
      if (dateFilter && n.dateIst !== dateFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const hay = `${n.title} ${n.message} ${n.metadata?.customerName || ''} ${n.metadata?.customerMobile || ''} ${n.metadata?.fullMessage || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [notifications, quickFilter, todayIso, categoryFilter, dateFilter, searchQuery]);

  const visibleList = useMemo(
    () => filteredList.slice(0, visibleLimit),
    [filteredList, visibleLimit]
  );

  const groupedVisible = useMemo(() => {
    const groups: Array<{ dateKey: string; label: string; items: AdminNotificationItem[] }> = [];
    const byDate = new Map<string, AdminNotificationItem[]>();
    for (const item of visibleList) {
      const k = item.dateIst || 'other';
      const arr = byDate.get(k) || [];
      arr.push(item);
      byDate.set(k, arr);
    }
    for (const [dateKey, items] of byDate.entries()) {
      groups.push({
        dateKey,
        label: formatShortDateGroupLabel(dateKey, todayIso, yesterdayIso),
        items,
      });
    }
    return groups;
  }, [visibleList, todayIso, yesterdayIso]);

  const handlePatch = async (payload: Record<string, any>) => {
    await fetch('/api/admin/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-admin-pin': '8825' },
      body: JSON.stringify(payload),
    });
    await onRefresh();
  };

  const handleDelete = async (payload: Record<string, any>) => {
    await fetch('/api/admin/notifications', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', 'x-admin-pin': '8825' },
      body: JSON.stringify(payload),
    });
    await onRefresh();
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!localSettings) return;
    setSavingSettings(true);
    try {
      const adminEmails = emailsInput
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s.includes('@'));
      const res = await fetch('/api/admin/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-pin': '8825' },
        body: JSON.stringify({
          action: 'save_settings',
          settings: { ...localSettings, adminEmails },
        }),
      });
      const json = await res.json();
      if (json.success) {
        onShowToast('Admin notification settings saved.');
        await onRefresh();
      } else {
        onShowToast(json.error || 'Could not save settings');
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleEnableBrowserPush = async () => {
    if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
      onShowToast('Browser notifications are not supported on this device.');
      return;
    }
    if (!pushPublicKey) {
      onShowToast('VAPID key is not initialized yet.');
      return;
    }
    setEnablingPush(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        onShowToast('Please allow browser notifications to enable Admin push alerts.');
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(pushPublicKey),
      });
      const res = await fetch('/api/admin/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-pin': '8825' },
        body: JSON.stringify({
          action: 'subscribe_push',
          subscription: sub.toJSON(),
          label: navigator.userAgent.slice(0, 48),
        }),
      });
      const json = await res.json();
      if (json.success) {
        onShowToast('Admin Browser Push enabled!');
        await onRefresh();
      }
    } catch (err: any) {
      onShowToast(err?.message || 'Could not subscribe browser push');
    } finally {
      setEnablingPush(false);
    }
  };

  const handleTestNotification = async () => {
    const res = await fetch('/api/admin/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-pin': '8825' },
      body: JSON.stringify({ action: 'test_notification' }),
    });
    const json = await res.json();
    if (json.success) {
      onShowToast('Test notification dispatched to Admin Centre.');
      await onRefresh();
    }
  };

  return (
    <div className="space-y-5 text-left">
      {/* Header & Subtabs */}
      <div className="bg-white rounded-2xl border border-[#EAE6DF] p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-100 pb-4">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider bg-[#EAF7EE] text-[#134E26] px-2.5 py-0.5 rounded-full border border-[#C9E7D2]">
              Real-Time Operations Feed
            </span>
            <h2 className="text-xl font-black font-heading text-zinc-950 mt-1.5 flex items-center gap-2">
              <Bell className="w-5 h-5 text-[#134E26]" />
              <span>Notification Centre</span>
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Centralized meal pauses, registrations, payments, enquiries, complaints, dispatches, and refund alerts.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => handlePatch({ action: 'mark_all_read' })}
              disabled={unreadCount === 0}
              className="px-3.5 py-2 rounded-xl bg-[#EAF7EE] hover:bg-[#DCF1E3] text-[#134E26] border border-[#C9E7D2] text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
            >
              <CheckCheck className="w-4 h-4" />
              <span>Mark All Read ({unreadCount})</span>
            </button>
            <button
              type="button"
              onClick={() => handleDelete({ clearReadOnly: true })}
              className="px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Read</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setSubTab('inbox')}
            className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
              subTab === 'inbox' ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E]' : 'bg-zinc-100 text-zinc-700'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Notification History</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('settings')}
            className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
              subTab === 'settings' ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E]' : 'bg-zinc-100 text-zinc-700'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Alert Settings</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('broadcast')}
            className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
              subTab === 'broadcast' ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E]' : 'bg-zinc-100 text-zinc-700'
            }`}
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>Customer Broadcasts</span>
          </button>
        </div>
      </div>

      {subTab === 'broadcast' ? (
        <AdminNotificationCenterCard customers={customers} onShowToast={onShowToast} />
      ) : subTab === 'settings' && localSettings ? (
        <div className="bg-white rounded-2xl border border-[#EAE6DF] p-5 sm:p-6 shadow-xs space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#EAE6DF] space-y-2">
              <div className="flex items-center gap-2 text-xs font-black text-zinc-950">
                <Smartphone className="w-4 h-4 text-[#134E26]" />
                <span>Free Browser Push Notifications</span>
              </div>
              <p className="text-[11px] text-zinc-600">
                Uses built-in Web Push (VAPID) at ₹0 cost. Active admin subscriptions: <strong>{pushSubscribersCount}</strong>. Availability depends on browser push service support.
              </p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={enablingPush}
                  onClick={handleEnableBrowserPush}
                  className="px-3.5 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-xs font-black cursor-pointer disabled:opacity-50"
                >
                  {enablingPush ? 'Enabling...' : 'Enable Push on This Browser'}
                </button>
                <button
                  type="button"
                  onClick={handleTestNotification}
                  className="px-3.5 py-2 rounded-xl bg-white border border-zinc-200 text-zinc-800 text-xs font-bold cursor-pointer"
                >
                  Send Test Alert
                </button>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#EAE6DF] space-y-2">
              <div className="flex items-center gap-2 text-xs font-black text-zinc-950">
                <Mail className="w-4 h-4 text-[#134E26]" />
                <span>Free Email Notification Channel</span>
              </div>
              <p className="text-[11px] text-zinc-600">
                Status:{' '}
                <strong className={emailConfigured ? 'text-emerald-700' : 'text-amber-800'}>
                  {emailConfigured ? 'Configured (Free-tier Resend / Webhook)' : 'Not Configured (In-App + Push active)'}
                </strong>
                . Provider free-tier limits apply (e.g. Resend free plan up to 100 emails/day). No paid SMS/WhatsApp APIs are enabled.
              </p>
            </div>
          </div>

          {/* FREE CUSTOMER OTP DELIVERY STATUS & 1-MINUTE SETUP GUIDE */}
          <div className="p-4 rounded-2xl bg-[#FBF7EE] border border-[#E4D9C5] space-y-2.5 text-left">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-black text-[#0B261A]">
                <ShieldCheck className="w-4 h-4 text-[#0F4F2B]" />
                <span>Customer Login OTP Delivery (₹0 Free Setup Supported)</span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                    otpCaps?.emailConfigured
                      ? 'bg-[#ECFDF5] text-[#0F4F2B] border-[#BBF7D0]'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  Free Email OTP: {otpCaps?.emailConfigured ? `Active (${otpCaps.emailProvider})` : 'Standby'}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                    otpCaps?.smsConfigured
                      ? 'bg-[#ECFDF5] text-[#0F4F2B] border-[#BBF7D0]'
                      : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                  }`}
                >
                  SMS Gateway: {otpCaps?.smsConfigured ? `Active (${otpCaps.smsProvider})` : 'Not Linked'}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-zinc-600 leading-relaxed">
              Every customer OTP login works securely without paid SMS bills using either a{' '}
              <strong>100% Free Gmail Apps Script Mailer</strong> (from <code>stuvvy.in@gmail.com</code>, 100 free emails/day) or{' '}
              <strong>Resend / Brevo Free Tier</strong> (up to 300/day or 3,000/month), plus Android Chrome WebOTP auto-read when SMS is enabled.
            </p>

            {!otpCaps?.emailConfigured && (
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={async () => {
                    const appsScriptSnippet = `function doPost(e) {\n  var body = JSON.parse(e.postData.contents || '{}');\n  if (body.type === 'stuvvy_otp_email' || body.type === 'stuvvy_admin_notification') {\n    var to = body.to || (body.recipients && body.recipients[0]);\n    if (to) {\n      MailApp.sendEmail({ to: to, subject: body.subject || 'Stuvvy Verification', body: body.text || body.message, htmlBody: body.html || undefined, name: 'Stuvvy Home Kitchen' });\n    }\n  }\n  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);\n}`;
                    try {
                      await navigator.clipboard.writeText(appsScriptSnippet);
                      onShowToast('Copied free Gmail Apps Script! Deploy as Web App & set OTP_EMAIL_WEBHOOK_URL in Vercel.');
                    } catch {
                      onShowToast('Could not copy script automatically.');
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-[11px] font-black cursor-pointer transition-colors"
                >
                  Copy Free Gmail OTP Apps Script
                </button>
                <span className="text-[10px] font-bold text-zinc-500">
                  Set env var <code>OTP_EMAIL_WEBHOOK_URL</code> or <code>RESEND_API_KEY</code> on Vercel to enable live inbox OTPs immediately.
                </span>
              </div>
            )}
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                  Admin Recipient Emails (comma-separated)
                </label>
                <input
                  type="text"
                  value={emailsInput}
                  onChange={(e) => setEmailsInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                  Notification Retention Window (Days)
                </label>
                <input
                  type="number"
                  min={7}
                  max={365}
                  value={localSettings.retentionDays}
                  onChange={(e) =>
                    setLocalSettings({ ...localSettings, retentionDays: Number(e.target.value || 90) })
                  }
                  className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 text-xs font-bold text-zinc-800">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={localSettings.browserPushEnabled}
                  onChange={(e) =>
                    setLocalSettings({ ...localSettings, browserPushEnabled: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#134E26]"
                />
                <span>Enable Browser Push Alerts</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={localSettings.emailAlertsEnabled}
                  onChange={(e) =>
                    setLocalSettings({ ...localSettings, emailAlertsEnabled: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#134E26]"
                />
                <span>Enable Free-Tier Email Alerts (for high priority events)</span>
              </label>
            </div>

            <div className="space-y-2">
              <span className="text-[11px] font-black uppercase text-zinc-500 block">
                Enabled Notification Categories
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                {ALL_ADMIN_NOTIFICATION_CATEGORIES.map((cat) => (
                  <label
                    key={cat}
                    className="flex items-center gap-2 p-2.5 rounded-xl border border-zinc-200 bg-zinc-50 cursor-pointer font-bold"
                  >
                    <input
                      type="checkbox"
                      checked={localSettings.enabledCategories?.[cat] !== false}
                      onChange={(e) =>
                        setLocalSettings({
                          ...localSettings,
                          enabledCategories: {
                            ...localSettings.enabledCategories,
                            [cat]: e.target.checked,
                          },
                        })
                      }
                      className="w-4 h-4 accent-[#134E26]"
                    />
                    <span>{ADMIN_CATEGORY_LABELS[cat]}</span>
                  </label>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="px-5 py-2.5 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-xs font-black cursor-pointer disabled:opacity-50"
            >
              {savingSettings ? 'Saving...' : 'Save Admin Notification Settings'}
            </button>
          </form>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#EAE6DF] p-4 sm:p-5 shadow-xs space-y-4">
          {/* Search & Filters */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
            <div className="relative md:col-span-2">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleLimit(20);
                }}
                placeholder="Search customer, mobile, message..."
                className="w-full pl-9 pr-3 py-2 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl text-xs font-semibold outline-none focus:border-[#82CAA0]"
              />
            </div>

            <select
              aria-label="Filter notifications by category"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setVisibleLimit(20);
              }}
              className="px-3 py-2 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl text-xs font-bold outline-none"
            >
              <option value="ALL">All 9 Categories ({notifications.length})</option>
              {ALL_ADMIN_NOTIFICATION_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {ADMIN_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2">
              <input
                type="date"
                aria-label="Filter notifications by date"
                value={dateFilter}
                onChange={(e) => {
                  setDateFilter(e.target.value);
                  setVisibleLimit(20);
                }}
                className="flex-1 px-3 py-2 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl text-xs font-bold"
              />
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => setDateFilter('')}
                  className="px-2.5 py-2 rounded-xl bg-zinc-100 text-xs font-bold cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Quick Inbox Tabs + Count */}
          <div className="flex items-center justify-between gap-3 flex-wrap border-b border-[#EFE8DA] pb-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { id: 'all' as const, label: `All (${notifications.length})` },
                { id: 'unread' as const, label: `Unread (${unreadCount})` },
                { id: 'today' as const, label: `Today (${todayCount})` },
                { id: 'priority' as const, label: `Urgent / High (${highPriorityCount})` },
              ].map((tab) => {
                const active = quickFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setQuickFilter(tab.id);
                      setVisibleLimit(20);
                    }}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                      active
                        ? 'bg-[#DCF2E3] text-[#144D2E] border-[#82CAA0]'
                        : 'bg-[#FAF8F2] text-[#4D6155] border-[#E4D9C5] hover:bg-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <span className="text-[11px] font-bold text-[#5A6D61]">
              Showing {visibleList.length} of {filteredList.length}
            </span>
          </div>

          {filteredList.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Bell className="w-8 h-8 text-zinc-300 mx-auto" />
              <p className="text-sm font-black text-zinc-800">No Notifications Match Filters</p>
            </div>
          ) : (
            <div className="space-y-4">
              {groupedVisible.map((group) => (
                <div key={group.dateKey} className="space-y-1.5">
                  <div className="px-1 flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-[#8C5B12]">
                    <span>{group.label}</span>
                    <span className="text-[10px] font-bold text-[#5A6D61]">
                      {group.items.length} alert{group.items.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  <div className="rounded-2xl border border-[#E4D9C5] divide-y divide-[#EFE8DA] overflow-hidden bg-white">
                    {group.items.map((n) => {
                      const isUrgentOrHigh = n.priority === 'urgent' || n.priority === 'high';
                      return (
                        <div
                          key={n.id}
                          className={`px-3.5 sm:px-4 py-3 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                            !n.read
                              ? 'bg-[#FFFDF7] border-l-4 border-l-[#EA7317]'
                              : 'bg-white hover:bg-[#FAF9F6] border-l-4 border-l-transparent'
                          }`}
                        >
                          {/* Main compact alert body */}
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {!n.read && (
                                <span className="w-2 h-2 rounded-full bg-[#EA7317] shrink-0" />
                              )}
                              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-[#EBF7EF] text-[#144D2E] border border-[#C6E4D0]">
                                {ADMIN_CATEGORY_LABELS[n.category] || n.category}
                              </span>
                              {isUrgentOrHigh && (
                                <span
                                  className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border ${
                                    PRIORITY_BADGES[n.priority]
                                  }`}
                                >
                                  {n.priority}
                                </span>
                              )}
                              <span className="text-[11px] font-mono text-[#6B7280]">
                                {n.metadata?.submittedAtIst || n.dateIst}
                              </span>
                              {n.deliveryStatus?.push === 'sent' && (
                                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                                  Push
                                </span>
                              )}
                              {n.deliveryStatus?.email === 'sent' && (
                                <span className="text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">
                                  Email
                                </span>
                              )}
                            </div>

                            <div className="text-[13px] font-bold font-heading text-[#0B261A] leading-snug">
                              {sanitizeNotificationDisplayText(n.title)}
                            </div>
                            <p className="text-xs text-[#4D6155] leading-snug line-clamp-2">
                              {sanitizeNotificationDisplayText(n.message)}
                            </p>

                            {n.metadata?.pauseStatus && (
                              <div className="text-[11px] bg-[#FAF8F2] border border-[#E4D9C5] rounded-lg px-2.5 py-1.5 inline-flex flex-wrap gap-x-3 gap-y-0.5 text-[#2B3E33] mt-0.5">
                                <span>Meals: <strong>{(n.metadata.selectedMeals || []).join(', ')}</strong></span>
                                <span>Dates: <strong>{n.metadata.pauseStartDate} &rarr; {n.metadata.pauseEndDate}</strong></span>
                                <span>Days: <strong>{n.metadata.totalPausedDays}</strong></span>
                                <span>Status: <strong>{n.metadata.pauseStatus}</strong></span>
                              </div>
                            )}
                          </div>

                          {/* Compact Right Action Bar */}
                          <div className="flex items-center gap-1.5 shrink-0 self-start sm:self-center">
                            {n.metadata?.targetScreen && (
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!n.read) await handlePatch({ action: 'mark_read', id: n.id });
                                  onNavigateScreen(n.metadata!.targetScreen!, {
                                    targetDate: n.metadata?.targetDate,
                                    searchMobile: n.metadata?.customerMobile,
                                  });
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>Open</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                handlePatch({ action: n.read ? 'mark_unread' : 'mark_read', id: n.id })
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-[#FAF8F2] hover:bg-zinc-100 border border-[#E4D9C5] text-[#1A2B21] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              title={n.read ? 'Mark as unread' : 'Mark as read'}
                            >
                              {n.read ? <RotateCcw className="w-3 h-3" /> : <Check className="w-3 h-3 text-[#1F7A47]" />}
                              <span>{n.read ? 'Unread' : 'Done'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete({ id: n.id })}
                              className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                              title="Delete notification"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              {filteredList.length > visibleLimit && (
                <div className="flex items-center justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((v) => v + 25)}
                    className="px-4 py-2 rounded-xl bg-[#FAF8F2] hover:bg-[#F2E9D5] border border-[#D8C79D] text-[#0B261A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                    <span>Show 25 More ({filteredList.length - visibleLimit} remaining)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleLimit(filteredList.length)}
                    className="px-3.5 py-2 rounded-xl bg-white hover:bg-zinc-50 border border-[#E4D9C5] text-[#4D6155] text-xs font-semibold cursor-pointer"
                  >
                    Show All
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
