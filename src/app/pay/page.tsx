'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, ArrowRight, Sparkles } from 'lucide-react';
import {
  StuvvyPaymentGatewayModal,
  StuvvyPaymentSuccessPayload,
} from '@/components/StuvvyPaymentGatewayModal';

function PayPageContent() {
  const searchParams = useSearchParams();
  const [orderId] = useState<string>(
    () => searchParams.get('orderId') || `STV-${Math.floor(100000 + Math.random() * 900000)}`
  );
  const [customerName, setCustomerName] = useState<string>(searchParams.get('name') || '');
  const [customerMobile, setCustomerMobile] = useState<string>(searchParams.get('mobile') || '');
  const [planName] = useState<string>(searchParams.get('plan') || 'Monthly Plan');
  const [amount] = useState<number>(
    Number(String(searchParams.get('amount') || '2499').replace(/[^0-9.]/g, '')) || 2499
  );
  const [paidResult, setPaidResult] = useState<StuvvyPaymentSuccessPayload | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('stuvvy_user');
      if (saved) {
        const u = JSON.parse(saved);
        if (!customerName && u?.fullName) setCustomerName(u.fullName);
        if (!customerMobile && u?.mobileNumber) setCustomerMobile(u.mobileNumber);
      }
    } catch {}
  }, [customerName, customerMobile]);

  const handlePaymentSubmitted = async (res: StuvvyPaymentSuccessPayload) => {
    const cleanMob = (customerMobile || '').replace(/\D/g, '').slice(-10);
    if (cleanMob.length === 10) {
      await fetch('/api/registrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'report_payment_status',
          orderId: res.orderId,
          customerName: customerName || 'Stuvvy Subscriber',
          customerMobile: cleanMob,
          planName,
          paymentAmount: String(res.amount),
          paymentMethod: res.paymentMethod,
          upiVpa: res.upiVpa,
          paymentState: 'payment_verification_pending',
          paymentReference: res.utrReference,
          receiptNote: res.note,
        }),
      });
    }
    setPaidResult(res);
  };

  return (
    <div className="min-h-screen bg-[#FBF7EE] py-8 px-4 flex flex-col items-center justify-center">
      <div className="w-full max-w-4xl space-y-5">
        {paidResult ? (
          <div className="bg-white border-2 border-[#82CAA0] rounded-3xl p-6 sm:p-10 shadow-xl text-center space-y-5">
            <div className="w-16 h-16 rounded-full bg-[#DCF2E3] border-2 border-[#82CAA0] text-[#144D2E] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DCF2E3] text-[#144D2E] text-[10px] font-black uppercase">
                <Sparkles className="w-3.5 h-3.5" />
                Checked Out &amp; Logged for Verification
              </span>
              <h1 className="text-2xl sm:text-3xl font-black font-heading text-[#0B261A]">
                Thanks for Subscribing with Stuvvy.in!
              </h1>
              <p className="text-xs sm:text-sm text-zinc-600 max-w-lg mx-auto">
                Your UPI payment update (<strong>₹{paidResult.amount.toLocaleString('en-IN')}</strong>) has been recorded and sent to the Stuvvy Admin Desk.
              </p>
            </div>
            <div className="max-w-md mx-auto bg-[#FBF7EE] border border-[#E4D9C5] rounded-2xl p-4 text-xs space-y-2 text-left">
              <div className="flex justify-between">
                <span className="text-zinc-500 font-semibold">Order Ref</span>
                <span className="font-mono font-black text-zinc-900">{paidResult.orderId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500 font-semibold">Plan</span>
                <span className="font-black text-[#144D2E]">{planName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500 font-semibold">Paid Via</span>
                <span className="font-mono font-bold text-zinc-900">{paidResult.upiVpa}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500 font-semibold">UTR / Ref</span>
                <span className="font-mono font-bold text-zinc-900">{paidResult.utrReference}</span>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/plans"
                className="px-5 py-3 rounded-2xl bg-[#144D2E] hover:bg-[#0B261A] text-white text-xs font-black inline-flex items-center gap-2"
              >
                <span>Explore Plans</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/app"
                className="px-5 py-3 rounded-2xl bg-[#FAF8F2] hover:bg-[#F2E9D5] border border-[#D8C79D] text-[#0B261A] text-xs font-black"
              >
                Open My Dashboard
              </Link>
            </div>
          </div>
        ) : (
          <StuvvyPaymentGatewayModal
            isOpen
            embedded
            orderId={orderId}
            customerName={customerName || 'Stuvvy Subscriber'}
            customerMobile={customerMobile}
            planName={planName}
            amount={amount}
            onPaymentSubmitted={handlePaymentSubmitted}
          />
        )}
      </div>
    </div>
  );
}

export default function PayPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FBF7EE]" />}>
      <PayPageContent />
    </Suspense>
  );
}
