'use client';

import React, { useMemo, useState } from 'react';
import {
  Search,
  Download,
  MoreVertical,
  PauseCircle,
  PlayCircle,
  Truck,
  Eye,
  Ban,
  TrainFront,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  FileText,
  X,
  Trash2,
  ArrowLeftRight,
  RotateCcw,
  Pencil,
} from 'lucide-react';
import {
  compareSubscribersNewestFirst,
  formatDisplayDate,
  formatTitleCase,
  getPlanDurationDays,
  getPlanPauseLimit,
  parseDateFlexible,
  PlanTransitionType,
} from '@/utils/subscriptionUtils';
import type { CustomerPauseState } from '@/lib/pauseStorage';
import type { SubscriptionCancellationRecord } from '@/lib/cancellationStorage';
import {
  computeCyclePauseExtension,
  derivePaymentStateFromRaw,
  isSubscriptionTransitionClosedStatus,
} from '@/utils/operationalEligibility';
import { TrainRouteTimeline } from './TrainRouteTimeline';

export interface AdminSubscriberTableProps {
  records: any[];
  rawSubmissions?: any[];
  loading: boolean;
  customerPauseStates: Record<string, CustomerPauseState>;
  getCustomerAssignmentInfo: (name: string, mobile: string) => { executiveName: string } | null;
  onAssignExec: (item: any) => void;
  onOpenDetails: (item: any) => void;
  onOpenPauseModal: (item: any) => void;
  onQuickUnpause: (mobile: string, dates: string[]) => Promise<void> | void;
  onOpenCancelModal: (item: any) => void;
  onRetainSubscription?: (item: any) => Promise<void> | void;
  onOpenTransferModal?: (item: any) => void;
  onEditSubscriber?: (item: any) => void;
  onDeleteSubscriber?: (item: any) => Promise<void> | void;
}

export const AdminSubscriberTable: React.FC<AdminSubscriberTableProps> = ({
  records,
  rawSubmissions = [],
  loading,
  customerPauseStates,
  getCustomerAssignmentInfo,
  onAssignExec,
  onOpenDetails,
  onOpenPauseModal,
  onQuickUnpause,
  onOpenCancelModal,
  onRetainSubscription,
  onOpenTransferModal,
  onEditSubscriber,
  onDeleteSubscriber,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [planFilter, setPlanFilter] = useState<'all' | 'daily' | 'weekly' | 'monthly'>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'paid' | 'pending'>('all');
  const [execFilter, setExecFilter] = useState<'all' | 'assigned' | 'unassigned'>('all');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'active' | 'upcoming' | 'closed' | 'pending_payment' | 'paused' | 'expired' | 'cancelled' | 'over_limit'
  >('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const [expandedJourneyKey, setExpandedJourneyKey] = useState<string | null>(null);
  const [openKebabKey, setOpenKebabKey] = useState<string | null>(null);
  const [confirmCancelItem, setConfirmCancelItem] = useState<any | null>(null);
  const [confirmRetainItem, setConfirmRetainItem] = useState<any | null>(null);
  const [retainingSubscriber, setRetainingSubscriber] = useState(false);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<any | null>(null);
  const [deletingSubscriber, setDeletingSubscriber] = useState(false);

  const enrichedRows = useMemo(() => {
    return records.map((item) => {
      const cleanMob = (item.mobile || '').replace(/\D/g, '').slice(-10);
      const pState = customerPauseStates[cleanMob] || null;
      const planName = item.currentPlan?.name || 'Monthly Plan';
      const limit = getPlanPauseLimit(planName);
      const pausedDates = Array.from(
        new Set(pState?.activePausedDates || Object.keys(pState?.pausedMealsByDate || {}))
      ).filter(Boolean);
      const pauseDaysUsed = pausedDates.length;
      const fullPausedDays =
        typeof pState?.fullPausedDays === 'number'
          ? pState.fullPausedDays
          : pState?.totalPausedDays || pauseDaysUsed;
      const needsLimitReview = limit > 0 ? pauseDaysUsed > limit : pauseDaysUsed > 0;

      const startObj = parseDateFlexible(item.currentPlan?.startDate);
      const durDays = getPlanDurationDays(planName);
      const extInfo = computeCyclePauseExtension({
        startDateObj: startObj,
        durationDays: durDays,
        pauseState: pState,
        requestedMeals: item.currentPlan?.requestedMeals,
      });
      const origEndObj = extInfo.nominalEndObj;
      const extEndObj = extInfo.effectiveEndObj;
      const effectiveFullPausedDays = extInfo.extensionDays;

      const nowMid = new Date();
      nowMid.setHours(0, 0, 0, 0);
      const isCancelled = Boolean(item.isCancelled);
      const rawPlanStatus = String(item.currentPlan?.status || '').toLowerCase();
      const isExpired = !isCancelled && extEndObj.getTime() < nowMid.getTime();
      const isTransitionClosed = isSubscriptionTransitionClosedStatus(rawPlanStatus);
      const hasExtendedDaysActive = effectiveFullPausedDays > 0 && !isExpired && !isTransitionClosed;
      const isClosedPlan =
        !isCancelled && ((rawPlanStatus === 'closed' && !hasExtendedDaysActive) || isExpired);
      const isUpcomingPlan = !isCancelled && !isClosedPlan && rawPlanStatus === 'upcoming';
      const payState = derivePaymentStateFromRaw(
        item.currentPlan?.paymentStatus,
        item.currentPlan?.paymentAmount,
        item.currentPlan?.status
      );
      const isPaid = payState === 'payment_verified';
      const isPendingPayment = !isCancelled && !isPaid;
      const assigned = getCustomerAssignmentInfo(item.name, item.mobile);

      return {
        raw: item,
        cleanMob,
        pState,
        planName,
        limit,
        pausedDates,
        pauseDaysUsed,
        fullPausedDays: effectiveFullPausedDays,
        needsLimitReview,
        startDisplay: formatDisplayDate(startObj),
        origEndDisplay: formatDisplayDate(origEndObj),
        endDisplay: extInfo.effectiveEndDisplay,
        isCancelled,
        isExpired,
        isClosedPlan,
        isUpcomingPlan,
        isPaid,
        isPendingPayment,
        transitionType: (item.transitionType || (item.isUpgraded ? 'Upgrade' : 'New')) as PlanTransitionType,
        assignedExec: assigned?.executiveName || null,
        rowKey: item.customerKey || `${cleanMob}-${item.name}`,
      };
    }).sort((a, b) =>
      compareSubscribersNewestFirst(
        {
          startDate: a.raw.currentPlan?.startDate,
          purchaseDate: a.raw.currentPlan?.purchaseDate,
          sortOrder: a.raw.sortOrder,
        },
        {
          startDate: b.raw.currentPlan?.startDate,
          purchaseDate: b.raw.currentPlan?.purchaseDate,
          sortOrder: b.raw.sortOrder,
        }
      )
    );
  }, [records, customerPauseStates, getCustomerAssignmentInfo]);

  const paymentSummary = useMemo(() => {
    const parseNum = (v?: any) => {
      const n = Number(String(v || '').replace(/[^\d.]/g, ''));
      return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
    };
    const currentPaidRows = enrichedRows.filter((r) => r.isPaid);
    const currentPaidTotal = currentPaidRows.reduce(
      (sum, r) => sum + parseNum(r.raw.currentPlan?.paymentAmount),
      0
    );
    const pendingRows = enrichedRows.filter((r) => r.isPendingPayment);
    const allSubsPaidList = (rawSubmissions || []).filter((s) => {
      const st = derivePaymentStateFromRaw(s.paymentStatus, s.paymentAmount, s.orderStatus);
      return st === 'payment_verified' && parseNum(s.paymentAmount) > 0 && !String(s.orderStatus || '').toLowerCase().includes('closed (transferred)');
    });
    const allSubsPaidTotal = allSubsPaidList.reduce(
      (sum, s) => sum + parseNum(s.paymentAmount),
      0
    );
    return {
      currentPaidCount: currentPaidRows.length,
      currentPaidTotal,
      pendingCount: pendingRows.length,
      allSubsPaidCount: allSubsPaidList.length,
      allSubsPaidTotal,
    };
  }, [enrichedRows, rawSubmissions]);

  const overLimitRows = useMemo(
    () => enrichedRows.filter((r) => r.needsLimitReview),
    [enrichedRows]
  );

  const filteredRows = useMemo(() => {
    return enrichedRows.filter((row) => {
      if (planFilter !== 'all') {
        const lowerPlan = row.planName.toLowerCase();
        if (planFilter === 'daily' && !lowerPlan.includes('day') && !lowerPlan.includes('daily')) return false;
        if (planFilter === 'weekly' && !lowerPlan.includes('week')) return false;
        if (planFilter === 'monthly' && !lowerPlan.includes('month') && !lowerPlan.includes('3+1')) return false;
      }
      if (paymentFilter === 'paid' && !row.isPaid) return false;
      if (paymentFilter === 'pending' && row.isPaid) return false;
      if (execFilter === 'assigned' && !row.assignedExec) return false;
      if (execFilter === 'unassigned' && row.assignedExec) return false;

      if (statusFilter === 'active' && (row.isCancelled || row.isClosedPlan || row.isPendingPayment || row.isUpcomingPlan)) return false;
      if (statusFilter === 'upcoming' && !row.isUpcomingPlan) return false;
      if (statusFilter === 'closed' && !row.isClosedPlan) return false;
      if (statusFilter === 'pending_payment' && !row.isPendingPayment) return false;
      if (statusFilter === 'paused' && row.pauseDaysUsed === 0) return false;
      if (statusFilter === 'expired' && !row.isClosedPlan) return false;
      if (statusFilter === 'cancelled' && !row.isCancelled) return false;
      if (statusFilter === 'over_limit' && !row.needsLimitReview) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const hitName = row.raw.name.toLowerCase().includes(q);
        const hitMob = row.cleanMob.includes(q);
        const hitPlan = row.planName.toLowerCase().includes(q);
        const hitLoc = (row.raw.locality || '').toLowerCase().includes(q);
        if (!hitName && !hitMob && !hitPlan && !hitLoc) return false;
      }
      return true;
    });
  }, [enrichedRows, planFilter, paymentFilter, execFilter, statusFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleExportCsv = () => {
    const header = [
      'Subscriber Name',
      'Mobile',
      'Executive',
      'Plan',
      'Payment Status',
      'Amount',
      'Start Date',
      'Extended End Date',
      'Pause Days Used',
      'Pause Limit',
      'Needs Review (>Limit)',
      'Status',
    ];
    const lines = [
      header.join(','),
      ...filteredRows.map((r) =>
        [
          `"${formatTitleCase(r.raw.name).replace(/"/g, '""')}"`,
          `"+91 ${r.cleanMob}"`,
          `"${r.assignedExec || 'Unassigned'}"`,
          `"${r.planName}"`,
          `"${r.isPaid ? 'PAID' : 'PENDING'}"`,
          `"${r.raw.currentPlan?.paymentAmount || ''}"`,
          `"${r.startDisplay}"`,
          `"${r.endDisplay}"`,
          String(r.pauseDaysUsed),
          String(r.limit),
          r.needsLimitReview ? 'YES' : 'NO',
          r.isCancelled ? 'CANCELLED' : r.isExpired ? 'EXPIRED' : 'ACTIVE',
        ].join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stuvvy_subscribers_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4 text-left">
      {/* Data Hygiene Flag Banner (>5 Pauses e.g. Priyanka S) */}
      {overLimitRows.length > 0 && (
        <div className="p-4 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#C62828]" />
            <div>
              <span className="font-extrabold text-[#1A1F1C]">
                Admin Review Flag ({overLimitRows.length} subscriber{overLimitRows.length > 1 ? 's' : ''} above 5-day pause limit):
              </span>{' '}
              <span>
                {overLimitRows
                  .map((r) => `${formatTitleCase(r.raw.name)} (${r.pauseDaysUsed}/${r.limit})`)
                  .join(', ')}{' '}
                (existing pauses preserved and flagged without silent modification).
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setStatusFilter(statusFilter === 'over_limit' ? 'all' : 'over_limit');
              setPage(1);
            }}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] font-bold text-xs shrink-0 cursor-pointer"
          >
            {statusFilter === 'over_limit' ? 'Show All Records' : 'Review Flagged'}
          </button>
        </div>
      )}

      {/* Search & Multi-Filter Toolbar */}
      <div className="bg-white border border-[#E4D9C5] rounded-2xl p-4 sm:p-5 space-y-3 shadow-2xs">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#525B55] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search subscriber name, +91 number, locality, or plan..."
              className="w-full min-h-[42px] pl-10 pr-8 rounded-xl border border-[#E4D9C5] bg-[#FBF7EE] text-xs font-semibold outline-none focus:border-[#82CAA0] focus:bg-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#525B55] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by plan"
              value={planFilter}
              onChange={(e) => {
                setPlanFilter(e.target.value as any);
                setPage(1);
              }}
              className="min-h-[40px] px-3 rounded-xl border border-[#E4D9C5] bg-[#FBF7EE] text-xs font-bold text-[#1A1F1C]"
            >
              <option value="all">All Plans</option>
              <option value="monthly">Monthly / 3+1</option>
              <option value="weekly">Weekly</option>
              <option value="daily">Daily</option>
            </select>

            <select
              aria-label="Filter by payment"
              value={paymentFilter}
              onChange={(e) => {
                setPaymentFilter(e.target.value as any);
                setPage(1);
              }}
              className="min-h-[40px] px-3 rounded-xl border border-[#E4D9C5] bg-[#FBF7EE] text-xs font-bold text-[#1A1F1C]"
            >
              <option value="all">All Payments</option>
              <option value="paid">Paid</option>
              <option value="pending">Pending</option>
            </select>

            <select
              aria-label="Filter by executive"
              value={execFilter}
              onChange={(e) => {
                setExecFilter(e.target.value as any);
                setPage(1);
              }}
              className="min-h-[40px] px-3 rounded-xl border border-[#E4D9C5] bg-[#FBF7EE] text-xs font-bold text-[#1A1F1C]"
            >
              <option value="all">All Executives</option>
              <option value="assigned">Assigned Exec</option>
              <option value="unassigned">Unassigned</option>
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as any);
                setPage(1);
              }}
              className="min-h-[40px] px-3 rounded-xl border border-[#E4D9C5] bg-[#FBF7EE] text-xs font-bold text-[#1A1F1C]"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active (Running)</option>
              <option value="upcoming">Upcoming (Future Start)</option>
              <option value="closed">Closed / Completed</option>
              <option value="pending_payment">Pending Payment</option>
              <option value="paused">Has Pauses</option>
              <option value="over_limit">Flagged (&gt;5 Pauses)</option>
              <option value="cancelled">Cancelled</option>
            </select>

            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#525B55] pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <span>
              Showing <strong>{pageRows.length}</strong> of <strong>{filteredRows.length}</strong> subscribers
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[#ECFDF5] border border-[#BBF7D0] text-[#0F4F2B] font-extrabold text-[11px]">
              Current Paid ({paymentSummary.currentPaidCount}): ₹{paymentSummary.currentPaidTotal.toLocaleString('en-IN')}
            </span>
            {paymentSummary.allSubsPaidTotal > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#FBF7EE] border border-[#E4D9C5] text-[#0B261A] font-extrabold text-[11px]">
                All Payments ({paymentSummary.allSubsPaidCount}): ₹{paymentSummary.allSubsPaidTotal.toLocaleString('en-IN')}
              </span>
            )}
            {paymentSummary.pendingCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('pending_payment');
                  setPage(1);
                }}
                className="px-2.5 py-0.5 rounded-full bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] font-extrabold text-[11px] cursor-pointer hover:bg-amber-100"
              >
                Pending Payment: {paymentSummary.pendingCount}
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span>Rows:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="px-2 py-1 rounded-lg border border-[#E4D9C5] bg-[#FBF7EE] text-xs font-bold"
            >
              <option value={10}>10</option>
              <option value={15}>15</option>
              <option value={30}>30</option>
              <option value={100}>All</option>
            </select>
          </div>
        </div>
      </div>

      {/* Fixed Column Grid Table */}
      <div className="bg-white border border-[#E4D9C5] rounded-2xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3 animate-pulse">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-[#FBF7EE]" />
            ))}
          </div>
        ) : pageRows.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <FileText className="w-8 h-8 text-[#9CA3AF] mx-auto" />
            <div className="text-sm font-extrabold text-[#0B261A]">No Matching Subscribers</div>
            <p className="text-xs text-[#525B55]">Try clearing search or filter dropdowns.</p>
          </div>
        ) : (
          <>
          {/* MOBILE CARD VIEW (FITS 100% WIDTH ON ANDROID & IOS) */}
          <div className="md:hidden divide-y divide-[#F2E9D5]">
            {pageRows.map((row) => {
              const isExpanded = expandedJourneyKey === row.rowKey;
              const cancelRec: SubscriptionCancellationRecord | null = row.raw.cancellationRecord || null;
              return (
                <div
                  key={`mob-${row.rowKey}`}
                  className={`p-3.5 space-y-2.5 text-left ${
                    row.isCancelled
                      ? 'bg-[#FEF2F2]/60 border-l-4 border-l-red-500'
                      : row.isClosedPlan
                      ? 'bg-slate-100/90 border-l-4 border-l-slate-500'
                      : row.isUpcomingPlan
                      ? 'bg-sky-50/50 border-l-4 border-l-sky-500'
                      : row.needsLimitReview
                      ? 'bg-[#FFFBEB]/60 border-l-4 border-l-amber-500'
                      : 'bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => onOpenDetails(row.raw)}
                          className="font-extrabold text-sm text-[#0B261A] hover:underline text-left cursor-pointer"
                        >
                          {formatTitleCase(row.raw.name)}
                        </button>
                        {row.isCancelled && (
                          <span className="px-2 py-0.5 rounded-full bg-[#C62828] text-white text-[9px] font-extrabold uppercase">
                            Cancelled
                          </span>
                        )}
                        {row.isClosedPlan && (
                          <span className="px-2 py-0.5 rounded-full bg-slate-700 text-white text-[9px] font-extrabold uppercase">
                            Closed Plan
                          </span>
                        )}
                        {row.isUpcomingPlan && (
                          <span className="px-2 py-0.5 rounded-full bg-sky-600 text-white text-[9px] font-extrabold uppercase">
                            Starts {row.startDisplay}
                          </span>
                        )}
                        {row.needsLimitReview && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#C62828] text-[9px] font-extrabold">
                            {row.pauseDaysUsed}/{row.limit} Flag
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-[#525B55] flex-wrap">
                        <span className="font-mono">+91 {row.cleanMob}</span>
                        {!row.isCancelled && (
                          <button
                            type="button"
                            onClick={() => onAssignExec(row.raw)}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                              row.assignedExec
                                ? 'bg-[#ECFDF5] text-[#0F4F2B] border border-[#BBF7D0]'
                                : 'bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]'
                            }`}
                          >
                            <Truck className="w-2.5 h-2.5 shrink-0" />
                            <span>{row.assignedExec || 'Unassigned'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border shrink-0 whitespace-nowrap ${
                        row.isPaid
                          ? 'bg-[#ECFDF5] border-[#BBF7D0] text-[#0F4F2B]'
                          : 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]'
                      }`}
                    >
                      {row.isPaid ? 'PAID' : (row.raw.currentPlan?.paymentStatus || 'PENDING')}
                      {row.raw.currentPlan?.paymentAmount
                        ? ` ₹${String(row.raw.currentPlan.paymentAmount).replace(/[^\d]/g, '')}`
                        : ''}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#FBF7EE] border border-[#E4D9C5] text-[#0B261A] font-bold">
                      {row.planName}
                    </span>
                    {row.transitionType !== 'New' && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border ${
                          row.transitionType === 'Upgrade'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : row.transitionType === 'Renewal / Re-activation'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : row.transitionType === 'Downgraded'
                                ? 'bg-orange-50 text-orange-800 border-orange-200'
                                : 'bg-sky-50 text-sky-800 border-sky-200'
                        }`}
                      >
                        {row.transitionType === 'Upgrade'
                          ? 'Upgraded'
                          : row.transitionType === 'Renewal / Re-activation'
                            ? 'Renewed / Re-activated'
                            : row.transitionType}
                      </span>
                    )}
                    {row.raw.transferredFromName && (
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]">
                        Transferred from {formatTitleCase(row.raw.transferredFromName)}
                      </span>
                    )}
                    <span className="font-semibold text-[#1A1F1C]">
                      {row.startDisplay} → <strong>{row.endDisplay}</strong>
                    </span>
                    {row.fullPausedDays > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-[10px] font-bold">
                        +{row.fullPausedDays}d ext
                      </span>
                    )}
                  </div>

                  {row.isCancelled && (
                    <div className="text-[11px] font-semibold text-[#C62828]">
                      {cancelRec
                        ? `${cancelRec.daysCompleted}d done • Refund Rs. ${cancelRec.refundableAmount ?? 0}`
                        : 'Subscription Cancelled'}
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 flex-wrap pt-1">
                    {!row.isCancelled && (
                      <button
                        type="button"
                        onClick={() => onOpenPauseModal(row.raw)}
                        className="min-h-[36px] px-3 py-1 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <PauseCircle className="w-3.5 h-3.5" />
                        <span>{row.pauseDaysUsed > 0 ? `Pause (${row.pauseDaysUsed})` : 'Pause'}</span>
                      </button>
                    )}

                    {!row.isCancelled && (
                      <button
                        type="button"
                        onClick={() => setExpandedJourneyKey(isExpanded ? null : row.rowKey)}
                        className={`min-h-[36px] px-2.5 py-1 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                          isExpanded
                            ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-[#82CAA0]'
                            : 'bg-[#FBF7EE] text-[#0B261A] border-[#E4D9C5]'
                        }`}
                      >
                        <TrainFront className="w-3.5 h-3.5" />
                        <span>Journey {row.pauseDaysUsed}/{row.limit}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onOpenDetails(row.raw)}
                      className="min-h-[36px] px-2.5 py-1 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-[#0B261A] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Details</span>
                    </button>

                    {!row.isCancelled && onOpenTransferModal && (
                      <button
                        type="button"
                        onClick={() => onOpenTransferModal(row.raw)}
                        className="min-h-[36px] px-2.5 py-1 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        <span>Transfer</span>
                      </button>
                    )}

                    {!row.isCancelled ? (
                      <button
                        type="button"
                        onClick={() => setConfirmCancelItem(row.raw)}
                        className="min-h-[36px] px-2.5 py-1 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#C62828] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>Cancel</span>
                      </button>
                    ) : onRetainSubscription ? (
                      <button
                        type="button"
                        onClick={() => setConfirmRetainItem(row.raw)}
                        className="min-h-[36px] px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Retain Plan</span>
                      </button>
                    ) : null}

                    {onDeleteSubscriber && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteItem(row.raw)}
                        aria-label={`Delete ${row.raw.name}`}
                        className="min-h-[36px] px-2.5 py-1 rounded-xl bg-white border border-[#E4D9C5] text-red-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ml-auto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {isExpanded && (
                    <div className="pt-2">
                      <TrainRouteTimeline
                        compact
                        customerName={formatTitleCase(row.raw.name)}
                        planName={row.planName}
                        startDateInput={row.startDisplay}
                        originalEndDateInput={row.origEndDisplay}
                        currentEndDateInput={row.endDisplay}
                        pauseState={row.pState}
                        pastPlans={(row.raw.previousPlans || []).map((p: any) => ({
                          planName: p.name || 'Plan',
                          startDateDisplay: formatDisplayDate(parseDateFlexible(p.startDate)),
                          endDateDisplay: formatDisplayDate(parseDateFlexible(p.endDate || p.startDate)),
                        }))}
                        onUndoPauseDates={async (dates) => {
                          await onQuickUnpause(row.cleanMob, dates);
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="hidden md:block w-full overflow-x-auto pb-10">
            <table className="w-full border-collapse text-left table-auto min-w-[680px]">
              <thead className="sticky top-0 z-10 bg-[#FBF7EE] border-b border-[#E4D9C5] text-[10px] font-extrabold uppercase tracking-wider text-[#525B55]">
                <tr>
                  <th className="py-2.5 px-2.5">Subscriber</th>
                  <th className="py-2.5 px-2 whitespace-nowrap">Subscription</th>
                  <th className="py-2.5 px-2 whitespace-nowrap">Validity</th>
                  <th className="py-2.5 px-2 whitespace-nowrap">Journey</th>
                  <th className="py-2.5 px-2.5 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2E9D5] text-xs">
                {pageRows.map((row, rowIdx) => {
                  const isExpanded = expandedJourneyKey === row.rowKey;
                  const isMenuOpen = openKebabKey === row.rowKey;
                  const openMenuUpwards = pageRows.length >= 4 && rowIdx >= pageRows.length - 2;
                  const cancelRec: SubscriptionCancellationRecord | null = row.raw.cancellationRecord || null;

                  return (
                    <React.Fragment key={row.rowKey}>
                      <tr
                        className={`min-h-[56px] transition-colors ${
                          row.isCancelled
                            ? 'bg-[#FEF2F2]/60 border-l-4 border-l-red-500'
                            : row.isClosedPlan
                            ? 'bg-slate-100/85 hover:bg-slate-200/70 border-l-4 border-l-slate-500'
                            : row.isUpcomingPlan
                            ? 'bg-sky-50/45 hover:bg-sky-50/80 border-l-4 border-l-sky-500'
                            : row.needsLimitReview
                            ? 'bg-[#FFFBEB]/60 border-l-4 border-l-amber-500'
                            : 'hover:bg-[#FBF7EE]/60'
                        }`}
                      >
                        {/* 1. Subscriber */}
                        <td className="py-3.5 px-4 align-top">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <button
                                type="button"
                                onClick={() => onOpenDetails(row.raw)}
                                className="font-extrabold text-[#0B261A] hover:underline truncate max-w-[155px] cursor-pointer text-left"
                              >
                                {formatTitleCase(row.raw.name)}
                              </button>
                              {row.isCancelled && (
                                <span className="px-2 py-0.5 rounded-full bg-[#C62828] text-white text-[9px] font-extrabold uppercase">
                                  Cancelled
                                </span>
                              )}
                              {row.isClosedPlan && (
                                <span className="px-2 py-0.5 rounded-full bg-slate-700 text-white text-[9px] font-extrabold uppercase">
                                  Closed Plan
                                </span>
                              )}
                              {row.isUpcomingPlan && (
                                <span className="px-2 py-0.5 rounded-full bg-sky-600 text-white text-[9px] font-extrabold uppercase">
                                  Starts {row.startDisplay}
                                </span>
                              )}
                              {row.needsLimitReview && (
                                <span
                                  title={`Flagged for Admin Review: ${row.pauseDaysUsed}/${row.limit} pauses`}
                                  className="px-1.5 py-0.5 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#C62828] text-[9px] font-extrabold"
                                >
                                  {row.pauseDaysUsed}/{row.limit} Flag
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-[#525B55] flex-wrap">
                              <span className="font-mono">+91 {row.cleanMob}</span>
                              {!row.isCancelled && (
                                <button
                                  type="button"
                                  onClick={() => onAssignExec(row.raw)}
                                  title="Click to assign or change delivery executive"
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer hover:opacity-85 transition-opacity ${
                                    row.assignedExec
                                      ? 'bg-[#ECFDF5] text-[#0F4F2B] border border-[#BBF7D0]'
                                      : 'bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]'
                                  }`}
                                >
                                  <Truck className="w-2.5 h-2.5 shrink-0" />
                                  <span className="truncate max-w-[115px]">
                                    {row.assignedExec || 'Unassigned'}
                                  </span>
                                </button>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* 2. Plan & Payment */}
                        <td className="py-3.5 px-3 align-top tabular-nums">
                          <div className="flex flex-col items-start gap-1">
                            <span className="px-2.5 py-0.5 rounded-full bg-[#FBF7EE] border border-[#E4D9C5] text-[#0B261A] font-bold text-[11px] whitespace-nowrap">
                              {row.planName}
                            </span>
                            {row.transitionType !== 'New' && (
                              <span
                                className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border whitespace-nowrap ${
                                  row.transitionType === 'Upgrade'
                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                    : row.transitionType === 'Renewal / Re-activation'
                                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                      : row.transitionType === 'Downgraded'
                                        ? 'bg-orange-50 text-orange-800 border-orange-200'
                                        : 'bg-sky-50 text-sky-800 border-sky-200'
                                }`}
                              >
                                {row.transitionType === 'Upgrade'
                                  ? 'Upgraded'
                                  : row.transitionType === 'Renewal / Re-activation'
                                    ? 'Renewed / Re-activated'
                                    : row.transitionType}
                              </span>
                            )}
                            {row.raw.transferredFromName && (
                              <span
                                className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE] max-w-[165px] truncate"
                                title={`Transferred from ${row.raw.transferredFromName}`}
                              >
                                Transferred: {formatTitleCase(row.raw.transferredFromName)}
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border whitespace-nowrap ${
                                row.isPaid
                                  ? 'bg-[#ECFDF5] border-[#BBF7D0] text-[#0F4F2B]'
                                  : 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]'
                              }`}
                            >
                              {row.isPaid ? 'PAID' : (row.raw.currentPlan?.paymentStatus || 'PENDING')}
                              {row.raw.currentPlan?.paymentAmount
                                ? ` Rs. ${String(row.raw.currentPlan.paymentAmount).replace(/[^\d]/g, '')}`
                                : ''}
                            </span>
                            {Array.isArray(row.raw.previousPlans) && row.raw.previousPlans.length > 0 && (() => {
                              const nextPlan = row.raw.previousPlans.find((p: any) =>
                                String(p.status || '').startsWith('Scheduled Next')
                              );
                              const lastPlan = nextPlan || row.raw.previousPlans[row.raw.previousPlans.length - 1];
                              const amtTag = lastPlan?.paymentAmount
                                ? `₹${String(lastPlan.paymentAmount).replace(/[^\d]/g, '')}`
                                : '';
                              return (
                                <button
                                  type="button"
                                  onClick={() => onOpenDetails(row.raw)}
                                  className={`px-2 py-0.5 rounded-full text-[9px] font-bold border whitespace-nowrap cursor-pointer ${
                                    nextPlan
                                      ? 'bg-sky-50 hover:bg-sky-100 border-sky-300 text-sky-900'
                                      : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                                  }`}
                                  title="Click to view all scheduled, active & past plans with payments"
                                >
                                  {nextPlan
                                    ? `Next: ${nextPlan.name}${amtTag ? ` ${amtTag}` : ''} (${formatDisplayDate(parseDateFlexible(nextPlan.startDate))})`
                                    : `+${row.raw.previousPlans.length} Past/Closed${amtTag ? ` (${amtTag})` : ''}`}
                                </button>
                              );
                            })()}
                          </div>
                        </td>

                        {/* 3. Validity (Single Strict Format: "13 Nov 2026") */}
                        <td className="py-3.5 px-3 align-top tabular-nums">
                          <div className="space-y-0.5 text-[11px]">
                            <div className="font-semibold text-[#1A1F1C] whitespace-nowrap">
                              {row.startDisplay} → <strong>{row.endDisplay}</strong>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {row.fullPausedDays > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-[10px] font-bold">
                                  +{row.fullPausedDays}d ext
                                </span>
                              )}
                              {row.isClosedPlan ? (
                                <span className="px-2 py-0.5 rounded-full bg-slate-200 border border-slate-300 text-[10px] font-extrabold text-slate-800">
                                  Closed Plan
                                </span>
                              ) : row.isUpcomingPlan ? (
                                <span className="px-2 py-0.5 rounded-full bg-sky-100 border border-sky-200 text-[10px] font-extrabold text-sky-900">
                                  Upcoming
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </td>

                        {/* 4. Journey */}
                        <td className="py-3.5 px-3 align-top tabular-nums">
                          {row.isCancelled ? (
                            <div className="text-[11px] font-semibold text-[#C62828] truncate">
                              {cancelRec
                                ? `${cancelRec.daysCompleted}d done • Refund Rs. ${cancelRec.refundableAmount ?? 0}`
                                : 'Subscription Cancelled'}
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedJourneyKey(isExpanded ? null : row.rowKey)
                              }
                              className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                isExpanded
                                  ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-[#82CAA0]'
                                  : 'bg-[#FBF7EE] hover:bg-[#F2E9D5] text-[#0B261A] border-[#E4D9C5]'
                              }`}
                            >
                              <TrainFront className="w-3.5 h-3.5" />
                              <span>
                                Pauses {row.pauseDaysUsed}/{row.limit}
                                {row.fullPausedDays > 0 ? ` • +${row.fullPausedDays}d` : ''}
                              </span>
                            </button>
                          )}
                        </td>

                        {/* 5. Actions (1 Primary Button + Kebab Menu) */}
                        <td className="py-3.5 px-4 align-top text-right relative">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {!row.isCancelled ? (
                              <button
                                type="button"
                                onClick={() => onOpenPauseModal(row.raw)}
                                className="min-h-[34px] px-3 py-1 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <PauseCircle className="w-3.5 h-3.5" />
                                <span>{row.pauseDaysUsed > 0 ? 'Manage' : 'Pause'}</span>
                              </button>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                {onRetainSubscription && (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmRetainItem(row.raw)}
                                    className="min-h-[34px] px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    <span>Retain</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onOpenDetails(row.raw)}
                                  className="min-h-[34px] px-3 py-1 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-[#0B261A] text-[11px] font-bold cursor-pointer"
                                >
                                  Details
                                </button>
                              </div>
                            )}

                            <div className="relative">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenKebabKey(isMenuOpen ? null : row.rowKey)
                                }
                                aria-label={`Actions for ${row.raw.name}`}
                                className="min-h-[34px] w-8 rounded-xl bg-[#FBF7EE] hover:bg-[#F2E9D5] border border-[#E4D9C5] text-[#1A1F1C] inline-flex items-center justify-center cursor-pointer"
                              >
                                <MoreVertical className="w-4 h-4" />
                              </button>

                              {isMenuOpen && (
                                <div
                                  className={`absolute right-0 w-44 bg-white border border-[#E4D9C5] rounded-xl shadow-xl py-1.5 z-30 text-left text-xs font-semibold ${
                                    openMenuUpwards ? 'bottom-full mb-1.5' : 'mt-1.5'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenKebabKey(null);
                                      setExpandedJourneyKey(isExpanded ? null : row.rowKey);
                                    }}
                                    className="w-full px-3.5 py-2 hover:bg-[#FBF7EE] flex items-center gap-2 cursor-pointer"
                                  >
                                    <TrainFront className="w-3.5 h-3.5 text-[#0B261A]" />
                                    <span>{isExpanded ? 'Hide Journey' : 'View Journey'}</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenKebabKey(null);
                                      onOpenDetails(row.raw);
                                    }}
                                    className="w-full px-3.5 py-2 hover:bg-[#FBF7EE] flex items-center gap-2 cursor-pointer"
                                  >
                                    <Eye className="w-3.5 h-3.5 text-[#0B261A]" />
                                    <span>Subscriber Details</span>
                                  </button>

                                  {onEditSubscriber && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenKebabKey(null);
                                        onEditSubscriber(row.raw);
                                      }}
                                      className="w-full px-3.5 py-2 hover:bg-[#EFF7F1] text-[#144D2E] font-bold flex items-center gap-2 cursor-pointer"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                      <span>Edit / Change Plan</span>
                                    </button>
                                  )}

                                  {!row.isCancelled && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenKebabKey(null);
                                          onAssignExec(row.raw);
                                        }}
                                        className="w-full px-3.5 py-2 hover:bg-[#FBF7EE] flex items-center gap-2 cursor-pointer"
                                      >
                                        <Truck className="w-3.5 h-3.5 text-[#0F4F2B]" />
                                        <span>Assign Executive</span>
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenKebabKey(null);
                                          onOpenPauseModal(row.raw);
                                        }}
                                        className="w-full px-3.5 py-2 hover:bg-[#FBF7EE] flex items-center gap-2 cursor-pointer"
                                      >
                                        <PauseCircle className="w-3.5 h-3.5 text-[#C62828]" />
                                        <span>Pause Meals</span>
                                      </button>

                                      {row.pausedDates.length > 0 && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenKebabKey(null);
                                            onQuickUnpause(row.cleanMob, row.pausedDates);
                                          }}
                                          className="w-full px-3.5 py-2 hover:bg-[#ECFDF5] text-[#0F4F2B] flex items-center gap-2 cursor-pointer"
                                        >
                                          <PlayCircle className="w-3.5 h-3.5" />
                                          <span>Unpause All ({row.pausedDates.length})</span>
                                        </button>
                                      )}

                                      {onOpenTransferModal && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenKebabKey(null);
                                            onOpenTransferModal(row.raw);
                                          }}
                                          className="w-full px-3.5 py-2 hover:bg-[#EFF6FF] text-[#1D4ED8] font-bold flex items-center gap-2 cursor-pointer"
                                        >
                                          <ArrowLeftRight className="w-3.5 h-3.5" />
                                          <span>Transfer Subscription</span>
                                        </button>
                                      )}

                                      <div className="border-t border-[#F2E9D5] my-1" />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenKebabKey(null);
                                          setConfirmCancelItem(row.raw);
                                        }}
                                        className="w-full px-3.5 py-2 hover:bg-[#FEF2F2] text-[#C62828] font-bold flex items-center gap-2 cursor-pointer"
                                      >
                                        <Ban className="w-3.5 h-3.5" />
                                        <span>Cancel Subscription</span>
                                      </button>
                                    </>
                                  )}

                                  {row.isCancelled && onRetainSubscription && (
                                    <>
                                      <div className="border-t border-[#F2E9D5] my-1" />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenKebabKey(null);
                                          setConfirmRetainItem(row.raw);
                                        }}
                                        className="w-full px-3.5 py-2 hover:bg-[#ECFDF5] text-[#0F4F2B] font-bold flex items-center gap-2 cursor-pointer"
                                      >
                                        <RotateCcw className="w-3.5 h-3.5" />
                                        <span>Retain Subscription</span>
                                      </button>
                                    </>
                                  )}

                                  {onDeleteSubscriber && (
                                    <>
                                      <div className="border-t border-[#F2E9D5] my-1" />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenKebabKey(null);
                                          setConfirmDeleteItem(row.raw);
                                        }}
                                        className="w-full px-3.5 py-2 hover:bg-red-50 text-red-700 font-bold flex items-center gap-2 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>Delete Subscriber</span>
                                      </button>
                                    </>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>

                      {/* Expandable Train-Route Journey Row */}
                      {isExpanded && (
                        <tr className="bg-[#FBF7EE]/70">
                          <td colSpan={5} className="p-4">
                            <TrainRouteTimeline
                              compact
                              customerName={formatTitleCase(row.raw.name)}
                              planName={row.planName}
                              startDateInput={row.startDisplay}
                              originalEndDateInput={row.origEndDisplay}
                              currentEndDateInput={row.endDisplay}
                              pauseState={row.pState}
                              pastPlans={(row.raw.previousPlans || []).map((p: any) => ({
                                planName: p.name || 'Plan',
                                startDateDisplay: formatDisplayDate(parseDateFlexible(p.startDate)),
                                endDateDisplay: formatDisplayDate(parseDateFlexible(p.endDate || p.startDate)),
                              }))}
                              onUndoPauseDates={async (dates) => {
                                await onQuickUnpause(row.cleanMob, dates);
                              }}
                            />
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-[#E4D9C5] bg-[#FBF7EE] flex items-center justify-between text-xs font-bold text-[#1A1F1C]">
            <span>
              Page {safePage} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="min-h-[36px] px-3 rounded-xl bg-white border border-[#E4D9C5] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Prev</span>
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="min-h-[36px] px-3 rounded-xl bg-white border border-[#E4D9C5] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Explicit Confirm Dialog on Cancel */}
      {confirmCancelItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E4D9C5] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2.5 text-[#C62828]">
              <Ban className="w-5 h-5" />
              <h3 className="text-lg font-extrabold text-[#0B261A]">
                Cancel Subscription for {formatTitleCase(confirmCancelItem.name)}?
              </h3>
            </div>
            <p className="text-xs text-[#525B55] leading-relaxed">
              This will calculate refund eligibility according to Stuvvy’s 5-day delivery rule and stop future dispatches once you confirm inside the cancellation summary.
            </p>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmCancelItem(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-xs font-bold cursor-pointer"
              >
                Keep Active
              </button>
              {onOpenTransferModal && (
                <button
                  type="button"
                  onClick={() => {
                    const target = confirmCancelItem;
                    setConfirmCancelItem(null);
                    onOpenTransferModal(target);
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>Transfer Instead</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const target = confirmCancelItem;
                  setConfirmCancelItem(null);
                  onOpenCancelModal(target);
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#C62828] text-white text-xs font-bold cursor-pointer"
              >
                Proceed to Refund Review
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Subscriber Dialog (triggered via 3-dots kebab menu) */}
      {confirmDeleteItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-red-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2.5 text-red-700">
              <Trash2 className="w-5 h-5 shrink-0" />
              <h3 className="text-lg font-extrabold text-zinc-950">
                Delete {formatTitleCase(confirmDeleteItem.name)}?
              </h3>
            </div>
            <p className="text-xs text-zinc-600 leading-relaxed">
              This will permanently remove <span className="font-bold text-zinc-900">{formatTitleCase(confirmDeleteItem.name)}</span> (+91 {confirmDeleteItem.mobile}) from active subscriber lists, daily dispatches, and delivery queues without altering Google Sheet master history.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingSubscriber}
                onClick={() => setConfirmDeleteItem(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-xs font-bold cursor-pointer"
              >
                Keep Subscriber
              </button>
              <button
                type="button"
                disabled={deletingSubscriber}
                onClick={async () => {
                  if (!onDeleteSubscriber) return;
                  try {
                    setDeletingSubscriber(true);
                    await onDeleteSubscriber(confirmDeleteItem);
                    setConfirmDeleteItem(null);
                  } finally {
                    setDeletingSubscriber(false);
                  }
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {deletingSubscriber ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Retain / Undo Cancellation Dialog */}
      {confirmRetainItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-emerald-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl text-left">
            <div className="flex items-center gap-2.5 text-emerald-800">
              <RotateCcw className="w-5 h-5 shrink-0" />
              <h3 className="text-lg font-extrabold text-zinc-950">
                Retain Subscription for {formatTitleCase(confirmRetainItem.name)}?
              </h3>
            </div>
            <p className="text-xs text-zinc-600 leading-relaxed">
              This will undo the cancellation for <span className="font-bold text-zinc-900">{formatTitleCase(confirmRetainItem.name)}</span> (+91 {confirmRetainItem.mobile}), reactivate their <span className="font-bold">{confirmRetainItem.currentPlan?.name || 'Meal Plan'}</span>, and resume kitchen &amp; delivery dispatches immediately.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={retainingSubscriber}
                onClick={() => setConfirmRetainItem(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-xs font-bold cursor-pointer"
              >
                Keep Cancelled
              </button>
              <button
                type="button"
                disabled={retainingSubscriber}
                onClick={async () => {
                  if (!onRetainSubscription) return;
                  try {
                    setRetainingSubscriber(true);
                    await onRetainSubscription(confirmRetainItem);
                    setConfirmRetainItem(null);
                  } finally {
                    setRetainingSubscriber(false);
                  }
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {retainingSubscriber ? 'Retaining...' : 'Yes, Retain & Resume'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
