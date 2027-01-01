'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  RefreshCw,
  ArrowRight,
  Lock,
  Ban,
  ShieldCheck,
  Download,
  Printer,
  ExternalLink,
  X,
} from 'lucide-react';
import { formatDisplayDate, parseDateFlexible } from '@/utils/subscriptionUtils';
import {
  buildPaymentReceiptEmailPayload,
  type StuvvyPaymentReceiptData,
} from '@/utils/paymentReceiptUtils';
import { exportReceiptAsWatermarkedPng } from '@/utils/canvasWatermarkExport';

const FOODIE_BLESSING_QUOTES = [
  'Happy Fooding! May every homemade Stuvvy meal bring warmth, health, and joy to your table.',
  'Sit back, relax, and happy fooding. Freshly ground South Indian flavours are on their way!',
  'Wishing you delicious, wholesome mornings & joyful meals every day with Stuvvy Kitchen!',
];

interface CustomerReceiptPayload {
  receipt: StuvvyPaymentReceiptData;
  securityCode: string;
  verificationUrl: string;
  qrDataUri?: string;
}

export interface LivePaymentVerificationCardProps {
  customerName: string;
  customerMobile: string;
  planName: string;
  mealsSummary?: string;
  startDate?: string;
  orderId: string;
  amount: number;
  upiVpa?: string;
  utrReference?: string;
  initialPaymentState?: string;
  initialSubscriptionState?: string;
  initialAdminRemarks?: string;
  onApprovedProceed?: () => void;
  onContinueImmediately?: () => void;
  onBrowsePlans?: () => void;
  onRetryPayment?: () => void;
  onCancelledSubscription?: () => void;
}

export const LivePaymentVerificationCard: React.FC<LivePaymentVerificationCardProps> = ({
  customerName,
  customerMobile,
  planName,
  mealsSummary,
  startDate,
  orderId,
  amount,
  upiVpa = 'dustinty1126@okhdfcbank',
  utrReference,
  initialPaymentState = 'payment_verification_pending',
  initialSubscriptionState = 'inactive',
  initialAdminRemarks,
  onApprovedProceed,
  onContinueImmediately,
  onBrowsePlans,
  onRetryPayment,
  onCancelledSubscription,
}) => {
  const [paymentState, setPaymentState] = useState<string>(initialPaymentState);
  const [subscriptionState, setSubscriptionState] = useState<string>(initialSubscriptionState);
  const [isApproved, setIsApproved] = useState<boolean>(
    initialPaymentState === 'payment_verified' &&
      initialSubscriptionState !== 'rejected' &&
      initialSubscriptionState !== 'cancelled'
  );
  const [adminRemarks, setAdminRemarks] = useState<string>(initialAdminRemarks || '');
  const [checking, setChecking] = useState<boolean>(false);
  const [cancelling, setCancelling] = useState<boolean>(false);
  const [lastCheckedLabel, setLastCheckedLabel] = useState<string>('');
  const [quoteIdx] = useState<number>(() => Math.floor(Math.random() * FOODIE_BLESSING_QUOTES.length));

  // Instant official receipt fetched ONLY after Admin approves payment
  const [approvedReceipt, setApprovedReceipt] = useState<CustomerReceiptPayload | null>(null);
  const [loadingReceipt, setLoadingReceipt] = useState<boolean>(false);
  const [downloadingPng, setDownloadingPng] = useState<boolean>(false);

  const cleanMob = (customerMobile || '').replace(/\D/g, '').slice(-10);
  const formattedStartDate = startDate
    ? formatDisplayDate(parseDateFlexible(startDate))
    : 'Scheduled';

  const fetchApprovedReceipt = useCallback(async () => {
    if (cleanMob.length < 10) return;
    setLoadingReceipt(true);
    try {
      const res = await fetch(
        `/api/customer/receipts?mobile=${encodeURIComponent(cleanMob)}&name=${encodeURIComponent(
          customerName || ''
        )}&t=${Date.now()}`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      if (res.ok && data?.success && Array.isArray(data.receipts) && data.receipts.length > 0) {
        setApprovedReceipt(data.receipts[0]);
      }
    } catch {
      // Non-blocking
    } finally {
      setLoadingReceipt(false);
    }
  }, [cleanMob, customerName]);

  const pollStatus = useCallback(
    async (silent = false) => {
      if (cleanMob.length < 10) return;
      if (!silent) setChecking(true);
      try {
        const res = await fetch(
          `/api/registrations/status?mobile=${encodeURIComponent(cleanMob)}&name=${encodeURIComponent(
            customerName || ''
          )}&orderId=${encodeURIComponent(orderId || '')}&t=${Date.now()}`,
          { cache: 'no-store' }
        );
        const data = await res.json();
        if (res.ok && data?.success && data.found) {
          const nextPayState = data.paymentState || 'payment_verification_pending';
          const nextSubState = data.subscriptionState || 'inactive';
          setPaymentState(nextPayState);
          setSubscriptionState(nextSubState);
          setIsApproved(
            Boolean(data.isApproved) ||
              (nextPayState === 'payment_verified' &&
                nextSubState !== 'rejected' &&
                nextSubState !== 'cancelled')
          );
          setAdminRemarks(data.record?.adminRemarks ? String(data.record.adminRemarks) : '');
          setLastCheckedLabel(
            new Date().toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })
          );
        }
      } catch {
        // Keep last state silently on flaky network
      } finally {
        if (!silent) setChecking(false);
      }
    },
    [cleanMob, customerName, orderId]
  );

  // Sync when initial props change
  useEffect(() => {
    setPaymentState(initialPaymentState);
    setSubscriptionState(initialSubscriptionState);
    setIsApproved(
      initialPaymentState === 'payment_verified' &&
        initialSubscriptionState !== 'rejected' &&
        initialSubscriptionState !== 'cancelled'
    );
  }, [initialPaymentState, initialSubscriptionState]);

  // Poll every 3 seconds + immediately when tab regains focus until Admin approves or rejects
  useEffect(() => {
    if (cleanMob.length < 10) return;
    pollStatus(true);
    if (isApproved || subscriptionState === 'rejected' || subscriptionState === 'cancelled') return;

    const timer = window.setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        pollStatus(true);
      }
    }, 3000);
    const onFocusOrVisible = () => {
      if (typeof document === 'undefined' || !document.hidden) {
        pollStatus(true);
      }
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [cleanMob, isApproved, subscriptionState, pollStatus]);

  // Fetch instant signed receipt ONLY when Admin approved AND payment verified
  useEffect(() => {
    if (isApproved && paymentState === 'payment_verified' && !approvedReceipt) {
      fetchApprovedReceipt();
    }
  }, [isApproved, paymentState, approvedReceipt, fetchApprovedReceipt]);

  const handleDownloadInstantReceiptPng = async () => {
    if (!approvedReceipt || !isApproved || paymentState !== 'payment_verified') return;
    setDownloadingPng(true);
    try {
      await exportReceiptAsWatermarkedPng({
        receipt: approvedReceipt.receipt,
        qrDataUri: approvedReceipt.qrDataUri,
      });
    } finally {
      setDownloadingPng(false);
    }
  };

  const handlePrintInstantReceiptPdf = () => {
    if (!approvedReceipt || !isApproved || paymentState !== 'payment_verified') return;
    if (typeof window === 'undefined') return;
    const { html } = buildPaymentReceiptEmailPayload(
      approvedReceipt.receipt,
      `${window.location.origin}/stuvvy-full-logo.png`,
      approvedReceipt.qrDataUri
    );
    const printScript = '<script>window.onload=function(){var d=false;function g(){if(d)return;d=true;window.print();}if(document.fonts&&document.fonts.ready){document.fonts.ready.then(function(){setTimeout(g,150);}).catch(g);setTimeout(g,1500);}else{g();}};</script>';
    const printReady = html.includes('</body>')
      ? html.replace('</body>', `${printScript}</body>`)
      : `${html}${printScript}`;
    const win = window.open('', '_blank', 'width=900,height=1050');
    if (win) {
      win.document.open();
      win.document.write(printReady);
      win.document.close();
    }
  };

  const handleCancelSubscription = async () => {
    if (cancelling || cleanMob.length < 10) return;
    setCancelling(true);
    try {
      const res = await fetch('/api/registrations/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'customer_cancel_subscription',
          customerName,
          customerMobile: cleanMob,
          planName,
          orderId,
          paymentAmount: String(amount),
          reason: 'Customer cancelled entire pending subscription before Admin approval',
        }),
      });
      const json = await res.json();
      if (json.success) {
        setPaymentState('payment_failed');
        setSubscriptionState('rejected');
        setIsApproved(false);
        setApprovedReceipt(null);
        setAdminRemarks('Cancelled by you.');
        try {
          const raw = localStorage.getItem('stuvvy_user');
          if (raw) {
            const parsed = JSON.parse(raw);
            delete parsed.plan;
            delete parsed.currentPlan;
            parsed.paymentStatus = 'CANCELLED';
            localStorage.setItem('stuvvy_user', JSON.stringify(parsed));
          }
        } catch {}
        onCancelledSubscription?.();
      }
    } finally {
      setCancelling(false);
    }
  };

  const isRejected = subscriptionState === 'rejected' || subscriptionState === 'cancelled';
  const isFailed = !isApproved && !isRejected && paymentState === 'payment_failed';
  const isAdminMarkedPending = !isApproved && !isRejected && paymentState === 'payment_pending';
  const canDownloadReceipt = isApproved && paymentState === 'payment_verified' && !isRejected;
  const showPoppers = canDownloadReceipt;

  return (
    <div
      className={`relative overflow-hidden bg-white border rounded-[24px] p-6 sm:p-8 shadow-[0_18px_48px_-14px_rgba(11,38,26,0.12)] text-center space-y-6 transition-all ${
        canDownloadReceipt
          ? 'border-[#D8E5DC]'
          : isFailed || isRejected
          ? 'border-red-200'
          : 'border-[#E6DCC9]'
      }`}
    >
      {/* REFINED TOP ACCENT HAIRLINE BAR */}
      <div
        className={`absolute inset-x-0 top-0 h-1 ${
          canDownloadReceipt
            ? 'bg-gradient-to-r from-[#144D2E] via-[#C8963E] to-[#144D2E]'
            : isFailed || isRejected
            ? 'bg-gradient-to-r from-red-500 via-rose-400 to-red-500'
            : 'bg-gradient-to-r from-[#C8963E] via-[#E3C17B] to-[#C8963E]'
        }`}
      />

      {/* CLOSE BUTTON WHEN WAITING / SIMPLY CHECKING OUT */}
      {!canDownloadReceipt && onBrowsePlans && (
        <button
          type="button"
          onClick={onBrowsePlans}
          title="Close and return to Plans"
          aria-label="Close"
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#FCF9F3] hover:bg-[#F3ECE0] border border-[#E6DCC9] text-[#0B261A] flex items-center justify-center cursor-pointer transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      )}

      {/* SUBTLE CHAMPAGNE-GOLD & EMERALD MICRO-CONFETTI (STRICTLY CONFINED TO HEADER AURA) */}
      {showPoppers && (
        <div className="pointer-events-none absolute inset-x-0 top-0 h-40 overflow-hidden z-0 opacity-75" aria-hidden="true">
          {[
            { left: '7%', color: '#C8963E', delay: '0s', drift: '12px', shape: 'ribbon' },
            { left: '14%', color: '#144D2E', delay: '0.45s', drift: '-10px', shape: 'dot' },
            { left: '22%', color: '#E3BE76', delay: '0.2s', drift: '14px', shape: 'ribbon' },
            { left: '30%', color: '#227347', delay: '0.7s', drift: '-12px', shape: 'dot' },
            { left: '38%', color: '#C8963E', delay: '0.35s', drift: '10px', shape: 'ribbon' },
            { left: '47%', color: '#144D2E', delay: '0.85s', drift: '-14px', shape: 'dot' },
            { left: '55%', color: '#E3BE76', delay: '0.15s', drift: '12px', shape: 'ribbon' },
            { left: '64%', color: '#227347', delay: '0.6s', drift: '-10px', shape: 'dot' },
            { left: '72%', color: '#C8963E', delay: '0.3s', drift: '14px', shape: 'ribbon' },
            { left: '81%', color: '#144D2E', delay: '0.75s', drift: '-12px', shape: 'dot' },
            { left: '89%', color: '#E3BE76', delay: '0.5s', drift: '10px', shape: 'ribbon' },
            { left: '94%', color: '#227347', delay: '0.9s', drift: '-10px', shape: 'dot' },
          ].map((c, idx) => (
            <span
              key={idx}
              style={
                {
                  left: c.left,
                  backgroundColor: c.color,
                  animationDelay: c.delay,
                  '--drift': c.drift,
                } as React.CSSProperties
              }
              className={`absolute top-1 animate-popper-burst ${
                c.shape === 'ribbon' ? 'w-1.5 h-3 rounded-[1px]' : 'w-1.5 h-1.5 rounded-full'
              }`}
            />
          ))}
        </div>
      )}

      {/* 1. STATUS SEAL + EDITORIAL HEADING */}
      {canDownloadReceipt ? (
        <div className="space-y-3 pt-1 relative z-10">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F4FAF6] border border-[#C6E1CF] ring-4 ring-[#FAFDFB] text-[#144D2E] flex items-center justify-center shadow-xs">
            <CheckCircle2 className="w-6 h-6 text-[#144D2E]" />
          </div>

          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5FAF7] border border-[#CBE4D4] text-[#144D2E] text-[10px] font-bold uppercase tracking-[0.14em]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#144D2E]" />
              <span>Payment Verified &amp; Approved</span>
            </div>

            <h1 className="text-2xl sm:text-[28px] font-black font-heading text-[#0B261A] tracking-tight leading-snug">
              Thank You for Subscribing with Stuvvy.in
            </h1>
            <p className="text-xs sm:text-sm font-medium text-[#455A4D]">
              Payment received. Your <strong className="font-bold text-[#0B261A]">{planName}</strong> is now officially active.
            </p>
          </div>

          <div className="max-w-xl mx-auto pt-1">
            <div className="flex items-center justify-center gap-3 text-[11px] sm:text-xs italic text-[#5B5242] font-medium">
              <span className="h-px w-8 bg-[#DFD2B8]" />
              <span>“{FOODIE_BLESSING_QUOTES[quoteIdx]}”</span>
              <span className="h-px w-8 bg-[#DFD2B8]" />
            </div>
          </div>
        </div>
      ) : isRejected ? (
        <div className="space-y-2.5 pt-1">
          <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center mx-auto">
            <Ban className="w-6 h-6" />
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 border border-red-200 text-red-800 text-[10px] font-bold uppercase tracking-[0.12em]">
            Subscription Cancelled • No Active Plan
          </span>
          <h1 className="text-xl sm:text-2xl font-black font-heading text-red-950">
            Payment Rejected (Request Closed)
          </h1>
          <p className="text-xs sm:text-sm text-zinc-600 max-w-lg mx-auto">
            Admin could not confirm payment, so this subscription request was closed with <strong>zero active plans</strong> and receipt generation disabled.
            {adminRemarks ? ` Note: ${adminRemarks}` : ''}
          </p>
        </div>
      ) : isFailed ? (
        <div className="space-y-2.5 pt-1">
          <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 border border-red-200 text-red-800 text-[10px] font-bold uppercase tracking-[0.12em]">
            Payment Not Received
          </span>
          <h1 className="text-xl sm:text-2xl font-black font-heading text-red-950">
            Settlement Not Confirmed Yet
          </h1>
          <p className="text-xs sm:text-sm text-red-800/90 max-w-xl mx-auto font-medium">
            {adminRemarks ||
              'Our Admin reviewed your request and has not received the bank settlement yet. Your subscription remains inactive until payment is verified.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5 pt-1">
          <div className="w-12 h-12 rounded-2xl bg-[#FCF8EE] border border-[#E5D4AD] text-[#8C6218] flex items-center justify-center mx-auto">
            <Clock className="w-6 h-6" />
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FCF8EE] border border-[#E5D4AD] text-[#7D5714] text-[10px] font-bold uppercase tracking-[0.12em]">
            <ShieldCheck className="w-3.5 h-3.5" />
            {isAdminMarkedPending ? 'Payment Pending • Verification Underway' : 'Awaiting Admin Payment Confirmation'}
          </span>
          <h1 className="text-xl sm:text-2xl font-black font-heading text-[#0B261A]">
            {isAdminMarkedPending
              ? 'Payment Pending (Under Review)'
              : 'Waiting for Admin Payment Approval'}
          </h1>
          <p className="text-xs sm:text-sm text-[#4D6155] max-w-xl mx-auto leading-relaxed">
            Your UPI payment reference (<strong className="text-[#0B261A]">{orderId}</strong> • <strong className="text-[#0B261A]">₹{Number(amount || 0).toLocaleString('en-IN')}</strong>) for <strong className="text-[#0B261A]">{planName}</strong> has been submitted to Stuvvy Kitchen Admin. Confirmation and your official signed receipt will unlock as soon as Admin verifies settlement.
          </p>
          {adminRemarks && (
            <div className="max-w-lg mx-auto px-3.5 py-2 rounded-xl bg-amber-50/80 border border-amber-200 text-xs font-semibold text-amber-950">
              Admin Note: {adminRemarks}
            </div>
          )}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAF8F4] border border-[#E7E1D6] text-[11px] font-medium text-[#525E57]">
            <RefreshCw className={`w-3 h-3 text-[#144D2E] ${checking ? 'animate-spin' : ''}`} />
            <span>
              Live verification active{lastCheckedLabel ? ` • Updated ${lastCheckedLabel}` : ''}
            </span>
          </div>
        </div>
      )}

      {/* 2 & 3. ARCHITECTURAL 2-COLUMN LEDGER + OFFICIAL RECEIPT */}
      <div
        className={`relative z-10 grid gap-4 text-left ${
          canDownloadReceipt ? 'grid-cols-1 md:grid-cols-12 items-stretch' : 'grid-cols-1'
        }`}
      >
        <div
          className={`bg-[#FCF9F3] border border-[#EAE0CE] rounded-2xl p-5 text-xs flex flex-col justify-between ${
            canDownloadReceipt ? 'md:col-span-7' : ''
          }`}
        >
          <div className="flex items-center justify-between border-b border-[#EAE0CE] pb-2.5 mb-3.5">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8A6826]">
              Subscription Ledger
            </span>
            <span
              className={`text-[10px] font-bold uppercase tracking-wider ${
                canDownloadReceipt
                  ? 'text-[#144D2E]'
                  : isFailed || isRejected
                  ? 'text-red-700'
                  : 'text-[#8C6218]'
              }`}
            >
              {canDownloadReceipt
                ? 'Approved & Paid'
                : isRejected
                ? 'Cancelled'
                : isFailed
                ? 'Payment Failed'
                : isAdminMarkedPending
                ? 'Pending Check'
                : 'Awaiting Approval'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3.5">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#7B7262] block">Subscriber</span>
              <span className="font-bold text-[#0B261A] text-sm block mt-0.5">{customerName || 'Guest'}</span>
              {cleanMob && <div className="font-mono text-[11px] text-[#5B645E]">+91 {cleanMob}</div>}
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#7B7262] block">Plan &amp; Coverage</span>
              <span className="font-bold text-[#144D2E] text-sm block mt-0.5">{planName}</span>
              {mealsSummary && <div className="text-[11px] text-[#5B645E]">{mealsSummary}</div>}
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#7B7262] block">Order Reference</span>
              <span className="font-mono font-bold text-[#0B261A] text-[13px] block mt-0.5">{orderId}</span>
              <div className="font-mono text-[11px] text-[#5B645E] truncate">
                {upiVpa}{utrReference && utrReference !== orderId ? ` • UTR ${utrReference}` : ''}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#7B7262] block">Total Paid</span>
                <span className="font-mono font-bold text-[#0B261A] text-sm tabular-nums block mt-0.5">
                  ₹{Number(amount || 0).toLocaleString('en-IN')}
                </span>
              </div>
              {startDate && (
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#7B7262] block">Start Date</span>
                  <span className="font-semibold text-[#0B261A] text-[12px] tabular-nums block mt-0.5">{formattedStartDate}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 3. INSTANT OFFICIAL RECEIPT DOWNLOAD (STRICTLY ONLY IF ADMIN APPROVED & PAID!) */}
        {canDownloadReceipt && (
          <div className="md:col-span-5 bg-[#F6FAF7] border border-[#CFE4D6] rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 border-b border-[#DCECE1] pb-2.5">
                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#144D2E]">
                  Official Receipt
                </span>
                {approvedReceipt?.verificationUrl && (
                  <a
                    href={approvedReceipt.verificationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-bold text-[#144D2E] hover:underline inline-flex items-center gap-1"
                  >
                    <span>Verify QR</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <div className="font-mono text-sm sm:text-base font-bold text-[#0B261A] tracking-tight break-all pt-0.5">
                {approvedReceipt
                  ? approvedReceipt.receipt.receiptId
                  : 'Preparing signed receipt...'}
              </div>
              <p className="text-[11px] text-[#51675A] leading-snug">
                Digitally signed (HMAC-SHA256) &amp; watermarked settlement document.
              </p>
            </div>

            {approvedReceipt ? (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  id="instant-download-receipt-png-btn"
                  onClick={handleDownloadInstantReceiptPng}
                  disabled={downloadingPng}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#144D2E] hover:bg-[#0B261A] text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-xs cursor-pointer disabled:opacity-60 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{downloadingPng ? 'Preparing PNG...' : 'Download Official Receipt (PNG)'}</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintInstantReceiptPdf}
                  className="w-full px-4 py-2 rounded-xl bg-white hover:bg-[#FCF9F3] border border-[#CFE4D6] text-[#144D2E] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / Save PDF Receipt</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs font-semibold text-[#144D2E]">
                <RefreshCw className={`w-3.5 h-3.5 ${loadingReceipt ? 'animate-spin' : ''}`} />
                <span>{loadingReceipt ? 'Loading receipt...' : 'Preparing receipt...'}</span>
                {!loadingReceipt && (
                  <button
                    type="button"
                    onClick={fetchApprovedReceipt}
                    className="underline font-bold cursor-pointer ml-1"
                  >
                    Retry
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4. EXECUTIVE ACTION BAR */}
      {canDownloadReceipt ? (
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1 relative z-10">
          {onApprovedProceed && (
            <button
              type="button"
              id="approved-proceed-next-btn"
              onClick={onApprovedProceed}
              className="w-full sm:w-auto px-7 py-3 rounded-xl bg-[#144D2E] hover:bg-[#0B261A] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
            >
              <span>Open My Plan Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
          {onBrowsePlans && (
            <button
              type="button"
              onClick={onBrowsePlans}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#FCF9F3] hover:bg-[#F3ECE0] border border-[#E6DCC9] text-[#0B261A] text-xs font-bold cursor-pointer transition-colors"
            >
              Explore Meal Plans
            </button>
          )}
        </div>
      ) : isRejected ? (
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          {onRetryPayment && (
            <button
              type="button"
              onClick={onRetryPayment}
              className="px-5 py-3 rounded-2xl bg-[#144D2E] hover:bg-[#0B261A] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Start Fresh UPI Payment</span>
            </button>
          )}
          {onBrowsePlans && (
            <button
              type="button"
              onClick={onBrowsePlans}
              className="px-5 py-3 rounded-2xl bg-[#FBF7EE] hover:bg-[#F2E9D5] border border-[#D8C79D] text-[#0B261A] text-xs font-black cursor-pointer"
            >
              Close &amp; Back to Plans (No Active Plan)
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3 pt-1 relative z-10">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 bg-zinc-100 px-3.5 py-2 rounded-xl border border-zinc-200">
            <Lock className="w-3.5 h-3.5 text-amber-700" />
            <span>
              Confirmation, poppers &amp; official receipt unlock strictly after Stuvvy Admin approves payment received.
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => pollStatus(false)}
              disabled={checking}
              className="px-4 py-2.5 rounded-xl bg-[#144D2E] hover:bg-[#0B261A] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
              <span>{checking ? 'Checking...' : 'Check Admin Approval Status'}</span>
            </button>

            {(onContinueImmediately || onBrowsePlans) && (
              <button
                type="button"
                onClick={onContinueImmediately || onBrowsePlans}
                className="px-4 py-2.5 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] text-xs font-black cursor-pointer"
              >
                Browse Menu While Waiting
              </button>
            )}

            {onRetryPayment && (
              <button
                type="button"
                onClick={onRetryPayment}
                className="px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 text-xs font-black cursor-pointer"
              >
                Retry / Update UPI Payment
              </button>
            )}

            <button
              type="button"
              disabled={cancelling}
              onClick={handleCancelSubscription}
              className="px-4 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>{cancelling ? 'Cancelling...' : 'Cancel Subscription'}</span>
            </button>

            {onBrowsePlans && onContinueImmediately && (
              <button
                type="button"
                onClick={onBrowsePlans}
                className="px-4 py-2.5 rounded-xl bg-[#FBF7EE] hover:bg-[#F2E9D5] border border-[#D8C79D] text-[#0B261A] text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
