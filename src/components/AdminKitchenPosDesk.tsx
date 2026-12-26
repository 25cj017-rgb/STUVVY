'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Copy,
  KeyRound,
  Plus,
  Printer,
  RefreshCw,
  Settings,
  ShoppingBag,
  Sparkles,
  Store,
  Trash2,
  Truck,
  Volume2,
  VolumeX,
  Webhook,
  X,
  XCircle,
} from 'lucide-react';
import {
  getTodayIstDateString,
  POS_PLATFORM_META,
  type PosChannelConfig,
  type PosDailySummary,
  type PosOrderItem,
  type PosOrderRecord,
  type PosOrderStatus,
  type PosPlatform,
} from '@/utils/kitchenPosTypes';

const ADMIN_PASSCODE = '8825';

interface AdminKitchenPosDeskProps {
  selectedDate: string;
  onShowToast?: (message: string, isError?: boolean) => void;
}

const STATUS_BADGE: Record<PosOrderStatus, { label: string; className: string }> = {
  new: { label: 'NEW ORDER', className: 'bg-rose-600 text-white animate-pulse' },
  accepted: { label: 'ACCEPTED', className: 'bg-amber-100 text-amber-800 border border-amber-300' },
  preparing: { label: 'PREPARING', className: 'bg-blue-100 text-blue-800 border border-blue-300' },
  ready: { label: 'READY FOR RIDER', className: 'bg-emerald-100 text-emerald-800 border border-emerald-300' },
  dispatched: { label: 'DISPATCHED', className: 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E]' },
  rejected: { label: 'REJECTED', className: 'bg-zinc-200 text-zinc-700' },
  cancelled: { label: 'CANCELLED', className: 'bg-zinc-200 text-zinc-700' },
};

function playNewOrderChime() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [784, 988, 1175].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, now + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.12);
      osc.stop(now + i * 0.12 + 0.2);
    });
  } catch {}
}

function formatShortIstTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    });
  } catch {
    return '';
  }
}

export const AdminKitchenPosDesk: React.FC<AdminKitchenPosDeskProps> = ({
  selectedDate,
  onShowToast,
}) => {
  const [orders, setOrders] = useState<PosOrderRecord[]>([]);
  const [config, setConfig] = useState<PosChannelConfig | null>(null);
  const [summary, setSummary] = useState<PosDailySummary | null>(null);
  const [webhookUrls, setWebhookUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  const [platformFilter, setPlatformFilter] = useState<'all' | PosPlatform>('all');
  const [queueFilter, setQueueFilter] = useState<'active' | 'completed' | 'cancelled'>('active');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [showIntegrationSettings, setShowIntegrationSettings] = useState(false);
  const [showOnboardingGuide, setShowOnboardingGuide] = useState(true);
  const [showManualModal, setShowManualModal] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const prevNewIdsRef = useRef<Set<string>>(new Set());

  // Manual Walk-in / Phone / Aggregator Order Form State
  const [mPlatform, setMPlatform] = useState<PosPlatform>('direct');
  const [mExternalId, setMExternalId] = useState('');
  const [mCustomerName, setMCustomerName] = useState('');
  const [mCustomerPhone, setMCustomerPhone] = useState('');
  const [mAddress, setMAddress] = useState('');
  const [mPaymentMode, setMPaymentMode] = useState<'PREPAID_AGGREGATOR' | 'UPI' | 'CASH' | 'CARD'>('UPI');
  const [mInstructions, setMInstructions] = useState('');
  const [mItems, setMItems] = useState<PosOrderItem[]>([
    { name: 'Home-Style Executive Meal Box', quantity: 1, unitPrice: 199 },
  ]);
  const [creatingManual, setCreatingManual] = useState(false);

  const effectiveDate = selectedDate || getTodayIstDateString();

  const fetchPosData = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await fetch(
          `/api/pos/orders?adminCode=${ADMIN_PASSCODE}&date=${encodeURIComponent(effectiveDate)}&t=${Date.now()}`,
          { cache: 'no-store' }
        );
        const data = await res.json();
        if (data?.success) {
          const nextOrders: PosOrderRecord[] = Array.isArray(data.orders) ? data.orders : [];
          const incomingNewIds = new Set(nextOrders.filter((o) => o.status === 'new').map((o) => o.id));
          if (silent && soundEnabled) {
            const hasFreshNew = Array.from(incomingNewIds).some((id) => !prevNewIdsRef.current.has(id));
            if (hasFreshNew) playNewOrderChime();
          }
          prevNewIdsRef.current = incomingNewIds;

          setOrders(nextOrders);
          if (data.config) setConfig(data.config);
          if (data.dailySummary) setSummary(data.dailySummary);
          if (data.webhookUrls) setWebhookUrls(data.webhookUrls);
        }
      } catch (err) {
        if (!silent && onShowToast) onShowToast('Failed to load Kitchen POS orders', true);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [effectiveDate, onShowToast, soundEnabled]
  );

  useEffect(() => {
    fetchPosData(false);
  }, [fetchPosData]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      fetchPosData(true);
    }, 10000);
    return () => clearInterval(timer);
  }, [autoRefresh, fetchPosData]);

  const handleCopy = (label: string, value: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(value).catch(() => {});
    }
    setCopiedKey(label);
    setTimeout(() => setCopiedKey(null), 1800);
    onShowToast?.(`${label} copied`);
  };

  const handleStatusChange = async (
    orderId: string,
    status: PosOrderStatus,
    extra?: { prepTimeMinutes?: number; rejectionReason?: string }
  ) => {
    setBusyOrderId(orderId);
    try {
      const res = await fetch('/api/pos/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminCode: ADMIN_PASSCODE,
          action: 'update_status',
          orderId,
          status,
          ...extra,
        }),
      });
      const data = await res.json();
      if (!data?.success) {
        onShowToast?.(data?.error || 'Could not update POS order status', true);
      } else {
        setOrders((prev) => prev.map((o) => (o.id === orderId ? data.order : o)));
        await fetchPosData(true);
        onShowToast?.(`Order updated to ${status.toUpperCase()}`);
      }
    } catch {
      onShowToast?.('Network error updating POS order', true);
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleSimulateTest = async (platform: 'zomato' | 'swiggy' | 'zepto') => {
    try {
      const res = await fetch('/api/pos/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminCode: ADMIN_PASSCODE,
          action: 'simulate_test_order',
          platform,
        }),
      });
      const data = await res.json();
      if (data?.success) {
        if (soundEnabled) playNewOrderChime();
        await fetchPosData(true);
        onShowToast?.(`Simulated ${POS_PLATFORM_META[platform].label} KOT (${data.order?.kotNumber}) received`);
      } else {
        onShowToast?.(data?.error || 'Simulation failed', true);
      }
    } catch {
      onShowToast?.('Network error simulating order', true);
    }
  };

  const handleSaveConfig = async (patch: Partial<PosChannelConfig> & { regenerateSecret?: boolean }) => {
    try {
      const action = patch.regenerateSecret ? 'regenerate_secret' : 'save_config';
      const res = await fetch('/api/pos/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminCode: ADMIN_PASSCODE,
          action,
          ...patch,
        }),
      });
      const data = await res.json();
      if (data?.success && data.config) {
        setConfig(data.config);
        onShowToast?.(patch.regenerateSecret ? 'Webhook Secret rotated' : 'POS channel settings saved');
      }
    } catch {
      onShowToast?.('Failed to update POS configuration', true);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    setBusyOrderId(orderId);
    try {
      await fetch('/api/pos/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminCode: ADMIN_PASSCODE, action: 'delete_order', orderId }),
      });
      await fetchPosData(true);
      onShowToast?.('POS order removed');
    } catch {
      onShowToast?.('Failed to delete POS order', true);
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleCreateManualOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = mItems.filter((it) => it.name.trim());
    if (validItems.length === 0) {
      onShowToast?.('Add at least one item name', true);
      return;
    }
    setCreatingManual(true);
    try {
      const res = await fetch('/api/pos/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminCode: ADMIN_PASSCODE,
          action: 'create_manual_order',
          platform: mPlatform,
          externalOrderId: mExternalId.trim() || undefined,
          customerName: mCustomerName.trim() || 'Walk-in Customer',
          customerPhone: mCustomerPhone.trim() || undefined,
          deliveryAddress: mAddress.trim() || undefined,
          paymentMode: mPaymentMode,
          specialInstructions: mInstructions.trim() || undefined,
          items: validItems,
        }),
      });
      const data = await res.json();
      if (data?.success) {
        setShowManualModal(false);
        setMExternalId('');
        setMCustomerName('');
        setMCustomerPhone('');
        setMAddress('');
        setMInstructions('');
        setMItems([{ name: 'Home-Style Executive Meal Box', quantity: 1, unitPrice: 199 }]);
        await fetchPosData(true);
        onShowToast?.(`Created ${data.order?.kotNumber}`);
      } else {
        onShowToast?.(data?.error || 'Could not create order', true);
      }
    } catch {
      onShowToast?.('Network error creating order', true);
    } finally {
      setCreatingManual(false);
    }
  };

  const handlePrintKot = (order: PosOrderRecord) => {
    if (typeof window === 'undefined') return;
    const win = window.open('', '_blank', 'width=360,height=640');
    if (!win) {
      onShowToast?.('Allow popups to print KOT ticket', true);
      return;
    }
    const itemsHtml = order.items
      .map(
        (it) =>
          `<tr><td style="padding:4px 0;"><strong>${it.quantity}x</strong> ${it.name}${
            it.notes ? `<div style="font-size:11px;color:#555;">Note: ${it.notes}</div>` : ''
          }</td><td style="text-align:right;padding:4px 0;">₹${it.quantity * it.unitPrice}</td></tr>`
      )
      .join('');
    win.document.write(`
      <html>
        <head><title>${order.kotNumber} - STUVVY POS</title></head>
        <body style="font-family:monospace;max-width:300px;margin:0 auto;padding:12px;color:#111;">
          <div style="text-align:center;border-bottom:1px dashed #333;padding-bottom:8px;margin-bottom:8px;">
            <div style="font-size:16px;font-weight:bold;">STUVVY KITCHEN KOT</div>
            <div style="font-size:12px;">${POS_PLATFORM_META[order.platform].label.toUpperCase()} • ${order.kotNumber}</div>
            <div style="font-size:11px;">Ext ID: ${order.externalOrderId}</div>
            <div style="font-size:11px;">${formatShortIstTime(order.createdAt)} IST</div>
          </div>
          <div style="font-size:12px;margin-bottom:8px;">
            <div><strong>Customer:</strong> ${order.customerName}</div>
            ${order.customerPhone ? `<div><strong>Phone:</strong> ${order.customerPhone}</div>` : ''}
            ${order.deliveryAddress ? `<div><strong>Addr:</strong> ${order.deliveryAddress}</div>` : ''}
          </div>
          <table style="width:100%;border-top:1px dashed #333;border-bottom:1px dashed #333;font-size:12px;border-collapse:collapse;">
            ${itemsHtml}
          </table>
          ${
            order.specialInstructions
              ? `<div style="margin-top:8px;padding:6px;border:1px solid #333;font-size:11px;"><strong>Instructions:</strong> ${order.specialInstructions}</div>`
              : ''
          }
          <div style="margin-top:8px;display:flex;justify-content:space-between;font-size:14px;font-weight:bold;">
            <span>TOTAL (${order.paymentMode})</span>
            <span>₹${order.totalAmount}</span>
          </div>
          <script>window.print();</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((ord) => {
      if (platformFilter !== 'all' && ord.platform !== platformFilter) return false;
      if (queueFilter === 'active') {
        return ['new', 'accepted', 'preparing', 'ready'].includes(ord.status);
      }
      if (queueFilter === 'completed') {
        return ord.status === 'dispatched';
      }
      return ord.status === 'rejected' || ord.status === 'cancelled';
    });
  }, [orders, platformFilter, queueFilter]);

  const activeCount = orders.filter((o) => ['new', 'accepted', 'preparing', 'ready'].includes(o.status)).length;
  const completedCount = orders.filter((o) => o.status === 'dispatched').length;
  const cancelledCount = orders.filter((o) => o.status === 'rejected' || o.status === 'cancelled').length;

  return (
    <div className="space-y-5 text-left">
      {/* 1. ONBOARDING GUIDANCE FOR ZOMATO / SWIGGY / ZEPTO */}
      {showOnboardingGuide && (
        <div className="bg-white border border-[#D49B35]/50 rounded-2xl p-5 shadow-xs space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FBF7EE] border border-[#EAE6DF] text-[#0B261A] flex items-center justify-center shrink-0">
                <Store className="w-5 h-5 text-[#D49B35]" />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-black uppercase tracking-wider text-[#0F4F2B]">
                  Zomato • Swiggy • Zepto Cafe Onboarding Ready
                </div>
                <h3 className="text-sm sm:text-base font-black text-[#0B261A]">
                  How to Answer the &ldquo;POS System&rdquo; Question During Aggregator Onboarding
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowOnboardingGuide(false)}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 cursor-pointer"
              aria-label="Hide onboarding guide"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-[#ECFDF5]/80 border border-[#BBF7D0] space-y-1">
              <div className="font-black text-[#0F4F2B]">
                Option 1 (Fastest &amp; ₹0 Cost): Merchant Partner App / Tablet
              </div>
              <p className="text-[11px] text-[#252820] leading-relaxed">
                During Zomato / Swiggy / Zepto onboarding, you do <strong>not</strong> need to buy Petpooja or UrbanPiper right away. Select <strong>&ldquo;No Third-Party POS / Use Partner App&rdquo;</strong> to go live on their Merchant App immediately, and log/print unified KOT tickets right here in Stuvvy Kitchen POS.
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] space-y-1">
              <div className="font-black text-[#0B261A]">
                Option 2 (Auto-Sync Webhook): Custom POS Endpoint Ready
              </div>
              <p className="text-[11px] text-[#525B55] leading-relaxed">
                Zomato, Swiggy &amp; Zepto only auto-push orders to a POS after they verify your partner account or via an approved bridge (Petpooja / UrbanPiper / Rista). Use Stuvvy&apos;s live Webhook URLs below (with <code className="font-mono text-[#0B261A]">x-stuvvy-pos-secret</code>) whenever setting up direct API webhooks or middleware forwarding.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 2. TOP COMMAND BAR & KPIS */}
      <div className="bg-white border border-[#EAE6DF] rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-zinc-100 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full border ${
                  config?.outletStatus === 'PAUSED'
                    ? 'bg-red-50 text-red-700 border-red-200'
                    : 'bg-[#EAF7EE] text-[#134E26] border-[#C9E7D2]'
                }`}
              >
                {config?.outletStatus === 'PAUSED' ? 'Outlet Paused' : 'POS Receiver Live'}
              </span>
              {!showOnboardingGuide && (
                <button
                  type="button"
                  onClick={() => setShowOnboardingGuide(true)}
                  className="text-[11px] font-bold text-[#0F4F2B] hover:underline cursor-pointer"
                >
                  Show Zomato / Swiggy Onboarding Help
                </button>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-black font-heading text-[#0B261A] flex items-center gap-2">
              <ChefHat className="w-5 h-5 text-[#0F4F2B]" />
              <span>Kitchen POS &amp; Aggregator Order Desk</span>
            </h2>
            <p className="text-xs text-[#525B55]">
              Receive orders, print KOT tickets, and manage Zomato, Swiggy, Zepto &amp; Direct Walk-in dispatches in one queue.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer ${
                soundEnabled
                  ? 'bg-[#EAF7EE] text-[#0F4F2B] border-[#C9E7D2]'
                  : 'bg-zinc-100 text-zinc-600 border-zinc-200'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>{soundEnabled ? 'Chime On' : 'Muted'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleSaveConfig({
                  outletStatus: config?.outletStatus === 'PAUSED' ? 'OPEN' : 'PAUSED',
                })
              }
              className={`px-3 py-2 rounded-xl text-xs font-black border cursor-pointer ${
                config?.outletStatus === 'PAUSED'
                  ? 'bg-emerald-600 text-white border-emerald-700'
                  : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
              }`}
            >
              {config?.outletStatus === 'PAUSED' ? 'Re-Open Outlet' : 'Pause Outlet'}
            </button>

            <button
              type="button"
              onClick={() => setShowIntegrationSettings((s) => !s)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer ${
                showIntegrationSettings
                  ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-[#82CAA0]'
                  : 'bg-[#FBF7EE] text-[#0B261A] border-[#D4CEBF] hover:bg-[#F2E9D5]'
              }`}
            >
              <Webhook className="w-3.5 h-3.5" />
              <span>Webhook &amp; API Keys</span>
            </button>

            <button
              type="button"
              onClick={() => setShowManualModal(true)}
              className="px-3.5 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-3.5 h-3.5 text-[#D49B35]" />
              <span>New POS Order</span>
            </button>
          </div>
        </div>

        {/* WEBHOOK URLS & INTEGRATION SETTINGS DRAWER */}
        {showIntegrationSettings && (
          <div className="p-4 sm:p-5 rounded-2xl bg-[#FBF7EE] border border-[#D4CEBF] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-black text-[#0B261A] flex items-center gap-2">
                  <Settings className="w-4 h-4 text-[#D49B35]" />
                  <span>Aggregator Webhook URLs &amp; Secret Credential</span>
                </h3>
                <p className="text-[11px] text-[#525B55]">
                  Share the matching endpoint URL + <code className="font-mono font-bold">x-stuvvy-pos-secret</code> header with Petpooja / UrbanPiper middleware or custom webhook dispatchers.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSimulateTest('zomato')}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-black cursor-pointer"
                >
                  + Test Zomato
                </button>
                <button
                  type="button"
                  onClick={() => handleSimulateTest('swiggy')}
                  className="px-2.5 py-1.5 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 text-[11px] font-black cursor-pointer"
                >
                  + Test Swiggy
                </button>
                <button
                  type="button"
                  onClick={() => handleSimulateTest('zepto')}
                  className="px-2.5 py-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-[11px] font-black cursor-pointer"
                >
                  + Test Zepto
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {(['zomato', 'swiggy', 'zepto'] as const).map((plat) => {
                const enabledKey = `${plat}Enabled` as 'zomatoEnabled' | 'swiggyEnabled' | 'zeptoEnabled';
                const isOn = config ? config[enabledKey] : true;
                const url = webhookUrls[plat] || `https://www.stuvvy.in/api/pos/webhook/${plat}`;
                return (
                  <div key={plat} className="bg-white border border-[#E4D9C5] rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${POS_PLATFORM_META[plat].badgeBg} ${POS_PLATFORM_META[plat].badgeText} ${POS_PLATFORM_META[plat].border}`}
                      >
                        {POS_PLATFORM_META[plat].label}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSaveConfig({ [enabledKey]: !isOn })}
                        className={`text-[10px] font-black px-2 py-0.5 rounded-lg cursor-pointer ${
                          isOn ? 'bg-emerald-100 text-emerald-800' : 'bg-zinc-200 text-zinc-600'
                        }`}
                      >
                        {isOn ? 'Receiving On' : 'Paused'}
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        readOnly
                        value={url}
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#FBF7EE] border border-[#E4D9C5] font-mono text-[10px] text-[#0B261A]"
                      />
                      <button
                        type="button"
                        onClick={() => handleCopy(`${POS_PLATFORM_META[plat].label} Webhook URL`, url)}
                        className="p-1.5 rounded-lg bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] cursor-pointer shrink-0"
                        title="Copy URL"
                      >
                        {copiedKey === `${POS_PLATFORM_META[plat].label} Webhook URL` ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {config?.webhookSecret && (
              <div className="bg-white border border-[#E4D9C5] rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <KeyRound className="w-4 h-4 text-[#D49B35] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-black uppercase text-[#525B55]">
                      Header: x-stuvvy-pos-secret
                    </div>
                    <div className="font-mono text-xs font-bold text-[#0B261A] truncate">
                      {config.webhookSecret}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopy('Webhook Secret', config.webhookSecret)}
                    className="px-3 py-1.5 rounded-lg bg-[#FBF7EE] border border-[#D4CEBF] text-xs font-bold text-[#0B261A] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Secret</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveConfig({ regenerateSecret: true })}
                    className="px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800 cursor-pointer"
                  >
                    Rotate Key
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* DAILY POS KPI STRIP */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200">
            <div className="text-[10px] font-black uppercase text-rose-700">New (Accept Now)</div>
            <div className="text-xl font-black text-rose-900 mt-0.5">{summary?.newCount ?? 0}</div>
          </div>
          <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200">
            <div className="text-[10px] font-black uppercase text-blue-700">In Kitchen</div>
            <div className="text-xl font-black text-blue-900 mt-0.5">{summary?.activePrepCount ?? 0}</div>
          </div>
          <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
            <div className="text-[10px] font-black uppercase text-emerald-700">Ready for Rider</div>
            <div className="text-xl font-black text-emerald-900 mt-0.5">{summary?.readyCount ?? 0}</div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5]">
            <div className="text-[10px] font-black uppercase text-[#525B55]">Dispatched Today</div>
            <div className="text-xl font-black text-[#0B261A] mt-0.5">{summary?.dispatchedCount ?? 0}</div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#FEF7E4] border border-[#E6C26B] text-[#6E470A] col-span-2 sm:col-span-1">
            <div className="text-[10px] font-black uppercase text-[#8C5B12]">POS Sales Today</div>
            <div className="text-xl font-black mt-0.5 text-[#144D2E]">
              ₹{(summary?.grossRevenue ?? 0).toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        {/* FILTER CONTROLS */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(['all', 'zomato', 'swiggy', 'zepto', 'direct'] as const).map((plat) => (
              <button
                key={plat}
                type="button"
                onClick={() => setPlatformFilter(plat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                  platformFilter === plat
                    ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-[#82CAA0]'
                    : 'bg-[#FBF7EE] text-[#525B55] border-[#EAE6DF] hover:text-[#0B261A]'
                }`}
              >
                {plat === 'all' ? 'All Channels' : POS_PLATFORM_META[plat].label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex rounded-xl bg-[#FBF7EE] border border-[#EAE6DF] p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setQueueFilter('active')}
                className={`px-3 py-1 rounded-lg cursor-pointer ${
                  queueFilter === 'active' ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E]' : 'text-[#525B55]'
                }`}
              >
                Active Queue ({activeCount})
              </button>
              <button
                type="button"
                onClick={() => setQueueFilter('completed')}
                className={`px-3 py-1 rounded-lg cursor-pointer ${
                  queueFilter === 'completed' ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E]' : 'text-[#525B55]'
                }`}
              >
                Dispatched ({completedCount})
              </button>
              <button
                type="button"
                onClick={() => setQueueFilter('cancelled')}
                className={`px-3 py-1 rounded-lg cursor-pointer ${
                  queueFilter === 'cancelled' ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E]' : 'text-[#525B55]'
                }`}
              >
                Rejected ({cancelledCount})
              </button>
            </div>

            <button
              type="button"
              onClick={() => fetchPosData(false)}
              className="px-3 py-1.5 rounded-xl bg-white border border-[#EAE6DF] text-xs font-bold text-[#0B261A] inline-flex items-center gap-1 cursor-pointer hover:bg-[#FBF7EE]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Sync</span>
            </button>

            <button
              type="button"
              onClick={() => setAutoRefresh((a) => !a)}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                autoRefresh
                  ? 'bg-[#EAF7EE] text-[#0F4F2B] border-[#C9E7D2]'
                  : 'bg-zinc-100 text-zinc-600 border-zinc-200'
              }`}
            >
              {autoRefresh ? 'Auto-Poll 10s' : 'Auto-Poll Off'}
            </button>
          </div>
        </div>
      </div>

      {/* 3. LIVE KOT ORDER BOARD */}
      {loading && orders.length === 0 ? (
        <div className="bg-white border border-[#EAE6DF] rounded-2xl p-10 text-center text-xs font-bold text-[#525B55]">
          Loading Kitchen POS orders...
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white border border-[#EAE6DF] rounded-2xl p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#FBF7EE] border border-[#EAE6DF] mx-auto flex items-center justify-center text-[#D49B35]">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-black text-[#0B261A]">
              No {queueFilter} Kitchen POS orders yet
            </h3>
            <p className="text-xs text-[#525B55] max-w-md mx-auto">
              Use <strong>New POS Order</strong> for walk-in/phone/manual aggregator orders, or test live Zomato, Swiggy &amp; Zepto webhook tickets right now.
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 flex-wrap pt-1">
            <button
              type="button"
              onClick={() => handleSimulateTest('zomato')}
              className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Test Zomato Order</span>
            </button>
            <button
              type="button"
              onClick={() => handleSimulateTest('swiggy')}
              className="px-3.5 py-2 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Test Swiggy Order</span>
            </button>
            <button
              type="button"
              onClick={() => handleSimulateTest('zepto')}
              className="px-3.5 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Test Zepto Order</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredOrders.map((ord) => {
            const pMeta = POS_PLATFORM_META[ord.platform];
            const sMeta = STATUS_BADGE[ord.status];
            const isBusy = busyOrderId === ord.id;
            return (
              <div
                key={ord.id}
                className={`bg-white border rounded-2xl p-5 shadow-xs space-y-3.5 ${
                  ord.status === 'new' ? 'border-rose-400 ring-2 ring-rose-100' : 'border-[#EAE6DF]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-black text-[#0B261A] font-mono">{ord.kotNumber}</span>
                      <span
                        className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${pMeta.badgeBg} ${pMeta.badgeText} ${pMeta.border}`}
                      >
                        {pMeta.label}
                      </span>
                      <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${sMeta.className}`}>
                        {sMeta.label}
                      </span>
                      {ord.isTestOrder && (
                        <span className="text-[10px] font-bold bg-zinc-100 text-zinc-600 px-2 py-0.5 rounded-full">
                          TEST
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-[#525B55]">
                      Order ID: {ord.externalOrderId} • {formatShortIstTime(ord.createdAt)} IST
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-base font-black text-[#0B261A]">
                      ₹{ord.totalAmount.toLocaleString('en-IN')}
                    </div>
                    <div className="text-[10px] font-bold text-[#525B55] uppercase">
                      {ord.paymentMode.replace(/_/g, ' ')}
                    </div>
                  </div>
                </div>

                {/* Items */}
                <div className="rounded-xl bg-[#FBF7EE] border border-[#EAE6DF] p-3 space-y-1.5">
                  {ord.items.map((item, idx) => (
                    <div key={idx} className="flex items-start justify-between gap-2 text-xs">
                      <div className="font-bold text-[#0B261A]">
                        <span className="inline-block min-w-[24px] font-black text-[#0F4F2B]">{item.quantity}x</span>{' '}
                        {item.name}
                        {item.notes && (
                          <div className="text-[11px] font-medium text-[#525B55] ml-6">{item.notes}</div>
                        )}
                      </div>
                      <div className="font-bold text-[#525B55] shrink-0">
                        ₹{(item.quantity * item.unitPrice).toLocaleString('en-IN')}
                      </div>
                    </div>
                  ))}
                  {ord.specialInstructions && (
                    <div className="pt-1.5 mt-1.5 border-t border-[#E4D9C5] text-[11px] font-semibold text-[#7A1F28]">
                      Kitchen Note: {ord.specialInstructions}
                    </div>
                  )}
                </div>

                {/* Customer Info */}
                <div className="text-xs text-[#525B55] flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <strong className="text-[#0B261A]">{ord.customerName}</strong>
                    {ord.customerPhone ? ` • ${ord.customerPhone}` : ''}
                    {ord.deliveryAddress ? ` — ${ord.deliveryAddress}` : ''}
                  </div>
                  <div className="text-[11px] font-bold text-[#0F4F2B] flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{ord.prepTimeMinutes}m Prep</span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-zinc-100">
                  <div className="flex items-center gap-2 flex-wrap">
                    {ord.status === 'new' && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleStatusChange(ord.id, 'accepted', { prepTimeMinutes: 15 })}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <BellRing className="w-3.5 h-3.5" />
                          <span>Accept Order (15m)</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleStatusChange(ord.id, 'rejected', {
                              rejectionReason: 'Item currently unavailable in kitchen',
                            })
                          }
                          className="px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 disabled:opacity-50 text-red-700 border border-red-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </>
                    )}
                    {ord.status === 'accepted' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(ord.id, 'preparing')}
                        className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <ChefHat className="w-3.5 h-3.5" />
                        <span>Start Preparing</span>
                      </button>
                    )}
                    {ord.status === 'preparing' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(ord.id, 'ready')}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Mark Ready for Rider</span>
                      </button>
                    )}
                    {ord.status === 'ready' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(ord.id, 'dispatched')}
                        className="px-3.5 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] disabled:opacity-50 text-[#144D2E] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Truck className="w-3.5 h-3.5 text-[#D49B35]" />
                        <span>Handed to Rider / Dispatched</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handlePrintKot(ord)}
                      className="px-3 py-2 rounded-xl bg-[#FBF7EE] hover:bg-[#F2E9D5] border border-[#D4CEBF] text-[#0B261A] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print KOT</span>
                    </button>
                    {(ord.isTestOrder || ord.status === 'rejected' || ord.status === 'cancelled') && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDeleteOrder(ord.id)}
                        className="p-2 rounded-xl text-zinc-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        title="Delete order"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. MANUAL / WALK-IN / PARTNER-APP ENTRY MODAL */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#EAE6DF] max-w-lg w-full p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <h3 className="text-base font-black text-[#0B261A]">New Kitchen POS Order / KOT</h3>
              <button
                type="button"
                onClick={() => setShowManualModal(false)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateManualOrder} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-black text-[#525B55] mb-1">Channel Source</label>
                  <select
                    value={mPlatform}
                    onChange={(e) => setMPlatform(e.target.value as PosPlatform)}
                    className="w-full px-3 py-2 rounded-xl border border-[#D4CEBF] bg-[#FBF7EE] font-bold text-[#0B261A]"
                  >
                    <option value="direct">Direct / Walk-in / Phone</option>
                    <option value="zomato">Zomato Partner App</option>
                    <option value="swiggy">Swiggy Partner App</option>
                    <option value="zepto">Zepto Cafe</option>
                    <option value="other">ONDC / Other</option>
                  </select>
                </div>
                <div>
                  <label className="block font-black text-[#525B55] mb-1">Platform Order ID (Optional)</label>
                  <input
                    type="text"
                    value={mExternalId}
                    onChange={(e) => setMExternalId(e.target.value)}
                    placeholder="e.g. ZMT-6482910"
                    className="w-full px-3 py-2 rounded-xl border border-[#D4CEBF] bg-[#FBF7EE] font-mono font-bold text-[#0B261A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-black text-[#525B55] mb-1">Customer Name</label>
                  <input
                    type="text"
                    value={mCustomerName}
                    onChange={(e) => setMCustomerName(e.target.value)}
                    placeholder="Customer or Rider Name"
                    className="w-full px-3 py-2 rounded-xl border border-[#D4CEBF] bg-[#FBF7EE] font-bold text-[#0B261A]"
                  />
                </div>
                <div>
                  <label className="block font-black text-[#525B55] mb-1">Phone (Optional)</label>
                  <input
                    type="tel"
                    value={mCustomerPhone}
                    onChange={(e) => setMCustomerPhone(e.target.value)}
                    placeholder="10-digit mobile"
                    className="w-full px-3 py-2 rounded-xl border border-[#D4CEBF] bg-[#FBF7EE] font-bold text-[#0B261A]"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-black text-[#525B55]">Order Items</label>
                  <button
                    type="button"
                    onClick={() =>
                      setMItems((prev) => [...prev, { name: '', quantity: 1, unitPrice: 120 }])
                    }
                    className="text-[11px] font-black text-[#0F4F2B] hover:underline cursor-pointer"
                  >
                    + Add Item Row
                  </button>
                </div>
                {mItems.map((it, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={it.name}
                      onChange={(e) =>
                        setMItems((prev) =>
                          prev.map((row, rIdx) => (rIdx === idx ? { ...row, name: e.target.value } : row))
                        )
                      }
                      placeholder="Dish / Meal Name"
                      className="col-span-6 px-2.5 py-2 rounded-xl border border-[#D4CEBF] bg-[#FBF7EE] font-bold text-[#0B261A]"
                    />
                    <input
                      type="number"
                      min={1}
                      value={it.quantity}
                      onChange={(e) =>
                        setMItems((prev) =>
                          prev.map((row, rIdx) =>
                            rIdx === idx ? { ...row, quantity: Math.max(1, Number(e.target.value) || 1) } : row
                          )
                        )
                      }
                      className="col-span-2 px-2 py-2 rounded-xl border border-[#D4CEBF] bg-[#FBF7EE] font-bold text-center"
                    />
                    <input
                      type="number"
                      min={0}
                      value={it.unitPrice}
                      onChange={(e) =>
                        setMItems((prev) =>
                          prev.map((row, rIdx) =>
                            rIdx === idx ? { ...row, unitPrice: Math.max(0, Number(e.target.value) || 0) } : row
                          )
                        )
                      }
                      className="col-span-3 px-2 py-2 rounded-xl border border-[#D4CEBF] bg-[#FBF7EE] font-bold text-right"
                    />
                    {mItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setMItems((prev) => prev.filter((_, rIdx) => rIdx !== idx))}
                        className="col-span-1 text-red-500 hover:text-red-700 font-black cursor-pointer"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-black text-[#525B55] mb-1">Payment Mode</label>
                  <select
                    value={mPaymentMode}
                    onChange={(e) => setMPaymentMode(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-[#D4CEBF] bg-[#FBF7EE] font-bold text-[#0B261A]"
                  >
                    <option value="UPI">UPI</option>
                    <option value="CASH">Cash</option>
                    <option value="PREPAID_AGGREGATOR">Prepaid (Zomato/Swiggy/Zepto)</option>
                    <option value="CARD">Card</option>
                  </select>
                </div>
                <div>
                  <label className="block font-black text-[#525B55] mb-1">Kitchen Instructions</label>
                  <input
                    type="text"
                    value={mInstructions}
                    onChange={(e) => setMInstructions(e.target.value)}
                    placeholder="Less spicy, extra sambar..."
                    className="w-full px-3 py-2 rounded-xl border border-[#D4CEBF] bg-[#FBF7EE] font-bold text-[#0B261A]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#D4CEBF] text-[#525B55] font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingManual}
                  className="px-5 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] disabled:opacity-50 text-[#144D2E] font-black cursor-pointer"
                >
                  {creatingManual ? 'Creating KOT...' : 'Create & Send to Kitchen'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
