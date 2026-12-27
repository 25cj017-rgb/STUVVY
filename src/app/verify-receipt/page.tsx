'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, ShieldAlert, Search, CheckCircle2, ArrowLeft } from 'lucide-react';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';

interface VerifiedReceiptPayload {
  receiptId: string;
  stuvvyPassId: string;
  customerName: string;
  customerMobileMasked: string;
  planName: string;
  mealsDisplay: string;
  validityDisplay: string;
  totalPaid: number;
  paymentMode: string;
  paymentReference: string;
  receiptDateDisplay: string;
  subscriptionStatus?: 'active' | 'cancelled' | 'closed' | string;
  refundedAmount?: number;
  statusLabel?: string;
  transferredFromName?: string;
  transferredFromMobileMasked?: string;
  transferredAt?: string;
  securityCode: string;
}

function VerifyReceiptContent() {
  const searchParams = useSearchParams();
  const [ridInput, setRidInput] = useState(searchParams.get('rid') || '');
  const [chkInput, setChkInput] = useState(searchParams.get('chk') || '');
  const [sigInput, setSigInput] = useState(searchParams.get('sig') || '');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    checked: boolean;
    verified: boolean;
    status?: string;
    message?: string;
    receipt?: VerifiedReceiptPayload;
  }>({ checked: false, verified: false });

  const runVerification = async (rid: string, chk: string, sig: string) => {
    if (!rid.trim() || (!chk.trim() && !sig.trim())) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        rid: rid.trim(),
        ...(chk.trim() ? { chk: chk.trim() } : {}),
        ...(sig.trim() ? { sig: sig.trim() } : {}),
      });
      const res = await fetch(`/api/verify-receipt?${qs.toString()}`, { cache: 'no-store' });
      const data = await res.json();
      setResult({
        checked: true,
        verified: Boolean(data?.verified),
        status: data?.status,
        message: data?.message || data?.error,
        receipt: data?.receipt,
      });
    } catch {
      setResult({
        checked: true,
        verified: false,
        status: 'ERROR',
        message: 'Network error verifying receipt.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const rid = searchParams.get('rid') || '';
    const chk = searchParams.get('chk') || '';
    const sig = searchParams.get('sig') || '';
    if (rid && (chk || sig)) {
      setRidInput(rid);
      setChkInput(chk);
      setSigInput(sig);
      runVerification(rid, chk, sig);
    }
  }, [searchParams]);

  return (
    <div className="max-w-2xl mx-auto px-3.5 sm:px-4 py-5 sm:py-10 space-y-5 text-left">
      <div className="bg-white border border-[#E4D9C5] rounded-2xl sm:rounded-3xl p-4 sm:p-8 shadow-sm space-y-4 sm:space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0] inline-block">
              Anti-Tamper Hard Check
            </span>
            <h1 className="text-xl sm:text-2xl font-black font-heading text-[#0B261A] mt-2 leading-tight">
              Verify Stuvvy Payment Receipt
            </h1>
            <p className="text-xs text-[#525B55] mt-1 leading-relaxed">
              Enter the Receipt No and Security Code (`CHK-...`) printed on your receipt to confirm it was issued by Stuvvy.in and has not been edited.
            </p>
          </div>
          <Link
            href="/"
            className="px-3 py-2 rounded-xl bg-[#FAF8F2] hover:bg-[#F2E9D5] border border-[#E4D9C5] text-xs font-bold text-[#0B261A] inline-flex items-center gap-1 shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Home</span>
          </Link>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runVerification(ridInput, chkInput, sigInput);
          }}
          className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs"
        >
          <div>
            <label className="block text-[10px] font-bold uppercase text-[#5A6D61] mb-1">
              Receipt No *
            </label>
            <input
              type="text"
              required
              value={ridInput}
              onChange={(e) => setRidInput(e.target.value.toUpperCase())}
              placeholder="RCPT-20261227-XXXX"
              className="w-full px-3 py-2.5 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl font-mono font-bold"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-[#5A6D61] mb-1">
              Security Code *
            </label>
            <input
              type="text"
              required
              value={chkInput}
              onChange={(e) => setChkInput(e.target.value.toUpperCase())}
              placeholder="CHK-XXXXXXXXXXXX"
              className="w-full px-3 py-2.5 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl font-mono font-bold"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="sm:col-span-2 py-3 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] font-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Search className="w-4 h-4" />
            <span>{loading ? 'Checking Signature & Ledger...' : 'Verify Receipt Authenticity'}</span>
          </button>
        </form>

        {result.checked && (
          <div
            className={`p-5 rounded-2xl border space-y-3 ${
              result.verified
                ? 'bg-[#EBF7EF] border-[#82CAA0] text-[#0B261A]'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            <div className="flex items-center gap-2 font-black text-sm">
              {result.verified ? (
                <ShieldCheck className="w-5 h-5 text-[#144D2E] shrink-0" />
              ) : (
                <ShieldAlert className="w-5 h-5 text-red-600 shrink-0" />
              )}
              <span>
                {result.verified ? 'AUTHENTIC VERIFIED STUVVY RECEIPT' : 'VERIFICATION FAILED / TAMPER ALERT'}
              </span>
            </div>
            <p className="text-xs font-semibold">{result.message}</p>

            {result.verified && result.receipt && (
              <div className="bg-white rounded-xl border border-[#C6E4D0] p-3.5 sm:p-4 space-y-2 text-xs">
                <div className="bg-[#DCF2E3] border border-[#82CAA0] rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 mb-1">
                  <div className="min-w-0">
                    <div className="text-[9px] font-black uppercase tracking-wider text-[#144D2E]">
                      Admin Security ID (Verified QR Scan)
                    </div>
                    <div className="font-mono text-sm sm:text-base font-black text-[#0B261A] tracking-wide truncate">
                      {result.receipt.securityCode}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {result.receipt.statusLabel && (
                      <span
                        className={`text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full border ${
                          result.receipt.subscriptionStatus === 'cancelled'
                            ? 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]'
                            : result.receipt.subscriptionStatus === 'closed'
                              ? 'bg-[#F2E9D5] text-[#6E470A] border-[#D4B475]'
                              : 'bg-white text-[#144D2E] border-[#82CAA0]'
                        }`}
                      >
                        {result.receipt.statusLabel}
                      </span>
                    )}
                    <CheckCircle2 className="w-5 h-5 text-[#144D2E] shrink-0" />
                  </div>
                </div>

                {(result.receipt.subscriptionStatus === 'cancelled' ||
                  result.receipt.subscriptionStatus === 'closed' ||
                  Number(result.receipt.refundedAmount || 0) > 0) && (
                  <div
                    className={`rounded-xl px-3.5 py-2 border flex flex-wrap items-center justify-between gap-2 ${
                      result.receipt.subscriptionStatus === 'cancelled'
                        ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                        : 'bg-[#FAF6EC] border-[#D8C79D] text-[#6E470A]'
                    }`}
                  >
                    <span className="font-black uppercase text-[11px]">
                      Subscription:{' '}
                      {result.receipt.subscriptionStatus === 'cancelled'
                        ? 'CANCELLED'
                        : result.receipt.subscriptionStatus === 'closed'
                          ? 'CLOSED'
                          : 'SETTLED'}
                    </span>
                    <span className="font-black text-xs tabular-nums">
                      {Number(result.receipt.refundedAmount || 0) > 0
                        ? `Refunded Amount: ₹${Number(result.receipt.refundedAmount || 0).toLocaleString('en-IN')}`
                        : 'Refunded Amount: ₹0 (No Refund)'}
                    </span>
                  </div>
                )}

                <div className="divide-y divide-[#EFE7D8]">
                  <div className="flex items-center justify-between gap-3 py-2">
                    <span className="text-[#5A6D61] shrink-0">Receipt No</span>
                    <strong className="font-mono text-right break-all">{result.receipt.receiptId}</strong>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-2">
                    <span className="text-[#5A6D61] shrink-0">Customer Stuvvy ID</span>
                    <strong className="font-mono text-[#144D2E] text-right">{result.receipt.stuvvyPassId}</strong>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-4 py-2">
                    <span className="text-[#5A6D61] shrink-0">Subscriber</span>
                    <strong className="sm:text-right break-words">
                      {result.receipt.customerName} ({result.receipt.customerMobileMasked})
                    </strong>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-4 py-2">
                    <span className="text-[#5A6D61] shrink-0">Plan &amp; Validity</span>
                    <strong className="sm:text-right break-words">
                      {result.receipt.planName} ({result.receipt.validityDisplay})
                    </strong>
                  </div>
                  {result.receipt.transferredFromName && (
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-4 py-2">
                      <span className="text-[#1D4ED8] font-bold shrink-0">Transferred From</span>
                      <strong className="text-[#1E3A8A] sm:text-right break-words">
                        {result.receipt.transferredFromName}
                        {result.receipt.transferredFromMobileMasked
                          ? ` (${result.receipt.transferredFromMobileMasked})`
                          : ''}
                        {result.receipt.transferredAt ? ` • ${result.receipt.transferredAt}` : ''}
                      </strong>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-3 py-2">
                    <span className="text-[#5A6D61] shrink-0">Amount Verified Paid</span>
                    <strong className="text-sm font-black text-[#144D2E] text-right shrink-0">
                      ₹{Number(result.receipt.totalPaid || 0).toLocaleString('en-IN')}
                    </strong>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-4 pt-2 pb-0.5">
                    <span className="text-[#5A6D61] shrink-0">Mode / UTR Reference</span>
                    <strong className="font-mono sm:text-right break-words">
                      {result.receipt.paymentMode} • {result.receipt.paymentReference}
                    </strong>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function VerifyReceiptPage() {
  return (
    <div className="min-h-dvh bg-[#FBF7EE] text-[#1A1F1C] flex flex-col pb-[calc(56px+env(safe-area-inset-bottom))] md:pb-0 safe-x">
      <SiteHeader activePath="/verify-receipt" />
      <main className="flex-1">
        <Suspense fallback={<div className="p-10 text-center text-xs font-bold">Loading verifier...</div>}>
          <VerifyReceiptContent />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
