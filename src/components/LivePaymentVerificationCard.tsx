'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  RefreshCw,
  ArrowRight,
  Sparkles,
  Lock,
  Ban,
  ShieldCheck,
  Download,
  Printer,
  PartyPopper,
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
  'Sit back, relax, and happy fooding — freshly ground South Indian flavours are on their way!',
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
    const printReady = html.includes('</body>')
      ? html.replace('</body>', '<script>window.onload=function(){window.print();};</script></body>')
      : `${html}<script>window.onload=function(){window.print();};</script>`;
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
  const isProvisionalPending =
    !isApproved && !isRejected && !isFailed && paymentState === 'payment_verification_pending';
  const canDownloadReceipt = isApproved && paymentState === 'payment_verified' && !isRejected;
  const showPoppers = canDownloadReceipt || isProvisionalPending;

  return (
    <div
      className={`relative overflow-hidden bg-white border-2 rounded-3xl p-6 sm:p-9 shadow-xl text-center space-y-6 transition-all ${
        canDownloadReceipt
          ? 'border-[#227347] bg-gradient-to-b from-[#EDF9F1] via-[#F9FCF9] to-white'
          : isFailed || isRejected
          ? 'border-red-300 bg-gradient-to-b from-red-50/40 to-white'
          : 'border-[#D8C79D] bg-gradient-to-b from-[#FFFDF7] to-white'
      }`}
    >
      {/* CLOSE BUTTON WHEN WAITING / SIMPLY CHECKING OUT */}
      {!canDownloadReceipt && onBrowsePlans && (
        <button
          type="button"
          onClick={onBrowsePlans}
          title="Close and return to Plans"
          aria-label="Close"
          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#FBF7EE] hover:bg-[#F2E9D5] border border-[#D8C79D] text-[#0B261A] flex items-center justify-center cursor-pointer transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      )}

      {/* CELEBRATORY PARTY POPPER BURST (ADMIN VERIFIED OR PROVISIONAL CHECKOUT WELCOME!) */}
      {showPoppers && (
        <div className="pointer-events-none absolute inset-x-0 top-0 h-72 overflow-hidden z-0" aria-hidden="true">
          {[
            { left: '4%', color: '#22C55E', delay: '0s', drift: '18px', shape: 'ribbon' },
            { left: '9%', color: '#D49B35', delay: '0.35s', drift: '-14px', shape: 'dot' },
            { left: '14%', color: '#144D2E', delay: '0.15s', drift: '22px', shape: 'ribbon' },
            { left: '19%', color: '#FB7185', delay: '0.6s', drift: '-18px', shape: 'dot' },
            { left: '24%', color: '#F59E0B', delay: '0.25s', drift: '12px', shape: 'ribbon' },
            { left: '29%', color: '#38BDF8', delay: '0.8s', drift: '-20px', shape: 'dot' },
            { left: '34%', color: '#22C55E', delay: '0.45s', drift: '16px', shape: 'ribbon' },
            { left: '39%', color: '#D49B35', delay: '0.1s', drift: '-12px', shape: 'dot' },
            { left: '44%', color: '#10B981', delay: '0.7s', drift: '20px', shape: 'ribbon' },
            { left: '49%', color: '#F59E0B', delay: '0.3s', drift: '-16px', shape: 'dot' },
            { left: '54%', color: '#FB7185', delay: '0.55s', drift: '14px', shape: 'ribbon' },
            { left: '59%', color: '#144D2E', delay: '0.2s', drift: '-22px', shape: 'dot' },
            { left: '64%', color: '#38BDF8', delay: '0.85s', drift: '18px', shape: 'ribbon' },
            { left: '69%', color: '#D49B35', delay: '0.4s', drift: '-14px', shape: 'dot' },
            { left: '74%', color: '#22C55E', delay: '0.65s', drift: '20px', shape: 'ribbon' },
            { left: '79%', color: '#F59E0B', delay: '0.12s', drift: '-18px', shape: 'ribbon' },
            { left: '84%', color: '#10B981', delay: '0.5s', drift: '14px', shape: 'dot' },
            { left: '89%', color: '#FB7185', delay: '0.28s', drift: '-16px', shape: 'ribbon' },
            { left: '94%', color: '#D49B35', delay: '0.72s', drift: '-12px', shape: 'dot' },
            { left: '12%', color: '#38BDF8', delay: '1.1s', drift: '15px', shape: 'ribbon' },
            { left: '27%', color: '#22C55E', delay: '1.35s', drift: '-15px', shape: 'dot' },
            { left: '47%', color: '#D49B35', delay: '1.2s', drift: '18px', shape: 'ribbon' },
            { left: '66%', color: '#FB7185', delay: '1.45s', drift: '-16px', shape: 'dot' },
            { left: '86%', color: '#144D2E', delay: '1.25s', drift: '-18px', shape: 'ribbon' },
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
                c.shape === 'ribbon' ? 'w-2 h-4 rounded-xs' : 'w-2.5 h-2.5 rounded-full'
              }`}
            />
          ))}
        </div>
      )}

      {/* 1. STATUS ICON + HEADING */}
      {canDownloadReceipt ? (
        <div className="space-y-3 relative z-10">
          <div className="flex items-center justify-center gap-4">
            <span className="text-3xl sm:text-4xl animate-cannon-pop select-none" aria-hidden="true">
              🎉
            </span>
            <div className="relative w-18 h-18 flex items-center justify-center">
              <div className="w-16 h-16 rounded-full bg-[#DCF2E3] border-2 border-[#227347] text-[#144D2E] flex items-center justify-center shadow-md">
                <PartyPopper className="w-8 h-8 text-[#144D2E] animate-cannon-pop" />
              </div>
              <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#227347] text-white flex items-center justify-center border-2 border-white shadow-xs">
                <CheckCircle2 className="w-4 h-4" />
              </span>
            </div>
            <span
              className="text-3xl sm:text-4xl animate-cannon-pop select-none inline-block -scale-x-100"
              aria-hidden="true"
            >
              🎉
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-[10px] font-black uppercase tracking-wider shadow-2xs">
            <Sparkles className="w-3.5 h-3.5" />
            Payment Approved &amp; Received by Admin
          </span>

          <h1 className="text-2xl sm:text-3xl font-black font-heading text-[#0B261A] tracking-tight">
            Thanks for Subscribing with Stuvvy.in!
          </h1>
          <p className="text-sm font-black text-[#144D2E]">
            🎉 Payment Has Been Successfully Received — Thank You!
          </p>

          <div className="max-w-xl mx-auto p-4 rounded-2xl bg-[#EDF7F0] border border-[#96D4AE] text-[#144D2E]">
            <p className="text-sm sm:text-base font-black font-heading">
              “{FOODIE_BLESSING_QUOTES[quoteIdx]}”
            </p>
            <p className="text-[11px] font-semibold text-[#2A5D41] mt-1">
              Your <strong>{planName}</strong> is now officially active! Download your verified instant receipt or open your plan dashboard below.
            </p>
          </div>
        </div>
      ) : isRejected ? (
        <div className="space-y-2.5">
          <div className="w-16 h-16 rounded-full bg-red-100 border-2 border-red-300 text-red-700 flex items-center justify-center mx-auto">
            <Ban className="w-8 h-8" />
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-100 border border-red-200 text-red-800 text-[10px] font-black uppercase">
            Subscription Rejected / Cancelled • No Active Plan
          </span>
          <h1 className="text-2xl sm:text-3xl font-black font-heading text-red-900">
            Payment Rejected — Subscription Cancelled
          </h1>
          <p className="text-xs sm:text-sm text-zinc-600 max-w-lg mx-auto">
            Admin could not verify payment, so your subscription request was closed with <strong>zero active plans</strong> and instant receipt download disabled.
            {adminRemarks ? ` Note: ${adminRemarks}` : ''}
          </p>
        </div>
      ) : isFailed ? (
        <div className="space-y-2.5">
          <div className="w-16 h-16 rounded-full bg-red-100 border-2 border-red-300 text-red-700 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-100 border border-red-300 text-red-800 text-[10px] font-black uppercase">
            Admin Verification: Payment Failed / Not Received
          </span>
          <h1 className="text-2xl sm:text-3xl font-black font-heading text-red-900">
            Payment Not Received — Verification Failed
          </h1>
          <p className="text-xs sm:text-sm text-red-800/90 max-w-xl mx-auto font-medium">
            {adminRemarks ||
              'Our Admin reviewed your request and did not receive the settlement yet. You have NO active plan until payment is approved.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3 relative z-10">
          <div className="flex items-center justify-center gap-4">
            <span className="text-3xl sm:text-4xl animate-cannon-pop select-none" aria-hidden="true">
              🎉
            </span>
            <div className="relative w-18 h-18 flex items-center justify-center">
              <div className="w-16 h-16 rounded-full bg-[#DCF2E3] border-2 border-[#227347] text-[#144D2E] flex items-center justify-center shadow-md">
                <PartyPopper className="w-8 h-8 text-[#144D2E] animate-cannon-pop" />
              </div>
              <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#227347] text-white flex items-center justify-center border-2 border-white shadow-xs">
                <CheckCircle2 className="w-4 h-4" />
              </span>
            </div>
            <span
              className="text-3xl sm:text-4xl animate-cannon-pop select-none inline-block -scale-x-100"
              aria-hidden="true"
            >
              🎉
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-[10px] font-black uppercase tracking-wider shadow-2xs">
            <Sparkles className="w-3.5 h-3.5" />
            {isAdminMarkedPending
              ? 'Payment Pending • Kitchen Onboarding Ready'
              : 'Payment Confirmation Received • Welcome to Stuvvy!'}
          </span>

          <h1 className="text-2xl sm:text-3xl font-black font-heading text-[#0B261A] tracking-tight">
            Thanks for Subscribing with Stuvvy.in!
          </h1>
          <p className="text-sm font-black text-[#144D2E]">
            {isAdminMarkedPending
              ? '⏳ Your order is queued — enter your account freely while Admin finishes bank check.'
              : '🎉 Onboarding Started! You can explore your account immediately while Admin completes quick verification.'}
          </p>

          <div className="max-w-xl mx-auto p-4 rounded-2xl bg-[#EDF7F0] border border-[#96D4AE] text-[#144D2E]">
            <p className="text-sm font-bold leading-relaxed">
              No need to stay waiting on this screen — tap below to enter your <strong>My Stuvvy Account</strong> &amp; Daily Menu right away! As soon as Kitchen Admin confirms your UPI receipt, your <strong>Official Signed Receipt</strong> will unlock automatically in your Alerts &amp; Plans tab.
            </p>
          </div>

          {adminRemarks && (
            <div className="max-w-lg mx-auto px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-950">
              Admin Status Note: {adminRemarks}
            </div>
          )}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-100 border border-zinc-200 text-[11px] font-semibold text-zinc-600">
            <RefreshCw className={`w-3 h-3 text-[#144D2E] ${checking ? 'animate-spin' : ''}`} />
            <span>
              Live syncing Admin receipt confirmation{lastCheckedLabel ? ` • Checked ${lastCheckedLabel}` : '...'}
            </span>
          </div>
        </div>
      )}

      {/* 2. LEAD & PAYMENT SUMMARY CARD (STRICT DATE FORMAT) */}
      <div className="bg-[#FBF7EE] border border-[#E4D9C5] rounded-2xl p-4 sm:p-5 text-left text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <span className="text-[10px] font-black uppercase text-[#6E470A] block">Lead / Subscriber</span>
            <span className="font-black text-[#0B261A] text-sm">{customerName || 'Guest'}</span>
            {cleanMob && <div className="font-mono text-[11px] text-zinc-600">+91 {cleanMob}</div>}
          </div>
          <div>
            <span className="text-[10px] font-black uppercase text-[#6E470A] block">Plan &amp; Meals</span>
            <span className="font-black text-[#144D2E] text-sm">{planName}</span>
            {mealsSummary && <div className="text-[11px] text-zinc-600">{mealsSummary}</div>}
          </div>
          <div>
            <span className="text-[10px] font-black uppercase text-[#6E470A] block">Order Ref &amp; Amount</span>
            <span className="font-mono font-black text-[#0B261A] text-sm tabular-nums">
              {orderId} • ₹{Number(amount || 0).toLocaleString('en-IN')}
            </span>
            <div className="font-mono text-[11px] text-zinc-600 truncate">
              {upiVpa}{utrReference && utrReference !== orderId ? ` • UTR: ${utrReference}` : ''}
            </div>
          </div>
          {startDate && (
            <div>
              <span className="text-[10px] font-black uppercase text-[#6E470A] block">Start Date</span>
              <span className="font-bold text-zinc-800 tabular-nums">{formattedStartDate}</span>
            </div>
          )}
          <div>
            <span className="text-[10px] font-black uppercase text-[#6E470A] block">Admin Approval Status</span>
            <span
              className={`font-black uppercase text-[11px] ${
                canDownloadReceipt
                  ? 'text-[#144D2E]'
                  : isFailed || isRejected
                  ? 'text-red-700'
                  : 'text-amber-800'
              }`}
            >
              {canDownloadReceipt
                ? 'Approved • Paid'
                : isRejected
                ? 'Rejected / Cancelled'
                : isFailed
                ? 'Payment Failed / Not Received'
                : isAdminMarkedPending
                ? 'Payment Pending'
                : 'Waiting Admin Approval'}
            </span>
          </div>
        </div>
      </div>

      {/* 3. INSTANT OFFICIAL RECEIPT DOWNLOAD (STRICTLY ONLY IF ADMIN APPROVED & PAID!) */}
      {canDownloadReceipt && (
        <div className="bg-[#EDF7F0] border-2 border-[#82CAA0] rounded-2xl p-4 sm:p-5 text-left space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-[#144D2E]">
                Instant Verified Payment Receipt Unlocked
              </div>
              <h3 className="text-sm sm:text-base font-black font-heading text-[#0B261A]">
                {approvedReceipt
                  ? `Official Receipt Ready (${approvedReceipt.receipt.receiptId})`
                  : 'Preparing Official Signed Receipt...'}
              </h3>
            </div>
            {approvedReceipt?.verificationUrl && (
              <a
                href={approvedReceipt.verificationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-black text-[#144D2E] hover:underline inline-flex items-center gap-1"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Verify QR Receipt</span>
              </a>
            )}
          </div>

          {approvedReceipt ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                id="instant-download-receipt-png-btn"
                onClick={handleDownloadInstantReceiptPng}
                disabled={downloadingPng}
                className="px-4 py-2.5 rounded-xl bg-[#144D2E] hover:bg-[#0B261A] text-white text-xs font-black inline-flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-60"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{downloadingPng ? 'Preparing PNG...' : 'Download Instant Receipt (PNG)'}</span>
              </button>
              <button
                type="button"
                onClick={handlePrintInstantReceiptPdf}
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-[#FBF7EE] border border-[#82CAA0] text-[#144D2E] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print / Save PDF Receipt</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs font-bold text-[#144D2E]">
              <RefreshCw className={`w-3.5 h-3.5 ${loadingReceipt ? 'animate-spin' : ''}`} />
              <span>{loadingReceipt ? 'Fetching watermarked receipt...' : 'Loading signed receipt...'}</span>
              {!loadingReceipt && (
                <button
                  type="button"
                  onClick={fetchApprovedReceipt}
                  className="underline font-black cursor-pointer ml-1"
                >
                  Load Receipt
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* 4. GATEWAY ACTIONS */}
      {canDownloadReceipt ? (
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
          {onApprovedProceed && (
            <button
              type="button"
              id="approved-proceed-next-btn"
              onClick={onApprovedProceed}
              className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-[#144D2E] hover:bg-[#0B261A] text-white text-xs sm:text-sm font-black inline-flex items-center justify-center gap-2 shadow-md cursor-pointer"
            >
              <span>Continue to Next Page — Open My Plan Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
          {onBrowsePlans && (
            <button
              type="button"
              onClick={onBrowsePlans}
              className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-[#FBF7EE] hover:bg-[#F2E9D5] border border-[#D8C79D] text-[#0B261A] text-xs font-black cursor-pointer"
            >
              Browse Meal Plans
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
          {(onContinueImmediately || onApprovedProceed) && (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                id="provisional-enter-account-btn"
                onClick={onContinueImmediately || onApprovedProceed}
                className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-[#144D2E] hover:bg-[#0B261A] text-white text-xs sm:text-sm font-black inline-flex items-center justify-center gap-2 shadow-md cursor-pointer"
              >
                <span>Open My Stuvvy Account &amp; Meal Schedule</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              {onBrowsePlans && (
                <button
                  type="button"
                  onClick={onBrowsePlans}
                  className="w-full sm:w-auto px-5 py-3.5 rounded-2xl bg-[#FBF7EE] hover:bg-[#F2E9D5] border border-[#D8C79D] text-[#0B261A] text-xs font-bold cursor-pointer"
                >
                  Browse Meal Plans
                </button>
              )}
            </div>
          )}

          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#4D6155] bg-[#FBF7EE] px-3.5 py-2 rounded-xl border border-[#E4D9C5]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#144D2E]" />
            <span>
              Official Signed Receipt unlocks automatically in My Account → Plans &amp; Receipts once Admin verifies bank settlement.
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => pollStatus(false)}
              disabled={checking}
              className="px-4 py-2 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
              <span>{checking ? 'Checking...' : 'Check Official Receipt Status'}</span>
            </button>

            {onRetryPayment && (
              <button
                type="button"
                onClick={onRetryPayment}
                className="px-4 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 text-xs font-black cursor-pointer"
              >
                Retry / Update UPI Payment
              </button>
            )}

            <button
              type="button"
              disabled={cancelling}
              onClick={handleCancelSubscription}
              className="px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>{cancelling ? 'Cancelling...' : 'Cancel Subscription'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
