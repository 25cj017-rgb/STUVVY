'use client';

import React, { useState, useMemo } from 'react';
import {
  Ban,
  X,
  AlertTriangle,
  ShieldAlert,
  Calendar,
  CheckCircle2,
  Package,
  IndianRupee,
  ArrowLeftRight,
} from 'lucide-react';
import { evaluateCancellationEligibility } from '@/utils/cancellationUtils';
import type { SubscriptionCancellationRecord } from '@/lib/cancellationStorage';

export interface CancelSubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: {
    name: string;
    mobile: string;
    planName: string;
    startDate: string;
    endDate?: string;
    paidAmount?: string | number;
    hasInsulatedLunchBox?: boolean;
    lunchBoxDeposit?: number;
    carriedForwardDeposit?: number;
    priorDepositPaidDate?: string;
    priorDepositReceiptId?: string;
  };
  mode: 'customer' | 'admin';
  adminName?: string;
  onSuccess: (record: SubscriptionCancellationRecord, message: string) => void;
  onSwitchToTransfer?: () => void;
}

const CANCELLATION_REASONS = [
  'Relocating / Moving Out',
  'Schedule / Travel Conflict',
  'Dietary Preference Changed',
  'Completed Meal Requirement',
  'Personal Emergency',
  'Other Reason',
];

export const CancelSubscriptionModal: React.FC<CancelSubscriptionModalProps> = ({
  isOpen,
  onClose,
  customer,
  mode,
  adminName = 'Stuvvy Admin',
  onSuccess,
  onSwitchToTransfer,
}) => {
  const [acknowledgedNonRefundable, setAcknowledgedNonRefundable] = useState(false);
  const [selectedReason, setSelectedReason] = useState(CANCELLATION_REASONS[0]);
  const [customReason, setCustomReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const eligibility = useMemo(
    () =>
      evaluateCancellationEligibility(customer.startDate, customer.paidAmount, {
        hasInsulatedLunchBox: customer.hasInsulatedLunchBox,
        lunchBoxDeposit: customer.lunchBoxDeposit,
        carriedForwardDeposit: customer.carriedForwardDeposit,
        priorDepositPaidDate: customer.priorDepositPaidDate,
        priorDepositReceiptId: customer.priorDepositReceiptId,
        planName: customer.planName,
      }),
    [
      customer.startDate,
      customer.paidAmount,
      customer.hasInsulatedLunchBox,
      customer.lunchBoxDeposit,
      customer.carriedForwardDeposit,
      customer.priorDepositPaidDate,
      customer.priorDepositReceiptId,
      customer.planName,
    ]
  );

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acknowledgedNonRefundable) {
      setErrorMessage('Please confirm the cancellation and refund terms below to continue.');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMessage('');

      const effectiveReason =
        selectedReason === 'Other Reason' && customReason.trim()
          ? customReason.trim()
          : selectedReason;

      const res = await fetch('/api/subscription-cancellations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customer.name,
          customerMobile: customer.mobile,
          planName: customer.planName,
          startDate: customer.startDate,
          endDate: customer.endDate,
          paidAmount: customer.paidAmount,
          hasInsulatedLunchBox: customer.hasInsulatedLunchBox,
          lunchBoxDeposit: customer.lunchBoxDeposit,
          performedBy: mode,
          performerName: mode === 'admin' ? adminName : `Customer (${customer.name})`,
          acknowledgedNonRefundable: true,
          reason: effectiveReason,
        }),
      });

      const data = await res.json();
      if (data.success && data.record) {
        onSuccess(data.record, data.message || 'Subscription cancelled successfully.');
        setAcknowledgedNonRefundable(false);
        setCustomReason('');
        onClose();
      } else {
        setErrorMessage(data.error || 'Could not cancel subscription.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Network error while submitting cancellation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] bg-black/40 backdrop-blur-sm flex items-center justify-center pt-[max(8px,env(safe-area-inset-top))] pb-[max(8px,env(safe-area-inset-bottom))] px-2.5 sm:p-4">
      <div className="bg-white rounded-2xl border border-[#EAE6DF] shadow-2xl w-full max-w-lg overflow-hidden text-left flex flex-col max-h-[calc(100dvh-16px-env(safe-area-inset-top)-env(safe-area-inset-bottom))]">
        {/* TOP HEADER */}
        <div className="px-4 py-3.5 sm:px-5 sm:py-4 border-b border-[#EAE6DF] bg-[#FBF7EE] flex items-start justify-between gap-3 shrink-0">
          <div>
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border bg-red-50 text-red-700 border-red-200">
                {mode === 'admin' ? 'Admin Cancellation Control' : 'Subscription Cancellation Policy'}
              </span>
              <span className="text-xs font-mono font-bold text-[#6B726C]">
                +91 {customer.mobile}
              </span>
            </div>
            <h3 className="text-lg sm:text-xl font-black font-heading text-[#181A18] flex items-center gap-2">
              <Ban className="w-5 h-5 text-red-600 shrink-0" />
              <span>
                {mode === 'admin'
                  ? `Cancel ${customer.name}'s Subscription?`
                  : 'Cancel Your Stuvvy Subscription?'}
              </span>
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white hover:bg-zinc-100 text-[#181A18] border border-[#EAE6DF] flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* BODY FORM */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="p-4 sm:p-5 overflow-y-auto space-y-3.5 flex-1">
          {/* SUBSCRIPTION SNAPSHOT */}
          <div className="grid grid-cols-3 gap-2.5 text-xs bg-[#FBF7EE] border border-[#EAE6DF] rounded-xl p-3">
            <div>
              <span className="text-[9.5px] font-black uppercase text-[#6B726C] block">Plan</span>
              <span className="font-black text-[#181A18] break-words">{customer.planName}</span>
            </div>
            <div>
              <span className="text-[9.5px] font-black uppercase text-[#6B726C] block">Start Date</span>
              <span className="font-bold text-[#181A18] flex items-center gap-1">
                <Calendar className="w-3 h-3 text-[#134E26] shrink-0" />
                <span>{eligibility.startDateStr}</span>
              </span>
            </div>
            <div>
              <span className="text-[9.5px] font-black uppercase text-[#6B726C] block">Delivery Days</span>
              <span className={`font-black ${eligibility.hasCrossedFiveDays ? 'text-red-700' : 'text-[#134E26]'}`}>
                {eligibility.daysCompleted} Day(s)
              </span>
            </div>
          </div>

          {/* REFUND POLICY & SEPARATED BREAKDOWN CARD */}
          <div
            className={`rounded-2xl border-2 p-4 space-y-3 ${
              eligibility.hasCrossedFiveDays
                ? 'bg-red-50/80 border-red-200 text-red-950'
                : 'bg-[#FFF4E6] border-[#FADCB9] text-[#5C2D05]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <ShieldAlert
                  className={`w-5 h-5 shrink-0 ${
                    eligibility.hasCrossedFiveDays ? 'text-red-600' : 'text-[#EA7317]'
                  }`}
                />
                <span className="text-xs font-black uppercase tracking-wider">
                  {eligibility.policyHeadline}
                </span>
              </div>

              <span
                className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${
                  eligibility.hasCrossedFiveDays
                    ? 'bg-red-600 text-white border-red-700'
                    : 'bg-[#EA7317] text-white border-[#D56510]'
                }`}
              >
                {eligibility.hasCrossedFiveDays ? '5+ Days Crossed' : `${eligibility.daysCompleted} Days Completed`}
              </span>
            </div>

            <div className="space-y-1.5 text-xs font-medium leading-relaxed">
              <p>
                {eligibility.hasCrossedFiveDays ? (
                  <>
                    Your subscription has crossed the <strong>5-day delivery period</strong> ({eligibility.daysCompleted} days from {eligibility.startDateStr}). Therefore, the <strong>subscription/service charges are non-refundable</strong>.
                  </>
                ) : (
                  <>{eligibility.policyMessage}</>
                )}
              </p>

              {eligibility.tiffinBoxDeposit > 0 ? (
                <p className="flex items-start gap-1.5 bg-white/75 border border-black/10 rounded-xl p-2.5 text-[11px] font-semibold text-[#181A18]">
                  <Package className="w-3.5 h-3.5 text-[#134E26] shrink-0 mt-0.5" />
                  <span>
                    {eligibility.isDepositCarriedForward ? (
                      <>
                        Your earlier insulated tiffin box deposit (<strong>₹{eligibility.tiffinBoxDeposit.toLocaleString('en-IN')}</strong>
                        {eligibility.priorDepositPaidDate ? `, paid on ${eligibility.priorDepositPaidDate}` : ''}
                        {eligibility.priorDepositReceiptId ? ` • Receipt ${eligibility.priorDepositReceiptId}` : ''}
                        ) is carried forward on this renewal/reactivation and remains <strong>eligible for refund</strong> upon returning the box in acceptable condition.
                      </>
                    ) : (
                      <>
                        Your insulated tiffin box deposit (<strong>₹{eligibility.tiffinBoxDeposit.toLocaleString('en-IN')}</strong>) is maintained separately as a one-time refundable deposit, subject to returning the box in acceptable condition when discontinuing service.
                      </>
                    )}
                  </span>
                </p>
              ) : (
                <p className="text-[11px] text-[#6B726C] font-semibold">
                  No separate refundable insulated tiffin box deposit is linked to this subscription.
                </p>
              )}
            </div>

            {/* ITEMIZED PAYMENT SEPARATION */}
            <div className="bg-white rounded-xl border border-[#EAE6DF] divide-y divide-[#EAE6DF] text-xs">
              {eligibility.paidAmountNumber > 0 && (
                <div className="flex items-center justify-between px-3.5 py-2 text-[#6B726C]">
                  <span className="font-semibold">Total Payment Recorded</span>
                  <span className="font-mono font-bold text-[#181A18]">
                    ₹{eligibility.paidAmountNumber.toLocaleString('en-IN')}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between px-3.5 py-2">
                <span className="font-semibold text-[#181A18]">
                  Subscription / Service Charge{' '}
                  <span className="text-[10px] font-bold text-red-700">
                    ({eligibility.hasCrossedFiveDays ? 'Non-Refundable' : `Consumed: ₹${eligibility.nonRefundableAmount.toLocaleString('en-IN')}`})
                  </span>
                </span>
                <span className="font-mono font-bold text-red-700">
                  {eligibility.hasCrossedFiveDays
                    ? `₹${eligibility.nonRefundableAmount.toLocaleString('en-IN')} (No Refund)`
                    : `₹${eligibility.refundableSubscriptionAmount.toLocaleString('en-IN')} Refund`}
                </span>
              </div>

              {eligibility.tiffinBoxDeposit > 0 && (
                <div className="flex items-center justify-between px-3.5 py-2">
                  <span className="font-semibold text-[#181A18]">
                    Insulated Tiffin Box Deposit{' '}
                    <span className="text-[10px] font-bold text-[#134E26]">(On Box Return)</span>
                  </span>
                  <span className="font-mono font-bold text-[#134E26]">
                    ₹{eligibility.refundableDepositAmount.toLocaleString('en-IN')}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between px-3.5 py-3 bg-[#EAF7EE]/60">
                <span className="font-black text-[#102A18] flex items-center gap-1.5">
                  <IndianRupee className="w-3.5 h-3.5 text-[#134E26]" />
                  <span>Refund Eligible:</span>
                </span>
                <span className="font-heading font-black text-base text-[#134E26]">
                  ₹{eligibility.refundableAmount.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </div>

          {/* REASON SELECTOR */}
          <div className="space-y-2">
            <label className="text-[11px] font-black uppercase tracking-wider text-[#6B726C] block">
              Reason for Cancellation
            </label>
            <div className="flex flex-wrap gap-1.5">
              {CANCELLATION_REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setSelectedReason(r)}
                  className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg border transition-all cursor-pointer ${
                    selectedReason === r
                      ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-[#82CAA0]'
                      : 'bg-[#FBF7EE] text-[#181A18] border-[#EAE6DF] hover:bg-[#EAF7EE]'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            {selectedReason === 'Other Reason' && (
              <input
                type="text"
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                placeholder="Specify cancellation reason..."
                className="w-full px-3 py-2 bg-[#FBF7EE] border border-[#EAE6DF] rounded-xl text-xs font-medium text-[#181A18] outline-none focus:border-[#82CAA0]"
              />
            )}
          </div>

          {/* ALTERNATIVE: TRANSFER SUBSCRIPTION INSTEAD OF CANCELLING */}
          {onSwitchToTransfer && (
            <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="text-left space-y-0.5">
                <div className="text-[11px] font-black uppercase tracking-wider text-[#1D4ED8] flex items-center gap-1.5">
                  <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                  <span>Want to Transfer Instead of Cancelling?</span>
                </div>
                <p className="text-[11px] text-[#1E3A8A] font-medium leading-snug">
                  Transfer this subscription with recipient name, mobile number, plan type (Weekly/Monthly), and meal details instead of losing non-refundable days.
                </p>
              </div>
              <button
                type="button"
                onClick={onSwitchToTransfer}
                className="px-3.5 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-xs font-black inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer shadow-2xs"
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-[#D49B35]" />
                <span>Transfer Subscription</span>
              </button>
            </div>
          )}

          {/* MANDATORY ACKNOWLEDGEMENT CHECKBOX */}
          <label className="flex items-start gap-3 p-3.5 rounded-xl border-2 border-[#EAE6DF] hover:border-[#82CAA0] bg-[#FBF7EE] cursor-pointer transition-colors">
            <input
              type="checkbox"
              checked={acknowledgedNonRefundable}
              onChange={(e) => {
                setAcknowledgedNonRefundable(e.target.checked);
                setErrorMessage('');
              }}
              className="mt-0.5 w-4 h-4 accent-[#134E26] rounded cursor-pointer shrink-0"
            />
            <span className="text-xs font-bold text-[#181A18] leading-snug">
              Would you like to continue with cancellation? I understand the non-refundable subscription policy and separated refund calculation (Refund Eligible: ₹{eligibility.refundableAmount.toLocaleString('en-IN')}{eligibility.tiffinBoxDeposit > 0 ? ', with insulated box deposit subject to box return in acceptable condition' : ''}).
            </span>
          </label>

            {errorMessage && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}
          </div>

          {/* PINNED ACTION BUTTONS */}
          <div className="px-4 py-3 sm:px-5 sm:py-3.5 flex flex-wrap items-center justify-end gap-2 border-t border-[#EAE6DF] bg-[#FBF7EE] shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-zinc-100 text-[#181A18] border border-[#EAE6DF] font-bold text-xs cursor-pointer"
            >
              Go Back
            </button>
            {onSwitchToTransfer && (
              <button
                type="button"
                onClick={onSwitchToTransfer}
                className="px-4 py-2.5 rounded-xl bg-[#EFF6FF] hover:bg-blue-100 text-[#1D4ED8] border border-[#BFDBFE] font-black text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>Transfer Instead</span>
              </button>
            )}
            <button
              type="submit"
              disabled={!acknowledgedNonRefundable || submitting}
              className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-45 disabled:cursor-not-allowed text-white font-black text-xs shadow-sm flex items-center gap-1.5 cursor-pointer transition-all"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{submitting ? 'Confirming...' : 'Confirm Cancellation'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
