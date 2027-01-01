'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { PlanOption } from './PricingSection';
import { SubscriptionCalendar, CalendarDay } from './SubscriptionCalendar';
import { UserProfile, SubscriptionHistoryEntry } from '../types';
import type { DeliveryLogItem } from '../app/api/admin/delivery-logs/route';
import { StuvvyCard } from './StuvvyCard';
import { StuvvyStarRewards } from './StuvvyStarRewards';
import { MealPauseModal } from './MealPauseModal';
import { CancelSubscriptionModal } from './CancelSubscriptionModal';
import { TransferSubscriptionModal } from './TransferSubscriptionModal';
import { ReferAndEatSection } from './ReferAndEatSection';
import { TrainRouteTimeline } from './TrainRouteTimeline';
import { CustomerLiveTrackCard } from './CustomerLiveTrackCard';
import { CustomerSupportTicketWidget } from './CustomerSupportTicketWidget';
import { CustomerNotificationBell } from './CustomerNotificationBell';
import { CustomerNotificationCenterView } from './CustomerNotificationCenterView';
import { CustomerReviewsCarousel } from './CustomerReviewsCarousel';
import { StuvvyPaymentGatewayModal } from './StuvvyPaymentGatewayModal';
import { LivePaymentVerificationCard } from './LivePaymentVerificationCard';
import { mapHashToDashboardSubScreen } from '../utils/notificationLinks';
import {
  buildPaymentReceiptEmailPayload,
  type StuvvyPaymentReceiptData,
} from '../utils/paymentReceiptUtils';
import { exportReceiptAsWatermarkedPng } from '../utils/canvasWatermarkExport';
import type { CustomerPauseState, MealPauseEvent } from '../lib/pauseStorage';
import type { SubscriptionCancellationRecord } from '../lib/cancellationStorage';
import type { LoyaltyCalculationResult } from '../lib/loyaltyEngine';
import type { LoyaltyRewardClaim } from '../lib/loyaltyStorage';
import {
  calculateSubscriptionSchedule,
  parseDateFlexible,
  formatDisplayDate,
  formatStandardDatesInText,
  getPlanDurationDays,
  classifyPlanTransition,
  formatPlanTransitionBadge,
} from '../utils/subscriptionUtils';
import {
  computeCyclePauseExtension,
  derivePaymentStateFromRaw,
  isSubscriptionTransitionClosedStatus,
  isUserPaymentApproved,
} from '../utils/operationalEligibility';
import { isCancelledOrderStatus } from '../utils/cancellationUtils';
import {
  getScheduledMealsForDate,
  getPausedMealsForDate,
  getActiveMealsForDate,
  isMealPausedOnDate,
  isWholeDatePaused,
  isSundayDate,
  formatPausedMealsSummary,
} from '../utils/mealScheduleUtils';
import { areCustomerNamesMatching } from '../utils/customerMatching';
import { getFreeMonthStatus } from '../config/subscriptionConfig';
import {
  User, Calendar, CreditCard, MapPin, PauseCircle, PlayCircle, Bell,
  RefreshCw, ShieldCheck, CheckCircle2, Clock, ChevronRight, AlertCircle,
  ArrowLeft, Lock, Phone, Utensils, Sparkles, LogOut, Check, MessageSquare,
  Award, Gift, Star, CalendarRange, Timer, UserCheck, LogIn, Eye, ChevronLeft,
  Mail, ShieldAlert, Package, Truck, AlertTriangle, RotateCcw, X, FileText, History, Ban, ArrowLeftRight,
  Download, Printer, ExternalLink, Trash2
} from 'lucide-react';

export type AccountSubScreen = 'menu' | 'stuvvy-cards' | 'delivery-logs' | 'calendar-schedule' | 'subscription-logs' | 'referrals' | 'support' | 'notifications';

interface AccountDashboardProps {
  activePlan: PlanOption | null;
  onNavigateToPlans: () => void;
  savedCalendar?: CalendarDay[];
  user?: UserProfile;
  onLogout?: () => void;
  onOpenLoginModal?: () => void;
  isGuestUser?: boolean;
  requestedScreen?: AccountSubScreen;
  navigationTick?: number;
  openPauseModalTick?: number;
  onActiveScreenChange?: (screen: AccountSubScreen) => void;
}

export const AccountDashboard: React.FC<AccountDashboardProps> = ({
  activePlan,
  onNavigateToPlans,
  savedCalendar,
  user,
  onLogout,
  onOpenLoginModal,
  isGuestUser = false,
  requestedScreen,
  navigationTick = 0,
  openPauseModalTick = 0,
  onActiveScreenChange
}) => {
  const [activeScreen, _setActiveScreen] = useState<AccountSubScreen>(requestedScreen || 'menu');
  const setActiveScreen = (screen: AccountSubScreen) => {
    _setActiveScreen(screen);
    onActiveScreenChange?.(screen);
  };
  const [isPaused, setIsPaused] = useState(false);
  const router = useRouter();
  const [statusMessage, setStatusMessage] = useState('');
  const [showCustomerPaymentGateway, setShowCustomerPaymentGateway] = useState(false);
  const [customerGatewayOrderId] = useState(() => `STV-${Math.floor(100000 + Math.random() * 900000)}`);

  // Live synced user profile updated from customer database
  const [syncedUser, setSyncedUser] = useState<UserProfile | null>(null);
  const currentUser: UserProfile = (syncedUser || user || {}) as UserProfile;

  // Delivery logs state for verified subscriber
  const [deliveryLogs, setDeliveryLogs] = useState<any[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  // Subscription history logs state
  const [subscriptionLogs, setSubscriptionLogs] = useState<SubscriptionHistoryEntry[]>([]);
  const [loadingSubscriptions, setLoadingSubscriptions] = useState(false);

  // Verified signed payment receipts issued to this customer
  const [customerReceipts, setCustomerReceipts] = useState<
    Array<{
      receipt: StuvvyPaymentReceiptData;
      securityCode: string;
      verificationUrl: string;
      qrDataUri?: string;
      issuedAt: string;
      isLedgerSigned?: boolean;
    }>
  >([]);
  const [priorDepositInfo, setPriorDepositInfo] = useState<{
    amount: number;
    paidDateDisplay: string;
    receiptId?: string;
    isEligibleForRefund: boolean;
  } | null>(null);
  const [loadingReceipts, setLoadingReceipts] = useState(false);
  const [downloadingReceiptId, setDownloadingReceiptId] = useState('');

  // Emergency contact modal / request
  const [adminNote, setAdminNote] = useState('');
  const [requestSent, setRequestSent] = useState(false);

  // Meal pause & subscription extension state
  const [pauseState, setPauseState] = useState<CustomerPauseState | null>(null);
  const [showMealPauseModal, setShowMealPauseModal] = useState(false);
  const [pauseSuccessNotification, setPauseSuccessNotification] = useState<string>('');
  const [loadingPauseState, setLoadingPauseState] = useState(false);

  // Two-way Subscription Cancellation & Transfer state (integrated with Admin + Google Sheet)
  const [cancellationRecord, setCancellationRecord] = useState<SubscriptionCancellationRecord | null>(null);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showDeleteProfileModal, setShowDeleteProfileModal] = useState(false);
  const [deletingProfile, setDeletingProfile] = useState(false);
  const [showRetainModal, setShowRetainModal] = useState(false);
  const [retainingSubscription, setRetainingSubscription] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferredOutSummary, setTransferredOutSummary] = useState<{ toName: string; toMobile: string; toPlan: string } | null>(null);
  const [liveRegStatus, setLiveRegStatus] = useState<{
    found: boolean;
    paymentState: string;
    subscriptionState: string;
    isApproved: boolean;
    adminRemarks?: string;
    paymentReference?: string;
    upiVpa?: string;
    paymentAmount?: string;
    planName?: string;
  } | null>(null);

  // Authoritative Backend Loyalty Ledger State
  const [loyaltyData, setLoyaltyData] = useState<LoyaltyCalculationResult | null>(null);
  const [loyaltyClaims, setLoyaltyClaims] = useState<LoyaltyRewardClaim[]>([]);
  const [approvedReferralCount, setApprovedReferralCount] = useState<number>(0);
  const [approvedReferralBalance, setApprovedReferralBalance] = useState<number>(0);
  const [myStuvvyIdSummary, setMyStuvvyIdSummary] = useState<string>('');
  const [activeAddress, setActiveAddress] = useState<string>(
    currentUser.selectedAddress || currentUser.address || (currentUser.addresses && currentUser.addresses[0]) || ''
  );

  // Resolve active subscription duration early so hooks stay unconditional
  const resolvedDefaultDays = (() => {
    const rp = (currentUser.plan || '').trim().toLowerCase();
    if (rp.includes('3+1') || rp.includes('3plus1') || (rp.includes('meal pass') && !rp.includes('week'))) return 120;
    if (rp.includes('day') || rp.includes('daily')) return 1;
    if (rp.includes('week')) return 7;
    if (rp.includes('month')) return 30;
    return activePlan?.defaultDays || 30;
  })();

  const subscribedDaysList = React.useMemo(() => {
    const list: Array<{
      dayIndex: number;
      dateObj: Date;
      dateStr: string;
      displayDate: string;
      dayOfWeek: string;
      isPast: boolean;
      isToday: boolean;
      isFuture: boolean;
      isExtendedDay: boolean;
      matchingLog?: any;
    }> = [];

    const start = parseDateFlexible(currentUser.startDate || new Date());
    start.setHours(0, 0, 0, 0);
    const duration = resolvedDefaultDays || 30;
    const extInfo = computeCyclePauseExtension({
      startDateObj: start,
      durationDays: duration,
      pauseState,
      requestedMeals: currentUser.requestedMeals,
    });
    const totalTimelineDays = duration + extInfo.extensionDays;
    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    for (let i = 0; i < totalTimelineDays; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const dMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const dateKey = `${yyyy}-${mm}-${dd}`;
      list.push({
        dayIndex: i + 1,
        dateObj: d,
        dateStr: dateKey,
        displayDate: `${d.getDate()} ${months[d.getMonth()]} ${yyyy}`,
        dayOfWeek: days[d.getDay()],
        isPast: dMidnight < todayMidnight,
        isToday: dMidnight === todayMidnight,
        isFuture: dMidnight > todayMidnight,
        isExtendedDay: i >= duration,
        matchingLog: deliveryLogs.find(l => l.date === dateKey && !l.isManualEntry),
      });
    }
    return list;
  }, [currentUser.startDate, currentUser.requestedMeals, resolvedDefaultDays, deliveryLogs, pauseState]);

  const manualExtraDeliveries = React.useMemo(() => {
    return deliveryLogs
      .filter((l) => Boolean(l.isManualEntry))
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime());
  }, [deliveryLogs]);

  const manualExtraTotalMeals = React.useMemo(() => {
    return manualExtraDeliveries.reduce((sum, l) => sum + Math.max(1, Number(l.mealQuantity) || 1), 0);
  }, [manualExtraDeliveries]);

  const manualExtraDeliveredMeals = React.useMemo(() => {
    return manualExtraDeliveries
      .filter((l) => l.status === 'delivered')
      .reduce((sum, l) => sum + Math.max(1, Number(l.mealQuantity) || 1), 0);
  }, [manualExtraDeliveries]);

  const fetchCustomerLoyalty = async (mobile?: string) => {
    const rawMobile = mobile || currentUser?.mobileNumber || user?.mobileNumber || '';
    const cleanMobile = rawMobile.replace(/\D/g, '').slice(-10);
    if (!cleanMobile) return;
    try {
      const res = await fetch(`/api/loyalty?mobile=${cleanMobile}`, { cache: 'no-store' });
      const data = await res.json();
      if (data.success && data.loyalty) {
        setLoyaltyData(data.loyalty);
        setLoyaltyClaims(Array.isArray(data.claims) ? data.claims : []);
      }
    } catch (err) {
      console.warn('Failed to fetch customer loyalty state:', err);
    }
  };

  const fetchCustomerReferrals = async (mobile?: string) => {
    const rawMobile = mobile || currentUser?.mobileNumber || user?.mobileNumber || '';
    const cleanMobile = rawMobile.replace(/\D/g, '').slice(-10);
    if (!cleanMobile) return;
    try {
      const res = await fetch(`/api/referrals?mobile=${cleanMobile}&t=${Date.now()}`, { cache: 'no-store' });
      const data = await res.json();
      if (data?.success) {
        setApprovedReferralCount(Number(data.approvedCreditsCount || 0));
        setApprovedReferralBalance(Number(data.availableDiscount || 0));
        if (data.myStuvvyId) setMyStuvvyIdSummary(String(data.myStuvvyId));
      }
    } catch (err) {
      console.warn('Failed to fetch customer referral wallet:', err);
    }
  };

  const fetchCustomerCancellation = async (mobile?: string, name?: string) => {
    const rawMobile = mobile || currentUser?.mobileNumber || user?.mobileNumber || '';
    const cleanMobile = rawMobile.replace(/\D/g, '').slice(-10);
    if (!cleanMobile) return;
    const custName = name || currentUser?.fullName || user?.fullName || '';
    try {
      const res = await fetch(
        `/api/subscription-cancellations?mobile=${cleanMobile}&name=${encodeURIComponent(custName)}`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      if (data.success) {
        setCancellationRecord(data.cancellationRecord || null);
      }
    } catch (err) {
      console.warn('Failed to fetch cancellation status:', err);
    }
  };

  const fetchCustomerPauses = async (mobile?: string) => {
    const rawMobile = mobile || currentUser?.mobileNumber || user?.mobileNumber || '';
    const cleanMobile = rawMobile.replace(/\D/g, '').slice(-10);
    if (!cleanMobile) return;
    try {
      setLoadingPauseState(true);
      const res = await fetch(`/api/meal-pauses?mobile=${cleanMobile}`, { cache: 'no-store' });
      const data = await res.json();
      const pState = data.state || data.pauseState;
      if (data.success && pState) {
        setPauseState(pState);
      }
    } catch (err) {
      console.warn('Failed to fetch meal pause state:', err);
    } finally {
      setLoadingPauseState(false);
    }
  };

  // Fetch subscription history records for this user from /api/customers or user profile
  useEffect(() => {
    if (!user?.mobileNumber) return;
    const cleanMobile = user.mobileNumber.replace(/\D/g, '').slice(-10);

    if (user.subscriptionHistory && user.subscriptionHistory.length > 0) {
      setSubscriptionLogs(user.subscriptionHistory);
    }

    setLoadingSubscriptions(true);
    fetch('/api/customers', { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          const userEmail = (user.email || '').trim().toLowerCase();
          const hasRealUserEmail = Boolean(userEmail && userEmail.includes('@') && !userEmail.endsWith('@stuvvy.in'));
          const matchedCust = (data.customers || []).find((c: any) => {
            const cMob = (c.mobileNo || '').replace(/\D/g, '').slice(-10);
            if (cMob !== cleanMobile) return false;
            const cEmail = (c.email || '').trim().toLowerCase();
            if (hasRealUserEmail && cEmail && cEmail.includes('@') && !cEmail.endsWith('@stuvvy.in') && cEmail !== userEmail) {
              return false;
            }
            return (
              !user.fullName ||
              areCustomerNamesMatching(c.name, user.fullName) ||
              (c.aliases && c.aliases.some((a: string) => areCustomerNamesMatching(a, user.fullName)))
            );
          });

          if (matchedCust) {
            const matchedApproved = isUserPaymentApproved(matchedCust);
            const verifiedHist = Array.isArray(matchedCust.subscriptionHistory)
              ? matchedCust.subscriptionHistory.filter((h: any) => {
                  const hPay = derivePaymentStateFromRaw(h?.paymentStatus, h?.paymentAmount, h?.orderStatus);
                  const hOrd = String(h?.orderStatus || '').toLowerCase();
                  return hPay === 'payment_verified' && hOrd !== 'inactive' && !hOrd.includes('reject');
                })
              : [];
            if (verifiedHist.length > 0) {
              setSubscriptionLogs(verifiedHist);
            } else {
              setSubscriptionLogs([]);
            }
            const addrs = matchedCust.addresses && matchedCust.addresses.length > 0
              ? matchedCust.addresses
              : (matchedCust.address ? [matchedCust.address] : []);
            setSyncedUser(prev => ({
              ...(prev || user),
              plan: matchedApproved ? (matchedCust.plan || prev?.plan || user.plan) : undefined,
              currentPlan: matchedApproved ? (matchedCust.plan || prev?.plan || user.plan) : 'No Active Plan',
              paymentAmount: matchedCust.paymentAmount || prev?.paymentAmount || user.paymentAmount,
              paymentStatus: matchedCust.paymentStatus || prev?.paymentStatus || user.paymentStatus,
              orderStatus: matchedApproved ? (matchedCust.orderStatus || prev?.orderStatus || user.orderStatus) : (matchedCust.orderStatus || 'Pending Payment'),
              subscriptionStatus: matchedApproved ? (prev?.subscriptionStatus || 'Active') : 'Pending Payment',
              startDate: matchedCust.startDate || prev?.startDate || user.startDate,
              purchaseDate: matchedCust.purchaseDate || prev?.purchaseDate || user.purchaseDate,
              subscriberType: matchedApproved ? (matchedCust.subscriberType || 'New') : 'Visitor',
              previousPlan: matchedApproved ? (matchedCust.previousPlan ?? undefined) : undefined,
              hasInsulatedLunchBox: matchedApproved ? (matchedCust.hasInsulatedLunchBox ?? false) : false,
              lunchBoxDeposit: matchedApproved ? (matchedCust.lunchBoxDeposit ?? undefined) : undefined,
              email: matchedCust.email || prev?.email || user.email,
              address: addrs[0] || matchedCust.address || prev?.address || user.address,
              addresses: addrs.length > 0 ? addrs : (prev?.addresses || user.addresses),
              selectedAddress: addrs[0] || prev?.selectedAddress || user.selectedAddress,
              requestedMeals: matchedApproved ? (matchedCust.requestedMeals || prev?.requestedMeals || user.requestedMeals) : undefined,
              consecutiveMonths: matchedApproved ? (matchedCust.consecutiveMonths || prev?.consecutiveMonths || user.consecutiveMonths || 1) : 0,
              subscriptionHistory: verifiedHist,
            }));
          } else {
            const subs = (data.allSubmissions || []).filter((s: any) => {
              const sMob = (s.mobileNo || '').replace(/\D/g, '').slice(-10);
              if (sMob !== cleanMobile) return false;
              return !user.fullName || areCustomerNamesMatching(s.name, user.fullName);
            });
            if (subs.length > 0) {
              const built: SubscriptionHistoryEntry[] = subs
                .filter((sub: any) => {
                  const pState = derivePaymentStateFromRaw(sub.paymentStatus, sub.paymentAmount, sub.orderStatus);
                  const ord = String(sub.orderStatus || '').trim().toLowerCase();
                  return pState === 'payment_verified' && ord !== 'inactive' && !ord.includes('reject');
                })
                .map((sub: any, idx: number) => {
                const duration = getPlanDurationDays(sub.plan);
                const start = parseDateFlexible(sub.startDate);
                start.setHours(0, 0, 0, 0);
                const cycleExt = computeCyclePauseExtension({
                  startDateObj: start,
                  durationDays: duration,
                  pauseState: idx === subs.length - 1 ? pauseState : null,
                  requestedMeals: sub.requestedMeals,
                });
                const end = cycleExt.effectiveEndObj;
                const orderStatus = (sub.orderStatus || '').trim().toLowerCase();
                const isTransition = isSubscriptionTransitionClosedStatus(sub.orderStatus);
                const now = new Date();
                const hasExtDaysActive =
                  cycleExt.extensionDays > 0 && now.getTime() <= end.getTime() && !isTransition;
                const isExplicitlyClosed =
                  ((orderStatus.includes('closed') ||
                    orderStatus === 'delivered' ||
                    orderStatus === 'completed' ||
                    orderStatus === 'expired') &&
                    !hasExtDaysActive) ||
                  orderStatus === 'inactive' ||
                  isCancelledOrderStatus(sub.orderStatus);
                const isDateExpired = now.getTime() > end.getTime();
                const isClosed = isExplicitlyClosed || isDateExpired;

                return {
                  plan: sub.plan || 'Monthly',
                  startDate: formatDisplayDate(start),
                  purchaseDate: sub.purchaseDate,
                  endDate: cycleExt.effectiveEndDisplay,
                  durationDays: duration,
                  subscriberType: classifyPlanTransition(
                    sub.plan,
                    sub.previousPlan,
                    sub.subscriberType || (idx === 0 ? 'New' : 'Renewal / Re-activation')
                  ),
                  orderStatus: hasExtDaysActive
                    ? `Extended (+${cycleExt.extensionDays}d Paused)`
                    : sub.orderStatus || (isClosed ? 'Closed plan' : 'Active'),
                  paymentAmount: sub.paymentAmount,
                  paymentStatus: sub.paymentStatus || 'PAID',
                  requestedMeals: sub.requestedMeals,
                  isClosed,
                };
              });
              setSubscriptionLogs(built);
            }
          }
        }
      })
      .catch(err => console.error('Error fetching customer subscription logs:', err))
      .finally(() => setLoadingSubscriptions(false));
    fetchCustomerLoyalty(user?.mobileNumber);
    fetchCustomerReferrals(user?.mobileNumber);
  }, [user?.mobileNumber, user?.fullName, user?.subscriptionHistory]);

  // Fetch official signed payment receipts for this subscriber
  const fetchCustomerReceipts = async (mobile?: string) => {
    const cleanMob = (mobile || currentUser?.mobileNumber || user?.mobileNumber || '')
      .replace(/\D/g, '')
      .slice(-10);
    if (!cleanMob) return;
    setLoadingReceipts(true);
    try {
      const custName = encodeURIComponent(currentUser?.fullName || user?.fullName || '');
      const res = await fetch(`/api/customer/receipts?mobile=${cleanMob}&name=${custName}&t=${Date.now()}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.receipts)) {
        setCustomerReceipts(data.receipts);
        if (data.priorDeposit && Number(data.priorDeposit.amount || 0) > 0) {
          setPriorDepositInfo(data.priorDeposit);
        }
      }
    } catch (err) {
      console.warn('Failed to fetch customer receipts:', err);
    } finally {
      setLoadingReceipts(false);
    }
  };

  useEffect(() => {
    if (user?.mobileNumber && !isGuestUser) {
      fetchCustomerReceipts(user.mobileNumber);
    }
  }, [user?.mobileNumber, isGuestUser]);

  const handleDownloadWatermarkedReceiptPng = async (item: {
    receipt: StuvvyPaymentReceiptData;
    qrDataUri?: string;
  }) => {
    setDownloadingReceiptId(item.receipt.receiptId);
    try {
      await exportReceiptAsWatermarkedPng({
        receipt: item.receipt,
        qrDataUri: item.qrDataUri,
      });
      setStatusMessage(`Downloaded watermarked PNG receipt (${item.receipt.receiptId})`);
      setTimeout(() => setStatusMessage(''), 3500);
    } catch {
      setStatusMessage('Unable to generate PNG image right now. Try Print / Save PDF.');
    } finally {
      setDownloadingReceiptId('');
    }
  };

  const handlePrintCustomerReceiptPdf = (item: {
    receipt: StuvvyPaymentReceiptData;
    qrDataUri?: string;
  }) => {
    if (typeof window === 'undefined') return;
    const { html } = buildPaymentReceiptEmailPayload(
      item.receipt,
      `${window.location.origin}/stuvvy-full-logo.png`,
      item.qrDataUri
    );
    const printScript = '<script>window.onload=function(){var d=false;function g(){if(d)return;d=true;window.print();}if(document.fonts&&document.fonts.ready){document.fonts.ready.then(function(){setTimeout(g,150);}).catch(g);setTimeout(g,1500);}else{g();}};</script>';
    const printReadyHtml = html.includes('</body>')
      ? html.replace('</body>', `${printScript}</body>`)
      : `${html}${printScript}`;
    const win = window.open('', '_blank', 'width=900,height=1050');
    if (!win) {
      setStatusMessage('Please allow popups to print or save receipt as PDF.');
      return;
    }
    win.document.open();
    win.document.write(printReadyHtml);
    win.document.close();
  };

  // Fetch real delivery records for this subscriber + sync with local Admin updates
  // Strictly checks BOTH customer name and mobile number to prevent data collision between shared phone numbers
  useEffect(() => {
    if (!user?.mobileNumber) return;
    const cleanMobile = user.mobileNumber.replace(/\D/g, '').slice(-10);
    const cleanName = encodeURIComponent(user.fullName || '');
    const userNormName = (user.fullName || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');

    const loadAndMergeLogs = (silent = false) => {
      if (!silent) setLoadingLogs(true);
      fetch(`/api/admin/delivery-logs?mobile=${cleanMobile}&name=${cleanName}&t=${Date.now()}`, {
        cache: 'no-store',
      })
        .then(res => res.json())
        .then(data => {
          if (data.success && Array.isArray(data.logs)) {
            setDeliveryLogs(data.logs as DeliveryLogItem[]);
            return;
          }
          let localLogs: DeliveryLogItem[] = [];
          try {
            const rawLocal = localStorage.getItem('stuvvy_delivery_logs');
            if (rawLocal) {
              const parsed = JSON.parse(rawLocal) as DeliveryLogItem[];
              if (Array.isArray(parsed)) {
                localLogs = parsed.filter(
                  (l) =>
                    (l.customerMobile || '').replace(/\D/g, '').slice(-10) === cleanMobile &&
                    (!user.fullName || areCustomerNamesMatching(l.customerName, user.fullName))
                );
              }
            }
          } catch { }
          setDeliveryLogs(localLogs);
        })
        .catch(err => console.error('Error fetching delivery logs:', err))
        .finally(() => setLoadingLogs(false));
    };

    loadAndMergeLogs(false);
    const onRefreshEvent = () => loadAndMergeLogs(false);
    window.addEventListener('stuvvy-logs-updated', onRefreshEvent);
    window.addEventListener('storage', onRefreshEvent);
    const pollTimer = setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        loadAndMergeLogs(true);
      }
    }, 15000);
    return () => {
      clearInterval(pollTimer);
      window.removeEventListener('stuvvy-logs-updated', onRefreshEvent);
      window.removeEventListener('storage', onRefreshEvent);
    };
  }, [user?.mobileNumber, user?.fullName]);

  const [showApprovalPopperBanner, setShowApprovalPopperBanner] = useState(false);
  const prevIsApprovedRef = React.useRef<boolean | null>(null);

  // Poll live Admin payment approval state so unapproved plans NEVER appear active in Customer Dashboard
  const fetchLiveRegStatus = React.useCallback(async () => {
    const cleanMob = (currentUser?.mobileNumber || user?.mobileNumber || '').replace(/\D/g, '').slice(-10);
    if (cleanMob.length < 10) return;
    try {
      const custName = encodeURIComponent(currentUser?.fullName || user?.fullName || '');
      const res = await fetch(`/api/registrations/status?mobile=${cleanMob}&name=${custName}&t=${Date.now()}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (res.ok && json?.success) {
        const nextApproved = Boolean(json.isApproved);
        if (prevIsApprovedRef.current === false && nextApproved) {
          setShowApprovalPopperBanner(true);
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('stuvvy-customer-notifications-refresh'));
          }
        }
        prevIsApprovedRef.current = nextApproved;

        setLiveRegStatus({
          found: Boolean(json.found),
          paymentState: json.paymentState || 'none',
          subscriptionState: json.subscriptionState || 'none',
          isApproved: nextApproved,
          adminRemarks: json.record?.adminRemarks,
          paymentReference: json.record?.paymentReference || json.orderId,
          upiVpa: json.record?.upiVpa,
          paymentAmount: json.record?.paymentAmount,
          planName: json.record?.planName,
        });
        if (nextApproved && currentUser?.paymentStatus && currentUser.paymentStatus !== 'PAID') {
          try {
            const raw = localStorage.getItem('stuvvy_user');
            if (raw) {
              const p = JSON.parse(raw);
              p.paymentStatus = 'PAID';
              localStorage.setItem('stuvvy_user', JSON.stringify(p));
            }
          } catch {}
        }
      }
    } catch {}
  }, [currentUser?.mobileNumber, currentUser?.fullName, currentUser?.paymentStatus, user?.mobileNumber, user?.fullName]);

  useEffect(() => {
    if (!isGuestUser) {
      fetchLiveRegStatus();
    }
  }, [isGuestUser, fetchLiveRegStatus]);

  useEffect(() => {
    if (isGuestUser) return;
    const isPendingVerification =
      (liveRegStatus?.found && !liveRegStatus.isApproved && liveRegStatus.subscriptionState !== 'rejected') ||
      (!liveRegStatus?.found &&
        Boolean(currentUser.paymentStatus) &&
        derivePaymentStateFromRaw(currentUser.paymentStatus, currentUser.paymentAmount, currentUser.orderStatus) !== 'payment_verified');
    if (!isPendingVerification) return;

    const timer = window.setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        fetchLiveRegStatus();
      }
    }, 4000);
    const onFocus = () => {
      if (typeof document === 'undefined' || !document.hidden) {
        fetchLiveRegStatus();
      }
    };
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [isGuestUser, liveRegStatus?.found, liveRegStatus?.isApproved, liveRegStatus?.subscriptionState, currentUser.paymentStatus, fetchLiveRegStatus]);

  const handleConfirmDeleteProfile = async () => {
    const cleanMob = (currentUser?.mobileNumber || user?.mobileNumber || '').replace(/\D/g, '').slice(-10);
    if (!cleanMob || cleanMob.length < 10 || deletingProfile) return;
    setDeletingProfile(true);
    try {
      const res = await fetch('/api/customer/delete-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobile: cleanMob,
          name: currentUser.fullName || user?.fullName || '',
          reason: 'Customer clicked Delete Profile in My Account',
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setStatusMessage(json.error || 'Could not delete profile right now.');
        setDeletingProfile(false);
        return;
      }
      setShowDeleteProfileModal(false);
      try {
        localStorage.removeItem('stuvvy_user');
        localStorage.removeItem('stuvvy_calendar');
        localStorage.removeItem('stuvvy_read_notif_ids');
      } catch {}
      setStatusMessage('Profile deleted and automatically removed from Admin records.');
      onLogout?.();
    } catch {
      setStatusMessage('Could not delete profile right now.');
    } finally {
      setDeletingProfile(false);
    }
  };

  // Fetch meal pause state, extensions & cancellation status for this subscriber (two-way synced)
  useEffect(() => {
    const mob = user?.mobileNumber || currentUser?.mobileNumber;
    const nm = user?.fullName || currentUser?.fullName;
    fetchCustomerPauses(mob);
    fetchCustomerCancellation(mob, nm);

    const onUpdated = () => fetchCustomerCancellation(mob, nm);
    window.addEventListener('stuvvy-cancellation-updated', onUpdated);
    return () => window.removeEventListener('stuvvy-cancellation-updated', onUpdated);
  }, [user?.mobileNumber, currentUser?.mobileNumber, user?.fullName]);

  // Sync requested screen from left sidebar / parent props reliably
  useEffect(() => {
    if (requestedScreen) {
      _setActiveScreen(requestedScreen);
      if (requestedScreen !== 'calendar-schedule') {
        setShowMealPauseModal(false);
        setShowCancelModal(false);
      }
    }
  }, [requestedScreen, navigationTick]);

  // Open Meal Pause Calendar Modal when user triggers Meal Pause from left sidebar
  useEffect(() => {
    if (openPauseModalTick > 0) {
      _setActiveScreen('calendar-schedule');
      setShowMealPauseModal(true);
    }
  }, [openPauseModalTick]);

  // Hash change detection (fallback)
  useEffect(() => {
    const handleHash = () => {
      if (typeof window !== 'undefined') {
        const mapped = mapHashToDashboardSubScreen(window.location.hash);
        if (mapped) {
          setActiveScreen(mapped.subScreen);
          if (mapped.openPauseModal) setShowMealPauseModal(true);
        }
      }
    };

    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  const handleNotificationNavigate = (targetUrl?: string) => {
    if (!targetUrl) return;
    const mapped = mapHashToDashboardSubScreen(targetUrl);
    if (mapped) {
      setActiveScreen(mapped.subScreen);
      if (mapped.openPauseModal) {
        setShowMealPauseModal(true);
      }
      if (typeof window !== 'undefined' && targetUrl.includes('#')) {
        const nextHash = targetUrl.slice(targetUrl.indexOf('#'));
        if (window.location.hash !== nextHash) {
          window.history.pushState({}, '', targetUrl);
        }
      }
      return;
    }
    if (targetUrl.startsWith('/')) {
      router.push(targetUrl);
    }
  };

  const isVerifiedSubscriber =
    !isGuestUser &&
    !!user?.fullName &&
    user.fullName.toLowerCase() !== 'guest explorer' &&
    user.fullName.trim() !== '';

  // =========================================================================
  // 1. GUEST EXPLORER VIEW (WHEN USER HAS NOT LOGGED IN OR IS EXPLORING)
  // =========================================================================
  if (!isVerifiedSubscriber) {
    const requestedFeatureLabel =
      activeScreen === 'stuvvy-cards'
        ? 'Digital Stuvvy Card & Loyalty Stars'
        : activeScreen === 'calendar-schedule'
          ? 'Meal Pause & Subscription Extension'
          : activeScreen === 'delivery-logs'
            ? 'Live Order & Delivery Logs'
            : activeScreen === 'subscription-logs'
              ? 'Subscription History'
              : null;

    return (
      <div className="py-4 sm:py-6 w-full space-y-6 select-none">
        {requestedFeatureLabel && (
          <div className="bg-[#FFF4E6] border border-[#FADCB9] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-left">
              <div className="text-[10px] font-black uppercase tracking-wider text-[#B44F06]">
                Subscriber Feature
              </div>
              <p className="text-xs sm:text-sm font-bold text-[#181A18] mt-0.5">
                Sign in with your registered subscriber phone &amp; name to access <strong>{requestedFeatureLabel}</strong>.
              </p>
            </div>
            {onOpenLoginModal && (
              <button
                type="button"
                onClick={onOpenLoginModal}
                className="bg-[#EA7317] hover:bg-[#D56510] text-white font-black text-xs px-4 py-2.5 rounded-xl flex items-center gap-1.5 shrink-0 cursor-pointer self-start sm:self-center"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Subscriber Log In</span>
              </button>
            )}
          </div>
        )}

        {/* GUEST PROFILE HEADER */}
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-[#E4D9C5] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-zinc-100 text-zinc-900 font-black text-2xl flex items-center justify-center border-2 border-zinc-200 shadow-inner shrink-0">
              <Eye className="w-8 h-8 text-zinc-500" />
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl sm:text-3xl font-black text-zinc-950 font-heading tracking-tight">
                  Guest Explorer
                </h1>
                <span className="text-[10px] font-black uppercase bg-zinc-100 text-zinc-600 px-3 py-1 rounded-full border border-zinc-200">
                  Preview Mode
                </span>
              </div>
              <p className="text-xs text-zinc-500 font-medium">
                You are currently browsing Stuvvy as a guest. No active subscription is attached to this session.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-center shrink-0">
            {onOpenLoginModal && (
              <button
                onClick={onOpenLoginModal}
                className="bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] font-black text-xs px-5 py-2.5 rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-orange-400" />
                <span>Log In</span>
              </button>
            )}
          </div>
        </div>

        {/* 2 CALL-TO-ACTION CARDS FOR GUESTS */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white border border-[#E4D9C5] rounded-2xl p-6 shadow-xs flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-orange-50 border border-orange-200 flex items-center justify-center text-orange-600">
                <UserCheck className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-black font-heading text-zinc-950">
                Already Subscribed to Stuvvy?
              </h3>
              <p className="text-xs text-zinc-500 leading-relaxed font-medium">
                If you have registered via our Google Form or admin hotline, log in with your Full Name and Mobile Number to view your active delivery schedule, access your digital Stuvvy Card, and track your Star Rewards.
              </p>
            </div>

            {onOpenLoginModal && (
              <button
                onClick={onOpenLoginModal}
                className="w-full bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] font-extrabold text-xs py-3 px-4 rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogIn className="w-4 h-4 text-orange-400" />
                <span>Subscriber Log In</span>
              </button>
            )}
          </div>

          <div className="bg-white border border-[#E4D9C5] rounded-2xl p-6 shadow-xs flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="text-base font-black font-heading text-zinc-950">
                Start a Meal Subscription
              </h3>
              <p className="text-xs text-zinc-500 font-medium">
                Daily, Weekly &amp; Monthly home-style meals delivered hot across Coimbatore.
              </p>
            </div>

            <button
              onClick={onNavigateToPlans}
              className="w-full bg-orange-500 hover:bg-orange-600 text-white font-extrabold text-xs py-3 px-4 rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-white" />
              <span>Explore Subscription Plans</span>
            </button>
          </div>
        </div>

        {/* ADMIN HOTLINE SUPPORT CARD */}
        <div className="bg-zinc-50 border border-[#E4D9C5] rounded-2xl p-5 text-center space-y-2">
          <div className="flex items-center justify-center gap-2 text-xs font-black text-zinc-900">
            <Phone className="w-4 h-4 text-orange-500" />
            <span>Need Help or Custom Group Meals?</span>
          </div>
          <p className="text-xs text-zinc-500">
            Call our Kitchen Admin at <strong className="text-zinc-900">+91 9344795832</strong> or chat via WhatsApp for instant registration assistance.
          </p>
        </div>

      </div>
    );
  }

  // =========================================================================
  // 2. VERIFIED SUBSCRIBER VIEW (SHOWN ONLY WHEN USER IS LOGGED IN)
  // =========================================================================

  // Strictly resolve the exact subscription plan the user opted for from Google Sheets
  const rawPlan = (currentUser.plan || '').trim().toLowerCase();
  const hasExplicitPlan = Boolean(
    rawPlan &&
      rawPlan !== 'no active plan' &&
      rawPlan !== 'visitor' &&
      rawPlan !== 'none'
  );

  // Extract user's actual paid amount if available (takes total priority over any default plan price)
  const userPaidAmountNumber = currentUser.paymentAmount
    ? parseInt(currentUser.paymentAmount.replace(/\D/g, ''), 10) || undefined
    : undefined;
  const userPaidAmountStr = userPaidAmountNumber
    ? String(userPaidAmountNumber)
    : currentUser.paymentAmount || '';

  let optedPlanName = hasExplicitPlan ? 'Monthly Plan' : 'No Active Plan';
  let optedPlanPrice = userPaidAmountNumber || (hasExplicitPlan ? 2500 : 0);
  let optedPlanPeriod = hasExplicitPlan ? '/ month' : '';
  let optedPlanDefaultDays = hasExplicitPlan ? 30 : 0;

  if (!hasExplicitPlan) {
    optedPlanName = 'No Active Plan';
    optedPlanPrice = userPaidAmountNumber || 0;
    optedPlanPeriod = '';
    optedPlanDefaultDays = 0;
  } else if (rawPlan.includes('3+1') || rawPlan.includes('3plus1') || (rawPlan.includes('meal pass') && !rawPlan.includes('week'))) {
    optedPlanName = 'Stuvvy 3+1 Meal Pass';
    optedPlanPrice = userPaidAmountNumber || 7999;
    optedPlanPeriod = '/ 4 months';
    optedPlanDefaultDays = 120;
  } else if (rawPlan.includes('stuvvy pro') || rawPlan.includes('protein') || rawPlan.includes('bowl')) {
    optedPlanName = rawPlan.includes('trial') ? 'Stuvvy Pro Trial Bowl' : 'Stuvvy Pro';
    optedPlanPrice = userPaidAmountNumber || (rawPlan.includes('trial') ? 237 : 5699);
    optedPlanPeriod = rawPlan.includes('trial') ? '/ bowl' : '/ month';
    optedPlanDefaultDays = rawPlan.includes('trial') ? 1 : 30;
  } else if (rawPlan.includes('day') || rawPlan.includes('daily')) {
    optedPlanName = 'Daily Plan';
    optedPlanPrice = userPaidAmountNumber || 99;
    optedPlanPeriod = '/ day';
    optedPlanDefaultDays = 1;
  } else if (rawPlan.includes('week')) {
    optedPlanName = 'Weekly Plan';
    optedPlanPrice = userPaidAmountNumber || 689;
    optedPlanPeriod = '/ week';
    optedPlanDefaultDays = 7;
  } else if (rawPlan.includes('month')) {
    optedPlanName = 'Monthly Plan';
    optedPlanPrice = userPaidAmountNumber || 2500;
    optedPlanPeriod = '/ month';
    optedPlanDefaultDays = 30;
  } else if (activePlan) {
    optedPlanName = activePlan.name;
    optedPlanPrice = userPaidAmountNumber || activePlan.price;
    optedPlanPeriod = activePlan.period;
    optedPlanDefaultDays = activePlan.defaultDays;
  }

  const currentPlan = {
    id: optedPlanName.toLowerCase().replace(/\s+/g, '-'),
    name: optedPlanName,
    price: optedPlanPrice,
    period: optedPlanPeriod,
    billingText: hasExplicitPlan ? 'Billed as opted in registration' : 'No active subscription',
    description: hasExplicitPlan
      ? `Active ${optedPlanName} for wholesome daily home meals.`
      : 'Choose a meal plan to activate daily fresh deliveries.',
    defaultDays: optedPlanDefaultDays,
    ratePerDay: optedPlanDefaultDays === 1 ? 99 : 98.43,
  };

  // Calculate Schedule Logic (Start Date, End Date, Remaining Days, Status, Extensions)
  const schedule = calculateSubscriptionSchedule(
    currentUser.startDate,
    currentUser.purchaseDate,
    hasExplicitPlan ? optedPlanName : 'Daily Plan',
    new Date(),
    pauseState?.totalPausedDays || 0
  );

  // Strict payment approval gate: never show active plan badges or active subscription until Admin approves & payment is PAID
  const hasPaidPlan =
    !isGuestUser &&
    hasExplicitPlan &&
    isUserPaymentApproved(currentUser, liveRegStatus);

  const isPendingCheckoutPayment = Boolean(
    !isGuestUser &&
      ((liveRegStatus?.found && !liveRegStatus.isApproved) ||
        (!liveRegStatus?.found &&
          Boolean(currentUser.paymentStatus) &&
          derivePaymentStateFromRaw(
            currentUser.paymentStatus,
            currentUser.paymentAmount,
            currentUser.orderStatus
          ) !== 'payment_verified'))
  );

  const isUnapprovedPlan = !isGuestUser && !hasPaidPlan;

  // Clean first name & time-of-day foodie greeting
  const cleanFirstName = (() => {
    const raw = (currentUser.fullName || '').trim();
    if (!raw) return 'Friend';
    const firstWord = raw.split(/\s+/)[0] || 'Friend';
    return firstWord.charAt(0).toUpperCase() + firstWord.slice(1).toLowerCase();
  })();

  const foodieGreeting = (() => {
    const istHour = Number(
      new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Kolkata',
        hour: 'numeric',
        hour12: false,
      }).format(new Date())
    );
    if (istHour < 12) return 'Hot dosas, idlis & homestyle breakfast are simmering for you!';
    if (istHour < 17) return 'Fresh warm Coimbatore meals & sambar aroma await your lunch!';
    return 'Steaming home-cooked dinner is getting packed fresh for you!';
  })();

  const handleTogglePause = () => {
    setIsPaused(!isPaused);
    setStatusMessage(isPaused ? 'Subscription resumed! Meals will arrive as scheduled.' : 'Subscription paused for upcoming delivery.');
    setTimeout(() => setStatusMessage(''), 3000);
  };

  const handleSendAdminSupport = (e: React.FormEvent) => {
    e.preventDefault();
    setRequestSent(true);
    setTimeout(() => {
      setRequestSent(false);
      setAdminNote('');
      setStatusMessage('Support request received! Kitchen admin will reach out shortly.');
      setTimeout(() => setStatusMessage(''), 4000);
    }, 1500);
  };

  // Title dictionary for sub-screen header
  const screenTitles: Record<AccountSubScreen, string> = {
    menu: 'My Account',
    'stuvvy-cards': 'Stuvvy Card',
    'delivery-logs': 'Live Delivery Tracker',
    'calendar-schedule': 'Meal Scheduler',
    'subscription-logs': 'Subscription Ledger',
    referrals: 'Refer Your Friend',
    notifications: 'Notifications',
    support: 'Customer Care'
  };

  const isSheetCancelled = isCancelledOrderStatus(currentUser.orderStatus);
  const isSubscriptionCancelled =
    cancellationRecord?.status === 'cancelled' ||
    (cancellationRecord?.status !== 'reactivated' && isSheetCancelled);

  const handleRetainCancelledSubscription = async () => {
    const cleanMob = (currentUser.mobileNumber || '').replace(/\D/g, '').slice(-10);
    if (!cleanMob || !currentUser.fullName) return;
    try {
      setRetainingSubscription(true);
      const res = await fetch('/api/subscription-cancellations', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: currentUser.fullName,
          customerMobile: cleanMob,
          planName: currentUser.plan || activePlan?.name || 'Meal Plan',
          startDate: currentUser.startDate,
          paidAmount: currentUser.paymentAmount,
          actor: 'customer',
          reason: 'Customer retained subscription (undid mistaken cancellation)',
        }),
      });
      const data = await res.json();
      if (data.success && data.record) {
        setCancellationRecord(data.record);
        setShowRetainModal(false);
        setStatusMessage(
          data.message || 'Your subscription has been retained and scheduled deliveries have resumed.'
        );
        window.dispatchEvent(new Event('stuvvy-cancellation-updated'));
        setTimeout(() => setStatusMessage(''), 5500);
      } else {
        setStatusMessage(data.error || 'Could not retain subscription right now.');
      }
    } catch {
      setStatusMessage('Network error while retaining subscription.');
    } finally {
      setRetainingSubscription(false);
    }
  };

  return (
    <div className="w-full space-y-6 select-none font-sans">

      {/* ========================================================================= */}
      {/* 1. TOP PROFILE CARD (FOODIE TOY WELCOME + SIMPLE PROFILE + ALIGNED BAR)  */}
      {/* ========================================================================= */}
      <div className="bg-gradient-to-br from-white via-[#FFFCF6] to-[#F7FBF8] p-3.5 sm:p-5 rounded-2xl border border-[#E4D9C5] shadow-sm relative space-y-4">
        {/* WELCOME BANNER WITH ANIMATED FOODIE TOY + TOP-RIGHT ALERTS & LOGOUT */}
        <div className="bg-gradient-to-r from-[#EAF6EE] via-[#FAF6EC] to-[#FEF6DF] border border-[#D8C79D] rounded-xl px-3.5 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#FAF6EC] border border-[#D8C79D] shadow-2xs overflow-hidden shrink-0 flex items-center justify-center">
              <img
                src="/foodie-welcome-toy.jpg"
                alt="Stuvvy Foodie Toy"
                className="w-full h-full object-cover animate-foodie-float"
              />
            </div>
            <div className="min-w-0 text-left">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/90 border border-[#D8C79D] text-[#6E470A] inline-flex items-center gap-1">
                  <Utensils className="w-2.5 h-2.5 text-[#144D2E]" />
                  <span>Stuvvy Kitchen Buddy</span>
                </span>
              </div>
              <div className="text-sm sm:text-base font-black text-[#0B261A] leading-snug mt-0.5 truncate">
                Welcome, {cleanFirstName}!
              </div>
              <p className="text-[11px] sm:text-xs font-medium text-[#456352] leading-snug line-clamp-2 sm:line-clamp-1">
                {isSubscriptionCancelled
                  ? 'We miss serving you hot, fresh home-cooked meals in Coimbatore!'
                  : foodieGreeting}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {!isGuestUser && (
              <CustomerNotificationBell
                customerMobile={currentUser.mobileNumber}
                customerName={currentUser.fullName}
                onNavigateTarget={handleNotificationNavigate}
              />
            )}
            {onLogout && (
              <button
                onClick={onLogout}
                className="p-2 rounded-xl text-[#5A6D61] hover:text-red-600 hover:bg-red-50 border border-[#E4D9C5] bg-white transition-colors cursor-pointer shrink-0"
                title="Log Out / Switch Account"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* TIER 1: Simple Clean Profile Icon + Subscriber Details + Action Row */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
            {/* SIMPLE CLEAN HUMAN PROFILE AVATAR (NO INITIALS) */}
            <div className="relative shrink-0">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-br from-[#FBF7EE] to-[#EAF6EE] border-2 border-[#D8C79D] flex items-center justify-center shadow-2xs overflow-hidden">
                <svg
                  viewBox="0 0 48 48"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-9 h-9 sm:w-10 sm:h-10"
                  aria-label="User Profile Icon"
                >
                  <circle cx="24" cy="17" r="7.5" fill="#144D2E" fillOpacity="0.14" stroke="#144D2E" strokeWidth="2.2" />
                  <path
                    d="M11 38.5C11 31.8 16.8 27.5 24 27.5C31.2 27.5 37 31.8 37 38.5"
                    fill="#144D2E"
                    fillOpacity="0.12"
                    stroke="#144D2E"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <div className="absolute bottom-0 right-0 bg-[#1F7A47] text-white rounded-full p-0.5 border-2 border-white shadow-xs">
                <CheckCircle2 className="w-3 h-3" />
              </div>
            </div>

            {/* SUBSCRIBER ESSENTIAL DETAILS */}
            <div className="space-y-1.5 text-left min-w-0 flex-1">
              <h1 className="text-lg sm:text-2xl leading-tight font-black text-[#0B261A] font-heading tracking-tight break-words">
                {currentUser.fullName}
              </h1>

              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 bg-[#FAF8F2] border border-[#E4D9C5] px-2.5 py-0.5 rounded-lg text-[11px] font-semibold text-[#5A6D61] whitespace-nowrap">
                  <span>Pass ID:</span>
                  <strong className="text-[#0B261A] font-mono font-black">STV-2026-{currentUser.mobileNumber?.slice(-4) || '6064'}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5 bg-[#FAF8F2] border border-[#E4D9C5] px-2.5 py-0.5 rounded-lg text-[11px] font-semibold text-[#0B261A] whitespace-nowrap">
                  <Phone className="w-3 h-3 text-[#1F7A47]" />
                  <span>+91 {currentUser.mobileNumber}</span>
                </span>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                {isSubscriptionCancelled ? (
                  <span className="text-[10px] font-black uppercase tracking-wider bg-red-600 text-white px-2.5 py-0.5 rounded-full border border-red-700 shadow-2xs inline-flex items-center gap-1">
                    <Ban className="w-3 h-3" />
                    <span>CANCELLED</span>
                  </span>
                ) : liveRegStatus?.found && !liveRegStatus.isApproved ? (
                  <>
                    <span
                      className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border shadow-2xs inline-flex items-center gap-1 ${
                        liveRegStatus.subscriptionState === 'rejected' || liveRegStatus.paymentState === 'payment_failed'
                          ? 'bg-red-50 text-red-800 border-red-300'
                          : 'bg-amber-50 text-amber-900 border-amber-300'
                      }`}
                    >
                      <span>
                        {liveRegStatus.subscriptionState === 'rejected'
                          ? '🚫 No Active Plan • Cancelled'
                          : liveRegStatus.paymentState === 'payment_failed'
                          ? '❌ Payment Failed • No Active Plan'
                          : liveRegStatus.paymentState === 'payment_pending'
                          ? '⏳ Payment Pending • No Active Plan'
                          : '⏳ Verification Pending • Awaiting Admin Approval'}
                      </span>
                    </span>
                  </>
                ) : isUnapprovedPlan ? (
                  <span className="text-[10px] font-black uppercase tracking-wider bg-amber-50 text-amber-900 px-2.5 py-0.5 rounded-full border border-amber-300 shadow-2xs inline-flex items-center gap-1">
                    <span>
                      {isPendingCheckoutPayment
                        ? 'No Active Plan • Awaiting Payment Verification'
                        : 'No Active Plan • Subscribe to Start Meals'}
                    </span>
                  </span>
                ) : (
                  <>
                    <span className="text-[10px] font-black uppercase tracking-wider bg-[#EBF7EF] text-[#144D2E] px-2.5 py-0.5 rounded-full border border-[#B8DEC5] shadow-2xs inline-flex items-center gap-1">
                      <span>✓ {schedule.status} Subscriber</span>
                    </span>
                    <span className="text-[10px] font-black uppercase tracking-wider bg-[#F7EEDB] text-[#6E470A] px-2.5 py-0.5 rounded-full border border-[#DEC99A]">
                      {optedPlanName}
                    </span>
                    {currentUser.paymentAmount && (
                      <span className="text-[10px] font-black uppercase tracking-wider bg-[#1F7A47] text-white px-2.5 py-0.5 rounded-full shadow-2xs">
                        Paid: ₹{currentUser.paymentAmount} ({currentUser.paymentStatus || 'PAID'})
                      </span>
                    )}
                    {(() => {
                      const badge = formatPlanTransitionBadge(
                        currentUser.subscriberType,
                        currentUser.previousPlan,
                        currentUser.plan
                      );
                      if (badge.kind === 'New' && !currentUser.previousPlan) return null;
                      const badgeColors =
                        badge.kind === 'Upgrade'
                          ? 'bg-amber-50 text-amber-900 border-amber-200'
                          : badge.kind === 'Renewal / Re-activation'
                            ? 'bg-[#EBF7EF] text-[#144D2E] border-[#B8DEC5]'
                            : badge.kind === 'Downgraded'
                              ? 'bg-orange-50 text-orange-800 border-orange-200'
                              : 'bg-sky-50 text-sky-800 border-sky-200';
                      return (
                        <span className={`text-[10px] font-black uppercase tracking-wider border px-2.5 py-0.5 rounded-full shadow-2xs ${badgeColors}`}>
                          {badge.label}
                        </span>
                      );
                    })()}
                    {currentUser.hasInsulatedLunchBox && (
                      <span className="text-[10px] font-black uppercase tracking-wider bg-amber-50 text-amber-900 border border-amber-200 px-2.5 py-0.5 rounded-full shadow-2xs inline-flex items-center gap-1">
                        <Package className="w-3 h-3 text-amber-700" />
                        <span>Insulated Box (₹{currentUser.lunchBoxDeposit || 699} Deposit Paid)</span>
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT PLAN ACTION BUTTONS (UNIFORM ALIGNED ROW) */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0 lg:justify-end">
            <button
              onClick={onNavigateToPlans}
              className="bg-[#FAF8F2] hover:bg-[#F2E9D5] text-[#0B261A] border border-[#D8C79D] text-[11px] sm:text-xs font-bold px-2.5 sm:px-3.5 py-2 rounded-xl transition-all cursor-pointer shadow-2xs whitespace-nowrap text-center justify-center inline-flex items-center"
            >
              {isUnapprovedPlan ? 'Choose Plan' : 'Change Plan'}
            </button>

            {!isUnapprovedPlan && !isSubscriptionCancelled && !transferredOutSummary && (
              <>
                <button
                  type="button"
                  onClick={() => setShowTransferModal(true)}
                  className="bg-[#EFF6FF] hover:bg-blue-100 text-[#1D4ED8] border border-[#BFDBFE] text-[11px] sm:text-xs font-bold px-2.5 sm:px-3.5 py-2 rounded-xl transition-all cursor-pointer shadow-2xs inline-flex items-center justify-center gap-1 whitespace-nowrap"
                  title="Transfer your active subscription to someone else"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                  <span>Transfer</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowCancelModal(true)}
                  className="bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[11px] sm:text-xs font-bold px-2.5 sm:px-3.5 py-2 rounded-xl transition-all cursor-pointer shadow-2xs inline-flex items-center justify-center gap-1 whitespace-nowrap"
                  title="Cancel your active subscription"
                >
                  <Ban className="w-3.5 h-3.5 shrink-0" />
                  <span>Cancel</span>
                </button>
              </>
            )}

            {!isGuestUser && (
              <button
                type="button"
                onClick={() => setShowDeleteProfileModal(true)}
                className="bg-white hover:bg-red-50 text-red-700 border border-red-200 text-[11px] sm:text-xs font-bold px-2.5 sm:px-3.5 py-2 rounded-xl transition-all cursor-pointer shadow-2xs inline-flex items-center justify-center gap-1 whitespace-nowrap"
                title="Delete your profile & automatically remove from Admin"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span>Delete Profile</span>
              </button>
            )}
          </div>
        </div>

        {/* TIER 2: Full-Width 3+1 Pass Benefit & Active Delivery Location */}
        <div className="pt-3.5 border-t border-[#EFE7D8] space-y-3">
          {/* Stuvvy 3+1 MEAL PASS EXCLUSIVE STATUS BANNER */}
          {(optedPlanName.toLowerCase().includes('3+1') || optedPlanName.toLowerCase().includes('3plus1') || optedPlanName.toLowerCase().includes('meal pass')) && (() => {
            const freeMonthInfo = getFreeMonthStatus(currentUser.startDate);
            return (
              <div className="p-3.5 bg-gradient-to-br from-[#EDF7F0] to-[#FEF7E4] text-[#1A3B2A] rounded-2xl border border-[#C6E1CF] space-y-2 select-none shadow-2xs">
                <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-[#D2E4D8]">
                  <span className="font-mono text-[11px] font-black tracking-widest text-[#144D2E] uppercase">
                    Stuvvy 3+1 MEAL PASS
                  </span>
                  <span className="text-[9px] font-mono font-bold bg-[#FEF0C7] border border-[#E6C26B] text-[#6E470A] px-2 py-0.5 rounded uppercase">
                    4 Months Total Benefit
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                  <div className="p-2 bg-white rounded-xl border border-[#D4E6DA]">
                    <span className="text-[9px] font-mono uppercase text-[#5A6D61] block font-bold">Paid Months</span>
                    <span className="font-black text-[#144D2E] text-xs sm:text-sm">3 MONTHS – PAID</span>
                  </div>

                  <div className="p-2 bg-white rounded-xl border border-[#D4E6DA]">
                    <span className="text-[9px] font-mono uppercase text-[#5A6D61] block font-bold">Reward Month</span>
                    <span className="font-black text-[#1F7A47] text-xs sm:text-sm">4TH MONTH – FREE</span>
                  </div>

                  <div className="p-2 bg-white rounded-xl border border-[#D4E6DA] col-span-2 sm:col-span-1">
                    <span className="text-[9px] font-mono uppercase text-[#5A6D61] block font-bold">Free Meal Pass Status</span>
                    <span className="font-black text-[#144D2E] text-xs sm:text-sm flex items-center gap-1 font-mono">
                      <span className={`w-2 h-2 rounded-full ${freeMonthInfo.status === 'ACTIVE' ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'}`} />
                      <span>{freeMonthInfo.status}</span>
                    </span>
                  </div>
                </div>

                <div className="text-[10px] text-[#456352] font-mono flex flex-wrap items-center justify-between gap-1.5 pt-1">
                  <span>{freeMonthInfo.label}</span>
                  {freeMonthInfo.status === 'UPCOMING' && (
                    <span className="text-[#8C5B12] font-bold">{freeMonthInfo.daysUntilFree} days until 4th month unlocks</span>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Delivery Address Selector if user has multiple locations */}
          {currentUser.addresses && currentUser.addresses.length > 1 ? (
            <div className="space-y-2 w-full">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="text-[11px] font-black uppercase tracking-wider text-[#144D2E] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#1F7A47] shrink-0" />
                  <span>Active Delivery Location</span>
                </div>
                <span className="text-[11px] font-medium text-[#6B7280]">Tap a location to switch delivery drop point</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 w-full">
                {currentUser.addresses.map((locAddr, idx) => {
                  const isSelected = activeAddress.trim() === locAddr.trim();
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setActiveAddress(locAddr);
                        setStatusMessage(`Delivery location switched to Location ${idx + 1}`);
                        setTimeout(() => setStatusMessage(''), 3000);
                      }}
                      className={`p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 text-left w-full ${isSelected
                        ? 'bg-[#DCF2E3] border-2 border-[#227347] text-[#0B261A] shadow-2xs'
                        : 'bg-[#FAF8F2] border-[#E4D9C5] text-[#374151] hover:border-[#82CAA0] hover:bg-white'
                        }`}
                    >
                      <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md shrink-0 mt-0.5 ${isSelected
                        ? 'bg-[#144D2E] text-white'
                        : 'bg-white border border-[#D8C79D] text-[#8C5B12]'
                        }`}>
                        Loc {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold leading-snug break-words">{locAddr}</p>
                      </div>
                      {isSelected && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[#144D2E] shrink-0 mt-0.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#1F7A47]" />
                          <span className="hidden sm:inline">Active</span>
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex items-start sm:items-center gap-2 bg-[#FAF8F2] border border-[#EAE1CF] rounded-xl px-3.5 py-2.5 text-xs text-[#2B3E33] font-medium">
              <MapPin className="w-3.5 h-3.5 text-[#1F7A47] shrink-0 mt-0.5 sm:mt-0" />
              <span className="text-[10px] font-black uppercase tracking-wider text-[#8C5B12] shrink-0">Delivery Address:</span>
              <span className="break-words">{activeAddress || currentUser.address}</span>
            </div>
          )}
        </div>
      </div>

      {showApprovalPopperBanner && (
        <div className="relative overflow-hidden bg-gradient-to-r from-[#DCF2E3] via-[#EDF9F1] to-[#F7EEDB] border-2 border-[#227347] rounded-2xl p-4 sm:p-5 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-left">
            <span className="text-3xl animate-cannon-pop select-none shrink-0" aria-hidden="true">🎉</span>
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-[#144D2E]">
                Payment Approved &amp; Received!
              </div>
              <h3 className="text-sm sm:text-base font-black font-heading text-[#0B261A]">
                Thanks for Subscribing with Stuvvy.in! Official Receipt Unlocked
              </h3>
              <p className="text-xs text-[#2B4635] font-medium">
                Admin has verified your payment. Download your watermarked signed receipt anytime in Plans &amp; Receipts.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowApprovalPopperBanner(false);
                setActiveScreen('subscription-logs');
              }}
              className="px-4 py-2 rounded-xl bg-[#144D2E] hover:bg-[#0B261A] text-white text-xs font-black cursor-pointer shadow-xs"
            >
              Download Receipt →
            </button>
            <button
              type="button"
              onClick={() => setShowApprovalPopperBanner(false)}
              className="px-3 py-2 rounded-xl bg-white/80 hover:bg-white border border-[#82CAA0] text-[#144D2E] text-xs font-bold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {statusMessage && (
        <div className="bg-emerald-600 text-white px-5 py-3 rounded-2xl text-xs font-black shadow-md flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-white" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. ACCOUNT WORKSPACE PILL BAR (CLEAN WRAPPING SO NOTHING IS HIDDEN OFF-SCREEN) */}
      {/* ========================================================================= */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white p-2 rounded-2xl border border-[#EAE6DF] shadow-2xs">
        {[
          { id: 'menu' as AccountSubScreen, label: 'Overview', icon: <User className="w-3.5 h-3.5 shrink-0" /> },
          { id: 'stuvvy-cards' as AccountSubScreen, label: 'Stuvvy Card', icon: <CreditCard className="w-3.5 h-3.5 shrink-0" /> },
          { id: 'calendar-schedule' as AccountSubScreen, label: 'Meal Pause', icon: <PauseCircle className="w-3.5 h-3.5 shrink-0" /> },
          { id: 'delivery-logs' as AccountSubScreen, label: 'Delivery Logs', icon: <Package className="w-3.5 h-3.5 shrink-0" /> },
          { id: 'referrals' as AccountSubScreen, label: 'Refer & Eat ₹200', icon: <Gift className="w-3.5 h-3.5 shrink-0" /> },
          { id: 'notifications' as AccountSubScreen, label: 'Alerts', icon: <Bell className="w-3.5 h-3.5 shrink-0" /> },
          { id: 'subscription-logs' as AccountSubScreen, label: 'Plans & Receipts', icon: <History className="w-3.5 h-3.5 shrink-0" /> },
          { id: 'support' as AccountSubScreen, label: 'Customer Care', icon: <MessageSquare className="w-3.5 h-3.5 shrink-0" /> },
        ].map((tab) => {
          const isSelected = activeScreen === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveScreen(tab.id)}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl text-[13px] flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                isSelected
                  ? 'bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0] font-bold shadow-2xs'
                  : 'text-[#4D6155] font-semibold hover:bg-[#FAF8F2] hover:text-[#144D2E]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 3. CLEAN ACCOUNT QUICK SUMMARY & ACTIONS (FULL DETAILS VIA SIDEBAR) */}
      {activeScreen === 'menu' && (
        <div className="space-y-4">
          {isPendingCheckoutPayment && (
            <LivePaymentVerificationCard
              customerName={currentUser.fullName || 'Subscriber'}
              customerMobile={currentUser.mobileNumber || ''}
              planName={liveRegStatus?.planName || optedPlanName}
              startDate={currentUser.startDate || schedule.startDateStr}
              orderId={liveRegStatus?.paymentReference || customerGatewayOrderId}
              amount={
                Number(String(liveRegStatus?.paymentAmount || userPaidAmountNumber || optedPlanPrice || '0').replace(/[^0-9.]/g, '')) ||
                optedPlanPrice
              }
              upiVpa={liveRegStatus?.upiVpa || 'dustinty1126@okhdfcbank'}
              utrReference={liveRegStatus?.paymentReference}
              initialPaymentState={liveRegStatus?.paymentState || 'payment_verification_pending'}
              initialSubscriptionState={liveRegStatus?.subscriptionState || 'inactive'}
              initialAdminRemarks={liveRegStatus?.adminRemarks}
              onApprovedProceed={() => {
                fetchLiveRegStatus();
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(new CustomEvent('stuvvy-customer-notifications-refresh'));
                }
                setStatusMessage('Payment approved! Happy Fooding, your subscription is now active!');
              }}
              onContinueImmediately={() => {
                onNavigateToPlans();
              }}
              onBrowsePlans={onNavigateToPlans}
              onRetryPayment={() => setShowCustomerPaymentGateway(true)}
              onCancelledSubscription={() => {
                fetchLiveRegStatus();
                onNavigateToPlans();
              }}
            />
          )}

          {isSubscriptionCancelled && (
            <div className="p-4 sm:p-5 rounded-2xl bg-red-50 border border-red-200 text-red-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left">
              <div className="space-y-1">
                <div className="text-[10px] font-black uppercase tracking-wider text-red-700 flex items-center gap-1.5">
                  <Ban className="w-3.5 h-3.5" />
                  <span>
                    Subscription Cancelled •{' '}
                    {cancellationRecord?.performedBy === 'admin'
                      ? 'Cancelled by Stuvvy Admin'
                      : cancellationRecord?.performedBy === 'sheet'
                      ? 'Cancelled in Kitchen Records'
                      : 'Cancelled by Customer'}
                  </span>
                </div>
                <p className="text-xs font-semibold text-red-900">
                  {cancellationRecord
                    ? `Cancelled (${cancellationRecord.reason}). ${cancellationRecord.daysCompleted} delivery day(s) completed (${
                        cancellationRecord.hasCrossedFiveDays ? 'Non-Refundable: 5+ days crossed' : 'Within 5-day window'
                      }).`
                    : 'Your subscription status is marked Cancelled. No upcoming meal deliveries are scheduled.'}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap shrink-0 self-start sm:self-center">
                <button
                  type="button"
                  onClick={() => setShowRetainModal(true)}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retain Plan</span>
                </button>
                <button
                  type="button"
                  onClick={onNavigateToPlans}
                  className="px-4 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] font-black text-xs cursor-pointer"
                >
                  Renew / New Plan
                </button>
              </div>
            </div>
          )}

          {approvedReferralBalance > 0 && (
            <div className="p-4 sm:p-5 rounded-2xl bg-[#ECFDF5] border border-[#BBF7D0] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left shadow-xs">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] flex items-center justify-center shrink-0">
                  <Gift className="w-5 h-5" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs sm:text-sm font-black text-[#0F4F2B]">
                    ₹{approvedReferralBalance.toLocaleString('en-IN')} Refer &amp; Eat Credit in Your Profile ({approvedReferralCount} Approved)
                  </div>
                  <p className="text-[11px] font-medium text-[#0B261A]">
                    {myStuvvyIdSummary ? `Stuvvy ID: ${myStuvvyIdSummary} • ` : ''}
                    Automatically deducted (-₹200) when you upgrade or pay for your next Monthly Plan.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveScreen('referrals')}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#FBF7EE] text-[#0F4F2B] border border-[#BBF7D0] font-bold text-xs cursor-pointer"
                >
                  View Wallet
                </button>
                <button
                  type="button"
                  onClick={onNavigateToPlans}
                  className="px-4 py-2 rounded-xl bg-[#F7D774] hover:bg-[#F2CA52] border border-[#DFB642] text-[#1A3B2A] font-black text-xs cursor-pointer shadow-2xs"
                >
                  Upgrade / Pay Next (-₹200) →
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-left">
            <button
              type="button"
              onClick={() => setActiveScreen('stuvvy-cards')}
              className="bg-white border border-[#E4D9C5] hover:border-[#82CAA0] rounded-2xl p-4 flex items-center justify-between gap-3 transition-all cursor-pointer group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#FEF0C7] border border-[#E6C26B] text-[#6E470A] flex items-center justify-center shrink-0">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div className="min-w-0 text-left">
                  <div className="text-sm font-black font-heading text-[#181A18] truncate">Stuvvy Card</div>
                  <div className="text-[11px] text-[#6B726C] truncate">
                    {loyaltyData ? `${loyaltyData.totalStarsEarned}/12 Stars` : 'Pass & 12 Stars'}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#6B726C] group-hover:text-[#0B261A] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveScreen('calendar-schedule');
                setShowMealPauseModal(true);
              }}
              className="bg-white border border-[#E4D9C5] hover:border-[#EA7317] rounded-2xl p-4 flex items-center justify-between gap-3 transition-all cursor-pointer group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#FFF4E6] text-[#EA7317] border border-[#FADCB9] flex items-center justify-center shrink-0">
                  <PauseCircle className="w-5 h-5" />
                </div>
                <div className="min-w-0 text-left">
                  <div className="text-sm font-black font-heading text-[#181A18] truncate">Meal Pause</div>
                  <div className="text-[11px] text-[#6B726C] truncate">
                    {pauseState?.totalPausedDays ? `${pauseState.totalPausedDays}d Paused` : 'Pause / Unpause'}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#6B726C] group-hover:text-[#EA7317] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setActiveScreen('delivery-logs')}
              className="bg-white border border-[#E4D9C5] hover:border-[#82CAA0] rounded-2xl p-4 flex items-center justify-between gap-3 transition-all cursor-pointer group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#F2E9D5] text-[#0B261A] border border-[#D8C79D] flex items-center justify-center shrink-0">
                  <Package className="w-5 h-5" />
                </div>
                <div className="min-w-0 text-left">
                  <div className="text-sm font-black font-heading text-[#181A18] truncate">Live Delivery Logs</div>
                  <div className="text-[11px] text-[#6B726C] truncate">Live Food Tracking • {deliveryLogs.length} Records</div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#6B726C] group-hover:text-[#0B261A] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setActiveScreen('referrals')}
              className="bg-white border border-[#D49B35]/60 hover:border-[#82CAA0] rounded-2xl p-4 flex items-center justify-between gap-3 transition-all cursor-pointer group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] text-[#0F4F2B] border border-[#BBF7D0] flex items-center justify-center shrink-0">
                  <Gift className="w-5 h-5" />
                </div>
                <div className="min-w-0 text-left">
                  <div className="text-sm font-black font-heading text-[#181A18] truncate">Refer Your Friend</div>
                  <div className="text-[11px] text-[#0F4F2B] font-bold truncate">
                    {approvedReferralBalance > 0
                      ? `₹${approvedReferralBalance} Credit Ready (-₹200)`
                      : 'Earn ₹200 Monthly Discount'}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#6B726C] group-hover:text-[#0B261A] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setActiveScreen('support')}
              className="bg-white border border-[#E4D9C5] hover:border-[#82CAA0] rounded-2xl p-4 flex items-center justify-between gap-3 transition-all cursor-pointer group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#EEF5FF] text-[#1E56A0] border border-[#D4E4FC] flex items-center justify-center shrink-0">
                  <Phone className="w-5 h-5" />
                </div>
                <div className="min-w-0 text-left">
                  <div className="text-sm font-black font-heading text-[#181A18] truncate">Customer Care</div>
                  <div className="text-[11px] text-[#6B726C] truncate">Support Concierge</div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#6B726C] group-hover:text-[#0B261A] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveScreen('subscription-logs');
                if (!isGuestUser) fetchCustomerReceipts();
              }}
              className="bg-white border border-[#E4D9C5] hover:border-[#82CAA0] rounded-2xl p-4 flex items-center justify-between gap-3 transition-all cursor-pointer group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#EDF7F0] text-[#144D2E] border border-[#B8DEC5] flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0 text-left">
                  <div className="text-sm font-black font-heading text-[#181A18] truncate">Payment Receipts</div>
                  <div className="text-[11px] text-[#0F4F2B] font-bold truncate">
                    {customerReceipts.length > 0
                      ? `${customerReceipts.length} Verified Receipt${customerReceipts.length > 1 ? 's' : ''} • Download PNG`
                      : 'Plan History & Official Receipts'}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#6B726C] group-hover:text-[#0B261A] shrink-0" />
            </button>
          </div>

          {!isGuestUser && !isSubscriptionCancelled && (
            <CustomerLiveTrackCard
              customerName={currentUser.fullName}
              customerMobile={currentUser.mobileNumber}
            />
          )}

          {/* Customer Community Verified Reviews */}
          <div className="bg-[#FAF8F2]/60 border border-[#E4D9C5] rounded-2xl p-4 sm:p-6">
            <CustomerReviewsCarousel
              variant="compact"
              eyebrow="Stuvvy Community • Verified Reviews"
              title="What Subscribers Say About Stuvvy"
              subtitle="Browse verified reviews from fellow subscribers across Coimbatore."
            />
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. SUB-SCREEN: Stuvvy CARDS                                               */}
      {/* ========================================================================= */}
      {activeScreen === 'stuvvy-cards' && (
        <div id="stuvvy-card-section" className="space-y-6">
          <div className="bg-white border border-[#F2E9D5] rounded-3xl p-5 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F2E9D5] pb-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold font-heading text-[#0B261A] flex items-center gap-2">
                  <CreditCard className="w-6 h-6 text-[#0B261A]" />
                  <span>Digital Stuvvy Subscriber Card</span>
                </h2>
                <p className="text-xs text-[#777B70] font-medium">
                  Your official membership pass &amp; consecutive monthly 12-Star reward tracker.
                </p>
              </div>

              <span className="text-[10px] font-black uppercase tracking-wider bg-[#F2E9D5] text-[#0B261A] px-3 py-1 rounded-full border border-[#D49B35]/50 self-start sm:self-center">
                Member ID Verified
              </span>
            </div>

            {isUnapprovedPlan ? (
              <div className="p-6 rounded-2xl border border-[#E4D9C5] bg-[#FAF8F2] text-center space-y-3">
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold">
                  No Active Plan Yet
                </span>
                <h3 className="text-base font-black font-heading text-[#0B261A]">
                  Your Stuvvy Pass Activates After Payment
                </h3>
                <p className="text-xs text-[#4D6155] max-w-md mx-auto">
                  Once your meal plan payment is completed and verified, your Stuvvy Pass card and star milestones appear here automatically.
                </p>
                <button
                  type="button"
                  onClick={onNavigateToPlans}
                  className="px-4 py-2 rounded-xl bg-[#144D2E] hover:bg-[#0B261A] text-white text-xs font-bold cursor-pointer"
                >
                  Browse Meal Plans
                </button>
              </div>
            ) : (
              <>
                {/* 3D TWO-SIDED SUBSCRIBER PASS */}
                <StuvvyCard
                  fullName={currentUser.fullName}
                  mobileNumber={currentUser.mobileNumber}
                  planName={optedPlanName}
                  startDateStr={schedule.startDateStr}
                  endDateStr={schedule.endDateStr}
                  status={isSubscriptionCancelled ? 'Cancelled' : schedule.status}
                  loyalty={loyaltyData}
                  claims={loyaltyClaims}
                />

                {/* INTERACTIVE LOYALTY LEDGER & FREE MEAL PASS CLAIM */}
                <StuvvyStarRewards
                  mobileNumber={currentUser.mobileNumber}
                  loyalty={loyaltyData}
                  claims={loyaltyClaims}
                  onClaimSuccess={(updatedClaims) => {
                    setLoyaltyClaims(updatedClaims);
                    fetchCustomerLoyalty(currentUser.mobileNumber);
                  }}
                />
              </>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. SUB-SCREEN: SUBSCRIBER ORDER & DELIVERY LOGS (SUBSCRIBED DATES ONLY)     */}
      {/* ========================================================================= */}
      {activeScreen === 'delivery-logs' && (
        <div className="space-y-6">
          {/* TOP SUMMARY CARD */}
          <div className="bg-white border border-[#E4D9C5] rounded-2xl p-4 sm:p-8 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-100 pb-4 text-left">
              <div>
                <h2 className="text-xl sm:text-2xl font-black font-heading text-zinc-950 flex items-center gap-2">
                  <Package className="w-6 h-6 text-blue-700" />
                  <span>Live Delivery Tracker</span>
                </h2>
                <p className="text-xs text-zinc-500 font-medium mt-0.5">
                  Track your live food delivery route in real time and review meal handover receipts for your active {optedPlanName} subscription.
                </p>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-center">
                <span className="text-[10px] font-black uppercase tracking-wider bg-blue-100 text-blue-900 px-3 py-1 rounded-full border border-blue-200">
                  Subscribed Dates Only
                </span>
              </div>
            </div>

            {isUnapprovedPlan ? (
              <div className="p-5 rounded-2xl border border-[#E4D9C5] bg-[#FAF8F2] text-center space-y-2.5">
                <p className="text-xs font-bold text-[#0B261A]">
                  No active deliveries yet. Your daily meal schedule starts after payment verification.
                </p>
                <button
                  type="button"
                  onClick={onNavigateToPlans}
                  className="px-4 py-2 rounded-xl bg-[#144D2E] hover:bg-[#0B261A] text-white text-xs font-bold cursor-pointer"
                >
                  Choose a Meal Plan
                </button>
              </div>
            ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-left">
              <div className="p-4 rounded-2xl bg-zinc-50 border border-[#E4D9C5]">
                <div className="text-[10px] font-black uppercase text-zinc-400">Total Subscribed Meals</div>
                <div className="text-lg font-black text-zinc-900 mt-0.5">
                  {subscribedDaysList.length} Meals
                  {manualExtraTotalMeals > 0 && (
                    <span className="ml-1.5 text-xs font-extrabold text-[#0F4F2B]">
                      + {manualExtraTotalMeals} Extra
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-zinc-500 mt-0.5">{schedule.startDateStr} – {schedule.endDateStr}</div>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/80">
                <div className="text-[10px] font-black uppercase text-emerald-800">Delivered So Far</div>
                <div className="text-lg font-black text-emerald-950 mt-0.5">
                  {subscribedDaysList.filter(d => d.isPast).length} Days
                  {manualExtraDeliveredMeals > 0 && (
                    <span className="ml-1.5 text-xs font-extrabold text-emerald-700">
                      + {manualExtraDeliveredMeals} Extra Meals
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-emerald-700 mt-0.5">Verified delivery log history</div>
              </div>

              <div className="p-4 rounded-2xl bg-[#F2E9D5] border border-[#D8C79D]">
                <div className="text-[10px] font-black uppercase text-[#1A5D30]">Upcoming Remaining</div>
                <div className="text-lg font-black text-[#102A18] mt-0.5">{schedule.remainingDays} Days</div>
                <div className="text-[10px] text-[#0B261A] mt-0.5">Scheduled daily in Coimbatore</div>
              </div>
            </div>
            )}
          </div>

          {/* LIVE FOOD TRACKING INSIDE DELIVERY LOGS */}
          {!isGuestUser && !isSubscriptionCancelled && (
            <CustomerLiveTrackCard
              customerName={currentUser.fullName}
              customerMobile={currentUser.mobileNumber}
            />
          )}

          {/* MANUAL & EXTRA-DAY / BULK DELIVERIES */}
          {manualExtraDeliveries.length > 0 && (
            <div className="bg-white border border-[#D49B35]/60 rounded-2xl p-4 sm:p-8 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-100 pb-3 text-left">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-black font-heading text-[#0B261A]">
                      Extra-Day &amp; Manual Deliveries
                    </h3>
                    <span className="text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 rounded-full">
                      {manualExtraTotalMeals} Extra Meal{manualExtraTotalMeals !== 1 ? 's' : ''}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Additional 1–2 day deliveries or custom bulk orders arranged by Stuvvy Kitchen outside your regular plan schedule.
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                {manualExtraDeliveries.map((mLog) => {
                  const qty = Math.max(1, Number(mLog.mealQuantity) || 1);
                  const isDel = mLog.status === 'delivered';
                  const isOut = mLog.status === 'out_for_delivery';
                  const isNotRec = mLog.status === 'not_received';
                  return (
                    <div
                      key={mLog.id}
                      className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left ${
                        isDel
                          ? 'bg-emerald-50/70 border-emerald-200'
                          : isOut
                          ? 'bg-[#EAF7EE] border-[#C9E7D2]'
                          : isNotRec
                          ? 'bg-red-50/70 border-red-200'
                          : 'bg-[#FBF7EE] border-[#E4D9C5]'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-black text-[#0B261A]">
                            {formatDisplayDate(parseDateFlexible(mLog.date))}
                          </span>
                          <span className="text-[10px] font-black uppercase bg-white text-[#0B261A] px-2 py-0.5 rounded-md border border-[#D4CEBF]">
                            {mLog.mealSession}
                          </span>
                          {qty > 1 ? (
                            <span className="text-[10px] font-black uppercase bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-full">
                              BULK ×{qty} MEALS
                            </span>
                          ) : (
                            <span className="text-[10px] font-black uppercase bg-[#ECFDF5] text-[#0F4F2B] border border-[#BBF7D0] px-2 py-0.5 rounded-full">
                              EXTRA DAY
                            </span>
                          )}
                          {mLog.manualOrderAmount && mLog.manualOrderAmount > 0 && (
                            <span className="text-[10px] font-mono font-bold text-[#525B55]">
                              • ₹{mLog.manualOrderAmount}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-zinc-600 flex items-center gap-1.5 font-medium">
                          <Utensils className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                          <span className="truncate">{mLog.deliveryAddress || activeAddress || currentUser.address}</span>
                        </div>
                        {mLog.recipientNote && (
                          <div className="text-[11px] font-semibold text-[#0F4F2B]">
                            Note: {mLog.recipientNote}
                          </div>
                        )}
                      </div>

                      <div className="shrink-0 self-start sm:self-center">
                        {isDel ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-black">
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                            <span>Delivered{mLog.deliveredAt ? ` (${mLog.deliveredAt})` : ''}</span>
                          </span>
                        ) : isOut ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-xs font-black">
                            <Truck className="w-3.5 h-3.5" />
                            <span>Out for Delivery</span>
                          </span>
                        ) : isNotRec ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-black">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>Not Delivered</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#D4CEBF] text-zinc-700 text-xs font-bold">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Scheduled / Pending</span>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SUBSCRIBED DATES LOGS LIST */}
          <div className="bg-white border border-[#E4D9C5] rounded-2xl p-4 sm:p-8 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3 text-left">
              <div>
                <h3 className="text-base font-black font-heading text-zinc-950">
                  Daily Delivery Timeline
                </h3>
                <p className="text-xs text-zinc-500">
                  Showing all {subscribedDaysList.length} days of your subscribed plan.
                </p>
              </div>
              <span className="text-[10px] font-mono text-zinc-400 font-bold">
                Pass: STV-2026-{currentUser.mobileNumber?.slice(-4) || '6064'}
              </span>
            </div>

            {/* DESKTOP ALIGNED TABLE */}
            <div className="hidden md:block overflow-x-auto border border-[#E4D9C5] rounded-2xl bg-white">
              <table className="w-full border-collapse text-left table-auto">
                <thead>
                  <tr className="bg-[#F2E9D5] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                    <th className="py-3 px-4 w-[200px]">Schedule Date</th>
                    <th className="py-3 px-4">Delivery Destination</th>
                    <th className="py-3 px-4 w-[250px]">Meal Delivery Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2E9D5]">
                  {subscribedDaysList.map((item) => {
                    const log = item.matchingLog;
                    const isDelivered = log?.status === 'delivered' || (item.isPast && !log);
                    const isNotDelivered = log?.status === 'not_received';

                    return (
                      <tr
                        key={`tbl-${item.dayIndex}`}
                        className={`align-top transition-colors ${
                          isNotDelivered
                            ? 'bg-red-50/40'
                            : item.isToday
                            ? 'bg-[#F2E9D5]/45'
                            : isDelivered
                            ? 'bg-zinc-50/50'
                            : 'bg-white hover:bg-[#FBF7EE]'
                        }`}
                      >
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5 flex-wrap mb-1">
                            <span className="text-[10px] font-mono font-black uppercase tracking-wider bg-zinc-200/80 text-zinc-800 px-2 py-0.5 rounded-md">
                              Meal #{item.dayIndex}
                            </span>
                            <span className="text-[11px] font-bold text-zinc-500">{item.dayOfWeek}</span>
                            {item.isExtendedDay && (
                              <span className="text-[9px] font-black uppercase bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-full">
                                Extended (Paused Carryover)
                              </span>
                            )}
                            {item.isToday && (
                              <span className="text-[9px] font-black uppercase bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] px-2 py-0.5 rounded-full animate-pulse">
                                Today
                              </span>
                            )}
                          </div>
                          <div className={`text-sm font-black font-heading ${isDelivered ? 'text-zinc-500' : 'text-zinc-950'}`}>
                            {item.displayDate}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 min-w-0">
                          <div className="text-xs text-zinc-700 flex items-center gap-1.5 font-semibold">
                            <Utensils className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                            <span>Daily Meal Box (Home-Style Preparation)</span>
                          </div>
                          <div className="text-[11px] text-zinc-500 mt-1 truncate" title={activeAddress || currentUser.address}>
                            {activeAddress || currentUser.address}
                          </div>
                          {log?.recipientNote && (
                            <div className="text-[11px] text-emerald-800 font-bold bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 inline-block mt-1.5">
                              ✓ Receipt: {log.recipientNote}
                            </div>
                          )}
                          {log?.issueReason && (
                            <div className="text-[11px] text-red-800 font-bold bg-red-100/80 px-2.5 py-1 rounded-lg border border-red-300 inline-block mt-1.5">
                              ⚠️ Issue note: {log.issueReason}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex flex-col gap-1.5">
                            {getScheduledMealsForDate(item.dateStr, currentUser.requestedMeals).map((session) => {
                              const sLog = deliveryLogs.find(
                                (l) => !l.isManualEntry && l.date === item.dateStr && (l.mealSession || '').toLowerCase() === session.toLowerCase()
                              );
                              const mealPausedBySchedule = isMealPausedOnDate(
                                pauseState,
                                item.dateStr,
                                session,
                                currentUser.requestedMeals
                              );
                              let sDel = false;
                              let sCan = false;
                              let sOut = false;
                              let sTime = '';

                              if (mealPausedBySchedule) {
                                sCan = true;
                              } else if (sLog) {
                                if (sLog.status === 'delivered') {
                                  sDel = true;
                                  sTime = sLog.deliveredAt || '';
                                } else if (sLog.status === 'paused' || sLog.status === 'not_received') {
                                  sCan = true;
                                } else if (sLog.status === 'out_for_delivery') {
                                  sOut = true;
                                } else {
                                  sDel = item.isPast;
                                }
                              } else {
                                sDel = item.isPast;
                              }

                              return (
                                <div
                                  key={session}
                                  className={`flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg text-xs border ${
                                    sDel
                                      ? 'bg-emerald-50 border-emerald-200 text-emerald-950 font-bold'
                                      : sCan
                                      ? 'bg-red-50 border-red-200 text-red-950 font-bold'
                                      : sOut
                                      ? 'bg-[#EAF7EE] border-[#82CAA0]/40 text-[#102A18] font-bold'
                                      : 'bg-zinc-50 border-zinc-200 text-zinc-500 font-medium'
                                  }`}
                                >
                                  <span className="text-[11px] font-extrabold uppercase tracking-wide">{session}</span>
                                  <div className="flex items-center gap-1">
                                    {sDel && (
                                      <span className="inline-flex items-center gap-1 text-emerald-700 font-black text-[10px]" title={sTime ? `Delivered at ${sTime}` : 'Delivered'}>
                                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                                        {sTime && <span>{sTime}</span>}
                                      </span>
                                    )}
                                    {sCan && (
                                      <span className="inline-flex items-center gap-1 text-red-600 font-black text-[10px]">
                                        <X className="w-3.5 h-3.5 stroke-[3]" />
                                        <span>Paused</span>
                                      </span>
                                    )}
                                    {sOut && (
                                      <span className="inline-flex items-center gap-1 text-[#134E26] font-black text-[10px] whitespace-nowrap" title="Out for Delivery">
                                        <Truck className="w-3.5 h-3.5 shrink-0" />
                                        <span>Out</span>
                                      </span>
                                    )}
                                    {!sDel && !sCan && !sOut && (
                                      <span className="inline-flex items-center text-zinc-400 font-medium text-[10px]">
                                        <Clock className="w-3.5 h-3.5 text-zinc-400" />
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* MOBILE STACKED CARDS */}
            <div className="md:hidden space-y-3">
              {subscribedDaysList.map((item) => {
                const log = item.matchingLog;
                const isDelivered = log?.status === 'delivered' || (item.isPast && !log);
                const isNotDelivered = log?.status === 'not_received';
                const isOutForDelivery = log?.status === 'out_for_delivery';
                const isPausedLog = log?.status === 'paused';

                return (
                  <div
                    key={item.dayIndex}
                    className={`p-4 rounded-2xl border transition-all text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${isNotDelivered
                        ? 'bg-red-50/70 border-red-200'
                        : item.isToday
                          ? 'bg-[#F2E9D5] border-[#D8C79D] shadow-xs'
                          : isDelivered
                            ? 'bg-zinc-50/90 border-[#E4D9C5] hover:bg-zinc-100/70'
                            : 'bg-white border-[#E4D9C5]'
                      }`}
                  >
                    {/* LEFT: DAY NUMBER, DATE, DISH INFO */}
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono font-black uppercase tracking-wider bg-zinc-200/80 text-zinc-800 px-2 py-0.5 rounded-md">
                          Meal #{item.dayIndex}
                        </span>
                        <span className="text-xs font-bold text-zinc-400">
                          {item.dayOfWeek}
                        </span>
                        {item.isExtendedDay && (
                          <span className="text-[9px] font-black uppercase bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-full">
                            Extended
                          </span>
                        )}
                        {item.isToday && (
                          <span className="text-[9px] font-black uppercase bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] px-2 py-0.5 rounded-full animate-pulse">
                            Today
                          </span>
                        )}
                      </div>

                      <div className={`text-sm font-black font-heading ${isDelivered
                          ? 'line-through decoration-zinc-400 font-bold text-zinc-400'
                          : 'text-zinc-950'
                        }`}>
                        {item.displayDate}
                      </div>

                      <div className="text-xs text-zinc-600 flex items-center gap-1.5 font-medium flex-wrap">
                        <Utensils className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                        <span>Lunch Feast Box (Fresh Stone-Ground Meals)</span>
                        <span>•</span>
                        <span className="truncate max-w-[240px] text-zinc-500">
                          {activeAddress || currentUser.address}
                        </span>
                      </div>

                      {/* RECEIPT NOTE OR ISSUE REASON IF LOGGED */}
                      {log?.recipientNote && (
                        <div className="text-[11px] text-emerald-800 font-bold bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 inline-block mt-1">
                          ✓ Receipt: {log.recipientNote}
                        </div>
                      )}
                      {log?.issueReason && (
                        <div className="text-[11px] text-red-800 font-bold bg-red-100/80 px-2.5 py-1 rounded-lg border border-red-300 inline-block mt-1">
                          ⚠️ Issue note: {log.issueReason}
                        </div>
                      )}
                    </div>

                    {/* RIGHT: SCHEDULED MEAL STATUS LADDER (SUNDAY = LUNCH ONLY, MEAL-WISE PAUSE SYNCED) */}
                    <div className="flex flex-col gap-1.5 shrink-0 min-w-[140px] sm:min-w-[165px] self-start sm:self-center">
                      {getScheduledMealsForDate(item.dateStr, currentUser.requestedMeals).map((session) => {
                        const sLog = deliveryLogs.find(
                          (l) => !l.isManualEntry && l.date === item.dateStr && (l.mealSession || '').toLowerCase() === session.toLowerCase()
                        );
                        const mealPausedBySchedule = isMealPausedOnDate(
                          pauseState,
                          item.dateStr,
                          session,
                          currentUser.requestedMeals
                        );
                        let isDelivered = false;
                        let isCanceled = false;
                        let isOut = false;
                        let sessionTime = '';

                        if (mealPausedBySchedule) {
                          isCanceled = true;
                        } else if (sLog) {
                          if (sLog.status === 'delivered') {
                            isDelivered = true;
                            sessionTime = sLog.deliveredAt || '';
                          } else if (sLog.status === 'paused' || sLog.status === 'not_received') {
                            isCanceled = true;
                          } else if (sLog.status === 'out_for_delivery') {
                            isOut = true;
                          } else {
                            isDelivered = item.isPast;
                          }
                        } else {
                          isDelivered = item.isPast;
                        }

                        return (
                          <div
                            key={session}
                            className={`flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg text-xs border transition-all ${isDelivered
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-950 font-bold'
                                : isCanceled
                                  ? 'bg-red-50 border-red-200 text-red-950 font-bold'
                                  : isOut
                                    ? 'bg-[#F2E9D5] border-[#D8C79D] text-[#102A18] font-bold'
                                    : 'bg-zinc-50 border-zinc-200 text-zinc-500 font-medium'
                              }`}
                          >
                            <span className="text-[11px] font-extrabold uppercase tracking-wide">
                              {session}
                            </span>

                            <div className="flex items-center gap-1">
                              {isDelivered && (
                                <span className="inline-flex items-center text-emerald-600 font-black" title={sessionTime ? `Delivered at ${sessionTime}` : 'Delivered'}>
                                  <Check className="w-4 h-4 stroke-[3]" />
                                </span>
                              )}
                              {isCanceled && (
                                <span className="inline-flex items-center text-red-600 font-black" title="Canceled / Paused">
                                  <X className="w-4 h-4 stroke-[3]" />
                                </span>
                              )}
                              {isOut && (
                                <span className="inline-flex items-center gap-1 text-[#134E26] font-black text-[10px] whitespace-nowrap" title="Out for Delivery">
                                  <Truck className="w-3.5 h-3.5 shrink-0" />
                                  <span>Out</span>
                                </span>
                              )}
                              {!isDelivered && !isCanceled && !isOut && (
                                <span className="inline-flex items-center text-zinc-400 font-medium text-[10px]" title="Scheduled">
                                  <Clock className="w-3.5 h-3.5 text-zinc-400" />
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                  </div>
                );
              })}
            </div>

            {/* EMERGENCY CONTACT / KITCHEN ASSISTANCE */}
            <div className="pt-4 border-t border-zinc-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-zinc-600">
                <Phone className="w-4 h-4 text-orange-500 shrink-0" />
                <span>Need delivery help or custom timing? Central Kitchen Hotline:</span>
                <strong className="text-zinc-950 font-black">+91 9344795832</strong>
              </div>

              <a
                href="https://wa.me/919344795832"
                target="_blank"
                rel="noreferrer"
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-black px-4 py-2 rounded-xl transition-all shadow-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>WhatsApp Kitchen Manager</span>
              </a>
            </div>

          </div>

        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. SUB-SCREEN: MERGED DELIVERY CALENDAR & SUBSCRIPTION SCHEDULE           */}
      {/* ========================================================================= */}
      {activeScreen === 'calendar-schedule' && (
        <div className="space-y-6">
          {isUnapprovedPlan ? (
            <div className="bg-white border border-[#E4D9C5] rounded-2xl p-6 sm:p-8 shadow-sm text-center space-y-3">
              <span className="text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full border border-amber-300 bg-amber-50 text-amber-900">
                No Active Subscription Plan
              </span>
              <h2 className="text-xl sm:text-2xl font-black font-heading text-[#0B261A]">
                {isPendingCheckoutPayment ? 'Awaiting Payment Verification' : 'Choose a Meal Plan to Start'}
              </h2>
              <p className="text-xs text-[#4D6155] max-w-md mx-auto">
                Your meal schedule, pause controls, and delivery dates unlock automatically after your subscription payment is confirmed.
              </p>
              <button
                type="button"
                onClick={onNavigateToPlans}
                className="px-4 py-2.5 rounded-xl bg-[#144D2E] hover:bg-[#0B261A] text-white text-xs font-bold cursor-pointer"
              >
                Explore Meal Plans
              </button>
            </div>
          ) : (
          <div className="bg-white border border-[#E4D9C5] rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                  <span
                    className="text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full border border-[#D8C79D] bg-[#F2E9D5] text-[#0B261A]"
                  >
                    {pauseState && pauseState.activePausedDates.length > 0
                      ? `MEAL PAUSES ACTIVE (${pauseState.activePausedDates.length} DATE${pauseState.activePausedDates.length > 1 ? 'S' : ''})`
                      : `${schedule.status.toUpperCase()} & PAID`}
                  </span>
                  <span className="text-xs font-bold text-zinc-500">Sun: Lunch Only</span>
                  {pauseState && pauseState.totalPausedDays > 0 && (
                    <span className="text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-emerald-600" />
                      +{pauseState.totalPausedDays} Day Extension Applied
                    </span>
                  )}
                </div>

                <h2 className="text-2xl sm:text-3xl font-black font-heading text-zinc-950 flex items-baseline gap-2 flex-wrap">
                  <span>{optedPlanName.toUpperCase()}</span>
                  <span className="text-lg text-emerald-700 font-bold">
                    (₹{userPaidAmountNumber || optedPlanPrice} {currentUser.paymentStatus || 'PAID'})
                  </span>
                </h2>

                <p className="text-xs text-zinc-500 font-medium mt-1">
                  {schedule.statusMessage}
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap self-start sm:self-center">
                {!isSubscriptionCancelled && (
                  <button
                    type="button"
                    onClick={() => setShowMealPauseModal(true)}
                    className="px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 shadow-2xs cursor-pointer border border-[#D8C79D] bg-[#F2E9D5] hover:bg-[#DCF1E3] text-[#102A18]"
                    title="Select dates on calendar to pause or unpause meals and manage subscription validity"
                  >
                    <PauseCircle className="w-4 h-4 text-[#0B261A]" />
                    <span>{pauseState?.totalPausedDays ? 'Pause / Unpause Meals' : 'Pause Meals & Extend Plan'}</span>
                    {pauseState?.totalPausedDays ? (
                      <span className="text-[10px] bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] px-2 py-0.5 rounded-full font-mono">
                        +{pauseState.totalPausedDays}d
                      </span>
                    ) : null}
                  </button>
                )}

                {!isSubscriptionCancelled && !transferredOutSummary ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowTransferModal(true)}
                      className="px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-blue-100 text-[#1D4ED8]"
                      title="Transfer subscription to another person instead of cancelling"
                    >
                      <ArrowLeftRight className="w-4 h-4" />
                      <span>Transfer Subscription</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCancelModal(true)}
                      className="px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer border border-red-200 bg-red-50 hover:bg-red-100 text-red-700"
                      title="Cancel subscription & review refund policy"
                    >
                      <Ban className="w-4 h-4 text-red-600" />
                      <span>Cancel Subscription</span>
                    </button>
                  </>
                ) : transferredOutSummary ? (
                  <span className="px-4 py-2.5 rounded-xl text-xs font-black uppercase border border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8] flex items-center gap-1.5">
                    <ArrowLeftRight className="w-4 h-4" />
                    <span>TRANSFERRED TO {transferredOutSummary.toName.toUpperCase()}</span>
                  </span>
                ) : (
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setShowRetainModal(true)}
                      className="px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white"
                      title="Cancelled by mistake? Retain your existing subscription & resume deliveries"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Retain Subscription</span>
                    </button>
                    <span className="px-4 py-2.5 rounded-xl text-xs font-black uppercase border border-red-700 bg-red-600 text-white flex items-center gap-1.5">
                      <Ban className="w-4 h-4" />
                      <span>CANCELLED</span>
                    </span>
                  </div>
                )}
              </div>
            </div>

            {isSubscriptionCancelled && (
              <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-black uppercase tracking-wider text-red-700 flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>STATUS: CANCELLED</span>
                  </div>
                  <p className="text-xs font-semibold text-red-900">
                    {cancellationRecord
                      ? `Completed Days: ${cancellationRecord.daysCompleted} • Refund Eligible: ₹${(cancellationRecord.refundableAmount ?? 0).toLocaleString('en-IN')}${
                          cancellationRecord.tiffinBoxDeposit
                            ? ` (Includes ₹${cancellationRecord.tiffinBoxDeposit.toLocaleString('en-IN')} insulated box deposit, refundable on box return)`
                            : ''
                        } • No further meals will be dispatched.`
                      : 'This subscription status is CANCELLED. No further meals will be dispatched.'}
                  </p>
                </div>
                {cancellationRecord?.cancelledAt && (
                  <span className="text-[10px] font-mono font-bold text-red-700 bg-white px-2.5 py-1 rounded-lg border border-red-200 shrink-0">
                    {formatDisplayDate(parseDateFlexible(cancellationRecord.cancelledAt))}
                  </span>
                )}
              </div>
            )}

            {/* RETAIN MISTAKEN CANCELLATION CONFIRMATION MODAL (CUSTOMER APP) */}
            {showRetainModal && (
              <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center pt-[max(12px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))] px-3 sm:p-4 overflow-y-auto">
                <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 border border-emerald-200 shadow-2xl space-y-4 text-left max-h-[calc(100dvh-24px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] overflow-y-auto my-auto">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-emerald-800">
                      <RotateCcw className="w-5 h-5" />
                      <h3 className="text-base font-black font-heading text-zinc-950">
                        Retain Your Stuvvy Subscription?
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowRetainModal(false)}
                      className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-zinc-600">
                    Retaining <strong>{optedPlanName}</strong> will restore active status and resume upcoming deliveries.
                  </p>
                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      disabled={retainingSubscription}
                      onClick={() => setShowRetainModal(false)}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-100 text-zinc-700 cursor-pointer"
                    >
                      Go Back
                    </button>
                    <button
                      type="button"
                      disabled={retainingSubscription}
                      onClick={handleRetainCancelledSubscription}
                      className="px-4 py-2 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-50"
                    >
                      {retainingSubscription ? 'Restoring Plan...' : 'Yes, Retain Subscription'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ON-SCREEN CONFIRMATION NOTIFICATION (REQUIREMENT 8) */}
            {pauseSuccessNotification && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 flex items-start gap-3 shadow-2xs">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <div className="text-xs font-black uppercase tracking-wider text-emerald-800">
                    {pauseSuccessNotification.toLowerCase().includes('resume') ? 'Meals Unpaused & Resumed' : 'Meal Pause Request Confirmed'}
                  </div>
                  <p className="text-xs font-semibold mt-0.5">
                    {pauseSuccessNotification}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPauseSuccessNotification('')}
                  className="text-emerald-700 hover:text-emerald-950 text-xs font-bold"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* 4-METRIC GRID: PURCHASE DATE, START DATE, END DATE, REMAINING DAYS */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-zinc-100 text-xs">
              <div className="p-4 rounded-2xl bg-zinc-50/80 border border-[#E4D9C5]">
                <div className="text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 text-zinc-500">
                  <Calendar className="w-3.5 h-3.5 text-[#1D6D36]" />
                  <span>Purchase Date</span>
                </div>
                <div className="font-black text-zinc-900 text-base mt-1">{schedule.purchaseDateStr}</div>
                <div className="text-[10px] text-zinc-400 mt-0.5">Payment Verified</div>
              </div>

              <div className="p-4 rounded-2xl bg-[#F2E9D5] border border-[#D8C79D]">
                <div className="text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 text-[#1A5D30]">
                  <CalendarRange className="w-3.5 h-3.5 text-[#0B261A]" />
                  <span>Delivery Start Date</span>
                </div>
                <div className="font-black text-[#102A18] text-base mt-1">{schedule.startDateStr}</div>
                <div className="text-[10px] text-[#1D6D36] mt-0.5">Selected First Meal</div>
              </div>

              <div className="p-4 rounded-2xl bg-zinc-50/80 border border-[#E4D9C5]">
                <div className="text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 text-zinc-500">
                  <Calendar className="w-3.5 h-3.5 text-[#1D6D36]" />
                  <span>Subscription End Date</span>
                </div>
                <div className="font-black text-zinc-900 text-base mt-1 flex items-baseline gap-1.5 flex-wrap">
                  <span>{schedule.endDateStr}</span>
                  {pauseState && pauseState.totalPausedDays > 0 && (
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.2 rounded font-mono">
                      +{pauseState.totalPausedDays}d
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-zinc-400 mt-0.5">
                  {pauseState && pauseState.totalPausedDays > 0 ? (
                    <span className="text-emerald-700 font-medium">Orig: {schedule.originalEndDateStr}</span>
                  ) : (
                    <span>{schedule.durationDays}-Day Period</span>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-zinc-50/80 border border-[#E4D9C5]">
                <div className="text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 text-zinc-500">
                  <Timer className="w-3.5 h-3.5 text-[#1D6D36]" />
                  <span>Remaining Days</span>
                </div>
                <div className="font-black text-zinc-900 text-base mt-1">{schedule.remainingDays} Days</div>
                <div className="text-[10px] text-zinc-400 mt-0.5">{schedule.progressPercent}% of cycle active</div>
              </div>
            </div>

            {/* PROGRESS BAR */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-zinc-600">
                <span className="min-w-0">Cycle Progress ({schedule.elapsedDays} of {schedule.durationDays} days completed)</span>
                <span className="text-zinc-900 font-black shrink-0">{schedule.progressPercent}%</span>
              </div>
              <div className="w-full rounded-full h-2.5 overflow-hidden bg-zinc-100 border border-zinc-200">
                <div
                  className="h-2.5 rounded-full transition-all duration-700"
                  style={{
                    width: `${schedule.progressPercent}%`,
                    background: 'linear-gradient(90deg, #6A13F5 0%, #A855F7 100%)'
                  }}
                />
              </div>
            </div>
          </div>
          )}

          {/* TRAIN-ROUTE SUBSCRIPTION JOURNEY TIMELINE */}
          {!isUnapprovedPlan && (
          <>
          <TrainRouteTimeline
            customerName={currentUser.fullName}
            planName={optedPlanName}
            startDateInput={currentUser.startDate || new Date()}
            originalEndDateInput={schedule.originalEndDateStr}
            currentEndDateInput={schedule.endDateStr}
            pauseState={pauseState}
            pastPlans={(currentUser.subscriptionHistory || [])
              .filter((h: any) => !h.isLatest && h.plan)
              .map((h: any) => ({
                planName: h.plan,
                startDateDisplay: formatDisplayDate(parseDateFlexible(h.startDate)),
                endDateDisplay: formatDisplayDate(parseDateFlexible(h.endDate || h.startDate)),
              }))}
            onUndoPauseDates={async (datesToResume) => {
              const res = await fetch('/api/meal-pauses', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  customerMobile: currentUser.mobileNumber,
                  datesToResume,
                  performedBy: 'customer',
                  performerName: `Customer (${currentUser.fullName})`,
                  reason: 'Resumed from Train-Route Timeline',
                }),
              });
              const data = await res.json();
              if (data?.success && data.state) {
                setPauseState(data.state);
              }
            }}
          />

          {/* BOTTOM CARD: FULL 30-DAY DELIVERY TRACKING CALENDAR */}
          <SubscriptionCalendar
            totalRangeDays={schedule.durationDays}
            ratePerDay={currentPlan.ratePerDay}
            isPaid={!isUnapprovedPlan}
            startDate={currentUser.startDate}
            endDate={schedule.endDateStr}
            planName={optedPlanName}
            deliveredDates={Array.from(
              new Set([
                ...deliveryLogs.filter((l) => l.status === 'delivered').map((l) => l.date),
                ...(currentUser.orderStatus?.toLowerCase().includes('delivered') && currentUser.startDate
                  ? [(() => {
                    const d = parseDateFlexible(currentUser.startDate);
                    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                  })()]
                  : [])
              ])
            )}
            notDeliveredDates={Array.from(
              new Set(deliveryLogs.filter((l) => l.status === 'not_received').map((l) => l.date))
            )}
          />
          </>
          )}

          {/* ACTIVE PAUSED DATES SECTION */}
          {pauseState && pauseState.activePausedDates.length > 0 && (
            <div className="bg-white border border-[#D8C79D] rounded-2xl p-6 sm:p-8 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#D8C79D] pb-3">
                  <div className="flex items-center gap-2">
                    <PauseCircle className="w-5 h-5 text-[#0B261A]" />
                    <h3 className="text-base font-black font-heading text-zinc-950">
                      Date-Wise Paused Meals ({pauseState.activePausedDates.length} Date{pauseState.activePausedDates.length > 1 ? 's' : ''})
                    </h3>
                  </div>
                  <span className="text-[10px] uppercase font-black tracking-wider bg-[#F2E9D5] text-[#0B261A] px-3 py-1 rounded-full self-start sm:self-center">
                    Non-Paused Meals Stay Active • End Date Extended Only on Full Day Pause
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {pauseState.activePausedDates.map((dateStr) => {
                    const detail = pauseState.pausedDatesDetails?.find((d: any) => d.date === dateStr);
                    const isPausedByAdmin = detail?.performedBy === 'admin';
                    const pausedMeals = getPausedMealsForDate(pauseState, dateStr, currentUser.requestedMeals);
                    const activeRemaining = getActiveMealsForDate(pauseState, dateStr, currentUser.requestedMeals);
                    const fullDay = isWholeDatePaused(pauseState, dateStr, currentUser.requestedMeals);
                    return (
                      <div
                        key={dateStr}
                        className="p-3.5 rounded-2xl border border-[#D8C79D] bg-[#F2E9D5]/50 flex flex-col justify-between gap-2.5 text-left"
                      >
                        <div className="space-y-1.5">
                          <div className="text-xs font-black font-heading text-[#102A18] flex items-center justify-between gap-2">
                            <span>{formatDisplayDate(parseDateFlexible(dateStr))}</span>
                            <span className={`text-[9px] uppercase px-2 py-0.5 rounded-md font-mono font-bold ${isPausedByAdmin ? 'bg-amber-100 text-amber-900' : 'bg-[#D5EEDF] text-[#102A18]'
                              }`}>
                              {isPausedByAdmin ? 'By Admin' : 'By You'}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 flex-wrap">
                            <span className={`text-[10px] font-black px-2 py-0.5 rounded-md border ${
                              fullDay ? 'bg-amber-100 text-amber-950 border-amber-300' : 'bg-white text-red-700 border-red-200'
                            }`}>
                              Paused: {formatPausedMealsSummary(pausedMeals, dateStr, currentUser.requestedMeals)}
                            </span>
                            {isSundayDate(dateStr) && (
                              <span className="text-[9px] font-bold bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded">
                                Sun
                              </span>
                            )}
                          </div>
                          {activeRemaining.length > 0 && (
                            <p className="text-[10px] font-bold text-emerald-800">
                              Active: {activeRemaining.join(', ')}
                            </p>
                          )}
                          <p className="text-[11px] text-zinc-600 line-clamp-1">
                            {detail?.reason || 'Meal delivery paused'}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => setShowMealPauseModal(true)}
                          className="text-[10px] font-black text-[#1A5D30] hover:text-[#102A18] underline self-start cursor-pointer"
                        >
                          Modify / Resume Meals →
                        </button>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* TWO-WAY AUDIT LOG & EXTENSION HISTORY TABLE (REQUIREMENT 4 & 6) */}
          <div className="bg-white border border-[#E4D9C5] rounded-2xl p-6 sm:p-8 shadow-sm space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-100 pb-3">
              <div>
                <h3 className="text-base font-black font-heading text-zinc-950 flex items-center gap-2">
                  <History className="w-4 h-4 text-[#0B261A]" />
                  <span>Schedule Extension Ledger</span>
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Real-time log of all meal pauses and validity extensions.
                </p>
              </div>
            </div>

            {!pauseState?.events || pauseState.events.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <CalendarRange className="w-8 h-8 text-zinc-300 mx-auto" />
                <p className="text-xs text-zinc-500 font-bold">No meal pause actions recorded yet.</p>
              </div>
            ) : (
              <>
                {/* DESKTOP ALIGNED SCHEDULE EXTENSION TABLE */}
                <div className="hidden md:block overflow-x-auto rounded-2xl border border-[#E4D9C5] bg-white">
                  <table className="w-full border-collapse text-left table-auto">
                    <thead className="bg-[#FBF7EE] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                      <tr>
                        <th className="py-3 px-4 w-[22%]">Action &amp; Timestamp</th>
                        <th className="py-3 px-3 w-[23%]">Meals Paused / Resumed</th>
                        <th className="py-3 px-3 w-[17%]">Performed By</th>
                        <th className="py-3 px-3 w-[22%]">Validity Adjustment</th>
                        <th className="py-3 px-4 w-[16%]">Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2E9D5] text-xs">
                      {pauseState.events.map((evt: MealPauseEvent, eIdx) => {
                        const isByCustomer = evt.performedBy === 'customer';
                        const isResume = evt.actionType === 'meals_resumed' || evt.actionType === 'pause_cancelled';
                        return (
                          <tr key={evt.id || eIdx} className="align-top hover:bg-[#FBF7EE]/65 transition-colors">
                            <td className="py-3.5 px-4 space-y-1">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-md font-mono text-[10px] font-bold uppercase whitespace-nowrap ${
                                  isResume ? 'bg-emerald-100 text-emerald-800' : 'bg-[#F2E9D5] text-[#0B261A]'
                                }`}
                              >
                                {evt.actionType.replace(/_/g, ' ')}
                              </span>
                              <div className="text-[11px] text-zinc-500 font-mono whitespace-nowrap tabular-nums">
                                {new Date(evt.createdAt).toLocaleString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </div>
                            </td>

                            <td className="py-3.5 px-3 font-mono text-[#102A18] font-bold leading-relaxed break-words">
                              {formatStandardDatesInText(evt.mealsSummary) ||
                                (evt.pausedDates || []).map((d) => formatDisplayDate(parseDateFlexible(d))).join(', ')}
                            </td>

                            <td className="py-3.5 px-3">
                              <div className="font-bold text-zinc-800 flex items-center gap-1.5">
                                <span className={`w-2 h-2 rounded-full shrink-0 ${isByCustomer ? 'bg-blue-600' : 'bg-[#48A670]'}`} />
                                <span>{evt.performerName || (isByCustomer ? 'Customer (You)' : 'Stuvvy Admin')}</span>
                              </div>
                            </td>

                            <td className="py-3.5 px-3 font-mono text-zinc-700 font-bold whitespace-nowrap tabular-nums">
                              {evt.previousEndDate ? formatDisplayDate(parseDateFlexible(evt.previousEndDate)) : '-'}{' '}
                              <span className="text-zinc-400">➔</span>{' '}
                              <span className="text-[#0B261A] font-black">
                                {evt.revisedEndDate ? formatDisplayDate(parseDateFlexible(evt.revisedEndDate)) : '-'}
                              </span>
                            </td>

                            <td className="py-3.5 px-4 text-zinc-500 italic text-[11px] break-words">
                              {evt.reason ? `“${evt.reason}”` : <span className="text-zinc-300">-</span>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* MOBILE STACKED SCHEDULE EXTENSION CARDS */}
                <div className="md:hidden space-y-2.5">
                  {pauseState.events.map((evt: MealPauseEvent, eIdx) => {
                    const isByCustomer = evt.performedBy === 'customer';
                    const isResume = evt.actionType === 'meals_resumed' || evt.actionType === 'pause_cancelled';
                    return (
                      <div
                        key={`mob-ext-${evt.id || eIdx}`}
                        className="p-3.5 rounded-2xl border border-[#E4D9C5] bg-white space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold uppercase ${
                              isResume ? 'bg-emerald-100 text-emerald-800' : 'bg-[#F2E9D5] text-[#0B261A]'
                            }`}
                          >
                            {evt.actionType.replace(/_/g, ' ')}
                          </span>
                          <span className="text-[10px] text-zinc-400 font-mono whitespace-nowrap tabular-nums">
                            {new Date(evt.createdAt).toLocaleString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <div className="font-bold text-zinc-900">
                          {isResume ? 'Resumed:' : 'Paused:'}{' '}
                          <span className="font-mono text-[#102A18] font-bold">
                            {formatStandardDatesInText(evt.mealsSummary) ||
                              (evt.pausedDates || []).map((d) => formatDisplayDate(parseDateFlexible(d))).join(', ')}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1.5 border-t border-zinc-100">
                          <div>
                            <div className="text-[10px] uppercase font-black tracking-wider text-zinc-400">
                              Action Performed By
                            </div>
                            <div className="font-bold text-zinc-800 flex items-center gap-1.5 mt-0.5">
                              <span className={`w-2 h-2 rounded-full ${isByCustomer ? 'bg-blue-600' : 'bg-[#48A670]'}`} />
                              <span>{evt.performerName || (isByCustomer ? 'Customer (You)' : 'Stuvvy Admin')}</span>
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] uppercase font-black tracking-wider text-zinc-400">
                              Validity Adjustment
                            </div>
                            <div className="font-mono text-zinc-700 font-bold mt-0.5 whitespace-nowrap tabular-nums">
                              {evt.previousEndDate ? formatDisplayDate(parseDateFlexible(evt.previousEndDate)) : '-'} ➔{' '}
                              <span className="text-[#0B261A]">
                                {evt.revisedEndDate ? formatDisplayDate(parseDateFlexible(evt.revisedEndDate)) : '-'}
                              </span>
                            </div>
                          </div>
                        </div>
                        {evt.reason && (
                          <div className="text-zinc-500 italic text-[11px] pt-1 border-t border-zinc-100">
                            &quot;{evt.reason}&quot;
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. SUB-SCREEN: SUBSCRIPTION LOGS (CURRENT & PAST SUBSCRIPTIONS)           */}
      {/* ========================================================================= */}
      {activeScreen === 'subscription-logs' && (
        <div className="bg-white border border-[#E4D9C5] rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-100 pb-4">
            <div>
              <div className="flex items-center gap-2.5">
                <FileText className="w-5 h-5 text-[#0B261A]" />
                <h3 className="text-lg sm:text-xl font-black font-heading text-zinc-950">
                  Subscription Ledger &amp; Payment Receipts
                </h3>
              </div>
              <p className="text-xs text-zinc-500 font-medium mt-0.5">
                Official QR-verified payment receipts &amp; subscription ledger.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap self-start sm:self-center shrink-0">
              <button
                type="button"
                onClick={() => setShowCustomerPaymentGateway(true)}
                className="bg-[#144D2E] hover:bg-[#0B261A] text-white font-black text-xs px-4 py-2.5 rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#8EE6B4]" />
                <span>Pay / Check Payment Page</span>
              </button>
              <button
                type="button"
                onClick={onNavigateToPlans}
                className="bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] font-black text-xs px-4 py-2.5 rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>Upgrade / Renew Plan</span>
              </button>
            </div>
          </div>

          {/* OFFICIAL SIGNED PAYMENT RECEIPTS SECTION */}
          <div className="rounded-2xl border border-[#82CAA0]/70 bg-gradient-to-br from-[#F7FBF8] to-[#FBF7EE] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#144D2E]" />
                <h4 className="text-sm font-black text-[#0B261A]">
                  Official Signed Payment Receipts
                </h4>
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#DCF2E3] text-[#144D2E] border border-[#96D4AE]">
                  Watermarked &amp; QR Verified
                </span>
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <a
                  href="/verify-receipt"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-bold text-[#144D2E] hover:underline inline-flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Verify Portal (stuvvy.in/verify-receipt)</span>
                </a>
                {!isGuestUser && (
                  <button
                    type="button"
                    onClick={() => fetchCustomerReceipts()}
                    disabled={loadingReceipts}
                    className="text-[11px] font-bold text-[#144D2E] hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${loadingReceipts ? 'animate-spin' : ''}`} />
                    <span>Refresh Receipts</span>
                  </button>
                )}
              </div>
            </div>

            {loadingReceipts && customerReceipts.length === 0 ? (
              <div className="p-4 text-center text-xs font-bold text-zinc-500">
                Checking issued official receipts...
              </div>
            ) : customerReceipts.length === 0 ? (
              <div className="bg-white/80 border border-[#E4D9C5] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-[#525B55] font-medium">
                  No issued payment receipts on file yet.
                </div>
                <button
                  type="button"
                  onClick={() => setActiveScreen('support')}
                  className="px-3 py-1.5 rounded-lg bg-white border border-[#D8CCB6] hover:bg-[#FAF8F2] text-[#0B261A] text-[11px] font-black shrink-0 cursor-pointer"
                >
                  Request Receipt Copy
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {customerReceipts.map((item) => {
                  const r = item.receipt;
                  const isDownloading = downloadingReceiptId === r.receiptId;
                  return (
                    <div
                      key={r.receiptId}
                      className="bg-white border border-[#D8CCB6] rounded-xl p-4 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        {item.qrDataUri && (
                          <img
                            src={item.qrDataUri}
                            alt={`QR for ${r.receiptId}`}
                            className="w-16 h-16 rounded-lg border border-[#E4D9C5] bg-white p-1 shrink-0 hidden sm:block"
                          />
                        )}
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-black text-[#144D2E]">
                              {r.receiptId}
                            </span>
                            <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-[#FAF6EC] text-[#6E470A] border border-[#D8C79D]">
                              {r.stuvvyPassId}
                            </span>
                            {r.subscriptionStatus === 'cancelled' ? (
                              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#FEE2E2] text-[#991B1B] border border-[#FCA5A5]">
                                {r.statusLabel || 'CANCELLED'}
                              </span>
                            ) : r.subscriptionStatus === 'closed' ? (
                              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#F2E9D5] text-[#6E470A] border border-[#D4B475]">
                                {r.statusLabel || 'SUBSCRIPTION CLOSED'}
                              </span>
                            ) : (
                              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0]">
                                {r.statusLabel || 'PAID & VERIFIED'}
                              </span>
                            )}
                          </div>
                          <div className="text-sm font-black text-[#181A18] flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span>{r.planName} &bull;</span>
                            <span className="text-[#144D2E]">
                              ₹{Number(r.totalPaid || 0).toLocaleString('en-IN')} Paid
                            </span>
                            {(Number(r.refundedAmount || 0) > 0 ||
                              r.subscriptionStatus === 'cancelled' ||
                              r.subscriptionStatus === 'closed') && (
                              <span
                                className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                                  r.subscriptionStatus === 'cancelled'
                                    ? 'bg-[#FEF2F2] text-[#991B1B] border-[#FCA5A5]'
                                    : 'bg-[#FAF6EC] text-[#6E470A] border-[#D8C79D]'
                                }`}
                              >
                                {Number(r.refundedAmount || 0) > 0
                                  ? `Refunded: ₹${Number(r.refundedAmount || 0).toLocaleString('en-IN')}`
                                  : 'Refunded: ₹0'}
                              </span>
                            )}
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#FAF8F2] border border-[#EDE5D5] rounded-xl p-2.5 text-[11px] mt-1.5">
                            <div>
                              <span className="block text-[9px] font-extrabold uppercase text-[#6E470A]">Issued</span>
                              <span className="font-bold text-[#181A18]">{r.receiptDateDisplay}</span>
                            </div>
                            <div>
                              <span className="block text-[9px] font-extrabold uppercase text-[#6E470A]">Mode</span>
                              <span className="font-bold text-[#181A18]">{r.paymentMode}</span>
                            </div>
                            <div className="min-w-0">
                              <span className="block text-[9px] font-extrabold uppercase text-[#6E470A]">UTR / Ref</span>
                              <span className="font-mono font-bold text-[#144D2E] truncate block">{r.paymentReference}</span>
                            </div>
                            <div>
                              <span className="block text-[9px] font-extrabold uppercase text-[#6E470A]">Validity</span>
                              <span className="font-bold text-[#181A18]">{r.validityDisplay}</span>
                            </div>
                          </div>
                          {Number(r.lunchBoxDeposit || 0) === 0 && Number(r.priorDepositAmount || 0) > 0 && (
                            <div className="px-2.5 py-1.5 rounded-lg bg-[#FFFBF0] border border-[#E6C26B] text-[10.5px] font-bold text-[#6E470A] inline-flex flex-wrap items-center gap-1.5">
                              <span>
                                Prior Deposit Held: <strong>₹{Number(r.priorDepositAmount).toLocaleString('en-IN')}</strong> (Paid {r.priorDepositPaidDate || 'Earlier'}
                                {r.priorDepositReceiptId ? ` • Receipt: ${r.priorDepositReceiptId}` : ''} • Refundable on cancellation)
                              </span>
                            </div>
                          )}
                          {r.transferredFromName && (
                            <div className="px-2.5 py-1.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[10.5px] font-bold text-[#1E3A8A] inline-flex flex-wrap items-center gap-1.5">
                              <span>
                                Transferred from <strong>{r.transferredFromName}</strong>
                                {r.transferredFromMobile ? ` (+91 ${r.transferredFromMobile})` : ''}
                                {r.transferredAt ? ` • ${r.transferredAt}` : ''}
                              </span>
                            </div>
                          )}
                          {((r.pastSubscriptions && r.pastSubscriptions.length > 0) ||
                            (r.pastReceipts && r.pastReceipts.length > 0)) && (
                            <div className="pt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                              {r.pastSubscriptions && r.pastSubscriptions.length > 0 && (
                                <span className="px-2 py-0.5 rounded bg-[#FAF8F2] border border-[#E4D9C5] text-[#6E470A] font-bold">
                                  Past Plans: {r.pastSubscriptions.map((p) => p.planName).join(', ')}
                                </span>
                              )}
                              {r.pastReceipts && r.pastReceipts.length > 0 && (
                                <span className="px-2 py-0.5 rounded bg-[#FAF8F2] border border-[#E4D9C5] font-mono text-[#144D2E] font-bold">
                                  Prior Receipt IDs: {r.pastReceipts.map((pr) => pr.receiptId).join(', ')}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDownloadWatermarkedReceiptPng(item)}
                          disabled={isDownloading}
                          className="px-3.5 py-2 rounded-xl bg-[#144D2E] hover:bg-[#0B261A] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-60"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{isDownloading ? 'Exporting PNG...' : 'Download PNG'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePrintCustomerReceiptPdf(item)}
                          className="px-3 py-2 rounded-xl bg-[#FAF8F2] hover:bg-[#F2E9D5] border border-[#D8CCB6] text-[#0B261A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Print / PDF</span>
                        </button>
                        <a
                          href={
                            item.verificationUrl ||
                            `/verify-receipt?rid=${encodeURIComponent(r.receiptId)}`
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-2 rounded-xl bg-white hover:bg-[#EDF7F0] border border-[#C6E1CF] text-[#144D2E] text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Verify Receipt</span>
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {loadingSubscriptions ? (
            <div className="p-10 text-center space-y-2">
              <RefreshCw className="w-6 h-6 text-[#0B261A] animate-spin mx-auto" />
              <p className="text-xs text-zinc-500 font-bold">Loading your subscription history...</p>
            </div>
          ) : subscriptionLogs.filter((e) => {
                const ep = derivePaymentStateFromRaw(e.paymentStatus, e.paymentAmount, e.orderStatus);
                const eo = String(e.orderStatus || '').trim().toLowerCase();
                return ep === 'payment_verified' && eo !== 'inactive' && !eo.includes('reject');
              }).length === 0 ? (
            isUnapprovedPlan ? (
              <div className="p-6 rounded-2xl border border-amber-200 bg-[#FFFDF7] text-center space-y-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-black uppercase">
                  {isPendingCheckoutPayment ? 'No Active Plans • Awaiting Admin Verification' : 'No Active Subscription Yet'}
                </span>
                <h4 className="text-base font-black font-heading text-[#0B261A]">
                  No Active Subscription Plan on Your Account Yet
                </h4>
                <p className="text-xs text-zinc-600 max-w-md mx-auto">
                  {isPendingCheckoutPayment
                    ? 'Plan activates once Admin verifies your payment.'
                    : 'Choose a Daily, Weekly, Monthly, or Stuvvy Pro plan to get started.'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveScreen('menu')}
                    className="px-4 py-2 rounded-xl bg-[#144D2E] hover:bg-[#0B261A] text-white text-xs font-black cursor-pointer"
                  >
                    Check Live Approval Status
                  </button>
                  <button
                    type="button"
                    onClick={onNavigateToPlans}
                    className="px-4 py-2 rounded-xl bg-[#FAF8F2] hover:bg-[#F2E9D5] border border-[#D8C79D] text-[#0B261A] text-xs font-black cursor-pointer"
                  >
                    Explore Meal Plans
                  </button>
                </div>
              </div>
            ) : (
            /* FALLBACK SINGLE ENTRY IF NONE FETCHED */
            <div className="p-6 rounded-2xl border border-zinc-200 bg-zinc-50/60 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="font-heading font-black text-lg text-zinc-950">
                    {optedPlanName}
                  </span>
                  <span className="text-[10px] font-black uppercase bg-emerald-100 text-emerald-800 border border-emerald-300 px-2.5 py-0.5 rounded-md">
                    {schedule.status} Plan
                  </span>
                </div>
                {currentUser.paymentAmount && (
                  <span className="text-xs font-black text-zinc-900 bg-white border border-zinc-200 px-3 py-1 rounded-xl">
                    Paid: ₹{currentUser.paymentAmount} ({currentUser.paymentStatus || 'PAID'})
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 bg-white rounded-2xl border border-zinc-200">
                  <span className="text-[10px] text-zinc-400 font-bold uppercase block">Delivery Start</span>
                  <span className="font-black text-zinc-900 mt-0.5 block">{schedule.startDateStr}</span>
                </div>
                <div className="p-3 bg-white rounded-2xl border border-zinc-200">
                  <span className="text-[10px] text-zinc-400 font-bold uppercase block">Delivery End</span>
                  <span className="font-black text-zinc-900 mt-0.5 block">{schedule.endDateStr}</span>
                </div>
                <div className="p-3 bg-white rounded-2xl border border-zinc-200">
                  <span className="text-[10px] text-zinc-400 font-bold uppercase block">Duration</span>
                  <span className="font-black text-zinc-900 mt-0.5 block">{schedule.durationDays} Days</span>
                </div>
                <div className="p-3 bg-white rounded-2xl border border-zinc-200">
                  <span className="text-[10px] text-zinc-400 font-bold uppercase block">Status</span>
                  <span className="font-black text-zinc-900 mt-0.5 block">{currentUser.orderStatus || schedule.status}</span>
                </div>
              </div>
            </div>
            )
          ) : (
            <div className="space-y-4">
              {subscriptionLogs
                .filter((e) => {
                  const ep = derivePaymentStateFromRaw(e.paymentStatus, e.paymentAmount, e.orderStatus);
                  const eo = String(e.orderStatus || '').trim().toLowerCase();
                  return ep === 'payment_verified' && eo !== 'inactive' && !eo.includes('reject');
                })
                .map((entry, index, arr) => {
                const isEntryCancelled =
                  (cancellationRecord?.status !== 'reactivated' && isCancelledOrderStatus(entry.orderStatus)) ||
                  (isSubscriptionCancelled && index === arr.length - 1);
                const isCurrent = !entry.isClosed && !isEntryCancelled && index === arr.length - 1;
                return (
                  <div
                    key={index}
                    className={`rounded-2xl p-5 sm:p-6 border transition-all ${isEntryCancelled
                        ? 'bg-rose-50/40 border-rose-200'
                        : isCurrent
                          ? 'bg-[#F2E9D5]/40 border-[#D8C79D] shadow-xs'
                          : entry.isClosed
                            ? 'bg-zinc-50 border-[#E4D9C5]'
                            : 'bg-white border-zinc-200'
                      }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-200/70">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="font-heading font-black text-lg sm:text-xl text-zinc-950 tracking-tight">
                            {entry.plan}
                          </span>
                          {isEntryCancelled ? (
                            <span className="text-[10px] font-black uppercase bg-red-600 text-white border border-red-700 px-2.5 py-0.5 rounded-md">
                              CANCELLED
                            </span>
                          ) : isCurrent ? (
                            <span className="text-[10px] font-black uppercase bg-emerald-100 text-emerald-800 border border-emerald-300 px-2.5 py-0.5 rounded-md flex items-center gap-1">
                              <Sparkles className="w-3 h-3 text-emerald-600" />
                              <span>Current Active Subscription</span>
                            </span>
                          ) : entry.isClosed ? (
                            <span className="text-[10px] font-black uppercase bg-zinc-200 text-zinc-700 border border-zinc-300 px-2.5 py-0.5 rounded-md">
                              ✓ Completed / Closed Plan
                            </span>
                          ) : (
                            <span className="text-[10px] font-black uppercase bg-blue-100 text-blue-800 border border-blue-200 px-2.5 py-0.5 rounded-md">
                              {entry.orderStatus || 'Registered'}
                            </span>
                          )}
                          {entry.subscriberType && (() => {
                            const entryBadge = formatPlanTransitionBadge(entry.subscriberType, undefined, entry.plan);
                            const entryColor =
                              entryBadge.kind === 'Upgrade'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : entryBadge.kind === 'Renewal / Re-activation'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : entryBadge.kind === 'Downgraded'
                                    ? 'bg-orange-50 text-orange-800 border-orange-200'
                                    : 'bg-zinc-100 text-zinc-600 border-zinc-200';
                            return (
                              <span className={`text-[10px] font-bold uppercase border px-2 py-0.5 rounded-md ${entryColor}`}>
                                {entry.subscriberType}
                              </span>
                            );
                          })()}
                        </div>
                        {entry.orderStatus && (
                          <p className="text-xs text-zinc-500 font-medium">
                            Kitchen Dispatch Status: <strong className="text-zinc-800">{entry.orderStatus}</strong>
                          </p>
                        )}
                      </div>

                      {entry.paymentAmount && (
                        <div className="bg-white border border-zinc-200 px-3.5 py-1.5 rounded-2xl shadow-2xs self-start sm:self-center shrink-0">
                          <span className="text-[10px] font-bold text-zinc-400 uppercase block">Amount Paid</span>
                          <span className="text-sm font-black text-zinc-950">
                            ₹{entry.paymentAmount} <span className="text-[10px] text-emerald-600 font-bold">({entry.paymentStatus || 'PAID'})</span>
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 text-xs">
                      <div className="p-3 bg-white rounded-2xl border border-[#E4D9C5] shadow-2xs">
                        <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block">
                          Delivery Start Date
                        </span>
                        <span className="font-black text-zinc-950 text-sm mt-0.5 block">
                          {entry.startDate || 'Scheduled'}
                        </span>
                      </div>

                      <div className="p-3 bg-white rounded-2xl border border-[#E4D9C5] shadow-2xs">
                        <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block">
                          Delivery End Date
                        </span>
                        <span className="font-black text-zinc-950 text-sm mt-0.5 block">
                          {entry.endDate || 'Calculated'}
                        </span>
                      </div>

                      <div className="p-3 bg-white rounded-2xl border border-[#E4D9C5] shadow-2xs">
                        <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block">
                          Total Duration
                        </span>
                        <span className="font-black text-zinc-950 text-sm mt-0.5 block">
                          {entry.durationDays || (entry.plan.toLowerCase().includes('week') ? 7 : entry.plan.toLowerCase().includes('day') ? 1 : 30)} Days
                        </span>
                      </div>

                      <div className="p-3 bg-white rounded-2xl border border-[#E4D9C5] shadow-2xs">
                        <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block">
                          Meals Included
                        </span>
                        <span className="font-black text-zinc-950 text-xs mt-0.5 block">
                          {entry.requestedMeals && entry.requestedMeals.length > 0
                            ? entry.requestedMeals.join(', ')
                            : 'Breakfast, Lunch, Dinner'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeScreen === 'referrals' && (
        <ReferAndEatSection
          customerMobile={currentUser.mobileNumber}
          customerName={currentUser.fullName}
          isGuestUser={isGuestUser}
          onOpenLogin={onOpenLoginModal}
          onNavigateToPlans={onNavigateToPlans}
        />
      )}

      {/* ========================================================================= */}
      {/* 9. SUB-SCREEN: NOTIFICATION CENTER                                        */}
      {/* ========================================================================= */}
      {activeScreen === 'notifications' && (
        <CustomerNotificationCenterView
          customerMobile={currentUser.mobileNumber}
          customerName={currentUser.fullName}
          onNavigateTarget={handleNotificationNavigate}
        />
      )}

      {/* ========================================================================= */}
      {/* 10. SUB-SCREEN: KITCHEN ADMIN & HOTLINE SUPPORT                           */}
      {/* ========================================================================= */}
      {activeScreen === 'support' && (
        <div className="bg-white border border-[#E4D9C5] rounded-2xl p-6 sm:p-7 shadow-sm space-y-5">
          <div className="flex items-center gap-3 border-b border-zinc-100 pb-3">
            <div className="w-10 h-10 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center">
              <Phone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black font-heading text-zinc-950">
                Customer Support Desk
              </h3>
              <p className="text-xs text-zinc-500 font-medium">
                Direct contact channels for Coimbatore meal delivery coordination
              </p>
            </div>
          </div>

          <CustomerSupportTicketWidget
            customerName={currentUser.fullName}
            customerMobile={currentUser.mobileNumber}
            planName={optedPlanName}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#F2E9D5]">
            {/* Stuvvy KITCHEN TEAM */}
            <div className="p-4 bg-zinc-50 rounded-2xl border border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold shrink-0">
                  <Phone className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] text-zinc-500 font-bold block uppercase tracking-wider">Stuvvy Kitchen Team</span>
                  <span className="font-extrabold text-zinc-900 text-sm">+91 9344795832</span>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:flex items-center gap-1.5 w-full sm:w-auto shrink-0">
                <a
                  href="tel:+919344795832"
                  className="px-3 py-2 sm:py-1.5 bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] font-bold rounded-xl text-xs hover:bg-[#CBEAD5] transition-colors text-center"
                >
                  Call
                </a>
                <a
                  href="https://wa.me/919344795832"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 sm:py-1.5 bg-emerald-600 text-white font-bold rounded-xl text-xs hover:bg-emerald-700 transition-colors flex items-center justify-center gap-1"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>

            {/* CORPORATE TEAM */}
            <div className="p-4 bg-zinc-50 rounded-2xl border border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold shrink-0">
                  <Phone className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] text-zinc-500 font-bold block uppercase tracking-wider">Corporate Desk</span>
                  <span className="font-extrabold text-zinc-900 text-sm">+91 8438714796</span>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:flex items-center gap-1.5 w-full sm:w-auto shrink-0">
                <a
                  href="tel:+918438714796"
                  className="px-3 py-2 sm:py-1.5 bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] font-bold rounded-xl text-xs hover:bg-[#CBEAD5] transition-colors text-center"
                >
                  Call
                </a>
                <a
                  href="https://wa.me/918438714796"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 sm:py-1.5 bg-emerald-600 text-white font-bold rounded-xl text-xs hover:bg-emerald-700 transition-colors flex items-center justify-center gap-1"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>

            {/* ORDERS EMAIL */}
            <div className="p-4 bg-zinc-50 rounded-2xl border border-zinc-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#F2E9D5] text-[#0B261A] flex items-center justify-center font-bold shrink-0">
                  <Mail className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] text-zinc-500 font-bold block uppercase tracking-wider">Orders Email</span>
                  <span className="font-extrabold text-zinc-900 text-sm break-all">Orders@stuvvy.in</span>
                </div>
              </div>
              <a
                href="mailto:Orders@stuvvy.in?subject=Subscription%20Assistance"
                className="px-3 py-1.5 bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] font-bold rounded-xl text-xs hover:bg-[#CBEAD5] transition-colors shrink-0"
              >
                Send Email
              </a>
            </div>

            {/* SUPPORT EMAIL */}
            <div className="p-4 bg-zinc-50 rounded-2xl border border-zinc-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#FEF0C7] text-[#6E470A] flex items-center justify-center font-bold shrink-0">
                  <Mail className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] text-zinc-500 font-bold block uppercase tracking-wider">Support Email</span>
                  <span className="font-extrabold text-zinc-900 text-sm break-all">Stuvvy.in@gmail.com</span>
                </div>
              </div>
              <a
                href="mailto:Stuvvy.in@gmail.com?subject=Stuvvy%20Customer%20Support"
                className="px-3 py-1.5 bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] font-bold rounded-xl text-xs hover:bg-[#CBEAD5] transition-colors shrink-0"
              >
                Send Email
              </a>
            </div>

            {/* CORPORATE ADDRESS */}
            <div className="md:col-span-2 p-4 bg-zinc-50 rounded-2xl border border-zinc-200 flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] text-zinc-500 font-bold block uppercase tracking-wider">Corporate Address</span>
                <span className="font-extrabold text-zinc-900 text-sm leading-relaxed block">
                  6/1041 Mookanur Annur Via Vadakkalur Post 641653
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MEAL PAUSE CALENDAR MODAL */}
      <MealPauseModal
        isOpen={showMealPauseModal}
        onClose={() => setShowMealPauseModal(false)}
        customer={{
          name: currentUser.fullName || 'Subscriber',
          mobile: currentUser.mobileNumber || '',
          planName: optedPlanName,
          startDate: currentUser.startDate || schedule.startDateStr,
          endDate: schedule.endDateStr,
          durationDays: schedule.durationDays,
          requestedMeals: currentUser.requestedMeals,
        }}
        mode="customer"
        pauseState={pauseState}
        onSuccess={(updatedState, message) => {
          setPauseState(updatedState);
          setPauseSuccessNotification(message);
          setShowMealPauseModal(false);
          fetchCustomerPauses();
        }}
      />

      {/* SUBSCRIPTION CANCELLATION MODAL (TWO-WAY SYNC + 5-DAY NON-REFUNDABLE POLICY) */}
      <CancelSubscriptionModal
        isOpen={showCancelModal}
        onClose={() => setShowCancelModal(false)}
        customer={{
          name: currentUser.fullName || 'Subscriber',
          mobile: currentUser.mobileNumber || '',
          planName: optedPlanName,
          startDate: currentUser.startDate || schedule.startDateStr,
          endDate: schedule.endDateStr,
          paidAmount: userPaidAmountNumber || optedPlanPrice,
          hasInsulatedLunchBox: currentUser.hasInsulatedLunchBox,
          lunchBoxDeposit: currentUser.lunchBoxDeposit,
          carriedForwardDeposit: priorDepositInfo?.amount,
          priorDepositPaidDate: priorDepositInfo?.paidDateDisplay,
          priorDepositReceiptId: priorDepositInfo?.receiptId,
        }}
        mode="customer"
        onSwitchToTransfer={() => {
          setShowCancelModal(false);
          setShowTransferModal(true);
        }}
        onSuccess={(record, message) => {
          setCancellationRecord(record);
          setShowCancelModal(false);
          setStatusMessage(message);
          window.dispatchEvent(new Event('stuvvy-cancellation-updated'));
          setTimeout(() => setStatusMessage(''), 5000);
        }}
      />

      {/* CUSTOMER SUBSCRIPTION TRANSFER MODAL (ALTERNATIVE TO CANCELLATION) */}
      <TransferSubscriptionModal
        isOpen={showTransferModal}
        mode="customer"
        onClose={() => setShowTransferModal(false)}
        customer={{
          name: currentUser.fullName || 'Subscriber',
          mobile: currentUser.mobileNumber || '',
          planName: optedPlanName,
          startDate: currentUser.startDate || schedule.startDateStr,
          endDate: schedule.endDateStr,
          address: activeAddress || currentUser.address || '',
          locality: '',
          requestedMeals: currentUser.requestedMeals || ['Breakfast', 'Lunch', 'Dinner'],
        }}
        onSuccess={(record, message) => {
          setShowTransferModal(false);
          setTransferredOutSummary({
            toName: record.toName,
            toMobile: record.toMobile,
            toPlan: record.toPlan,
          });
          setStatusMessage(message);
          setTimeout(() => setStatusMessage(''), 6000);
        }}
      />

      {/* CUSTOMER PORTAL REAL-TIME Stuvvy PAYMENT PAGE */}
      <StuvvyPaymentGatewayModal
        isOpen={showCustomerPaymentGateway}
        orderId={customerGatewayOrderId}
        customerName={currentUser.fullName || 'Stuvvy Subscriber'}
        customerMobile={(currentUser.mobileNumber || '').replace(/\D/g, '').slice(-10)}
        customerEmail={currentUser.email}
        customerAddress={activeAddress || currentUser.address}
        planName={optedPlanName}
        mealsSummary={`${(currentUser.requestedMeals || ['Breakfast', 'Lunch', 'Dinner']).join(', ')} • ${schedule.durationDays} Days`}
        startDate={currentUser.startDate || schedule.startDateStr}
        amount={userPaidAmountNumber || optedPlanPrice || 2499}
        requestedMeals={currentUser.requestedMeals || ['Breakfast', 'Lunch', 'Dinner']}
        hasInsulatedLunchBox={currentUser.hasInsulatedLunchBox}
        lunchBoxDeposit={currentUser.lunchBoxDeposit}
        onClose={() => setShowCustomerPaymentGateway(false)}
        onPaymentSubmitted={async (res) => {
          const cleanMob = (currentUser.mobileNumber || '').replace(/\D/g, '').slice(-10);
          if (cleanMob.length === 10) {
            await fetch('/api/registrations', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'report_payment_status',
                orderId: res.orderId,
                customerName: currentUser.fullName || 'Subscriber',
                customerMobile: cleanMob,
                planName: optedPlanName,
                requestedMeals: currentUser.requestedMeals || ['Breakfast', 'Lunch', 'Dinner'],
                startDate: currentUser.startDate || schedule.startDateStr,
                paymentAmount: String(res.amount),
                paymentMethod: res.paymentMethod,
                upiVpa: res.upiVpa,
                paymentState: 'payment_verification_pending',
                paymentReference: res.utrReference,
                receiptNote: res.note,
              }),
            });
          }
          setShowCustomerPaymentGateway(false);
          setStatusMessage(
            `Payment update (₹${res.amount.toLocaleString('en-IN')} • Ref: ${res.utrReference}) sent to Stuvvy Admin. Thank you for subscribing!`
          );
          setTimeout(() => setStatusMessage(''), 7000);
        }}
      />

      {/* DELETE PROFILE CONFIRMATION MODAL (AUTO-REMOVES FROM ADMIN PORTAL) */}
      {showDeleteProfileModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-red-200 shadow-2xl space-y-4 text-left">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-red-100 text-red-700 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black font-heading text-zinc-950">
                  Delete Stuvvy Profile?
                </h3>
                <p className="text-xs text-zinc-500">
                  {currentUser.fullName} • +91 {currentUser.mobileNumber}
                </p>
              </div>
            </div>
            <p className="text-xs text-zinc-700 leading-relaxed bg-red-50/70 border border-red-100 rounded-xl p-3.5">
              Deleting your profile will permanently log you out and <strong>automatically remove your subscriber entry from the Stuvvy Admin Portal</strong> (both Customer Plans &amp; Pending Registrations). You can subscribe again anytime later if needed.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deletingProfile}
                onClick={() => setShowDeleteProfileModal(false)}
                className="px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-bold cursor-pointer"
              >
                Keep Profile
              </button>
              <button
                type="button"
                disabled={deletingProfile}
                onClick={handleConfirmDeleteProfile}
                className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{deletingProfile ? 'Deleting...' : 'Yes, Delete My Profile'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
