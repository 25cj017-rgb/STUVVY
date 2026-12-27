'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  StuvvyPaymentGatewayModal,
  StuvvyPaymentSuccessPayload,
} from '@/components/StuvvyPaymentGatewayModal';
import { LivePaymentVerificationCard } from '@/components/LivePaymentVerificationCard';

function PayPageContent() {
  const router = useRouter();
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
          <LivePaymentVerificationCard
            customerName={customerName || 'Stuvvy Subscriber'}
            customerMobile={customerMobile}
            planName={planName}
            orderId={paidResult.orderId}
            amount={paidResult.amount}
            upiVpa={paidResult.upiVpa}
            utrReference={paidResult.utrReference}
            initialPaymentState="payment_verification_pending"
            initialSubscriptionState="inactive"
            onApprovedProceed={() => router.push('/app')}
            onContinueImmediately={() => router.push('/app')}
            onBrowsePlans={() => router.push('/plans')}
            onRetryPayment={() => setPaidResult(null)}
            onCancelledSubscription={() => router.push('/plans')}
          />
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
