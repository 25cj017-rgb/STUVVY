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
} from 'lucide-react';

const FOODIE_BLESSING_QUOTES = [
  'Happy Fooding! May every homemade Stuvvy meal bring warmth, health, and joy to your table.',
  'Sit back, relax, and happy fooding — freshly ground South Indian flavours are on their way!',
  'Wishing you delicious, wholesome mornings & joyful meals every day with Stuvvy Kitchen!',
];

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
  onBrowsePlans,
  onRetryPayment,
  onCancelledSubscription,
}) => {
  const [paymentState, setPaymentState] = useState<string>(initialPaymentState);
  const [subscriptionState, setSubscriptionState] = useState<string>(initialSubscriptionState);
  const [isApproved, setIsApproved] = useState<boolean>(
    initialPaymentState === 'payment_verified' && initialSubscriptionState === 'active'
  );
  const [adminRemarks, setAdminRemarks] = useState<string>(initialAdminRemarks || '');
  const [checking, setChecking] = useState<boolean>(false);
  const [cancelling, setCancelling] = useState<boolean>(false);
  const [lastCheckedLabel, setLastCheckedLabel] = useState<string>('');
  const [quoteIdx] = useState<number>(() => Math.floor(Math.random() * FOODIE_BLESSING_QUOTES.length));

  const cleanMob = (customerMobile || '').replace(/\D/g, '').slice(-10);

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
          setPaymentState(data.paymentState || 'payment_verification_pending');
          setSubscriptionState(data.subscriptionState || 'inactive');
          setIsApproved(Boolean(data.isApproved));
          if (data.record?.adminRemarks) {
            setAdminRemarks(String(data.record.adminRemarks));
          }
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

  // Sync when initial props change (e.g., customer retried UPI)
  useEffect(() => {
    setPaymentState(initialPaymentState);
    setSubscriptionState(initialSubscriptionState);
    setIsApproved(
      initialPaymentState === 'payment_verified' && initialSubscriptionState === 'active'
    );
  }, [initialPaymentState, initialSubscriptionState]);

  // Automatic real-time polling every 4 seconds until approved or rejected
  useEffect(() => {
    if (cleanMob.length < 10) return;
    pollStatus(true);
    if (isApproved || subscriptionState === 'rejected') return;

    const timer = window.setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        pollStatus(true);
      }
    }, 4000);
    return () => window.clearInterval(timer);
  }, [cleanMob, isApproved, subscriptionState, pollStatus]);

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

  const isRejected = subscriptionState === 'rejected';
  const isFailed = !isApproved && !isRejected && paymentState === 'payment_failed';
  const isAdminMarkedPending = !isApproved && !isRejected && paymentState === 'payment_pending';

  return (
    <div
      className={`bg-white border-2 rounded-3xl p-6 sm:p-9 shadow-xl text-center space-y-6 transition-all ${
        isApproved
          ? 'border-[#227347] bg-gradient-to-b from-[#F4FBF6] to-white'
          : isFailed || isRejected
          ? 'border-red-300 bg-gradient-to-b from-red-50/40 to-white'
          : 'border-[#D8C79D] bg-gradient-to-b from-[#FFFDF7] to-white'
      }`}
    >
      {/* 1. STATUS ICON + HEADING */}
      {isApproved ? (
        <div className="space-y-3">
          <div className="w-16 h-16 rounded-full bg-[#DCF2E3] border-2 border-[#227347] text-[#144D2E] flex items-center justify-center mx-auto shadow-sm">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-[10px] font-black uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            Verified by Stuvvy Admin • Plan Activated
          </span>
          <h1 className="text-2xl sm:text-3xl font-black font-heading text-[#0B261A] tracking-tight">
            Payment Has Been Successfully Received!
          </h1>
          <div className="max-w-xl mx-auto p-4 rounded-2xl bg-[#EDF7F0] border border-[#96D4AE] text-[#144D2E]">
            <p className="text-sm sm:text-base font-black font-heading">
              “{FOODIE_BLESSING_QUOTES[quoteIdx]}”
            </p>
            <p className="text-[11px] font-semibold text-[#2A5D41] mt-1">
              Your {planName} subscription is confirmed — proceed below to explore your active meal schedule.
            </p>
          </div>
        </div>
      ) : isRejected ? (
        <div className="space-y-2.5">
          <div className="w-16 h-16 rounded-full bg-red-100 border-2 border-red-300 text-red-700 flex items-center justify-center mx-auto">
            <Ban className="w-8 h-8" />
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-100 border border-red-200 text-red-800 text-[10px] font-black uppercase">
            Subscription Cancelled • No Active Plan
          </span>
          <h1 className="text-2xl sm:text-3xl font-black font-heading text-red-900">
            Subscription Request Cancelled / Not Approved
          </h1>
          <p className="text-xs sm:text-sm text-zinc-600 max-w-lg mx-auto">
            No active subscription plan was created on your account.{adminRemarks ? ` Note: ${adminRemarks}` : ''}
          </p>
        </div>
      ) : isFailed ? (
        <div className="space-y-2.5">
          <div className="w-16 h-16 rounded-full bg-red-100 border-2 border-red-300 text-red-700 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-100 border border-red-300 text-red-800 text-[10px] font-black uppercase">
            Admin Review: Payment Not Received • Payment Failed
          </span>
          <h1 className="text-2xl sm:text-3xl font-black font-heading text-red-900">
            Payment Failed / Not Received Yet
          </h1>
          <p className="text-xs sm:text-sm text-red-800/90 max-w-xl mx-auto font-medium">
            {adminRemarks || 'Our Admin reviewed your request and did not receive the settlement yet. You have NO active plan until payment is verified.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="w-16 h-16 rounded-full bg-amber-100 border-2 border-[#D49B35] text-[#8C520D] flex items-center justify-center mx-auto">
            <Clock className="w-8 h-8 animate-pulse" />
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-black uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5" />
            {isAdminMarkedPending ? 'Payment Pending • Admin Rechecking' : 'Awaiting Admin Payment Approval'}
          </span>
          <h1 className="text-2xl sm:text-3xl font-black font-heading text-[#0B261A]">
            {isAdminMarkedPending
              ? 'Payment Pending — Under Admin Verification'
              : 'Reviewing Your UPI Payment...'}
          </h1>
          <p className="text-xs sm:text-sm text-[#4D6155] max-w-xl mx-auto leading-relaxed">
            Our Administrator is verifying your payment receipt for <strong>{planName}</strong>. Once approved, this page will immediately unlock your subscription!
          </p>
          {adminRemarks && (
            <div className="max-w-lg mx-auto px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-950">
              Admin Status Note: {adminRemarks}
            </div>
          )}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-100 border border-zinc-200 text-[11px] font-semibold text-zinc-600">
            <RefreshCw className={`w-3 h-3 text-[#144D2E] ${checking ? 'animate-spin' : ''}`} />
            <span>
              Checking status live{lastCheckedLabel ? ` • Last synced ${lastCheckedLabel}` : '...'}
            </span>
          </div>
        </div>
      )}

      {/* 2. LEAD & PAYMENT SUMMARY CARD */}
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
              <span className="font-bold text-zinc-800 tabular-nums">{startDate}</span>
            </div>
          )}
          <div>
            <span className="text-[10px] font-black uppercase text-[#6E470A] block">Admin Payment Gate</span>
            <span
              className={`font-black uppercase text-[11px] ${
                isApproved
                  ? 'text-[#144D2E]'
                  : isFailed || isRejected
                  ? 'text-red-700'
                  : 'text-amber-800'
              }`}
            >
              {isApproved
                ? 'Approved • Paid'
                : isRejected
                ? 'Cancelled / Rejected'
                : isFailed
                ? 'Failed / Not Received'
                : isAdminMarkedPending
                ? 'Payment Pending'
                : 'Awaiting Admin Review'}
            </span>
          </div>
        </div>
      </div>

      {/* 3. GATEWAY ACTIONS: LOCKED NEXT PAGE UNTIL APPROVED + RETRY OR CANCEL */}
      {isApproved ? (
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
              Browse All Plans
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
              Back to Plans (No Active Plan)
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3 pt-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-zinc-500 bg-zinc-100 px-3.5 py-2 rounded-xl border border-zinc-200">
            <Lock className="w-3.5 h-3.5 text-amber-700" />
            <span>Next step &amp; active plan stay locked until Stuvvy Admin approves receipt of payment.</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => pollStatus(false)}
              disabled={checking}
              className="px-4 py-2.5 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
              <span>{checking ? 'Checking...' : 'Check Admin Approval Status'}</span>
            </button>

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
              <span>{cancelling ? 'Cancelling...' : 'Cancel Entire Subscription'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
