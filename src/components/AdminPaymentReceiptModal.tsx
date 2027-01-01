'use client';

import React, { useState, useEffect, useMemo } from 'react';
import QRCode from 'qrcode';
import {
  X,
  Receipt,
  Mail,
  MessageSquare,
  Printer,
  Download,
  CheckCircle2,
  Send,
  AlertCircle,
  Search,
  ChevronDown,
  UserCheck,
  ShieldCheck,
  Image as ImageIcon,
} from 'lucide-react';
import {
  buildPaymentReceiptData,
  buildPaymentReceiptEmailPayload,
  buildWhatsAppReceiptUrl,
  generateDistinctReceiptId,
  splitReceiptPlanAndBoxDeposit,
  validateReceiptHardChecks,
  findMatchingSentReceiptForCustomer,
  ReceiptPaymentMode,
  ReceiptSubscriptionStatus,
  StuvvyPaymentReceiptData,
  PastSubscriptionReceiptItem,
  PastPaymentReceiptReference,
  IssuedReceiptSummary,
  normalizeReceiptSubscriptionStatus,
} from '@/utils/paymentReceiptUtils';
import { formatStandardDate } from '@/utils/subscriptionUtils';
import { exportReceiptAsWatermarkedPng } from '@/utils/canvasWatermarkExport';

export interface PaymentReceiptCustomerOption {
  key: string;
  name: string;
  mobile: string;
  stuvvyId: string;
  email?: string;
  address?: string;
  planName?: string;
  requestedMeals?: string[];
  startDate?: string;
  endDate?: string;
  paymentAmount?: string | number;
  hasInsulatedLunchBox?: boolean;
  lunchBoxDeposit?: number;
  paymentReference?: string;
  subscriptionStatus?: ReceiptSubscriptionStatus | string;
  refundedAmount?: number;
  transferredFromName?: string;
  transferredFromMobile?: string;
  transferredAt?: string;
  sourceTag?: string;
  pastSubscriptions?: PastSubscriptionReceiptItem[];
}

export interface PaymentReceiptDraft {
  customerName?: string;
  customerMobile?: string;
  customerStuvvyId?: string;
  receiptId?: string;
  customerEmail?: string;
  customerAddress?: string;
  planName?: string;
  requestedMeals?: string[];
  startDate?: string;
  endDate?: string;
  planAmount?: string | number;
  lunchBoxDeposit?: number;
  referralDiscount?: number;
  paymentMode?: ReceiptPaymentMode | string;
  paymentReference?: string;
  subscriptionStatus?: ReceiptSubscriptionStatus | string;
  refundedAmount?: number;
  transferredFromName?: string;
  transferredFromMobile?: string;
  transferredAt?: string;
  notes?: string;
  pastSubscriptions?: PastSubscriptionReceiptItem[];
  pastReceipts?: PastPaymentReceiptReference[];
}

interface AdminPaymentReceiptModalProps {
  isOpen: boolean;
  initialDraft?: PaymentReceiptDraft | null;
  customerOptions?: PaymentReceiptCustomerOption[];
  onClose: () => void;
  onShowToast?: (msg: string, isError?: boolean) => void;
}

const RECEIPT_PLAN_OPTIONS = [
  { key: 'monthly-3', label: 'Monthly Plan (3 Meals • ₹2,499)', planName: 'Monthly Plan', amount: '2499', meals: ['Breakfast', 'Lunch', 'Dinner'] },
  { key: 'monthly-2', label: 'Monthly Plan (2 Meals • ₹1,899)', planName: 'Monthly Plan', amount: '1899', meals: ['Lunch', 'Dinner'] },
  { key: 'monthly-1', label: 'Monthly Plan (1 Meal • ₹1,399)', planName: 'Monthly Plan', amount: '1399', meals: ['Lunch'] },
  { key: 'protein-bowl', label: 'Protein Bowl Plan (₹3,499)', planName: 'Protein Bowl Plan', amount: '3499', meals: ['Breakfast', 'Dinner'] },
  { key: '3plus1-3', label: 'Stuvvy 3+1 Meal Pass (3 Meals • ₹7,999)', planName: 'Stuvvy 3+1 Meal Pass', amount: '7999', meals: ['Breakfast', 'Lunch', 'Dinner'] },
  { key: '3plus1-2', label: 'Stuvvy 3+1 Meal Pass (2 Meals • ₹5,697)', planName: 'Stuvvy 3+1 Meal Pass', amount: '5697', meals: ['Breakfast', 'Lunch'] },
  { key: '3plus1-1', label: 'Stuvvy 3+1 Meal Pass (1 Meal • ₹4,197)', planName: 'Stuvvy 3+1 Meal Pass', amount: '4197', meals: ['Lunch'] },
  { key: 'weekly', label: 'Weekly Plan (₹689)', planName: 'Weekly Plan', amount: '689', meals: ['Breakfast', 'Lunch', 'Dinner'] },
  { key: 'daily', label: '₹149 Daily Plan', planName: '₹149 Daily Plan', amount: '149', meals: ['Breakfast', 'Lunch', 'Dinner'] },
  { key: 'custom', label: 'Custom / Other Plan', planName: '', amount: '', meals: [] },
] as const;

async function resolveLogoDataUri(logoPath: string): Promise<string> {
  if (typeof window === 'undefined') return logoPath;
  const absoluteUrl = `${window.location.origin}${logoPath}`;
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('logo load failed'));
      img.src = absoluteUrl;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || 256;
    canvas.height = img.naturalHeight || 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0);
      return canvas.toDataURL('image/png');
    }
  } catch {}
  return absoluteUrl;
}

function matchReceiptPlanKey(planNameRaw: string, amtRaw: string): string {
  const p = (planNameRaw || '').toLowerCase();
  const amt = String(amtRaw || '').replace(/[^\d]/g, '');
  if (p.includes('protein')) return 'protein-bowl';
  if (p.includes('3+1') || p.includes('3plus1') || p.includes('pass')) {
    if (amt === '4197') return '3plus1-1';
    if (amt === '5697') return '3plus1-2';
    return '3plus1-3';
  }
  if (p.includes('weekly')) return 'weekly';
  if (p.includes('daily') || p.includes('149')) return 'daily';
  if (p.includes('monthly')) {
    if (amt === '1399') return 'monthly-1';
    if (amt === '1899') return 'monthly-2';
    return 'monthly-3';
  }
  return p ? 'custom' : 'monthly-3';
}

function formatInr(n: number): string {
  return `₹${Math.max(0, Math.round(Number(n || 0))).toLocaleString('en-IN')}`;
}

export const AdminPaymentReceiptModal: React.FC<AdminPaymentReceiptModalProps> = ({
  isOpen,
  initialDraft,
  customerOptions = [],
  onClose,
  onShowToast,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [customerStuvvyId, setCustomerStuvvyId] = useState('');
  const [receiptId, setReceiptId] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [planName, setPlanName] = useState('Monthly Plan');
  const [selectedPlanKey, setSelectedPlanKey] = useState('monthly-3');
  const [meals, setMeals] = useState<string[]>(['Breakfast', 'Lunch', 'Dinner']);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [planAmount, setPlanAmount] = useState('2499');
  const [lunchBoxDeposit, setLunchBoxDeposit] = useState('0');
  const [priorDepositAmount, setPriorDepositAmount] = useState('0');
  const [priorDepositPaidDate, setPriorDepositPaidDate] = useState('');
  const [priorDepositReceiptId, setPriorDepositReceiptId] = useState('');
  const [referralDiscount, setReferralDiscount] = useState('0');
  const [paymentMode, setPaymentMode] = useState<ReceiptPaymentMode | string>('GPay');
  const [paymentReference, setPaymentReference] = useState('');
  const [subscriptionStatus, setSubscriptionStatus] = useState<ReceiptSubscriptionStatus>('active');
  const [refundedAmount, setRefundedAmount] = useState('0');
  const [transferredFromName, setTransferredFromName] = useState('');
  const [transferredFromMobile, setTransferredFromMobile] = useState('');
  const [transferredAt, setTransferredAt] = useState('');
  const [showTransferFields, setShowTransferFields] = useState(false);
  const [notes, setNotes] = useState('');
  const [includePastHistory, setIncludePastHistory] = useState(true);
  const [pastSubscriptions, setPastSubscriptions] = useState<PastSubscriptionReceiptItem[]>([]);
  const [pastReceipts, setPastReceipts] = useState<PastPaymentReceiptReference[]>([]);

  // Searchable dropdown state
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [selectedCustomerKey, setSelectedCustomerKey] = useState<string>('');
  const [issuedLedgerList, setIssuedLedgerList] = useState<IssuedReceiptSummary[]>([]);
  const [allowDuplicateReissue, setAllowDuplicateReissue] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [hardCheckError, setHardCheckError] = useState<string>('');
  const [signedSecurity, setSignedSecurity] = useState<{
    securityCode: string;
    verificationUrl: string;
    qrDataUri?: string;
  } | null>(null);
  const [previewQrDataUri, setPreviewQrDataUri] = useState<string>('');
  const [resultState, setResultState] = useState<{
    emailStatus: 'sent' | 'not_configured' | 'no_email' | 'failed';
    emailProvider: string | null;
    mailtoUrl: string;
    whatsappUrl: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setResultState(null);
    setHardCheckError('');
    setSignedSecurity(null);
    setDropdownOpen(false);
    setPickerSearch('');
    setAllowDuplicateReissue(false);
    fetch('/api/admin/payment-receipt', {
      cache: 'no-store',
      headers: { 'x-admin-pin': '8825' },
    })
      .then((res) => res.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.receipts)) {
          setIssuedLedgerList(data.receipts);
        }
      })
      .catch(() => {});
    const d = initialDraft || {};
    const digits = (d.customerMobile || '').replace(/\D/g, '').slice(-10);
    const derivedStuvvyId =
      d.customerStuvvyId || (digits.length >= 4 ? `STV-2026-${digits.slice(-4)}` : '');

    setCustomerName(d.customerName || '');
    setCustomerMobile(digits);
    setCustomerStuvvyId(derivedStuvvyId);
    setReceiptId(d.receiptId || generateDistinctReceiptId());
    setCustomerEmail(d.customerEmail || '');
    setCustomerAddress(d.customerAddress || '');
    const initPlan = d.planName || 'Monthly Plan';
    const initMeals =
      Array.isArray(d.requestedMeals) && d.requestedMeals.length > 0
        ? d.requestedMeals
        : ['Breakfast', 'Lunch', 'Dinner'];
    const rawDraftPlanAmt = Number(String(d.planAmount ?? '2499').replace(/[^\d]/g, '') || 0);
    const rawDraftBoxDep = Math.max(0, Number(d.lunchBoxDeposit || 0));
    const resolvedSplit =
      rawDraftBoxDep > 0
        ? { planAmount: rawDraftPlanAmt, lunchBoxDeposit: rawDraftBoxDep }
        : splitReceiptPlanAndBoxDeposit({
            planName: initPlan,
            requestedMeals: initMeals,
            totalPaid: rawDraftPlanAmt || 2499,
          });
    setPlanName(initPlan);
    setMeals(initMeals);
    setSelectedPlanKey(matchReceiptPlanKey(initPlan, String(resolvedSplit.planAmount)));
    setStartDate(d.startDate ? formatStandardDate(d.startDate) : '');
    setEndDate(d.endDate ? formatStandardDate(d.endDate) : '');
    setPlanAmount(String(resolvedSplit.planAmount));
    setLunchBoxDeposit(String(resolvedSplit.lunchBoxDeposit));
    setPriorDepositAmount('0');
    setPriorDepositPaidDate('');
    setPriorDepositReceiptId('');
    setReferralDiscount(String(d.referralDiscount || 0));
    setPaymentMode(d.paymentMode || 'GPay');
    setPaymentReference(d.paymentReference || '');
    setSubscriptionStatus(normalizeReceiptSubscriptionStatus(d.subscriptionStatus));
    setRefundedAmount(String(Math.max(0, Math.round(Number(d.refundedAmount || 0)))));
    setTransferredFromName(d.transferredFromName || '');
    setTransferredFromMobile((d.transferredFromMobile || '').replace(/\D/g, '').slice(-10));
    setTransferredAt(d.transferredAt ? formatStandardDate(d.transferredAt) : '');
    setShowTransferFields(Boolean(d.transferredFromName));
    setNotes(d.notes || '');
    setIncludePastHistory(true);
    setPastSubscriptions(Array.isArray(d.pastSubscriptions) ? d.pastSubscriptions : []);
    setPastReceipts(Array.isArray(d.pastReceipts) ? d.pastReceipts : []);
    setSelectedCustomerKey('');
  }, [isOpen, initialDraft]);

  // Auto-fetch customer's past subscriptions, prior receipt IDs & carried-forward box deposit
  useEffect(() => {
    if (!isOpen) return;
    setPastReceipts([]);
    const cleanMob = customerMobile.replace(/\D/g, '').slice(-10);
    if (cleanMob.length !== 10) return;

    let cancelled = false;
    fetch(`/api/customer/receipts?mobile=${cleanMob}&name=${encodeURIComponent(customerName || '')}`, {
      cache: 'no-store',
    })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled || !data?.success) return;
        const recs: PastPaymentReceiptReference[] = (data.receipts || []).map((it: any) => ({
          receiptId: it.receipt?.receiptId || '',
          receiptDateDisplay: it.receipt?.receiptDateDisplay || '',
          planName: it.receipt?.planName || '',
          totalPaid: Number(it.receipt?.totalPaid || 0),
          paymentMode: it.receipt?.paymentMode || '',
          securityCode: it.securityCode && it.securityCode !== 'ISSUED-ARCHIVE' ? it.securityCode : undefined,
        }));
        setPastReceipts(recs.filter((r) => Boolean(r.receiptId)));
        if (Array.isArray(data.pastSubscriptions) && data.pastSubscriptions.length > 0) {
          setPastSubscriptions((prev) => (prev.length > 0 ? prev : data.pastSubscriptions));
        }
        if (data.priorDeposit && Number(data.priorDeposit.amount || 0) > 0) {
          setPriorDepositAmount(String(Math.round(Number(data.priorDeposit.amount))));
          setPriorDepositPaidDate(String(data.priorDeposit.paidDateDisplay || ''));
          setPriorDepositReceiptId(String(data.priorDeposit.receiptId || ''));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen, customerMobile, customerName]);

  const filteredCustomers = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return customerOptions;
    return customerOptions.filter((c) => {
      const hay = `${c.name} ${c.stuvvyId} ${c.mobile} ${c.planName || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [customerOptions, pickerSearch]);

  const handleSelectCustomerOption = (opt: PaymentReceiptCustomerOption) => {
    const digits = (opt.mobile || '').replace(/\D/g, '').slice(-10);
    const initOptPlan = opt.planName || 'Monthly Plan';
    const optMeals =
      Array.isArray(opt.requestedMeals) && opt.requestedMeals.length > 0
        ? opt.requestedMeals
        : ['Breakfast', 'Lunch', 'Dinner'];
    const totalAmt = Number(String(opt.paymentAmount || '0').replace(/[^0-9.]/g, '') || 0);
    const split = splitReceiptPlanAndBoxDeposit({
      planName: initOptPlan,
      requestedMeals: optMeals,
      totalPaid: totalAmt,
      hasInsulatedLunchBox: opt.hasInsulatedLunchBox,
      lunchBoxDeposit: opt.lunchBoxDeposit,
    });

    setSelectedCustomerKey(opt.key);
    setCustomerName(opt.name);
    setCustomerMobile(digits);
    setCustomerStuvvyId(opt.stuvvyId || `STV-2026-${digits.slice(-4) || '0000'}`);
    setReceiptId(generateDistinctReceiptId());
    setCustomerEmail(opt.email || '');
    setCustomerAddress(opt.address || '');
    setPlanName(initOptPlan);
    setSelectedPlanKey(matchReceiptPlanKey(initOptPlan, String(split.planAmount)));
    setMeals(optMeals);
    setStartDate(opt.startDate ? formatStandardDate(opt.startDate) : '');
    setEndDate(opt.endDate ? formatStandardDate(opt.endDate) : '');
    setPlanAmount(String(split.planAmount));
    setLunchBoxDeposit(String(split.lunchBoxDeposit));
    setPaymentReference(opt.paymentReference || '');
    setSubscriptionStatus(normalizeReceiptSubscriptionStatus(opt.subscriptionStatus));
    setRefundedAmount(String(Math.max(0, Math.round(Number(opt.refundedAmount || 0)))));
    setTransferredFromName(opt.transferredFromName || '');
    setTransferredFromMobile((opt.transferredFromMobile || '').replace(/\D/g, '').slice(-10));
    setTransferredAt(opt.transferredAt ? formatStandardDate(opt.transferredAt) : '');
    setShowTransferFields(Boolean(opt.transferredFromName));
    setPastReceipts([]);
    setPastSubscriptions(Array.isArray(opt.pastSubscriptions) ? opt.pastSubscriptions : []);
    setIncludePastHistory(true);
    setPickerSearch(`${opt.name} (${opt.stuvvyId})`);
    setDropdownOpen(false);
    setResultState(null);
    setAllowDuplicateReissue(false);
    setSignedSecurity(null);
  };

  const sentStatusLookup = useMemo(
    () =>
      findMatchingSentReceiptForCustomer({
        mobile: customerMobile,
        customerName,
        planName,
        startDate,
        totalPaid: Number(planAmount || 0) + Number(lunchBoxDeposit || 0) - Number(referralDiscount || 0),
        issuedReceipts: issuedLedgerList,
      }),
    [customerMobile, customerName, planName, startDate, planAmount, lunchBoxDeposit, referralDiscount, issuedLedgerList]
  );

  const existingSentReceipt = sentStatusLookup.matchedReceipt;
  const isDuplicateBlocked = Boolean(existingSentReceipt && !allowDuplicateReissue && !resultState);

  const handleLoadExistingSentReceipt = async () => {
    if (!existingSentReceipt) return;
    setReceiptId(existingSentReceipt.receiptId);
    if (existingSentReceipt.stuvvyPassId) setCustomerStuvvyId(existingSentReceipt.stuvvyPassId);
    if (existingSentReceipt.planName) setPlanName(existingSentReceipt.planName);
    if (typeof existingSentReceipt.planAmount === 'number') {
      setPlanAmount(String(existingSentReceipt.planAmount));
    } else if (existingSentReceipt.totalPaid > 0) {
      setPlanAmount(String(existingSentReceipt.totalPaid));
    }
    setLunchBoxDeposit(String(existingSentReceipt.lunchBoxDeposit || 0));
    setReferralDiscount(String(existingSentReceipt.referralDiscount || 0));
    if (existingSentReceipt.paymentMode) setPaymentMode(existingSentReceipt.paymentMode);
    if (existingSentReceipt.paymentReference) setPaymentReference(existingSentReceipt.paymentReference);
    if (existingSentReceipt.subscriptionStatus) {
      setSubscriptionStatus(normalizeReceiptSubscriptionStatus(existingSentReceipt.subscriptionStatus));
    }
    setRefundedAmount(String(existingSentReceipt.refundedAmount || 0));
    setTransferredFromName(existingSentReceipt.transferredFromName || '');
    setTransferredFromMobile((existingSentReceipt.transferredFromMobile || '').replace(/\D/g, '').slice(-10));
    setTransferredAt(existingSentReceipt.transferredAt || '');
    if (existingSentReceipt.notes) setNotes(existingSentReceipt.notes);
    setAllowDuplicateReissue(false);
    if (existingSentReceipt.verificationUrl) {
      let qrUri: string | undefined;
      try {
        qrUri = await QRCode.toDataURL(existingSentReceipt.verificationUrl, {
          width: 160,
          margin: 1,
          color: { dark: '#0B261A', light: '#FFFFFF' },
        });
      } catch {}
      setSignedSecurity({
        securityCode: existingSentReceipt.securityCode || 'VERIFIED',
        verificationUrl: existingSentReceipt.verificationUrl,
        qrDataUri: qrUri,
      });
    }
    onShowToast?.(`Loaded already-sent receipt ${existingSentReceipt.receiptId} for download/print.`);
  };

  const liveReceipt: StuvvyPaymentReceiptData = useMemo(() => {
    const filteredPastRecs = includePastHistory
      ? pastReceipts.filter((r) => r.receiptId.toUpperCase() !== (receiptId || '').trim().toUpperCase())
      : [];
    const base = buildPaymentReceiptData({
      customerName: customerName || 'Customer Name',
      customerMobile: customerMobile || '0000000000',
      customerStuvvyId: customerStuvvyId || undefined,
      receiptId: receiptId || undefined,
      customerEmail,
      customerAddress,
      planName,
      requestedMeals: meals,
      startDate,
      endDate,
      planAmount: Number(planAmount || 0),
      lunchBoxDeposit: Number(lunchBoxDeposit || 0),
      priorDepositAmount:
        Number(lunchBoxDeposit || 0) === 0 && Number(priorDepositAmount || 0) > 0
          ? Number(priorDepositAmount)
          : undefined,
      priorDepositPaidDate:
        Number(lunchBoxDeposit || 0) === 0 && priorDepositPaidDate.trim()
          ? priorDepositPaidDate.trim()
          : undefined,
      priorDepositReceiptId:
        Number(lunchBoxDeposit || 0) === 0 && priorDepositReceiptId.trim()
          ? priorDepositReceiptId.trim()
          : undefined,
      isDepositCarriedForward:
        Number(lunchBoxDeposit || 0) === 0 && Number(priorDepositAmount || 0) > 0,
      referralDiscount: Number(referralDiscount || 0),
      paymentMode,
      paymentReference,
      subscriptionStatus,
      refundedAmount: Number(refundedAmount || 0),
      transferredFromName,
      transferredFromMobile,
      transferredAt,
      notes,
      pastSubscriptions: includePastHistory ? pastSubscriptions : [],
      pastReceipts: filteredPastRecs,
    });
    if (signedSecurity) {
      return {
        ...base,
        securityCode: signedSecurity.securityCode,
        verificationUrl: signedSecurity.verificationUrl,
      };
    }
    return base;
  }, [
      customerName,
      customerMobile,
      customerStuvvyId,
      receiptId,
      customerEmail,
      customerAddress,
      planName,
      meals,
      startDate,
      endDate,
      planAmount,
      lunchBoxDeposit,
      referralDiscount,
      paymentMode,
      paymentReference,
      subscriptionStatus,
      refundedAmount,
      transferredFromName,
      transferredFromMobile,
      transferredAt,
      notes,
      includePastHistory,
      pastSubscriptions,
      pastReceipts,
      signedSecurity,
      priorDepositAmount,
      priorDepositPaidDate,
      priorDepositReceiptId,
    ]
  );

  const liveEmailPayload = useMemo(
    () =>
      buildPaymentReceiptEmailPayload(
        liveReceipt,
        'https://stuvvy.in/stuvvy-full-logo.png',
        signedSecurity?.qrDataUri || previewQrDataUri || undefined
      ),
    [liveReceipt, signedSecurity?.qrDataUri, previewQrDataUri]
  );

  // Generate clean preview QR immediately for Live Preview & PNG scanning
  useEffect(() => {
    if (!isOpen) return;
    if (signedSecurity?.qrDataUri) {
      setPreviewQrDataUri(signedSecurity.qrDataUri);
      return;
    }
    const targetUrl = `https://stuvvy.in/verify-receipt?rid=${encodeURIComponent(liveReceipt.receiptId)}`;
    let cancelled = false;
    QRCode.toDataURL(targetUrl, {
      width: 140,
      margin: 1,
      color: { dark: '#144D2E', light: '#FFFFFF' },
    })
      .then((uri) => {
        if (!cancelled) setPreviewQrDataUri(uri);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen, liveReceipt.receiptId, signedSecurity?.qrDataUri]);
  const liveWhatsappUrl = useMemo(() => buildWhatsAppReceiptUrl(liveReceipt), [liveReceipt]);

  if (!isOpen) return null;

  const toggleMeal = (meal: string) => {
    setMeals((prev) => {
      const next = prev.includes(meal)
        ? prev.length > 1
          ? prev.filter((m) => m !== meal)
          : prev
        : [...prev, meal];

      // Auto-recompute Plan vs Box Deposit split for the current combined total when meal count changes
      const combinedPaid = Number(planAmount || 0) + Number(lunchBoxDeposit || 0);
      if (combinedPaid > 0) {
        const resplit = splitReceiptPlanAndBoxDeposit({
          planName,
          requestedMeals: next,
          totalPaid: combinedPaid,
        });
        if (
          resplit.planAmount !== Number(planAmount || 0) ||
          resplit.lunchBoxDeposit !== Number(lunchBoxDeposit || 0)
        ) {
          setPlanAmount(String(resplit.planAmount));
          setLunchBoxDeposit(String(resplit.lunchBoxDeposit));
          setSelectedPlanKey(matchReceiptPlanKey(planName, String(resplit.planAmount)));
        }
      }
      return next;
    });
  };

  const handleMobileChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 10);
    setCustomerMobile(digits);
    if (digits.length >= 4 && (!customerStuvvyId || /^STV-2026-\d{0,4}$/.test(customerStuvvyId))) {
      setCustomerStuvvyId(`STV-2026-${digits.slice(-4)}`);
    }
  };

  const runClientHardCheck = (): boolean => {
    const cleanMob = customerMobile.replace(/\D/g, '').slice(-10);
    const hc = validateReceiptHardChecks({
      customerName,
      customerMobile: cleanMob,
      customerStuvvyId,
      planAmount: Number(planAmount || 0),
      lunchBoxDeposit: Number(lunchBoxDeposit || 0),
      priorDepositAmount:
        Number(lunchBoxDeposit || 0) === 0 && Number(priorDepositAmount || 0) > 0
          ? Number(priorDepositAmount)
          : undefined,
      priorDepositPaidDate:
        Number(lunchBoxDeposit || 0) === 0 && priorDepositPaidDate.trim()
          ? priorDepositPaidDate.trim()
          : undefined,
      priorDepositReceiptId:
        Number(lunchBoxDeposit || 0) === 0 && priorDepositReceiptId.trim()
          ? priorDepositReceiptId.trim()
          : undefined,
      isDepositCarriedForward:
        Number(lunchBoxDeposit || 0) === 0 && Number(priorDepositAmount || 0) > 0,
      referralDiscount: Number(referralDiscount || 0),
      totalPaid: liveReceipt.totalPaid,
      paymentMode,
      paymentReference,
    });
    if (!hc.valid) {
      const msg = hc.errors[0] || 'Receipt failed verification hard checks.';
      setHardCheckError(msg);
      onShowToast?.(msg, true);
      return false;
    }
    setHardCheckError('');
    return true;
  };

  const handleIssueReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isDuplicateBlocked && existingSentReceipt) {
      const msg = `Receipt ${existingSentReceipt.receiptId} was already generated & sent on ${existingSentReceipt.receiptDateDisplay}. Load existing or tick re-issue to send a duplicate.`;
      setHardCheckError(msg);
      onShowToast?.(msg, true);
      return;
    }
    const cleanMob = customerMobile.replace(/\D/g, '').slice(-10);
    if (!runClientHardCheck()) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/payment-receipt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-pin': '8825',
        },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerMobile: cleanMob,
          customerStuvvyId: customerStuvvyId.trim() || liveReceipt.stuvvyPassId,
          receiptId: liveReceipt.receiptId,
          customerEmail: customerEmail.trim(),
          customerAddress: customerAddress.trim(),
          planName: planName.trim(),
          requestedMeals: meals,
          startDate: startDate.trim(),
          endDate: endDate.trim(),
          planAmount: Number(planAmount || 0),
          lunchBoxDeposit: Number(lunchBoxDeposit || 0),
          priorDepositAmount:
            Number(lunchBoxDeposit || 0) === 0 && Number(priorDepositAmount || 0) > 0
              ? Number(priorDepositAmount)
              : undefined,
          priorDepositPaidDate:
            Number(lunchBoxDeposit || 0) === 0 && priorDepositPaidDate.trim()
              ? priorDepositPaidDate.trim()
              : undefined,
          priorDepositReceiptId:
            Number(lunchBoxDeposit || 0) === 0 && priorDepositReceiptId.trim()
              ? priorDepositReceiptId.trim()
              : undefined,
          referralDiscount: Number(referralDiscount || 0),
          totalPaid: liveReceipt.totalPaid,
          paymentMode,
          paymentReference: paymentReference.trim(),
          subscriptionStatus,
          refundedAmount: Math.max(0, Math.round(Number(refundedAmount || 0))),
          transferredFromName: transferredFromName.trim() || undefined,
          transferredFromMobile: transferredFromMobile.replace(/\D/g, '').slice(-10) || undefined,
          transferredAt: transferredAt.trim() || undefined,
          notes: notes.trim(),
          includePastHistory,
          pastSubscriptions: includePastHistory ? liveReceipt.pastSubscriptions : [],
          sendEmail: true,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setHardCheckError('');
        setAllowDuplicateReissue(false);
        const newlyIssuedSummary: IssuedReceiptSummary = {
          receiptId: json.receipt?.receiptId || liveReceipt.receiptId,
          stuvvyPassId: json.receipt?.stuvvyPassId || liveReceipt.stuvvyPassId,
          customerName: json.receipt?.customerName || customerName.trim(),
          customerMobile: cleanMob,
          customerEmail: json.receipt?.customerEmail || customerEmail.trim(),
          customerAddress: json.receipt?.customerAddress || customerAddress.trim(),
          planName: json.receipt?.planName || planName.trim(),
          mealsDisplay: json.receipt?.mealsDisplay || meals.join(', '),
          validityDisplay: json.receipt?.validityDisplay || liveReceipt.validityDisplay,
          planAmount: json.receipt?.planAmount ?? Number(planAmount || 0),
          lunchBoxDeposit: json.receipt?.lunchBoxDeposit ?? Number(lunchBoxDeposit || 0),
          referralDiscount: json.receipt?.referralDiscount ?? Number(referralDiscount || 0),
          totalPaid: json.receipt?.totalPaid ?? liveReceipt.totalPaid,
          paymentMode: json.receipt?.paymentMode || paymentMode,
          paymentReference: json.receipt?.paymentReference || paymentReference.trim(),
          receiptDateDisplay: json.receipt?.receiptDateDisplay || liveReceipt.receiptDateDisplay,
          subscriptionStatus: json.receipt?.subscriptionStatus || subscriptionStatus,
          refundedAmount: json.receipt?.refundedAmount ?? Math.max(0, Math.round(Number(refundedAmount || 0))),
          transferredFromName: json.receipt?.transferredFromName || transferredFromName.trim() || undefined,
          transferredFromMobile: json.receipt?.transferredFromMobile || transferredFromMobile.replace(/\D/g, '').slice(-10) || undefined,
          transferredAt: json.receipt?.transferredAt || transferredAt.trim() || undefined,
          statusLabel: json.receipt?.statusLabel || liveReceipt.statusLabel,
          notes: json.receipt?.notes || notes.trim(),
          securityCode: json.securityCode,
          verificationUrl: json.verificationUrl,
          issuedAt: new Date().toISOString(),
        };
        setIssuedLedgerList((prev) => [
          newlyIssuedSummary,
          ...prev.filter((r) => r.receiptId.toUpperCase() !== newlyIssuedSummary.receiptId.toUpperCase()),
        ]);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('stuvvy-receipt-issued'));
        }
        if (json.securityCode && json.verificationUrl) {
          setSignedSecurity({
            securityCode: json.securityCode,
            verificationUrl: json.verificationUrl,
            qrDataUri: json.qrDataUri,
          });
        }
        setResultState({
          emailStatus: json.emailStatus,
          emailProvider: json.emailProvider,
          mailtoUrl: json.mailtoUrl || liveEmailPayload.mailtoUrl,
          whatsappUrl: json.whatsappUrl || liveWhatsappUrl,
          message: json.message,
        });
        onShowToast?.(json.message);
      } else {
        const errMsg = json.error || 'Could not issue payment receipt';
        setHardCheckError(errMsg);
        onShowToast?.(errMsg, true);
      }
    } catch (err: any) {
      const errMsg = err?.message || 'Network error issuing payment receipt';
      setHardCheckError(errMsg);
      onShowToast?.(errMsg, true);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrintPdf = async () => {
    if (!runClientHardCheck()) return;
    const logoSrc = await resolveLogoDataUri('/stuvvy-full-logo.png');
    const qrSrc = signedSecurity?.qrDataUri || previewQrDataUri || undefined;
    const printableHtml = buildPaymentReceiptEmailPayload(liveReceipt, logoSrc, qrSrc).html;
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      iframe.remove();
      return;
    }
    doc.open();
    doc.write(printableHtml);
    doc.close();
    try {
      const f = (iframe.contentWindow.document as any).fonts;
      if (f?.ready) {
        await Promise.race([f.ready, new Promise((r) => setTimeout(r, 1500))]);
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
    setTimeout(() => {
      try {
        iframe.remove();
      } catch {}
    }, 2000);
  };

  const handleDownloadWatermarkedPng = async () => {
    if (!runClientHardCheck()) return;
    await exportReceiptAsWatermarkedPng({
      receipt: liveReceipt,
      qrDataUri: signedSecurity?.qrDataUri || previewQrDataUri || undefined,
    });
    onShowToast?.('Downloaded watermarked non-editable PNG receipt!');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center pt-[max(12px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))] px-2.5 sm:p-5 overflow-y-auto">
      <div className="bg-[#FBF7EE] border border-[#E4D9C5] rounded-3xl w-full max-w-6xl max-h-[calc(100dvh-24px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex flex-col shadow-2xl overflow-hidden text-left my-auto">
        {/* Header */}
        <div className="bg-white border-b border-[#E4D9C5] px-5 py-3.5 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] flex items-center justify-center shrink-0">
              <Receipt className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-black font-heading text-[#0B261A]">
                Issue &amp; Send Payment Receipt
              </h2>
              <p className="text-[11px] text-[#525B55]">
                Search a registered customer by Name / Stuvvy ID / Mobile or enter details manually to send their official receipt.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white hover:bg-red-50 text-zinc-500 hover:text-red-700 border border-[#E4D9C5] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-3.5 sm:p-5 overflow-y-auto flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: Form Details */}
          <form onSubmit={handleIssueReceipt} className="lg:col-span-5 space-y-3 text-xs bg-white p-4 sm:p-5 rounded-2xl border border-[#E4D9C5]">
            {/* Searchable Registered Customer Dropdown */}
            {customerOptions.length > 0 && (
              <div className="relative space-y-1 pb-2 border-b border-[#EFE7D8]">
                <label className="text-[10px] font-black uppercase tracking-wider text-[#144D2E] flex items-center justify-between">
                  <span className="inline-flex items-center gap-1">
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Select Registered Customer ({customerOptions.length})</span>
                  </span>
                  {selectedCustomerKey && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCustomerKey('');
                        setPickerSearch('');
                        setDropdownOpen(false);
                      }}
                      className="text-[10px] text-[#8C5B12] hover:underline font-bold cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </label>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={pickerSearch}
                    onFocus={() => setDropdownOpen(true)}
                    onChange={(e) => {
                      setPickerSearch(e.target.value);
                      setDropdownOpen(true);
                    }}
                    placeholder="Type Customer Name, Stuvvy ID (STV-2026-...), or Mobile..."
                    className="w-full pl-8 pr-8 py-2 bg-[#FAF8F2] border border-[#D8C79D] rounded-xl text-xs font-bold text-[#0B261A] outline-none focus:border-[#227347]"
                  />
                  <button
                    type="button"
                    onClick={() => setDropdownOpen((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-zinc-500 cursor-pointer"
                    aria-label="Toggle customer list"
                  >
                    <ChevronDown className={`w-4 h-4 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
                  </button>
                </div>

                {dropdownOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setDropdownOpen(false)}
                    />
                    <div className="relative z-20 mt-1 w-full bg-white border border-[#D8C79D] rounded-xl shadow-lg max-h-52 overflow-y-auto divide-y divide-[#F3EDE0]">
                      {filteredCustomers.length === 0 ? (
                        <div className="p-3 text-center text-[11px] text-zinc-500">
                          No matching customer found. Enter details below manually.
                        </div>
                      ) : (
                        filteredCustomers.slice(0, 40).map((opt) => {
                          const optTotal = Number(String(opt.paymentAmount || '0').replace(/[^0-9.]/g, '') || 0);
                          const optSent = findMatchingSentReceiptForCustomer({
                            mobile: opt.mobile,
                            customerName: opt.name,
                            planName: opt.planName,
                            startDate: opt.startDate,
                            totalPaid: optTotal,
                            issuedReceipts: issuedLedgerList,
                          }).matchedReceipt;
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => handleSelectCustomerOption(opt)}
                              className={`w-full px-3 py-2 text-left hover:bg-[#EAF7EE] transition-colors flex items-center justify-between gap-2.5 cursor-pointer ${
                                selectedCustomerKey === opt.key ? 'bg-[#DCF2E3]' : ''
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="font-bold text-[#0B261A] truncate">{opt.name}</span>
                                  {normalizeReceiptSubscriptionStatus(opt.subscriptionStatus) === 'cancelled' && (
                                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-red-100 text-red-700 border border-red-200 shrink-0">
                                      CANCELLED
                                    </span>
                                  )}
                                  {normalizeReceiptSubscriptionStatus(opt.subscriptionStatus) === 'closed' && (
                                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 shrink-0">
                                      CLOSED
                                    </span>
                                  )}
                                  {opt.transferredFromName && (
                                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 shrink-0">
                                      Transferred
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-[#5A6D61] font-mono truncate mt-0.5">
                                  +91 {opt.mobile} • {opt.planName || 'Subscriber'}
                                  {Number(opt.refundedAmount || 0) > 0
                                    ? ` • Refund: ₹${Number(opt.refundedAmount || 0).toLocaleString('en-IN')}`
                                    : ''}
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {optSent && (
                                  <span
                                    title={`Receipt ${optSent.receiptId} sent on ${optSent.receiptDateDisplay}`}
                                    className="text-[9.5px] font-black px-2 py-0.5 rounded-full bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0]"
                                  >
                                    ✓ Sent
                                  </span>
                                )}
                                <span className="text-[10px] font-mono font-black px-2 py-0.5 rounded bg-[#FAF8F2] border border-[#D8C79D] text-[#144D2E]">
                                  {opt.stuvvyId}
                                </span>
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#5A6D61] mb-1">
                  Customer Name *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Yamuna J N"
                  className="w-full px-3 py-2 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#5A6D61] mb-1">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={customerMobile}
                  onChange={(e) => handleMobileChange(e.target.value)}
                  placeholder="10-digit mobile"
                  className="w-full px-3 py-2 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl font-mono font-bold"
                />
              </div>
            </div>

            {/* Distinct Customer Stuvvy ID vs Receipt ID */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#144D2E] mb-1 truncate">
                  Customer Stuvvy ID
                </label>
                <input
                  type="text"
                  value={customerStuvvyId}
                  onChange={(e) => setCustomerStuvvyId(e.target.value.toUpperCase())}
                  placeholder="STV-2026-1680"
                  className="w-full px-3 py-2 bg-[#EBF7EF] border border-[#96D4AE] rounded-xl font-mono font-black text-[#144D2E]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#8C5B12] mb-1 truncate">
                  Receipt No
                </label>
                <input
                  type="text"
                  value={receiptId}
                  onChange={(e) => setReceiptId(e.target.value.toUpperCase())}
                  placeholder="RCPT-20261227-4821"
                  className="w-full px-3 py-2 bg-[#FAF8F2] border border-[#D8C79D] rounded-xl font-mono font-black text-[#0B261A]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-[#5A6D61] mb-1">
                Customer Email (for Email Receipt)
              </label>
              <input
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="customer@gmail.com"
                className="w-full px-3 py-2 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl font-semibold"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#5A6D61] mb-1">
                  Subscription Plan
                </label>
                <select
                  value={selectedPlanKey}
                  onChange={(e) => {
                    const key = e.target.value;
                    setSelectedPlanKey(key);
                    const found = RECEIPT_PLAN_OPTIONS.find((p) => p.key === key);
                    if (found && found.key !== 'custom') {
                      setPlanName(found.planName);
                      setPlanAmount(found.amount);
                      setMeals([...found.meals]);
                    }
                  }}
                  className="w-full px-3 py-2 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl font-bold text-[#0B261A]"
                >
                  {RECEIPT_PLAN_OPTIONS.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label}
                    </option>
                  ))}
                </select>
                {selectedPlanKey === 'custom' && (
                  <input
                    type="text"
                    value={planName}
                    onChange={(e) => setPlanName(e.target.value)}
                    placeholder="Enter custom plan name"
                    className="mt-1.5 w-full px-3 py-1.5 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl font-bold text-xs"
                  />
                )}
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#5A6D61] mb-1">
                  Meals Included
                </label>
                <div className="flex items-center gap-1.5 pt-0.5">
                  {['Breakfast', 'Lunch', 'Dinner'].map((m) => {
                    const active = meals.includes(m);
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => toggleMeal(m)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          active
                            ? 'bg-[#DCF2E3] border-[#82CAA0] text-[#144D2E]'
                            : 'bg-[#FAF8F2] border-[#E4D9C5] text-zinc-600'
                        }`}
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#5A6D61] mb-1">
                  Start Date
                </label>
                <input
                  type="text"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  placeholder="27 Dec 2026"
                  className="w-full px-3 py-2 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl font-semibold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#5A6D61] mb-1">
                  End Date
                </label>
                <input
                  type="text"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  placeholder="25 Jan 2027"
                  className="w-full px-3 py-2 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl font-semibold"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#5A6D61] mb-1">
                  Plan Amount (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={planAmount}
                  onChange={(e) => setPlanAmount(e.target.value)}
                  className="w-full px-2.5 py-2 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl font-black"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#5A6D61] mb-1">
                  Box Deposit (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={lunchBoxDeposit}
                  onChange={(e) => setLunchBoxDeposit(e.target.value)}
                  className="w-full px-2.5 py-2 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#5A6D61] mb-1">
                  Discount (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={referralDiscount}
                  onChange={(e) => setReferralDiscount(e.target.value)}
                  className="w-full px-2.5 py-2 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl font-bold"
                />
              </div>
            </div>

            {(() => {
              const boxVal = Number(lunchBoxDeposit || 0);
              const amtVal = Number(planAmount || 0);
              if (boxVal > 0 || amtVal <= 0) return null;
              const autoSplit = splitReceiptPlanAndBoxDeposit({
                planName,
                requestedMeals: meals,
                totalPaid: amtVal,
              });
              if (autoSplit.lunchBoxDeposit <= 0) return null;
              return (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-2 text-[10.5px]">
                  <span className="text-amber-900 font-bold">
                    Extra {formatInr(autoSplit.lunchBoxDeposit)} above {meals.length}-Meal {formatInr(autoSplit.planAmount)} base detected
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPlanAmount(String(autoSplit.planAmount));
                      setLunchBoxDeposit(String(autoSplit.lunchBoxDeposit));
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-amber-950 font-black shrink-0 cursor-pointer hover:bg-amber-100"
                  >
                    Split Box Deposit
                  </button>
                </div>
              );
            })()}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#5A6D61] mb-1">
                  Payment Mode
                </label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl font-bold"
                >
                  {['GPay', 'PhonePe', 'UPI', 'Bank Transfer', 'Split Payments', 'Cash'].map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#5A6D61] mb-1">
                  UTR / Reference No (Optional)
                </label>
                <input
                  type="text"
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  placeholder="Optional (or multi-payment refs)"
                  className="w-full px-3 py-2 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl font-mono font-bold"
                />
              </div>
            </div>

            <div className={`grid gap-2.5 ${subscriptionStatus !== 'active' || Number(refundedAmount || 0) > 0 ? 'grid-cols-2' : 'grid-cols-1'}`}>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#5A6D61] mb-1">
                  Subscription Status
                </label>
                <select
                  value={subscriptionStatus}
                  onChange={(e) =>
                    setSubscriptionStatus(normalizeReceiptSubscriptionStatus(e.target.value))
                  }
                  className="w-full px-3 py-2 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl font-bold text-[#0B261A]"
                >
                  <option value="active">Active (Paid &amp; Verified)</option>
                  <option value="cancelled">Cancelled Subscription</option>
                  <option value="closed">Closed Subscription</option>
                </select>
              </div>
              {(subscriptionStatus !== 'active' || Number(refundedAmount || 0) > 0) && (
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#5A6D61] mb-1">
                    Refunded Amount (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={refundedAmount}
                    onChange={(e) => setRefundedAmount(e.target.value)}
                    placeholder="0 if no refund"
                    className="w-full px-3 py-2 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl font-bold"
                  />
                </div>
              )}
            </div>

            {showTransferFields || transferredFromName ? (
              <div className="p-2.5 rounded-xl bg-[#F4F8FD] border border-[#D8E5F5] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase text-[#1D4ED8]">
                    Transferred From Details
                  </span>
                  {!transferredFromName && (
                    <button
                      type="button"
                      onClick={() => setShowTransferFields(false)}
                      className="text-[10px] font-bold text-[#5A6D61] hover:underline cursor-pointer"
                    >
                      Hide
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[#5A6D61] mb-1">
                      Previous Holder
                    </label>
                    <input
                      type="text"
                      value={transferredFromName}
                      onChange={(e) => setTransferredFromName(e.target.value)}
                      placeholder="Holder name"
                      className="w-full px-2.5 py-1.5 bg-white border border-[#D8E5F5] rounded-lg font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[#5A6D61] mb-1">
                      Previous Mobile
                    </label>
                    <input
                      type="tel"
                      value={transferredFromMobile}
                      onChange={(e) => setTransferredFromMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder="10-digit mobile"
                      className="w-full px-2.5 py-1.5 bg-white border border-[#D8E5F5] rounded-lg font-mono font-bold"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowTransferFields(true)}
                className="text-[10.5px] font-bold text-[#1D4ED8] hover:underline cursor-pointer inline-flex items-center gap-1"
              >
                + Add Transferred From Details (if transferred plan)
              </button>
            )}

            <div>
              <label className="block text-[10px] font-bold uppercase text-[#5A6D61] mb-1">
                Receipt Note (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Received via GPay QR"
                className="w-full px-3 py-2 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl font-semibold"
              />
            </div>

            {(pastSubscriptions.length > 0 || (liveReceipt.pastReceipts && liveReceipt.pastReceipts.length > 0)) && (
              <div className="p-2.5 rounded-xl bg-[#FAF8F2] border border-[#D8C79D] space-y-1.5">
                <label className="flex items-center justify-between gap-2 text-[10px] font-black uppercase text-[#6E470A] cursor-pointer">
                  <span>Include Past Subscriptions &amp; Prior Receipt IDs</span>
                  <input
                    type="checkbox"
                    checked={includePastHistory}
                    onChange={(e) => setIncludePastHistory(e.target.checked)}
                    className="rounded border-[#82CAA0] text-[#144D2E]"
                  />
                </label>
                {includePastHistory && (
                  <div className="text-[10px] text-[#456352] space-y-0.5 font-mono">
                    {pastSubscriptions.length > 0 && (
                      <div>
                        Past Plans: {pastSubscriptions.map((p) => p.planName).join(', ')}
                      </div>
                    )}
                    {liveReceipt.pastReceipts && liveReceipt.pastReceipts.length > 0 && (
                      <div>
                        Prior Receipt IDs: {liveReceipt.pastReceipts.map((r) => r.receiptId).join(', ')}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {existingSentReceipt && !resultState && (
              <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#82CAA0] text-[#0B261A] space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-[#144D2E] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-[11px] font-black text-[#144D2E]">
                        Receipt Already Sent: {existingSentReceipt.receiptId}
                      </div>
                      <div className="text-[10px] text-[#2B4E3A] font-semibold">
                        Issued {existingSentReceipt.receiptDateDisplay} • {formatInr(existingSentReceipt.totalPaid)} ({existingSentReceipt.paymentMode})
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleLoadExistingSentReceipt}
                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-[10px] font-black shrink-0 cursor-pointer"
                  >
                    Load Sent Copy
                  </button>
                </div>
                <label className="flex items-center gap-2 text-[10.5px] font-bold text-[#6E470A] cursor-pointer pt-1 border-t border-[#C6E4D0]">
                  <input
                    type="checkbox"
                    checked={allowDuplicateReissue}
                    onChange={(e) => setAllowDuplicateReissue(e.target.checked)}
                    className="rounded border-[#82CAA0] text-[#144D2E]"
                  />
                  <span>Generate &amp; send a new copy anyway (re-issue)</span>
                </label>
              </div>
            )}

            {hardCheckError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-[11px] font-bold text-red-700 flex items-start gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{hardCheckError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || isDuplicateBlocked}
              className={`w-full py-2.5 rounded-xl border font-black inline-flex items-center justify-center gap-1.5 transition-colors ${
                isDuplicateBlocked
                  ? 'bg-zinc-100 border-zinc-300 text-zinc-500 cursor-not-allowed'
                  : 'bg-[#DCF2E3] hover:bg-[#CBEAD5] border-[#82CAA0] text-[#144D2E] cursor-pointer disabled:opacity-50'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {submitting
                  ? 'Issuing Receipt...'
                  : isDuplicateBlocked && existingSentReceipt
                    ? `Receipt Already Sent (${existingSentReceipt.receiptId})`
                    : allowDuplicateReissue
                      ? 'Re-Issue New Receipt & Send'
                      : customerEmail.trim()
                        ? 'Issue Receipt & Send Email'
                        : 'Issue Receipt & Notify App'}
              </span>
            </button>

            {resultState && (
              <div
                className={`p-3 rounded-xl border text-[11px] space-y-2 ${
                  resultState.emailStatus === 'sent'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : 'bg-amber-50 border-amber-200 text-amber-950'
                }`}
              >
                <div className="font-bold flex items-start gap-1.5">
                  {resultState.emailStatus === 'sent' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  )}
                  <span>{resultState.message}</span>
                </div>
                {resultState.emailStatus !== 'sent' && (
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={resultState.mailtoUrl}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-950 font-bold inline-flex items-center gap-1 hover:bg-amber-100"
                    >
                      <Mail className="w-3 h-3" />
                      <span>Open Email App</span>
                    </a>
                    <a
                      href={resultState.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 rounded-lg bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] font-bold inline-flex items-center gap-1 hover:bg-[#CBEAD5]"
                    >
                      <MessageSquare className="w-3 h-3" />
                      <span>Send on WhatsApp</span>
                    </a>
                  </div>
                )}
              </div>
            )}
          </form>

          {/* RIGHT: Live Official Receipt Preview (Watermarked + Anti-Tamper) */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-3">
            <div className="bg-white border border-[#D8CCB6] rounded-2xl overflow-hidden shadow-xs relative select-none">
              {/* Diagonal Repeating Security Watermark Overlay */}
              <div
                aria-hidden="true"
                className="pointer-events-none select-none absolute inset-0 z-10 overflow-hidden opacity-[0.07] grid grid-cols-2 gap-6 pt-28"
              >
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="text-[11px] font-mono font-black tracking-widest text-[#144D2E] -rotate-24 whitespace-nowrap text-center"
                  >
                    STUVVY.IN • VERIFIED • {liveReceipt.receiptId}
                  </div>
                ))}
              </div>
              <div className="h-1 bg-gradient-to-r from-[#D49B35] via-[#E6BE68] to-[#D49B35] relative z-20" />
              <div className="bg-gradient-to-r from-[#EAF6EE] via-[#FAF6EC] to-[#FEF6DF] text-[#144D2E] px-5 py-4 border-b border-[#D8C79D] relative z-20">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-xl bg-white p-1 shrink-0 border border-[#D49B35]/70 flex items-center justify-center">
                      <img
                        src="/stuvvy-full-logo.png"
                        alt="Stuvvy Logo"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="font-heading text-lg font-bold tracking-tight text-[#144D2E] leading-tight">{liveReceipt.companyName}</div>
                      <div className="text-[11px] font-bold text-[#8C5B12]">Sit back and relax, let Stuvvy serve you.</div>
                      <div className="text-[10px] text-[#3F5C4B] mt-0.5 font-semibold">
                        {liveReceipt.companyLocation} • FSSAI Reg. No: {liveReceipt.fssaiNumber}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase shrink-0 border ${
                      liveReceipt.subscriptionStatus === 'cancelled'
                        ? 'bg-[#FEE2E2] border-[#FCA5A5] text-[#991B1B]'
                        : liveReceipt.subscriptionStatus === 'closed'
                          ? 'bg-[#F2E9D5] border-[#D4B475] text-[#6E470A]'
                          : 'bg-[#DCF2E3] border-[#82CAA0] text-[#144D2E]'
                    }`}
                  >
                    {liveReceipt.statusLabel}
                  </span>
                </div>
              </div>

              <div className="p-4 sm:p-5 space-y-3 text-xs relative z-20">
                {/* Metadata Ribbon */}
                <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#D8C79D] bg-[#FAF6EC] border border-[#D8C79D] rounded-xl overflow-hidden">
                  <div className="px-3 py-2 min-w-0">
                    <div className="text-[9px] font-black uppercase text-[#6E470A]">Receipt No</div>
                    <div className="font-mono font-black text-[#144D2E] text-[11px] whitespace-nowrap">{liveReceipt.receiptId}</div>
                  </div>
                  <div className="px-3 py-2 min-w-0">
                    <div className="text-[9px] font-black uppercase text-[#6E470A]">Stuvvy Pass ID</div>
                    <div className="font-mono font-black text-[#144D2E] text-[11px] whitespace-nowrap">{liveReceipt.stuvvyPassId}</div>
                  </div>
                  <div className="px-3 py-2 sm:text-right min-w-0">
                    <div className="text-[9px] font-black uppercase text-[#6E470A]">Issue Date</div>
                    <div className="font-bold text-[#1A3B2A] text-[11px] whitespace-nowrap">{liveReceipt.receiptDateDisplay}</div>
                  </div>
                </div>

                {/* Two-Column Billed To vs Issued By */}
                <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#E4D9C5] bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl overflow-hidden">
                  <div className="p-3 space-y-0.5 min-w-0">
                    <div className="text-[9px] font-black uppercase text-[#6E470A] tracking-wider">Billed To / Subscriber</div>
                    <div className="font-heading font-bold text-[#0B261A] text-sm">{liveReceipt.customerName}</div>
                    <div className="font-mono font-bold text-[#2B3E33] text-[11px]">+91 {liveReceipt.customerMobile}</div>
                    {liveReceipt.customerEmail && (
                      <div className="text-[10px] text-[#456352] [overflow-wrap:anywhere]">{liveReceipt.customerEmail}</div>
                    )}
                    {liveReceipt.customerAddress && (
                      <div className="text-[10px] text-[#5A6D61] leading-snug">{liveReceipt.customerAddress}</div>
                    )}
                  </div>
                  <div className="p-3 space-y-0.5">
                    <div className="text-[9px] font-black uppercase text-[#144D2E] tracking-wider">Issued By / Merchant</div>
                    <div className="font-bold text-[#0B261A] text-[11px]">{liveReceipt.companyName} ({liveReceipt.companySubTitle})</div>
                    <div className="text-[10px] text-[#456352]">{liveReceipt.companyLocation}</div>
                    <div className="text-[10px] text-[#456352]">FSSAI: <strong>{liveReceipt.fssaiNumber}</strong></div>
                    <div className="text-[10px] text-[#456352]">Desk: {liveReceipt.supportPhone}</div>
                  </div>
                </div>

                {/* Active Coverage */}
                <div className="bg-white border border-[#E4D9C5] rounded-xl p-2.5 space-y-1.5">
                  <div className="text-[9px] font-black uppercase text-[#144D2E] tracking-wider">Current Subscription Coverage</div>
                  <div className="flex items-center justify-between gap-3 border-b border-[#F2ECE0] pb-1">
                    <span className="text-[#5A6D61] shrink-0">Plan &amp; Meals</span>
                    <strong className="text-right text-[#0B261A]">
                      {liveReceipt.planName} ({liveReceipt.mealsDisplay})
                    </strong>
                  </div>
                  <div className={`flex items-center justify-between gap-3 ${liveReceipt.transferredFromName ? 'border-b border-[#F2ECE0] pb-1' : ''}`}>
                    <span className="text-[#5A6D61] shrink-0">Validity Window</span>
                    <span className="font-semibold text-right">{liveReceipt.validityDisplay}</span>
                  </div>
                  {liveReceipt.transferredFromName && (
                    <div className="flex items-center justify-between gap-3 bg-[#F4F8FD] -mx-2.5 -mb-2.5 px-2.5 py-1.5 rounded-b-xl border-t border-[#D8E5F5]">
                      <span className="text-[#1D4ED8] font-bold shrink-0">Transferred From</span>
                      <span className="font-extrabold text-[#1E3A8A] text-right">
                        {liveReceipt.transferredFromName}
                        {liveReceipt.transferredFromMobile ? ` (+91 ${liveReceipt.transferredFromMobile})` : ''}
                        {liveReceipt.transferredAt ? ` • ${liveReceipt.transferredAt}` : ''}
                      </span>
                    </div>
                  )}
                </div>

                {/* Itemized Particulars Table */}
                <div className="border border-[#B8DEC5] rounded-xl overflow-hidden">
                  <div className="bg-[#E4F2E9] text-[#144D2E] border-b border-[#B8DEC5] grid grid-cols-[2.25rem_1fr_auto] items-center text-[10px] font-black uppercase tracking-wider">
                    <span className="py-1.5 text-center border-r border-[#CBE6D5]">#</span>
                    <span className="px-3 py-1.5">Particulars / Description</span>
                    <span className="px-3 py-1.5 text-right">Amount (INR)</span>
                  </div>
                  <div className="grid grid-cols-[2.25rem_1fr_auto] items-center border-b border-[#F0EAE0] bg-white">
                    <span className="py-2 text-center text-[#5A6D61] font-bold border-r border-[#F0EAE0]">01</span>
                    <span className="px-3 py-2 font-medium text-[#0B261A]">{liveReceipt.planName} Subscription</span>
                    <strong className="px-3 py-2 text-right tabular-nums text-[#0B261A]">{formatInr(liveReceipt.planAmount)}</strong>
                  </div>
                  {liveReceipt.lunchBoxDeposit > 0 && (
                    <div className="grid grid-cols-[2.25rem_1fr_auto] items-center border-b border-[#F0EAE0] bg-white">
                      <span className="py-2 text-center text-[#5A6D61] font-bold border-r border-[#F0EAE0]">02</span>
                      <span className="px-3 py-2 font-medium text-[#0B261A]">Insulated Lunch Box Deposit (Refundable)</span>
                      <strong className="px-3 py-2 text-right tabular-nums text-[#0B261A]">{formatInr(liveReceipt.lunchBoxDeposit)}</strong>
                    </div>
                  )}
                  {liveReceipt.lunchBoxDeposit === 0 && Number(liveReceipt.priorDepositAmount || 0) > 0 && (
                    <div className="grid grid-cols-[2.25rem_1fr_auto] items-center border-b border-[#F0EAE0] bg-[#FFFBF0]">
                      <span className="py-2 text-center text-[#8C5B12] font-bold border-r border-[#F0EAE0]">02</span>
                      <div className="px-3 py-2">
                        <div className="font-bold text-[#6E470A]">
                          Box Deposit Carried Forward ({formatInr(Number(liveReceipt.priorDepositAmount))} Refundable)
                        </div>
                        <div className="text-[10px] text-[#5A4625]">
                          Paid {liveReceipt.priorDepositPaidDate || 'Earlier Cycle'}
                          {liveReceipt.priorDepositReceiptId ? ` • Ref: ${liveReceipt.priorDepositReceiptId}` : ''} • Refund eligible on cancellation
                        </div>
                      </div>
                      <div className="px-3 py-2 text-right tabular-nums">
                        <strong className="text-[#144D2E] block">₹0</strong>
                        <span className="text-[9.5px] font-bold text-[#8C5B12]">(Held: {formatInr(Number(liveReceipt.priorDepositAmount))})</span>
                      </div>
                    </div>
                  )}
                  {liveReceipt.referralDiscount > 0 && (
                    <div className="grid grid-cols-[2.25rem_1fr_auto] items-center border-b border-[#F0EAE0] bg-white text-[#144D2E]">
                      <span className="py-2 text-center font-bold border-r border-[#F0EAE0]">-</span>
                      <span className="px-3 py-2 font-medium">Refer &amp; Eat Credit Discount</span>
                      <strong className="px-3 py-2 text-right tabular-nums">- {formatInr(liveReceipt.referralDiscount)}</strong>
                    </div>
                  )}
                  <div className="px-3 py-2.5 bg-[#DCF2E3] flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-black text-[#144D2E]">Total Amount Paid</div>
                      <div className="text-[10px] text-[#2B4E3A] font-mono break-all">
                        {liveReceipt.paymentMode} • UTR / Ref: {liveReceipt.paymentReference}
                      </div>
                    </div>
                    <div className="font-heading text-xl font-bold text-[#0B261A] tabular-nums shrink-0">{formatInr(liveReceipt.totalPaid)}</div>
                  </div>
                  {(liveReceipt.subscriptionStatus !== 'active' || liveReceipt.refundedAmount > 0) && (
                    <div
                      className={`px-3 py-2.5 flex items-center justify-between gap-3 border-t ${
                        liveReceipt.subscriptionStatus === 'cancelled'
                          ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                          : 'bg-[#FAF6EC] border-[#D8C79D] text-[#6E470A]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-black text-[11px] uppercase">
                          Subscription Status:{' '}
                          {liveReceipt.subscriptionStatus === 'cancelled'
                            ? 'CANCELLED'
                            : liveReceipt.subscriptionStatus === 'closed'
                              ? 'CLOSED'
                              : 'SETTLED'}
                        </div>
                        <div className="text-[10px] font-semibold">
                          {liveReceipt.refundedAmount > 0
                            ? `Refunded Amount: ${formatInr(liveReceipt.refundedAmount)} • Net Settled: ${formatInr(
                                Math.max(0, liveReceipt.totalPaid - liveReceipt.refundedAmount)
                              )}`
                            : liveReceipt.subscriptionStatus === 'cancelled'
                              ? 'Subscription cancelled • Refunded Amount: ₹0 (No Refund)'
                              : 'Subscription cycle closed • Refunded Amount: ₹0'}
                        </div>
                      </div>
                      <div className="text-xs font-black tabular-nums shrink-0">
                        {liveReceipt.refundedAmount > 0
                          ? `Refunded: ${formatInr(liveReceipt.refundedAmount)}`
                          : 'Refund: ₹0'}
                      </div>
                    </div>
                  )}
                </div>

                {/* Past Subscriptions & Prior Payment Receipt IDs */}
                {((liveReceipt.pastSubscriptions && liveReceipt.pastSubscriptions.length > 0) ||
                  (liveReceipt.pastReceipts && liveReceipt.pastReceipts.length > 0)) && (
                  <div className="bg-[#FAF8F2] border border-[#D8CCB6] rounded-xl overflow-hidden">
                    <div className="bg-[#F2E9D5] px-3 py-1.5 text-[9.5px] font-black uppercase tracking-wider text-[#6E470A] border-b border-[#D8CCB6]">
                      Subscriber Continuity &bull; Past Subscriptions &amp; Prior Receipt IDs
                    </div>
                    <div className="p-2.5 space-y-1.5 text-[10.5px]">
                      {(liveReceipt.pastSubscriptions || []).map((ps, idx) => (
                        <div key={idx} className="flex items-center justify-between gap-2 border-b border-[#EDE5D5] last:border-b-0 pb-1 last:pb-0">
                          <div className="min-w-0">
                            <span className="font-bold text-[#0B261A]">{ps.planName}</span>{' '}
                            <span className="text-[#5A6D61]">({ps.validityDisplay || 'Prior Cycle'})</span>
                            {ps.pastReceiptId && (
                              <span className="ml-1.5 font-mono text-[10px] font-bold text-[#144D2E]">
                                [{ps.pastReceiptId}]
                              </span>
                            )}
                          </div>
                          <span className="font-bold text-[#144D2E] shrink-0">
                            {ps.amountPaid ? formatInr(ps.amountPaid) : ps.status || 'Paid'}
                          </span>
                        </div>
                      ))}
                      {(liveReceipt.pastReceipts || []).length > 0 && (
                        <div className="pt-1 border-t border-[#E4D9C5] space-y-0.5">
                          <div className="text-[9px] font-black uppercase text-[#144D2E]">Prior Receipt IDs on File</div>
                          {(liveReceipt.pastReceipts || []).map((pr) => (
                            <div key={pr.receiptId} className="font-mono text-[10px] text-[#2B3E33] flex items-center justify-between gap-2">
                              <span className="truncate">
                                <strong>{pr.receiptId}</strong> ({pr.receiptDateDisplay}) &bull; {pr.planName}
                              </span>
                              <span className="font-bold shrink-0">{formatInr(pr.totalPaid)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Minimal Authorised Signatory & Scannable QR ONLY */}
                <div className="bg-[#FAF6EC] border border-[#D8C79D] rounded-xl p-3 flex items-center justify-between gap-3 relative z-20">
                  <div className="space-y-0.5 text-[11px] min-w-0 flex-1">
                    <div className="font-heading font-bold text-xs text-[#144D2E]">
                      Authorised Signatory &bull; Stuvvy.in
                    </div>
                    <div className="text-[10px] text-[#3F5C4B]">
                      {liveReceipt.companySubTitle} &bull; {liveReceipt.companyLocation}
                    </div>
                    <div className="text-[10px] text-[#5A6D61]">
                      Desk: {liveReceipt.supportPhone} &bull; {liveReceipt.supportEmail}
                    </div>
                  </div>
                  {(signedSecurity?.qrDataUri || previewQrDataUri) && (
                    <div className="text-center shrink-0">
                      <img
                        src={signedSecurity?.qrDataUri || previewQrDataUri}
                        alt="Scan QR"
                        className="w-14 h-14 rounded-lg border border-[#D4C7AE] bg-white p-0.5"
                      />
                      <div className="text-[9px] font-bold text-[#6E470A] mt-0.5">Scan QR</div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Share / Download Buttons */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <a
                href={liveWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2.5 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] font-black inline-flex items-center justify-center gap-1.5"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
              <a
                href={liveEmailPayload.mailtoUrl}
                className="px-3 py-2.5 rounded-xl bg-white hover:bg-[#FAF8F2] border border-[#D8C79D] text-[#0B261A] font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Mail App</span>
              </a>
              <button
                type="button"
                onClick={handlePrintPdf}
                className="px-3 py-2.5 rounded-xl bg-white hover:bg-[#FAF8F2] border border-[#E4D9C5] text-[#0B261A] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>PDF / Print</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadWatermarkedPng}
                className="px-3 py-2.5 rounded-xl bg-[#F7EEDB] hover:bg-[#EFE0BE] border border-[#D8C79D] text-[#6E470A] font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                title="Download non-editable watermarked PNG image"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>PNG Image</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
