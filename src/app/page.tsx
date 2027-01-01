'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Navbar } from '../components/Navbar';
import { PricingSection, SUBSCRIPTION_PLANS, PLAN_3_PLUS_1, PlanOption } from '../components/PricingSection';
import { isUserPaymentApproved } from '../utils/operationalEligibility';
import type { AccountSubScreen } from '../components/AccountDashboard';
import { CenteredFrameMenu } from '../components/CenteredFrameMenu';
import { PlanMenuModal } from '../components/PlanMenuModal';
import { AdminContactModal } from '../components/AdminContactModal';
import { CustomerTestimonialPopup } from '../components/CustomerTestimonialPopup';
import { LandingReviewPopup, InlineLandingReviewCard } from '../components/LandingReviewPopup';
import { Stuvvy3Plus1Popup } from '../components/Stuvvy3Plus1Popup';
import { CartDrawer } from '../components/CartDrawer';
import type { AuthenticatedExecutive } from '../components/ExecutiveDashboard';

const PortalLoadingFallback = () => (
  <div className="min-h-[60vh] flex items-center justify-center bg-[#FBF7EE] text-[#0B261A] text-xs font-extrabold">
    Loading Stuvvy Workspace…
  </div>
);

const CheckoutFlow = dynamic(
  () => import('../components/CheckoutFlow').then((m) => m.CheckoutFlow),
  { ssr: false, loading: PortalLoadingFallback }
);
const AccountDashboard = dynamic(
  () => import('../components/AccountDashboard').then((m) => m.AccountDashboard),
  { ssr: false, loading: PortalLoadingFallback }
);
const AdminDeliveryPortal = dynamic(
  () => import('../components/AdminDeliveryPortal').then((m) => m.AdminDeliveryPortal),
  { ssr: false, loading: PortalLoadingFallback }
);
const ExecutiveDashboard = dynamic(
  () => import('../components/ExecutiveDashboard').then((m) => m.ExecutiveDashboard),
  { ssr: false, loading: PortalLoadingFallback }
);
const ExecutiveLoginForm = dynamic(
  () => import('../components/ExecutiveDashboard').then((m) => m.ExecutiveLoginForm),
  { ssr: false }
);
import { StuvvySidebarShell } from '../components/StuvvySidebarShell';
import { MobileBottomNav } from '../components/MobileBottomNav';
import { AboutUsSection } from '../components/AboutUsSection';
import { OurTeamSection } from '../components/OurTeamSection';
import { ContactUsSection } from '../components/ContactUsSection';
import { SiteFooter } from '../components/SiteFooter';
import { LandingHomepage } from '../components/LandingHomepage';
import { MOCK_MENU_ITEMS, INITIAL_USER } from '../data/mockData';
import { MenuItem, DayOfWeek, MealTime, UserProfile, CartItem } from '../types';
import { CheckCircle2, X, Eye, Phone, Lock, Sparkles, Utensils, LogIn, ChevronRight, ShieldCheck, Truck, Home as HomeIcon, CreditCard, PauseCircle, ShoppingBag, ArrowRight, User as UserIcon, LogOut, Package, FileText, Mail, MessageSquare, MapPin, Building2, Users, Bell } from 'lucide-react';
import { mapHashToDashboardSubScreen } from '../utils/notificationLinks';

import { setDynamicCustomers } from '../data/customerAuth';
import { areCustomerNamesMatching } from '../utils/customerMatching';
import { CalendarDay } from '../components/SubscriptionCalendar';
import { STUVVY_3_PLUS_1_CONFIG, calculate3Plus1Pricing } from '../config/subscriptionConfig';
import { useAuth } from '../context/AuthContext';

export default function Home() {
  const auth = useAuth();
  const [activeTab, _setActiveTab] = useState<'landing' | 'discover' | 'plans' | 'checkout' | 'dashboard' | 'admin' | 'executive' | 'about-us' | 'our-team' | 'contact-us'>('landing');

  // Push tab transitions into browser history so Back button returns to the previous page
  const setActiveTab = (tab: 'landing' | 'discover' | 'plans' | 'checkout' | 'dashboard' | 'admin' | 'executive' | 'about-us' | 'our-team' | 'contact-us', pushHistory = true) => {
    _setActiveTab(tab);
    if (typeof window !== 'undefined') {
      try {
        if (tab === 'landing') {
          sessionStorage.removeItem('stuvvy_tab');
          sessionStorage.removeItem('stuvvy_customer_subscreen');
        } else {
          sessionStorage.setItem('stuvvy_tab', tab);
        }
      } catch { }
      if (pushHistory) {
        const targetHash =
          tab === 'landing'
            ? window.location.pathname
            : tab === 'dashboard'
              ? customerSubScreen && customerSubScreen !== 'menu'
                ? `#${customerSubScreen}`
                : '#dashboard'
              : `#${tab}`;
        if (window.history.state?.tab !== tab || (tab !== 'landing' && window.location.hash !== targetHash)) {
          window.history.pushState({ tab, subScreen: customerSubScreen }, '', targetHash);
        }
      }
    }
  };

  const [staffModalMode, setStaffModalMode] = useState<'admin' | 'executive' | null>(null);
  const [isGuestUser, setIsGuestUser] = useState(false);
  const [isAdminContactOpen, setIsAdminContactOpen] = useState(false);
  const [isTestimonialPopupOpen, setIsTestimonialPopupOpen] = useState(false);
  const [showLandingReviewPopup, setShowLandingReviewPopup] = useState(true);
  const [show3Plus1Popup, setShow3Plus1Popup] = useState(false);
  const [authenticatedExecutive, setAuthenticatedExecutive] = useState<AuthenticatedExecutive | null>(null);
  const [adminCodeInput, setAdminCodeInput] = useState('');
  const [adminCodeError, setAdminCodeError] = useState('');
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [checkoutMode, setCheckoutMode] = useState<'subscription' | 'cart'>('subscription');
  const [customerSubScreen, setCustomerSubScreen] = useState<AccountSubScreen>('menu');
  const [accountNavTick, setAccountNavTick] = useState(0);
  const [openPauseModalTick, setOpenPauseModalTick] = useState(0);
  const [user, setUser] = useState<UserProfile>(INITIAL_USER);
  const [selectedPlan, setSelectedPlan] = useState<PlanOption>(SUBSCRIPTION_PLANS[1]); // Weekly by default
  const [selectedDays, setSelectedDays] = useState<number>(7);
  const [calculatedPrice, setCalculatedPrice] = useState<number>(689);
  const [savedCalendar, setSavedCalendar] = useState<CalendarDay[] | undefined>(undefined);

  // Plan Menu Modal state
  const [planMenuModal, setPlanMenuModal] = useState<{
    isOpen: boolean;
    planType: 'daily' | 'weekly' | 'monthly';
  }>({
    isOpen: false,
    planType: 'daily'
  });

  // Discover screen state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>('Mon');
  const [selectedMealTime, setSelectedMealTime] = useState<MealTime>('breakfast');

  // Initial mount: restore exact page/sub-screen across browser refresh + load session & customers
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const validTabs: ('landing' | 'discover' | 'plans' | 'checkout' | 'dashboard' | 'admin' | 'executive' | 'about-us' | 'our-team' | 'contact-us')[] = [
      'landing', 'discover', 'plans', 'checkout', 'dashboard', 'admin', 'executive', 'about-us', 'our-team', 'contact-us'
    ];
    const validSubScreens: AccountSubScreen[] = [
      'menu', 'stuvvy-cards', 'delivery-logs', 'calendar-schedule', 'subscription-logs', 'support', 'notifications'
    ];

    // 1. Read URL hash or fallback to persisted sessionStorage tab/subScreen so F5/Refresh stays on the SAME page
    const rawHash = window.location.hash.replace('#', '');
    const dashboardDeepLink = mapHashToDashboardSubScreen(rawHash);
    let savedTab: string | null = null;
    let savedSubScreen: string | null = null;
    try {
      savedTab = sessionStorage.getItem('stuvvy_tab');
      savedSubScreen = sessionStorage.getItem('stuvvy_customer_subscreen');
    } catch { }

    let initialTab: (typeof validTabs)[number] = 'landing';
    let initialSubScreen: AccountSubScreen | null = null;

    if (dashboardDeepLink) {
      initialTab = 'dashboard';
      initialSubScreen = dashboardDeepLink.subScreen;
    } else if (validTabs.includes(rawHash as any)) {
      initialTab = rawHash as any;
      if (initialTab === 'dashboard' && savedSubScreen && validSubScreens.includes(savedSubScreen as AccountSubScreen)) {
        initialSubScreen = savedSubScreen as AccountSubScreen;
      }
    } else if (!rawHash && savedTab && validTabs.includes(savedTab as any) && savedTab !== 'landing') {
      initialTab = savedTab as any;
      if (initialTab === 'dashboard' && savedSubScreen && validSubScreens.includes(savedSubScreen as AccountSubScreen)) {
        initialSubScreen = savedSubScreen as AccountSubScreen;
      }
    }

    _setActiveTab(initialTab);
    if (initialSubScreen) {
      setCustomerSubScreen(initialSubScreen);
      setAccountNavTick((t) => t + 1);
      if (dashboardDeepLink?.openPauseModal) {
        setOpenPauseModalTick((t) => t + 1);
      }
    }

    const sp = new URLSearchParams(window.location.search);
    const checkoutPlanId = sp.get('checkoutPlan');
    if (checkoutPlanId) {
      const targetPlan =
        checkoutPlanId === '3plus1'
          ? PLAN_3_PLUS_1
          : SUBSCRIPTION_PLANS.find((p) => p.id === checkoutPlanId) || SUBSCRIPTION_PLANS[1];
      setSelectedPlan(targetPlan);
      setSelectedDays(targetPlan.defaultDays || 7);
      setCalculatedPrice(targetPlan.price);
      setCheckoutMode('subscription');
      _setActiveTab('checkout');
      initialTab = 'checkout';
    }

    const resolvedInitialUrl =
      initialTab === 'landing'
        ? window.location.pathname
        : initialTab === 'dashboard' && initialSubScreen && initialSubScreen !== 'menu'
          ? `#${initialSubScreen}`
          : `#${initialTab}`;
    window.history.replaceState({ tab: initialTab, subScreen: initialSubScreen }, '', resolvedInitialUrl);

    // Check existing delivery executive HttpOnly session
    fetch('/api/executive/auth', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data?.authenticated && data.executive) {
          setAuthenticatedExecutive(data.executive);
        }
      })
      .catch(() => { });

    try {
      const savedUser = localStorage.getItem('stuvvy_user');
      if (savedUser) {
        setUser(JSON.parse(savedUser));
      }
    } catch { }

    // Load customer database directly from customers.csv via API for validation
    fetch('/api/customers')
      .then(res => res.json())
      .then(data => {
        if (data?.success && Array.isArray(data.customers) && data.customers.length > 0) {
          setDynamicCustomers(data.customers);
          setUser(prevUser => {
            if (prevUser?.isVerified && prevUser?.mobileNumber) {
              const userDigits = prevUser.mobileNumber.replace(/\D/g, '').slice(-10);
              const userNormName = (prevUser.fullName || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
              const userEmail = (prevUser.email || '').trim().toLowerCase();
              const hasRealUserEmail = Boolean(userEmail && userEmail.includes('@') && !userEmail.endsWith('@stuvvy.in'));
              const matched = data.customers.find((c: any) => {
                const cDigits = (c.mobileNo || '').replace(/\D/g, '').slice(-10);
                if (cDigits !== userDigits) return false;
                const cEmail = (c.email || '').trim().toLowerCase();
                if (hasRealUserEmail && cEmail && cEmail.includes('@') && !cEmail.endsWith('@stuvvy.in') && cEmail !== userEmail) {
                  return false;
                }
                return (
                  !userNormName ||
                  areCustomerNamesMatching(c.name, prevUser.fullName) ||
                  (c.aliases && c.aliases.some((a: string) => areCustomerNamesMatching(a, prevUser.fullName)))
                );
              });
              if (matched) {
                const addrs = matched.addresses && matched.addresses.length > 0
                  ? matched.addresses
                  : (matched.address ? [matched.address] : []);

                const matchedPaid = matched.paymentAmount
                  ? parseInt(matched.paymentAmount.replace(/\D/g, ''), 10) || undefined
                  : undefined;

                const isCheckoutIntent =
                  typeof window !== 'undefined' &&
                  (new URLSearchParams(window.location.search).has('checkoutPlan') ||
                    window.location.hash === '#checkout');

                const matchedPaidAndActivated = isUserPaymentApproved(matched as any);
                if (matched.plan && matchedPaidAndActivated && !isCheckoutIntent) {
                  const normPlan = matched.plan.toLowerCase().trim();
                  const p =
                    normPlan.includes('protein') || normPlan.includes('bowl')
                      ? SUBSCRIPTION_PLANS.find((sp) => sp.id === 'protein-bowl')
                      : SUBSCRIPTION_PLANS.find(sp => sp.id === normPlan || normPlan.includes(sp.id) || sp.name.toLowerCase().includes(normPlan));
                  if (p) {
                    setSelectedPlan(matchedPaid ? { ...p, price: matchedPaid } : p);
                    setSelectedDays(p.defaultDays);
                    setCalculatedPrice(matchedPaid || p.price);
                  }
                }

                return {
                  ...prevUser,
                  fullName: matched.name || prevUser.fullName,
                  address: addrs[0] || matched.address || prevUser.address,
                  addresses: addrs,
                  selectedAddress: prevUser.selectedAddress || addrs[0] || matched.address,
                  plan: matchedPaidAndActivated ? (matched.plan || prevUser.plan) : undefined,
                  currentPlan: matchedPaidAndActivated ? (matched.plan || prevUser.currentPlan) : 'No Active Plan',
                  startDate: matched.startDate || prevUser.startDate,
                  purchaseDate: matched.purchaseDate || prevUser.purchaseDate,
                  email: matched.email || prevUser.email,
                  locality: matched.locality || prevUser.locality,
                  paymentStatus: matched.paymentStatus || prevUser.paymentStatus,
                  paymentAmount: matched.paymentAmount || prevUser.paymentAmount,
                  orderStatus: matchedPaidAndActivated ? (matched.orderStatus || (prevUser as any).orderStatus) : (matched.orderStatus || 'Pending Payment'),
                  subscriptionStatus: matchedPaidAndActivated ? prevUser.subscriptionStatus : (matched.paymentStatus === 'FAILED' ? 'Payment Failed' : 'Pending Payment'),
                  requestedMeals: matchedPaidAndActivated ? (matched.requestedMeals || (prevUser as any).requestedMeals) : undefined,
                  hasInsulatedLunchBox: matchedPaidAndActivated ? ((matched as any).hasInsulatedLunchBox ?? false) : false,
                  lunchBoxDeposit: matchedPaidAndActivated ? ((matched as any).lunchBoxDeposit ?? undefined) : undefined,
                  subscriberType: matchedPaidAndActivated ? (matched.subscriberType || 'New') : 'Visitor',
                  previousPlan: matchedPaidAndActivated ? (matched.previousPlan ?? undefined) : undefined,
                  consecutiveMonths: matchedPaidAndActivated ? ((matched as any).consecutiveMonths || 1) : 0,
                  subscriptionHistory: matchedPaidAndActivated ? ((matched as any).subscriptionHistory || []) : [],
                  starsEarned: matchedPaidAndActivated ? (prevUser.starsEarned || 1) : 0
                };
              }
            }
            return prevUser;
          });
        }
      })
      .catch(err => console.log('Notice: Could not load customers from Google Sheets API:', err));
  }, []);

  // Browser history / hash / notification click listeners
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const validTabs: ('landing' | 'discover' | 'plans' | 'checkout' | 'dashboard' | 'admin' | 'executive' | 'about-us' | 'our-team' | 'contact-us')[] = [
      'landing', 'discover', 'plans', 'checkout', 'dashboard', 'admin', 'executive', 'about-us', 'our-team', 'contact-us'
    ];

    // Handle Browser Back / Forward buttons
    const handlePopState = (event: PopStateEvent) => {
      if (isTestimonialPopupOpen) {
        setIsTestimonialPopupOpen(false);
        return;
      }
      if (isAdminContactOpen) {
        setIsAdminContactOpen(false);
        return;
      }
      if (isCartOpen) {
        setIsCartOpen(false);
        return;
      }
      if (planMenuModal.isOpen) {
        setPlanMenuModal(prev => ({ ...prev, isOpen: false }));
        return;
      }
      if (staffModalMode && activeTab === 'landing') {
        setStaffModalMode(null);
        return;
      }

      const rawHash = window.location.hash.replace('#', '');
      const deep = mapHashToDashboardSubScreen(rawHash);
      if (deep) {
        _setActiveTab('dashboard');
        setCustomerSubScreen(deep.subScreen);
        setAccountNavTick((t) => t + 1);
        return;
      }
      const targetTab = event.state?.tab || (rawHash as any);
      if (validTabs.includes(targetTab)) {
        _setActiveTab(targetTab);
      } else {
        _setActiveTab('landing');
      }
    };

    const syncFromHash = () => {
      const spNow = new URLSearchParams(window.location.search);
      const cp = spNow.get('checkoutPlan');
      if (cp) {
        const targetPlan =
          cp === '3plus1'
            ? PLAN_3_PLUS_1
            : SUBSCRIPTION_PLANS.find((p) => p.id === cp) || SUBSCRIPTION_PLANS[1];
        setSelectedPlan(targetPlan);
        setSelectedDays(targetPlan.defaultDays || 7);
        setCalculatedPrice(targetPlan.price);
        setCheckoutMode('subscription');
      }
      const h = window.location.hash.replace('#', '');
      const deepTarget = mapHashToDashboardSubScreen(h);
      if (deepTarget) {
        _setActiveTab('dashboard');
        setCustomerSubScreen(deepTarget.subScreen);
        try {
          sessionStorage.setItem('stuvvy_tab', 'dashboard');
          sessionStorage.setItem('stuvvy_customer_subscreen', deepTarget.subScreen);
        } catch { }
        setAccountNavTick((t) => t + 1);
        if (deepTarget.openPauseModal) {
          setOpenPauseModalTick((t) => t + 1);
        }
      } else if (validTabs.includes(h as any)) {
        _setActiveTab(h as any);
      } else if (!h) {
        _setActiveTab('landing');
      }
    };

    const handleCustomNavigate = (ev: Event) => {
      const detailUrl = (ev as CustomEvent<{ url?: string }>).detail?.url || '';
      const deepTarget = mapHashToDashboardSubScreen(detailUrl);
      if (deepTarget) {
        _setActiveTab('dashboard');
        setCustomerSubScreen(deepTarget.subScreen);
        try {
          sessionStorage.setItem('stuvvy_tab', 'dashboard');
          sessionStorage.setItem('stuvvy_customer_subscreen', deepTarget.subScreen);
        } catch { }
        setAccountNavTick((t) => t + 1);
        if (deepTarget.openPauseModal) {
          setOpenPauseModalTick((t) => t + 1);
        }
        if (typeof window !== 'undefined' && detailUrl.includes('#')) {
          const nextHash = detailUrl.slice(detailUrl.indexOf('#'));
          if (window.location.hash !== nextHash) {
            window.history.pushState({ tab: 'dashboard', subScreen: deepTarget.subScreen }, '', nextHash);
          }
        }
      }
    };

    const handleSwMessage = (ev: MessageEvent) => {
      if (ev.data?.type === 'STUVVY_NOTIFICATION_CLICK' && ev.data?.url) {
        window.dispatchEvent(new CustomEvent('stuvvy-navigate', { detail: { url: ev.data.url } }));
      }
    };

    const handleSelectCheckoutPlanEvent = (ev: Event) => {
      const planId = (ev as CustomEvent<{ planId?: string }>).detail?.planId;
      if (!planId) return;
      const targetPlan =
        planId === '3plus1'
          ? PLAN_3_PLUS_1
          : SUBSCRIPTION_PLANS.find((p) => p.id === planId) || SUBSCRIPTION_PLANS[1];
      setSelectedPlan(targetPlan);
      setSelectedDays(targetPlan.defaultDays || 7);
      setCalculatedPrice(targetPlan.price);
      setCheckoutMode('subscription');
      _setActiveTab('checkout');
      try {
        sessionStorage.setItem('stuvvy_tab', 'checkout');
      } catch {}
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', syncFromHash);
    window.addEventListener('stuvvy-navigate', handleCustomNavigate);
    window.addEventListener('stuvvy-checkout-plan', handleSelectCheckoutPlanEvent);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', syncFromHash);
      window.removeEventListener('stuvvy-navigate', handleCustomNavigate);
      window.removeEventListener('stuvvy-checkout-plan', handleSelectCheckoutPlanEvent);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
    };
  }, [isTestimonialPopupOpen, isAdminContactOpen, isCartOpen, planMenuModal.isOpen, staffModalMode, activeTab]);

  const handleClaim3Plus1 = () => {
    try {
      sessionStorage.setItem(STUVVY_3_PLUS_1_CONFIG.popupDismissKey, 'true');
    } catch { }
    setShow3Plus1Popup(false);

    if (!user.isVerified && !auth.user?.isVerified) {
      auth.openLogin({ type: 'subscribe', planId: '3plus1' });
    } else {
      const pricing = calculate3Plus1Pricing(user);
      setSelectedPlan(PLAN_3_PLUS_1);
      setSelectedDays(120);
      setCalculatedPrice(pricing.finalPayable);
      setCheckoutMode('subscription');
      setActiveTab('checkout');
    }
  };

  const handleAdminCodeLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = adminCodeInput.trim();
    if (cleaned === '8825') {
      setAdminCodeError('');
      setAdminCodeInput('');
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('stuvvy_admin_auth', 'true');
      }
      setStaffModalMode(null);
      setActiveTab('admin');
    } else {
      setAdminCodeError('Invalid 4-digit Admin Code.');
    }
  };



  // Keep local page UserProfile synchronized with AuthContext OTP/Demo session
  useEffect(() => {
    if (auth.user?.isVerified) {
      setIsGuestUser(false);
      setUser((prev) => {
        const samePerson =
          prev?.mobileNumber?.replace(/\D/g, '').slice(-10) ===
          auth.user!.mobileNumber?.replace(/\D/g, '').slice(-10);
        return {
          ...(samePerson ? prev : INITIAL_USER),
          ...auth.user,
          fullName: auth.user!.fullName,
          mobileNumber: auth.user!.mobileNumber,
          isVerified: true,
        } as UserProfile;
      });
    }
  }, [auth.user]);

  const handleSelectPlan = (plan: PlanOption, customDays?: number, price?: number) => {
    const days = customDays || plan.defaultDays || 7;
    const calcPrice = price || Math.round(days * (plan.ratePerDay || 98.43));
    setSelectedPlan(plan);
    setSelectedDays(days);
    setCalculatedPrice(calcPrice);
    setCheckoutMode('subscription');
    if (!user?.isVerified && !auth.user?.isVerified) {
      auth.openLogin({ type: 'subscribe', planId: plan.id });
      return;
    }
    setActiveTab('checkout');
  };

  const handleAddToCart = (item: MenuItem, day: DayOfWeek) => {
    setCart((prevCart) => {
      const existingIdx = prevCart.findIndex(
        c => c.item.id === item.id && c.selectedDays.includes(day)
      );

      if (existingIdx > -1) {
        const updated = [...prevCart];
        updated[existingIdx] = {
          ...updated[existingIdx],
          quantity: updated[existingIdx].quantity + 1
        };
        return updated;
      } else {
        return [
          ...prevCart,
          {
            item,
            quantity: 1,
            selectedDays: [day],
            pricingOption: user.beneficiaryStatus === 'Standard' ? 'standard' : 'subsidized'
          }
        ];
      }
    });
  };

  const handleRemoveFromCart = (itemId: string, day: DayOfWeek) => {
    setCart((prevCart) => {
      const existingIdx = prevCart.findIndex(
        c => c.item.id === itemId && c.selectedDays.includes(day)
      );

      if (existingIdx === -1) return prevCart;

      const itemInCart = prevCart[existingIdx];
      if (itemInCart.quantity > 1) {
        const updated = [...prevCart];
        updated[existingIdx] = {
          ...updated[existingIdx],
          quantity: updated[existingIdx].quantity - 1
        };
        return updated;
      } else {
        return prevCart.filter((_, idx) => idx !== existingIdx);
      }
    });
  };

  const handleLogout = async () => {
    await auth.logout();
    setIsGuestUser(true);
    setStaffModalMode(null);
    setCustomerSubScreen('menu');
    try {
      localStorage.removeItem('stuvvy_user');
      sessionStorage.removeItem('stuvvy_tab');
      sessionStorage.removeItem('stuvvy_customer_subscreen');
    } catch { }
    setUser({
      ...INITIAL_USER,
      fullName: 'Guest Explorer',
      isVerified: false
    });
    setActiveTab('landing');
  };

  const handleOpenRegister = () => {
    setIsTestimonialPopupOpen(true);
  };

  const handleProceedToRegistration = () => {
    setIsTestimonialPopupOpen(false);
    const googleFormUrl = process.env.NEXT_PUBLIC_GOOGLE_FORM_URL;
    if (googleFormUrl) {
      window.open(googleFormUrl, '_blank', 'noopener,noreferrer');
    }
    setStaffModalMode(null);
    setIsGuestUser(true);
    setActiveTab('plans');
  };

  const totalCartCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <div className="min-h-dvh bg-[#FBF7EE] text-[#181A18] flex flex-col font-sans relative overflow-x-clip selection:bg-[#EA7317] selection:text-white">

      {/* NAVBAR PRESENT ONLY ON EXECUTIVE LOGIN FORM (LOGGED-IN EXECUTIVE USES Stuvvy SIDEBAR SHELL) */}
      {activeTab === 'executive' && !authenticatedExecutive && (
        <Navbar
          activeTab={activeTab}
          setActiveTab={(tab) => {
            if (tab === 'landing') {
              setStaffModalMode(null);
              setActiveTab('landing');
            } else {
              setActiveTab(tab);
            }
          }}
          selectedPlan={selectedPlan}
          cartCount={totalCartCount}
          user={user}
          isGuestUser={isGuestUser}
          executiveName={undefined}
          onExecutiveLogout={() => {
            fetch('/api/executive/auth', { method: 'DELETE' }).catch(() => { });
            setAuthenticatedExecutive(null);
            setActiveTab('landing');
          }}
          onOpenCart={() => setIsCartOpen(true)}
          onCheckout={() => {
            if (totalCartCount > 0) {
              setCheckoutMode('cart');
            } else {
              setCheckoutMode('subscription');
            }
            setActiveTab('checkout');
          }}
          onLogout={handleLogout}
        />
      )}

      <main className="flex-1 flex flex-col relative">

        {/* ========================================================= */}
        {/* VIEW 1: LANDING PAGE WITH MOBILE-FIRST HERO + LOGIN CARD  */}
        {/* ========================================================= */}
        {activeTab === 'landing' && (
          <div className="w-full min-h-dvh bg-[#F2E9D5] relative flex flex-col select-none">
            <LandingHomepage
              onSelectPlan={(plan) => {
                handleSelectPlan(plan);
              }}
              onOpenCustomerLogin={() => {
                auth.openLogin({ type: 'none' });
              }}
              onOpenAdminLogin={() => {
                setStaffModalMode('admin');
              }}
              onOpenExecutiveLogin={() => {
                if (authenticatedExecutive) {
                  setActiveTab('executive');
                } else {
                  setStaffModalMode('executive');
                }
              }}
              isVerifiedUser={Boolean((!isGuestUser && user?.isVerified) || auth.user?.isVerified)}
              userName={user?.fullName}
              onOpenAccount={() => setActiveTab('dashboard')}
            />

            {/* STAFF ACCESS MODAL (ADMIN / DELIVERY EXECUTIVE ONLY) */}
            {staffModalMode && (
              <div
                onClick={() => setStaffModalMode(null)}
                className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center pt-[max(12px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))] px-3 sm:p-6 overflow-y-auto"
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-[400px] max-h-[calc(100dvh-24px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] overflow-y-auto my-auto"
                >
                <div className="bg-white/95 backdrop-blur-xl border border-zinc-200/90 shadow-2xl rounded-[28px] sm:rounded-[32px] p-5 sm:p-8 text-center space-y-4">

                  <div className="flex items-center justify-between">
                    <div className="text-left">
                      <h2 className="text-2xl font-extrabold text-[#0B261A] tracking-tight">
                        Stuvvy Operations
                      </h2>
                      <p className="text-[11px] text-zinc-500 font-medium mt-0.5">
                        Authorized Operations Portal Sign In
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setStaffModalMode(null)}
                      aria-label="Close staff sign in"
                      className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-600 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* 2 STAFF MODES: ADMIN | DELIVERY EXECUTIVE */}
                  <div className="grid grid-cols-2 gap-1.5 bg-zinc-100 p-1 rounded-2xl border border-zinc-200">
                    <button
                      type="button"
                      onClick={() => {
                        setStaffModalMode('admin');
                        setAdminCodeError('');
                      }}
                      className={`py-2 px-2 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                        staffModalMode === 'admin'
                          ? 'bg-purple-900 text-white shadow-xs'
                          : 'text-zinc-600 hover:text-zinc-950'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Admin Portal</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setStaffModalMode('executive');
                        setAdminCodeError('');
                      }}
                      className={`py-2 px-2 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                        staffModalMode === 'executive'
                          ? 'bg-emerald-700 text-white shadow-xs'
                          : 'text-zinc-600 hover:text-zinc-950'
                      }`}
                    >
                      <Truck className="w-3.5 h-3.5" />
                      <span>Delivery Exec</span>
                    </button>
                  </div>

                  {staffModalMode === 'executive' ? (
                    <ExecutiveLoginForm
                      compact
                      onLoginSuccess={(exec) => {
                        setAuthenticatedExecutive(exec);
                        setStaffModalMode(null);
                        setActiveTab('executive');
                      }}
                    />
                  ) : (
                    <form onSubmit={handleAdminCodeLogin} className="space-y-3 pt-1">
                      <div className="bg-purple-50 border border-purple-200 rounded-2xl p-3 text-left">
                        <div className="text-[11px] font-black text-purple-950 uppercase tracking-wider">
                          Kitchen Admin Access
                        </div>
                        <p className="text-[11px] text-purple-700 font-medium mt-0.5">
                          Enter the 4-digit admin passcode to open Delivery Logs.
                        </p>
                      </div>

                      {adminCodeError && (
                        <div className="py-2 px-4 bg-red-50 border border-red-200 text-red-600 rounded-2xl text-xs font-black text-center">
                          {adminCodeError}
                        </div>
                      )}

                      <div>
                        <label className="block text-left text-[11px] font-bold text-zinc-700 mb-1">
                          4-DIGIT ADMIN CODE
                        </label>
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={4}
                          required
                          autoFocus
                          value={adminCodeInput}
                          onChange={(e) => {
                            setAdminCodeInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                            setAdminCodeError('');
                          }}
                          placeholder="••••"
                          className="w-full text-center tracking-[0.6em] font-mono text-lg font-black px-4 py-3 bg-white border border-zinc-300 rounded-2xl text-zinc-950 placeholder:text-zinc-400 focus:outline-none focus:border-purple-700 transition-colors shadow-2xs"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full bg-purple-900 hover:bg-purple-950 text-white font-extrabold py-3.5 rounded-2xl text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Lock className="w-4 h-4 text-purple-200" />
                        <span>Unlock Admin Portal</span>
                      </button>
                    </form>
                  )}

                  <div className="pt-2 border-t border-zinc-100 flex items-center justify-center text-[11px] font-bold text-zinc-500">
                    <button
                      type="button"
                      onClick={() => {
                        setStaffModalMode(null);
                        auth.openLogin({ type: 'none' });
                      }}
                      className="text-[#0B261A] underline font-black hover:opacity-80 flex items-center gap-1.5 cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Are you a customer? Sign in with OTP</span>
                    </button>
                  </div>
                </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* CUSTOMER APP VIEWS (FOREST GREEN SIDEBAR + CREAM CANVAS)  */}
        {/* ========================================================= */}
        {(activeTab === 'discover' || activeTab === 'plans' || activeTab === 'checkout' || activeTab === 'dashboard' || activeTab === 'about-us' || activeTab === 'our-team' || activeTab === 'contact-us') && (
          <StuvvySidebarShell
            navItems={[
              { id: 'landing', label: 'Home', icon: <HomeIcon className="w-4 h-4" /> },
              { id: 'discover', label: 'Daily Menu', icon: <Utensils className="w-4 h-4" /> },
              { id: 'plans', label: 'Meal Plans', icon: <Sparkles className="w-4 h-4" /> },
              { id: 'dashboard', label: 'My Account', icon: <UserIcon className="w-4 h-4" /> },
              { id: 'about-us', label: 'Company', icon: <Building2 className="w-4 h-4" /> },
            ]}
            activeId={
              activeTab === 'about-us' || activeTab === 'our-team' || activeTab === 'contact-us'
                ? 'about-us'
                : activeTab === 'checkout'
                  ? 'plans'
                  : activeTab
            }
            onSelect={(id) => {
              if (id === 'landing') {
                setStaffModalMode(null);
                setActiveTab('landing');
              } else if (id === 'dashboard') {
                setCustomerSubScreen('menu');
                setAccountNavTick((t) => t + 1);
                setActiveTab('dashboard');
              } else {
                setActiveTab(id as any);
              }
            }}
            subtitle="Taste of Home Food"
            headerTitle={
              activeTab === 'discover'
                ? 'Daily Rotating Menu'
                : activeTab === 'plans'
                  ? 'Subscription Plans'
                  : activeTab === 'checkout'
                    ? 'Confirm Your Order'
                    : activeTab === 'about-us'
                      ? 'About Us'
                      : activeTab === 'our-team'
                        ? 'Our Team'
                        : activeTab === 'contact-us'
                          ? 'Contact Us'
                          : 'My Stuvvy Account'
            }
            headerSubtitle="Fresh stone-ground South Indian home food delivered across Coimbatore"
            onLogoClick={() => {
              setStaffModalMode(null);
              setActiveTab('landing');
              try {
                sessionStorage.removeItem('stuvvy_tab');
                sessionStorage.removeItem('stuvvy_customer_subscreen');
                if (typeof window !== 'undefined' && window.location.hash) {
                  window.history.replaceState({}, '', '/');
                }
              } catch {}
            }}
            topRightActions={
              <>
                {isGuestUser ? (
                  <button
                    type="button"
                    onClick={() => auth.openLogin({ type: 'none' })}
                    className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-white border border-[#EAE6DF] hover:bg-[#EAF7EE] text-[11px] sm:text-xs font-black text-[#134E26] flex items-center gap-1 sm:gap-1.5 cursor-pointer shrink-0"
                  >
                    <LogIn className="w-3.5 h-3.5 shrink-0" />
                    <span><span className="hidden sm:inline">Customer </span>Login</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    {(auth.user?.activeTillDisplay || (user as any)?.activeTillDisplay) && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomerSubScreen('subscription-logs');
                          setAccountNavTick((t) => t + 1);
                          setActiveTab('dashboard');
                          if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#ECFDF5] hover:bg-[#DCF2E3] border border-[#BBF7D0] text-[#0F4F2B] text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors"
                        title="View Plans & Payment Receipts"
                      >
                        Active till {auth.user?.activeTillDisplay || (user as any)?.activeTillDisplay}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setCustomerSubScreen('menu');
                        setAccountNavTick((t) => t + 1);
                        setActiveTab('dashboard');
                        if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="px-2 sm:px-3 py-1.5 rounded-xl bg-white hover:bg-[#FAF8F2] border border-[#EAE6DF] text-xs font-black text-[#181A18] flex items-center gap-1.5 cursor-pointer transition-colors"
                      title={user?.fullName || 'Account'}
                    >
                      <span className="w-5 h-5 rounded-full bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-[10px] flex items-center justify-center font-black shrink-0">
                        {(user?.fullName || 'S').slice(0, 1).toUpperCase()}
                      </span>
                      <span className="hidden sm:inline max-w-[110px] truncate">{(user?.fullName || 'Account').split(/\s+/)[0]}</span>
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setIsCartOpen(true)}
                  className="relative p-2 rounded-xl bg-white border border-[#EAE6DF] hover:bg-[#F3F0EA] text-[#181A18] cursor-pointer"
                  title="View Meal Tray"
                >
                  <ShoppingBag className="w-4 h-4" />
                  {totalCartCount > 0 && (
                    <span className="absolute -top-1 -right-1 bg-[#EA7317] text-white text-[10px] font-black w-4 h-4 rounded-full flex items-center justify-center">
                      {totalCartCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (totalCartCount > 0) setCheckoutMode('cart');
                    else setCheckoutMode('subscription');
                    setActiveTab('checkout');
                  }}
                  className="bg-[#F7D774] hover:bg-[#F2CA52] border border-[#DFB642] text-[#1A3B2A] text-[11px] sm:text-xs font-black px-2.5 sm:px-3.5 py-2 rounded-xl flex items-center gap-1 cursor-pointer shadow-2xs shrink-0"
                >
                  <span>Checkout</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </>
            }
            bottomAction={
              !isGuestUser && user?.isVerified ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#D99B26] hover:bg-[#e5a833] text-[#0D2F22] text-[11px] font-bold transition-colors cursor-pointer shadow-xs"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Log Out</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    auth.openLogin({ type: 'account' });
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] text-xs font-bold transition-colors cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Subscriber Sign In</span>
                </button>
              )
            }
          >
            {activeTab === 'discover' && (
              <div className="space-y-4 page-fade-in pb-16 lg:pb-6">
                {isGuestUser && (
                  <div className="bg-gradient-to-r from-[#EDF7F0] to-[#FEF7E4] text-[#1A3B2A] border border-[#BCE0CA] px-4 py-2.5 rounded-2xl text-xs font-bold flex flex-col sm:flex-row items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Eye className="w-4 h-4 text-[#8C5B12]" />
                      <span>Viewing as <strong>Guest Explorer</strong> • Preview available for Today &amp; Next 3 Days</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => {
                          auth.openLogin({ type: 'unlock-menu' });
                        }}
                        className="bg-white border border-[#96D4AE] text-[#144D2E] px-3 py-1 rounded-xl text-[11px] font-black hover:bg-[#DCF2E3] cursor-pointer"
                      >
                        Subscriber Log In
                      </button>
                      <button
                        onClick={() => setIsAdminContactOpen(true)}
                        className="text-[#3F5C4B] hover:text-[#144D2E] underline text-[11px] font-bold cursor-pointer"
                      >
                        Contact Admin
                      </button>
                    </div>
                  </div>
                )}

                <CenteredFrameMenu
                  items={MOCK_MENU_ITEMS}
                  user={user}
                  cart={cart}
                  onAddToCart={handleAddToCart}
                  onRemoveFromCart={handleRemoveFromCart}
                  onSelectItemDetails={() => setActiveTab('plans')}
                  selectedDay={selectedDay}
                  onSelectDay={(day) => setSelectedDay(day)}
                  selectedMealTime={selectedMealTime}
                  onSelectMealTime={(meal) => setSelectedMealTime(meal)}
                  onOpenSubscriptions={() => setActiveTab('plans')}
                  isGuestUser={isGuestUser}
                  onOpenLoginModal={() => {
                    auth.openLogin({ type: 'unlock-menu' });
                  }}
                  onOpenAdminContact={() => setIsAdminContactOpen(true)}
                  onOpenCart={() => setIsCartOpen(true)}
                  onProceedToCheckout={() => {
                    setCheckoutMode('cart');
                    setActiveTab('checkout');
                  }}
                />
              </div>
            )}

            {activeTab === 'plans' && (
              <div className="page-fade-in pb-16 lg:pb-6">
                <PricingSection
                  selectedPlan={selectedPlan}
                  onSelectPlan={handleSelectPlan}
                  onViewMenu={(planType) => setPlanMenuModal({ isOpen: true, planType })}
                  isCompactView={false}
                  user={user}
                />
              </div>
            )}

            {activeTab === 'checkout' && (
              <div className="page-fade-in pb-16 lg:pb-6">
                <CheckoutFlow
                  plan={selectedPlan}
                  selectedDays={selectedDays}
                  initialPrice={calculatedPrice}
                  user={user}
                  cart={cart}
                  checkoutMode={checkoutMode}
                  onBack={() => setActiveTab(checkoutMode === 'cart' ? 'discover' : 'plans')}
                  onCompleteCheckout={(calendar, orderMeta) => {
                    if (calendar) {
                      setSavedCalendar(calendar);
                    }
                    setUser((prev) => {
                      const is3Plus1 = selectedPlan.id === '3plus1';
                      const verifiedPaid = Boolean(orderMeta?.paymentVerified);
                      const updated: UserProfile = {
                        ...prev,
                        currentPlan: verifiedPaid
                          ? (is3Plus1 ? 'Stuvvy 3+1 Meal Pass' : selectedPlan.name)
                          : 'No Active Plan',
                        plan: verifiedPaid
                          ? (is3Plus1 ? 'Stuvvy 3+1 Meal Pass' : selectedPlan.name)
                          : undefined,
                        consecutiveMonths: verifiedPaid && is3Plus1 ? Math.max(4, prev.consecutiveMonths || 4) : (verifiedPaid ? prev.consecutiveMonths : 0),
                        planDurationDays: verifiedPaid ? (is3Plus1 ? 120 : (selectedPlan.defaultDays || 7)) : 0,
                        hasInsulatedLunchBox: verifiedPaid ? (orderMeta?.insulatedLunchBox ?? prev.hasInsulatedLunchBox) : false,
                        lunchBoxDeposit: verifiedPaid ? (orderMeta?.depositAmount ?? prev.lunchBoxDeposit) : undefined,
                        requestedMeals: verifiedPaid ? ((orderMeta?.selectedMeals as any) ?? prev.requestedMeals) : undefined,
                        paymentAmount: orderMeta?.totalPaid ? String(orderMeta.totalPaid) : (calculatedPrice ? String(calculatedPrice) : prev.paymentAmount),
                        paymentStatus: verifiedPaid ? 'PAID' : 'VERIFICATION_PENDING',
                        subscriptionStatus: verifiedPaid ? 'Active' : 'Verification Pending',
                      };
                      try {
                        localStorage.setItem('stuvvy_user', JSON.stringify(updated));
                      } catch { }
                      return updated;
                    });
                    setActiveTab('dashboard');
                  }}
                  onSwitchPlan={(newPlan, newDays, newPrice) => {
                    setSelectedPlan(newPlan);
                    setSelectedDays(newDays);
                    setCalculatedPrice(newPrice);
                  }}
                />
              </div>
            )}

            {activeTab === 'dashboard' && (
              <div className="pb-16 lg:pb-6">
                <AccountDashboard
                  activePlan={selectedPlan}
                  onNavigateToPlans={() => setActiveTab('plans')}
                  savedCalendar={savedCalendar}
                  user={user}
                  onLogout={handleLogout}
                  onOpenLoginModal={() => {
                    auth.openLogin({ type: 'account' });
                  }}
                  isGuestUser={isGuestUser && (!user?.fullName || user.fullName.toLowerCase() === 'guest explorer')}
                  requestedScreen={customerSubScreen}
                  navigationTick={accountNavTick}
                  openPauseModalTick={openPauseModalTick}
                  onActiveScreenChange={(s) => {
                    setCustomerSubScreen(s);
                    try {
                      sessionStorage.setItem('stuvvy_tab', 'dashboard');
                      sessionStorage.setItem('stuvvy_customer_subscreen', s);
                    } catch { }
                    if (typeof window !== 'undefined') {
                      const nextHash = s === 'menu' ? '#dashboard' : `#${s}`;
                      if (window.location.hash !== nextHash) {
                        window.history.replaceState({ tab: 'dashboard', subScreen: s }, '', nextHash);
                      }
                    }
                  }}
                />
              </div>
            )}

            {(activeTab === 'about-us' || activeTab === 'our-team' || activeTab === 'contact-us') && (
              <div className="pb-8 max-w-6xl mx-auto space-y-5">
                {/* COMPANY WORKSPACE SUB-TABS */}
                <div className="flex items-center gap-1.5 bg-white p-1.5 rounded-2xl border border-[#EAE6DF] shadow-2xs overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setActiveTab('about-us')}
                    className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                      activeTab === 'about-us'
                        ? 'bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0] shadow-2xs'
                        : 'text-[#4D6155] hover:bg-[#FAF8F2]'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5 shrink-0" />
                    <span>About Us</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('our-team')}
                    className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                      activeTab === 'our-team'
                        ? 'bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0] shadow-2xs'
                        : 'text-[#4D6155] hover:bg-[#FAF8F2]'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5 shrink-0" />
                    <span>Our Team</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('contact-us')}
                    className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                      activeTab === 'contact-us'
                        ? 'bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0] shadow-2xs'
                        : 'text-[#4D6155] hover:bg-[#FAF8F2]'
                    }`}
                  >
                    <Phone className="w-3.5 h-3.5 shrink-0" />
                    <span>Contact Us</span>
                  </button>
                </div>

                {activeTab === 'about-us' && (
                  <AboutUsSection
                    onNavigateTeam={() => setActiveTab('our-team')}
                    onNavigateContact={() => setActiveTab('contact-us')}
                  />
                )}
                {activeTab === 'our-team' && (
                  <OurTeamSection
                    onNavigateAbout={() => setActiveTab('about-us')}
                    onNavigateContact={() => setActiveTab('contact-us')}
                  />
                )}
                {activeTab === 'contact-us' && (
                  <ContactUsSection
                    onNavigateAbout={() => setActiveTab('about-us')}
                    onNavigateTeam={() => setActiveTab('our-team')}
                  />
                )}
              </div>
            )}
          </StuvvySidebarShell>
        )}

        {/* 6. ADMIN DELIVERY LOGS & DISPATCH PORTAL */}
        {activeTab === 'admin' && (
          <div className="w-full flex-1 bg-[#FBF7EE] page-fade-in overflow-y-auto">
            <AdminDeliveryPortal
              onBackToApp={() => setActiveTab('dashboard')}
              onSwitchToCustomerLogin={() => {
                setActiveTab('landing');
                auth.openLogin({ type: 'none' });
              }}
            />
          </div>
        )}

        {/* 7. DELIVERY EXECUTIVE DASHBOARD (ISOLATED BY PERMANENT ACCESS CODE) */}
        {activeTab === 'executive' && (
          authenticatedExecutive ? (
            <div className="w-full flex-1 bg-[#FBF7EE] page-fade-in overflow-y-auto">
              <ExecutiveDashboard
                executive={authenticatedExecutive}
                onLogout={() => {
                  setAuthenticatedExecutive(null);
                  setActiveTab('landing');
                }}
                onSessionExpired={() => {
                  setAuthenticatedExecutive(null);
                  setStaffModalMode('executive');
                  setActiveTab('landing');
                }}
              />
            </div>
          ) : (
            <div className="w-full flex-1 bg-[#FBF7EE] page-fade-in overflow-y-auto pt-[calc(14px+env(safe-area-inset-top))] sm:pt-6 pb-[calc(80px+env(safe-area-inset-bottom))] sm:pb-12 safe-x">
              <div className="w-full max-w-4xl mx-auto px-3 sm:px-6">
                <div className="min-h-[75vh] flex items-center justify-center p-2 sm:p-4">
                  <div className="w-full grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
                    <div className="md:col-span-5 rounded-[2rem] bg-[#0D2F22] border border-[#1E4E3A] p-6 text-white flex flex-col justify-between gap-5 shadow-[0_24px_56px_-22px_rgba(11,38,26,0.45)] text-left">
                      <div className="space-y-3">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D99B26]/40 bg-[#D99B26]/15 px-3 py-1 text-[10px] font-bold tracking-widest uppercase text-[#F7D774]">
                          Coimbatore Fleet • நம்ம வீட்டுச் சமையல்
                        </span>
                        <h2 className="font-heading text-2xl sm:text-3xl font-semibold text-white leading-tight">
                          Delivery Executive Portal
                        </h2>
                        <p className="text-xs text-white/80 leading-relaxed">
                          View today&apos;s meal route, check in for live GPS tracking, and download your monthly payslips &amp; petrol statements.
                        </p>
                      </div>
                      <p className="font-heading italic text-xs text-white/90 border-t border-white/15 pt-3">
                        “Sit back and relax, let Stuvvy serve you.”
                      </p>
                    </div>
                    <div className="md:col-span-7 bento-bezel !rounded-[2rem]">
                      <div className="bento-core !rounded-[1.6rem] p-6 sm:p-8 h-full flex flex-col justify-center space-y-4">
                        <ExecutiveLoginForm
                          onLoginSuccess={(exec) => setAuthenticatedExecutive(exec)}
                          onSwitchToCustomer={() => {
                            setActiveTab('landing');
                            auth.openLogin({ type: 'none' });
                          }}
                          onSwitchToAdmin={() => setActiveTab('admin')}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )
        )}

      </main>

      {/* Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        onAddToCart={handleAddToCart}
        onRemoveFromCart={handleRemoveFromCart}
        onProceedToCheckout={() => {
          setIsCartOpen(false);
          setCheckoutMode('cart');
          setActiveTab('checkout');
        }}
        selectedDay={selectedDay}
      />

      {/* Footer ONLY on Executive Login view (Logged-in ExecutiveDashboard renders SiteFooter once inside StuvvySidebarShell) */}
      {activeTab === 'executive' && !authenticatedExecutive && (
        <SiteFooter compact />
      )}

      {/* Stuvvy 3+1 MEAL PASS PROMOTIONAL POPUP (HIDDEN IN ADMIN/EXECUTIVE PORTALS) */}
      <Stuvvy3Plus1Popup
        isOpen={show3Plus1Popup && activeTab !== 'admin' && activeTab !== 'executive'}
        onClose={() => {
          try {
            sessionStorage.setItem(STUVVY_3_PLUS_1_CONFIG.popupDismissKey, 'true');
          } catch { }
          setShow3Plus1Popup(false);
        }}
        onClaimPass={handleClaim3Plus1}
        user={user}
        isGuestUser={isGuestUser || !user.isVerified}
      />

      {/* CUSTOMER TESTIMONIAL & UPGRADE JOURNEY POPUP */}
      <CustomerTestimonialPopup
        isOpen={isTestimonialPopupOpen}
        onCloseAndContinue={handleProceedToRegistration}
      />

      {/* ADMIN CONTACT MODAL FOR GUESTS & SUBSCRIBERS */}
      <AdminContactModal
        isOpen={isAdminContactOpen}
        onClose={() => setIsAdminContactOpen(false)}
        onOpenLogin={() => {
          auth.openLogin({ type: 'none' });
        }}
      />

      {/* PLAN MENU MODAL */}
      <PlanMenuModal
        isOpen={planMenuModal.isOpen}
        onClose={() => setPlanMenuModal(prev => ({ ...prev, isOpen: false }))}
        planType={planMenuModal.planType}
        items={MOCK_MENU_ITEMS}
        cart={cart}
        onAddToCart={handleAddToCart}
        onRemoveFromCart={handleRemoveFromCart}
        onSelectPlan={(planId) => {
          const plan = SUBSCRIPTION_PLANS.find(p => p.id === planId) || SUBSCRIPTION_PLANS[0];
          handleSelectPlan(plan);
        }}
      />

      {/* MOBILE BOTTOM NAVIGATION BAR */}
      <MobileBottomNav
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />
    </div>
  );
}


