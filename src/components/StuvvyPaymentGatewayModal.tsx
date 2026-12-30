'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  ShieldCheck,
  Lock,
  QrCode,
  CreditCard,
  Landmark,
  Wallet,
  Percent,
  Clock,
  CheckCircle2,
  Copy,
  Check,
  RefreshCw,
  ArrowRight,
  X,
  Phone,
  Smartphone,
  AlertTriangle,
} from 'lucide-react';

export const STUVVY_OFFICIAL_UPI_VPA = 'dustinty1126@okhdfcbank';
export const STUVVY_OFFICIAL_UPI_QR_PATH = '/stuvvy-upi-qr.jpg';

export type PaymentGatewayStage =
  | 'gateway_opened'
  | 'upi_qr_started'
  | 'upi_timer_expired'
  | 'payment_submitted'
  | 'payment_failed';

export interface StuvvyPaymentSuccessPayload {
  orderId: string;
  utrReference: string;
  upiVpa: string;
  paymentMethod: string;
  amount: number;
  paidAtIso: string;
  note: string;
}

interface StuvvyPaymentGatewayModalProps {
  isOpen: boolean;
  embedded?: boolean;
  orderId: string;
  customerName: string;
  customerMobile: string;
  customerEmail?: string;
  customerAddress?: string;
  planName: string;
  mealsSummary?: string;
  startDate?: string;
  amount: number;
  requestedMeals?: string[];
  hasInsulatedLunchBox?: boolean;
  lunchBoxDeposit?: number;
  breakdownRows?: Array<{ label: string; value: string; highlight?: boolean }>;
  onClose?: () => void;
  onPaymentSubmitted: (result: StuvvyPaymentSuccessPayload) => Promise<void> | void;
  onGatewayTrack?: (
    stage: PaymentGatewayStage,
    meta?: { utr?: string; note?: string }
  ) => Promise<void> | void;
}

const DISABLED_PAYMENT_OPTIONS = [
  {
    id: 'credit_card',
    title: 'Credit Card',
    subtitle: 'Visa • Mastercard • RuPay • Amex',
    badge: 'Temporarily Disabled',
    reason: 'Credit Card settlement is currently disabled on Stuvvy. Please use UPI.',
    icon: CreditCard,
  },
  {
    id: 'debit_card',
    title: 'Debit Card / ATM Card',
    subtitle: 'HDFC • SBI • ICICI • Axis • RuPay Debit',
    badge: 'Temporarily Disabled',
    reason: 'Debit Card checkout is disabled right now. Please pay via UPI.',
    icon: CreditCard,
  },
  {
    id: 'emi',
    title: 'EMI & Pay Later',
    subtitle: 'No-Cost EMI • Card EMI • Cardless EMI • Simpl',
    badge: 'EMI Disabled',
    reason: 'EMI options are disabled for food subscriptions. Please use UPI.',
    icon: Percent,
  },
  {
    id: 'netbanking',
    title: 'NetBanking & Wallets',
    subtitle: 'All Indian Banks • Mobikwik • Freecharge',
    badge: 'Disabled',
    reason: 'NetBanking is disabled. Instant zero-fee settlement is active on UPI.',
    icon: Landmark,
  },
] as const;

export const StuvvyPaymentGatewayModal: React.FC<StuvvyPaymentGatewayModalProps> = ({
  isOpen,
  embedded = false,
  orderId,
  customerName,
  customerMobile,
  customerEmail,
  customerAddress,
  planName,
  mealsSummary,
  startDate,
  amount,
  requestedMeals,
  hasInsulatedLunchBox,
  lunchBoxDeposit,
  breakdownRows,
  onClose,
  onPaymentSubmitted,
  onGatewayTrack,
}) => {
  const [selectedMethod, setSelectedMethod] = useState<'none' | 'upi'>('none');
  const [secondsLeft, setSecondsLeft] = useState<number>(60);
  const [timerActive, setTimerActive] = useState<boolean>(false);
  const [sessionExpired, setSessionExpired] = useState<boolean>(false);
  const [copiedUpi, setCopiedUpi] = useState<boolean>(false);
  const [utrInput, setUtrInput] = useState<string>('');
  const [paymentNoteInput, setPaymentNoteInput] = useState<string>('');
  const [submittingPaid, setSubmittingPaid] = useState<boolean>(false);
  const [gatewayError, setGatewayError] = useState<string>('');

  const openedTrackedRef = useRef<boolean>(false);
  const expiryTrackedRef = useRef<boolean>(false);

  const emitGatewayTrack = useCallback(
    async (stage: PaymentGatewayStage, meta?: { utr?: string; note?: string }) => {
      try {
        if (onGatewayTrack) {
          await onGatewayTrack(stage, meta);
          return;
        }
        const cleanMob = String(customerMobile || '').replace(/\D/g, '').slice(-10);
        if (!cleanMob) return;
        await fetch('/api/registrations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'gateway_event',
            orderId,
            customerName: customerName || 'Guest Customer',
            customerMobile: cleanMob,
            email: customerEmail,
            address: customerAddress,
            planName,
            requestedMeals,
            startDate,
            paymentAmount: String(amount),
            hasInsulatedLunchBox,
            lunchBoxDeposit,
            paymentMethod: 'UPI QR',
            upiVpa: STUVVY_OFFICIAL_UPI_VPA,
            utrReference: meta?.utr,
            stage,
            note: meta?.note,
          }),
        });
      } catch {
        // Non-blocking telemetry
      }
    },
    [
      onGatewayTrack,
      customerMobile,
      customerName,
      customerEmail,
      customerAddress,
      planName,
      requestedMeals,
      startDate,
      amount,
      hasInsulatedLunchBox,
      lunchBoxDeposit,
      orderId,
    ]
  );

  // Reset & track when gateway opens
  useEffect(() => {
    if (!isOpen) {
      openedTrackedRef.current = false;
      setSelectedMethod('none');
      setTimerActive(false);
      setSessionExpired(false);
      setSecondsLeft(60);
      setGatewayError('');
      return;
    }
    if (!openedTrackedRef.current) {
      openedTrackedRef.current = true;
      emitGatewayTrack('gateway_opened', {
        note: `Opened Stuvvy Payment Gateway for ₹${amount}`,
      });
    }
  }, [isOpen, amount, emitGatewayTrack]);

  // 60-second (1 minute) countdown timer once UPI QR option is clicked
  useEffect(() => {
    if (!isOpen || selectedMethod !== 'upi' || !timerActive) return;
    if (secondsLeft <= 0) {
      setTimerActive(false);
      setSessionExpired(true);
      if (!expiryTrackedRef.current) {
        expiryTrackedRef.current = true;
        emitGatewayTrack('upi_timer_expired', {
          note: `60-second UPI QR timer expired before Paid confirmation (₹${amount})`,
        });
      }
      return;
    }
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isOpen, selectedMethod, timerActive, secondsLeft, amount, emitGatewayTrack]);

  if (!isOpen) return null;

  const handleOpenUpiOption = () => {
    setGatewayError('');
    setSelectedMethod('upi');
    setSecondsLeft(60);
    setSessionExpired(false);
    setTimerActive(true);
    expiryTrackedRef.current = false;
    emitGatewayTrack('upi_qr_started', {
      note: `Selected UPI QR (${STUVVY_OFFICIAL_UPI_VPA}) — 60s timer started for ₹${amount}`,
    });
  };

  const handleCopyUpi = () => {
    navigator.clipboard?.writeText(STUVVY_OFFICIAL_UPI_VPA).catch(() => {});
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  const handleConfirmPaid = async () => {
    if (submittingPaid) return;
    setGatewayError('');
    setSubmittingPaid(true);
    const cleanUtr = utrInput.trim() || orderId;
    const noteText =
      paymentNoteInput.trim() ||
      `Paid ₹${amount} via UPI QR (${STUVVY_OFFICIAL_UPI_VPA})${utrInput.trim() ? ` • UTR: ${utrInput.trim()}` : ''}`;

    try {
      await onPaymentSubmitted({
        orderId,
        utrReference: cleanUtr,
        upiVpa: STUVVY_OFFICIAL_UPI_VPA,
        paymentMethod: 'UPI QR',
        amount,
        paidAtIso: new Date().toISOString(),
        note: noteText,
      });
    } catch (err: any) {
      setGatewayError(err?.message || 'Could not record payment update. Please try again.');
    } finally {
      setSubmittingPaid(false);
    }
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formattedTimer = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const timerPct = Math.round((secondsLeft / 60) * 100);
  const upiIntentUri = `upi://pay?pa=${encodeURIComponent(STUVVY_OFFICIAL_UPI_VPA)}&pn=${encodeURIComponent('STUVVY.IN')}&am=${amount}&cu=INR&tn=${encodeURIComponent(`Stuvvy ${planName} (${orderId})`)}`;

  const gatewayCard = (
    <div className="bg-[#FBF7EE] border border-[#D8C79D] rounded-3xl w-full max-w-4xl shadow-2xl overflow-hidden text-left">
      {/* OFFICIAL STUVVY GATEWAY TOP BAR */}
      <div className="bg-gradient-to-r from-[#144D2E] via-[#175B37] to-[#1D6D42] text-white px-5 sm:px-7 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-white p-0.5 shrink-0 shadow-sm flex items-center justify-center overflow-hidden">
            <img src="/STUVVY-LOGO.jpeg" alt="Stuvvy.in" className="w-full h-full object-cover rounded-lg" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-heading font-black text-base sm:text-lg tracking-tight">
                Stuvvy.in Payment Gateway
              </span>
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-white/15 border border-white/25 inline-flex items-center gap-1 whitespace-nowrap">
                <ShieldCheck className="w-3 h-3 text-[#8EE6B4]" />
                <span>Verified Merchant</span>
              </span>
            </div>
            <div className="text-[11px] text-emerald-100/90 font-mono truncate tabular-nums">
              Ref: {orderId} • {customerName || 'Guest'} ({customerMobile ? `+91 ${customerMobile}` : 'Walk-in'})
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wider text-emerald-100/80 font-bold">
              Amount Payable
            </div>
            <div className="text-xl sm:text-2xl font-black font-heading tabular-nums">
              ₹{Number(amount || 0).toLocaleString('en-IN')}
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Payment Gateway"
              className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* MAIN TWO-COLUMN GATEWAY BODY */}
      <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: ORDER SUMMARY & ADMIN LIVE TRACKING ASSURANCE */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-[#E4D9C5] rounded-2xl p-4 sm:p-5 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between border-b border-[#F2E9D5] pb-2.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-[#6E470A]">
                Order &amp; Subscription Details
              </span>
              <span className="text-[10px] font-mono font-bold text-[#144D2E] bg-[#DCF2E3] px-2 py-0.5 rounded-md">
                Live Tracked
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500 font-semibold">Plan</span>
                <span className="font-black text-zinc-950 text-right">{planName}</span>
              </div>
              {mealsSummary && (
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-500 font-semibold">Coverage</span>
                  <span className="font-bold text-zinc-800 text-right">{mealsSummary}</span>
                </div>
              )}
              {startDate && (
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-500 font-semibold">Start Date</span>
                  <span className="font-bold text-zinc-800 tabular-nums">{startDate}</span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500 font-semibold">Subscriber</span>
                <span className="font-bold text-zinc-800 text-right">{customerName || 'Guest'}</span>
              </div>
              {customerMobile && (
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-500 font-semibold">Mobile</span>
                  <span className="font-mono font-bold text-zinc-800 tabular-nums">+91 {customerMobile}</span>
                </div>
              )}

              {breakdownRows && breakdownRows.length > 0 && (
                <div className="pt-2 border-t border-[#F2E9D5] space-y-1.5">
                  {breakdownRows.map((row, idx) => (
                    <div key={idx} className="flex justify-between gap-2 text-[11px]">
                      <span className={row.highlight ? 'font-bold text-[#144D2E]' : 'text-zinc-600'}>
                        {row.label}
                      </span>
                      <span className="font-bold tabular-nums text-zinc-900">{row.value}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-2.5 border-t border-[#E4D9C5] flex items-baseline justify-between">
                <span className="font-black text-[#144D2E] text-sm">Total Payable</span>
                <span className="font-black text-xl text-[#144D2E] tabular-nums">
                  ₹{Number(amount || 0).toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-[#EDF7F0] border border-[#C6E1CF] rounded-2xl p-4 space-y-2 text-[11px] text-[#1A3B2A]">
            <div className="font-black uppercase tracking-wider text-[10px] text-[#144D2E] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#227347]" />
              <span>Real-Time Admin Payment Sync</span>
            </div>
            <p className="leading-relaxed text-[#355543]">
              Every payment attempt, QR session, and UTR reference submitted here is tracked live in the Stuvvy Admin Desk for fast verification &amp; official receipt issuance.
            </p>
            <div className="pt-1 flex items-center justify-between text-[11px] font-bold text-[#144D2E]">
              <span className="inline-flex items-center gap-1">
                <Phone className="w-3 h-3" /> Helpdesk: +91 9344795832
              </span>
              <span>Coimbatore, IN</span>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: REAL-TIME PAYMENT METHODS (ONLY UPI ENABLED; CARDS / EMI / NETBANKING DISABLED) */}
        <div className="lg:col-span-7 space-y-3.5">
          <div className="bg-white border border-[#E4D9C5] rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-2xs">
            <div className="flex items-center justify-between gap-2 border-b border-[#F2E9D5] pb-2.5 flex-wrap">
              <div>
                <h3 className="text-sm sm:text-base font-black font-heading text-zinc-950">
                  Select Payment Method
                </h3>
                <p className="text-[11px] text-zinc-500">
                  Cards, NetBanking &amp; EMI are currently disabled — click <strong>UPI</strong> below to pay instantly.
                </p>
              </div>
              <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E]">
                UPI Active Now
              </span>
            </div>

            {/* 1. ENABLED OPTION: UPI / QR */}
            <button
              type="button"
              id="gateway-upi-option-btn"
              onClick={handleOpenUpiOption}
              className={`w-full text-left p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-center justify-between gap-3 ${
                selectedMethod === 'upi'
                  ? 'border-[#144D2E] bg-[#F2FAF5] shadow-sm'
                  : 'border-[#82CAA0] bg-[#F7FCF9] hover:bg-[#EDF7F0]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] flex items-center justify-center shrink-0">
                  <QrCode className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-black text-[#0B261A]">
                      UPI (GPay / PhonePe / Paytm / BHIM QR)
                    </span>
                    <span className="text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full bg-[#144D2E] text-white whitespace-nowrap">
                      Enabled • Instant
                    </span>
                  </div>
                  <div className="text-[11px] text-[#355543] font-medium mt-0.5">
                    Click to open Stuvvy.in official UPI QR code with 60-second payment timer
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#144D2E] shrink-0" />
            </button>

            {/* EXPANDED UPI QR PANEL WITH 60-SECOND TIMER */}
            {selectedMethod === 'upi' && (
              <div className="rounded-2xl border-2 border-[#82CAA0] bg-[#FAFDFB] p-4 sm:p-5 space-y-4 animate-in fade-in duration-200">
                {/* 1-Minute (60 Seconds) Countdown Timer Bar */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <Clock
                        className={`w-4 h-4 ${
                          sessionExpired
                            ? 'text-red-600'
                            : secondsLeft <= 15
                            ? 'text-amber-600 animate-pulse'
                            : 'text-[#144D2E]'
                        }`}
                      />
                      <span className="text-xs font-black text-zinc-900">
                        {sessionExpired
                          ? '60-Second UPI QR Session Expired'
                          : 'Complete Payment Within 1 Minute'}
                      </span>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full font-mono text-xs font-black border tabular-nums ${
                        sessionExpired
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : secondsLeft <= 15
                          ? 'bg-amber-50 text-amber-900 border-amber-300'
                          : 'bg-[#DCF2E3] text-[#144D2E] border-[#82CAA0]'
                      }`}
                    >
                      {formattedTimer} ({secondsLeft}s)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#E4E9E5] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${
                        sessionExpired
                          ? 'bg-red-500'
                          : secondsLeft <= 15
                          ? 'bg-amber-500'
                          : 'bg-[#1F7A47]'
                      }`}
                      style={{ width: `${timerPct}%` }}
                    />
                  </div>
                </div>

                {/* Official STUVVY.IN QR Code + VPA Actions */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center bg-white border border-[#E4D9C5] rounded-2xl p-3.5 sm:p-4">
                  <div className="sm:col-span-5 flex flex-col items-center">
                    <div className={`relative rounded-2xl border border-[#E4D9C5] bg-white p-2 shadow-xs max-w-[200px] w-full ${sessionExpired ? 'opacity-40 grayscale' : ''}`}>
                      <img
                        src={STUVVY_OFFICIAL_UPI_QR_PATH}
                        alt="STUVVY.IN Official UPI QR Code — dustinty1126@okhdfcbank"
                        className="w-full h-auto rounded-xl object-contain"
                      />
                    </div>
                    {sessionExpired && (
                      <button
                        type="button"
                        onClick={handleOpenUpiOption}
                        className="mt-2.5 px-3.5 py-2 rounded-xl bg-[#144D2E] hover:bg-[#0B261A] text-white text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Refresh 60s QR Timer</span>
                      </button>
                    )}
                  </div>

                  <div className="sm:col-span-7 space-y-3">
                    <div className="p-3 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] space-y-1">
                      <div className="text-[10px] font-black uppercase tracking-wider text-[#6E470A]">
                        Scan &amp; Pay Exact Amount
                      </div>
                      <div className="text-2xl font-black text-[#144D2E] tabular-nums">
                        ₹{Number(amount || 0).toLocaleString('en-IN')}
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                        <code className="font-mono text-xs font-bold text-zinc-800">
                          {STUVVY_OFFICIAL_UPI_VPA}
                        </code>
                        <button
                          type="button"
                          onClick={handleCopyUpi}
                          className="px-2.5 py-1 rounded-lg bg-white hover:bg-zinc-50 border border-[#D8C79D] text-[10.5px] font-black text-[#144D2E] inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedUpi ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedUpi ? 'Copied UPI' : 'Copy UPI ID'}</span>
                        </button>
                      </div>
                    </div>

                    <a
                      href={upiIntentUri}
                      className="w-full py-2.5 px-3.5 rounded-xl bg-[#EDF7F0] hover:bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-xs font-black flex items-center justify-center gap-2 transition-colors"
                    >
                      <Smartphone className="w-4 h-4" />
                      <span>Open GPay / PhonePe / Paytm App</span>
                    </a>

                    <p className="text-[10.5px] text-zinc-500 leading-relaxed">
                      After completing your UPI payment, enter your UTR / Transaction ID (optional) below and click <strong>Paid</strong> to complete checkout.
                    </p>
                  </div>
                </div>

                {/* UPDATE PAYMENT UTR / NOTE + CONFIRM PAID BUTTON */}
                <div className="space-y-2.5 pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-black uppercase tracking-wider text-zinc-600 mb-1">
                        UPI UTR / Reference No. (Optional)
                      </label>
                      <input
                        type="text"
                        value={utrInput}
                        onChange={(e) => setUtrInput(e.target.value)}
                        placeholder="e.g. 634219847210"
                        className="w-full px-3 py-2 bg-white border border-[#D8C79D] rounded-xl text-xs font-mono font-bold text-zinc-900 focus:outline-none focus:border-[#144D2E]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black uppercase tracking-wider text-zinc-600 mb-1">
                        Payment App / Note (Optional)
                      </label>
                      <input
                        type="text"
                        value={paymentNoteInput}
                        onChange={(e) => setPaymentNoteInput(e.target.value)}
                        placeholder="e.g. Paid via GPay"
                        className="w-full px-3 py-2 bg-white border border-[#D8C79D] rounded-xl text-xs font-semibold text-zinc-900 focus:outline-none focus:border-[#144D2E]"
                      />
                    </div>
                  </div>

                  {gatewayError && (
                    <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{gatewayError}</span>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      id="gateway-confirm-paid-btn"
                      disabled={submittingPaid}
                      onClick={handleConfirmPaid}
                      className="flex-1 min-h-[48px] px-5 py-3 rounded-2xl bg-[#144D2E] hover:bg-[#0B261A] text-white text-xs sm:text-sm font-black flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-60 transition-all"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#8EE6B4]" />
                      <span>
                        {submittingPaid
                          ? 'Updating Payment & Completing Checkout...'
                          : `Paid ₹${Number(amount || 0).toLocaleString('en-IN')} • Complete Checkout →`}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleOpenUpiOption}
                      className="min-h-[48px] px-4 py-3 rounded-2xl bg-white hover:bg-[#FBF7EE] border border-[#D8C79D] text-[#0B261A] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Reset 60s Timer</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 2–5. DISABLED PAYMENT OPTIONS (CREDIT CARD, DEBIT CARD, EMI, NETBANKING) */}
            <div className="space-y-2 pt-1">
              {DISABLED_PAYMENT_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled
                    aria-disabled="true"
                    title={opt.reason}
                    className="w-full text-left p-3.5 rounded-2xl border border-[#EAE6DF] bg-zinc-100/75 opacity-60 cursor-not-allowed flex items-center justify-between gap-3 select-none"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-white border border-zinc-200 text-zinc-400 flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs sm:text-sm font-bold text-zinc-600">{opt.title}</span>
                          <span className="text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full bg-zinc-200 text-zinc-600 inline-flex items-center gap-1 whitespace-nowrap">
                            <Lock className="w-2.5 h-2.5" />
                            <span>{opt.badge}</span>
                          </span>
                        </div>
                        <div className="text-[11px] text-zinc-500 mt-0.5">{opt.subtitle}</div>
                      </div>
                    </div>
                    <Wallet className="w-4 h-4 text-zinc-300 shrink-0 hidden sm:block" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (embedded) {
    return gatewayCard;
  }

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 backdrop-blur-md p-3 sm:p-5 overflow-y-auto animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label="Stuvvy Payment Gateway"
    >
      <div className="my-auto w-full max-w-4xl max-h-[94dvh] overflow-y-auto rounded-3xl">
        {gatewayCard}
      </div>
    </div>
  );
};
