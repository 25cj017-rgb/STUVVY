'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Bell,
  CheckCheck,
  Search,
  Filter,
  Trash2,
  Settings,
  Megaphone,
  ExternalLink,
  Mail,
  Smartphone,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Clock,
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
                      <span className="truncate">{n.title}</span>
                    </div>
                    <p className="text-[11px] text-zinc-600 line-clamp-2">{n.message}</p>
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
  urgent: 'bg-red-50 text-red-800 border-red-200',
  high: 'bg-amber-50 text-amber-900 border-amber-200',
  normal: 'bg-zinc-100 text-zinc-700 border-zinc-200',
  low: 'bg-zinc-50 text-zinc-500 border-zinc-200',
};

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
  const [unreadOnly, setUnreadOnly] = useState<boolean>(false);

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

  const filteredList = notifications.filter((n) => {
    if (unreadOnly && n.read) return false;
    if (categoryFilter !== 'ALL' && n.category !== categoryFilter) return false;
    if (dateFilter && n.dateIst !== dateFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const hay = `${n.title} ${n.message} ${n.metadata?.customerName || ''} ${n.metadata?.customerMobile || ''} ${n.metadata?.fullMessage || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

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
              <strong>100% Free Gmail Apps Script Mailer</strong> (from <code>stuvvy.in@gmail.com</code> — 100 free emails/day) or{' '}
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
        <div className="bg-white rounded-2xl border border-[#EAE6DF] p-5 sm:p-6 shadow-xs space-y-4">
          {/* Search & Filters */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
            <div className="relative md:col-span-2">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search customer, mobile, message..."
                className="w-full pl-9 pr-3 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold outline-none focus:border-[#82CAA0]"
              />
            </div>

            <select
              aria-label="Filter notifications by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold outline-none"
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
                onChange={(e) => setDateFilter(e.target.value)}
                className="flex-1 px-3 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold"
              />
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => setDateFilter('')}
                  className="px-2.5 py-2.5 rounded-xl bg-zinc-100 text-xs font-bold cursor-pointer"
                >
                  All
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <label className="flex items-center gap-2 text-xs font-bold text-zinc-700 cursor-pointer">
              <input
                type="checkbox"
                checked={unreadOnly}
                onChange={(e) => setUnreadOnly(e.target.checked)}
                className="w-4 h-4 accent-[#134E26]"
              />
              <span>Show Unread Only ({unreadCount})</span>
            </label>
            <span className="text-[11px] font-bold text-zinc-500">
              Showing {filteredList.length} notification{filteredList.length === 1 ? '' : 's'}
            </span>
          </div>

          {filteredList.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Bell className="w-8 h-8 text-zinc-300 mx-auto" />
              <p className="text-sm font-black text-zinc-800">No Notifications Match Filters</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredList.map((n) => (
                <div
                  key={n.id}
                  className={`p-4 rounded-2xl border transition-all space-y-2 ${
                    !n.read
                      ? 'bg-[#FFFDF7] border-[#F0D6A8]'
                      : 'bg-zinc-50/50 border-[#EAE6DF]'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      {!n.read && <span className="w-2.5 h-2.5 rounded-full bg-[#EA7317] shrink-0" />}
                      <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-[#EAF7EE] text-[#134E26] border border-[#C9E7D2]">
                        {ADMIN_CATEGORY_LABELS[n.category] || n.category}
                      </span>
                      <span
                        className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${
                          PRIORITY_BADGES[n.priority] || PRIORITY_BADGES.normal
                        }`}
                      >
                        {n.priority}
                      </span>
                      <span className="text-[11px] font-mono text-zinc-500">
                        {n.metadata?.submittedAtIst || n.dateIst}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-zinc-500">
                      <span className="px-2 py-0.5 rounded bg-white border border-zinc-200">
                        In-App: {n.deliveryStatus?.inApp || 'delivered'}
                      </span>
                      {n.deliveryStatus?.push === 'sent' && (
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                          Push Sent
                        </span>
                      )}
                      {n.deliveryStatus?.email === 'sent' && (
                        <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200">
                          Email Sent
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-sm font-black font-heading text-zinc-950">{n.title}</div>
                  <p className="text-xs text-zinc-700 leading-relaxed">{n.message}</p>

                  {n.metadata?.pauseStatus && (
                    <div className="text-[11px] bg-white border border-[#EAE6DF] rounded-xl px-3 py-2 flex flex-wrap gap-x-4 gap-y-1 text-zinc-700">
                      <span>Meals: <strong>{(n.metadata.selectedMeals || []).join(', ')}</strong></span>
                      <span>Dates: <strong>{n.metadata.pauseStartDate} → {n.metadata.pauseEndDate}</strong></span>
                      <span>Days: <strong>{n.metadata.totalPausedDays}</strong></span>
                      <span>Status: <strong>{n.metadata.pauseStatus}</strong></span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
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
                          className="px-3 py-1.5 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-[11px] font-black flex items-center gap-1 cursor-pointer"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Open Record</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          handlePatch({ action: n.read ? 'mark_unread' : 'mark_read', id: n.id })
                        }
                        className="px-3 py-1.5 rounded-xl bg-white hover:bg-zinc-100 border border-zinc-200 text-zinc-800 text-[11px] font-bold cursor-pointer"
                      >
                        {n.read ? 'Mark Unread' : 'Mark Read'}
                      </button>
                    </div>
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
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
