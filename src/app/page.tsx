'use client';

import React, { useState, useEffect } from 'react';
import { Navbar } from '../components/Navbar';
import { PricingSection, SUBSCRIPTION_PLANS, PLAN_3_PLUS_1, PlanOption } from '../components/PricingSection';
import { CheckoutFlow } from '../components/CheckoutFlow';
import { AccountDashboard, AccountSubScreen } from '../components/AccountDashboard';
import { CenteredFrameMenu } from '../components/CenteredFrameMenu';
import { PlanMenuModal } from '../components/PlanMenuModal';
import { AdminContactModal } from '../components/AdminContactModal';
import { CustomerTestimonialPopup } from '../components/CustomerTestimonialPopup';
import { LandingReviewPopup, InlineLandingReviewCard } from '../components/LandingReviewPopup';
import { Stuvvy3Plus1Popup } from '../components/Stuvvy3Plus1Popup';
import { CartDrawer } from '../components/CartDrawer';
import { AdminDeliveryPortal } from '../components/AdminDeliveryPortal';
import { ExecutiveDashboard, ExecutiveLoginForm, AuthenticatedExecutive } from '../components/ExecutiveDashboard';
import { StuvvySidebarShell } from '../components/StuvvySidebarShell';
import { MobileBottomNav } from '../components/MobileBottomNav';
import { MOCK_MENU_ITEMS, INITIAL_USER } from '../data/mockData';
import { MenuItem, DayOfWeek, MealTime, UserProfile, CartItem } from '../types';
import { CheckCircle2, X, Eye, Phone, Lock, Sparkles, Utensils, LogIn, ChevronRight, ShieldCheck, Truck, Home as HomeIcon, CreditCard, PauseCircle, ShoppingBag, ArrowRight, User as UserIcon, LogOut, Package, FileText, Mail, MessageSquare, MapPin } from 'lucide-react';

import { validateCustomerLogin, setDynamicCustomers } from '../data/customerAuth';
import { areCustomerNamesMatching } from '../utils/customerMatching';
import { CalendarDay } from '../components/SubscriptionCalendar';
import { STUVVY_3_PLUS_1_CONFIG, calculate3Plus1Pricing } from '../config/subscriptionConfig';

export default function Home() {
  const [activeTab, _setActiveTab] = useState<'landing' | 'discover' | 'plans' | 'checkout' | 'dashboard' | 'admin' | 'executive' | 'contact-us'>('landing');

  // Push tab transitions into browser history so Back button returns to the previous page
  const setActiveTab = (tab: 'landing' | 'discover' | 'plans' | 'checkout' | 'dashboard' | 'admin' | 'executive' | 'contact-us', pushHistory = true) => {
    _setActiveTab(tab);
    if (typeof window !== 'undefined' && pushHistory) {
      if (window.history.state?.tab !== tab) {
        window.history.pushState({ tab }, '', tab === 'landing' ? window.location.pathname : '#' + tab);
      }
    }
  };

  const [showLoginCard, setShowLoginCard] = useState(false);
  const [isGuestUser, setIsGuestUser] = useState(false);
  const [isAdminContactOpen, setIsAdminContactOpen] = useState(false);
  const [isTestimonialPopupOpen, setIsTestimonialPopupOpen] = useState(false);
  const [showLandingReviewPopup, setShowLandingReviewPopup] = useState(true);
  const [show3Plus1Popup, setShow3Plus1Popup] = useState(false);
  const [claim3Plus1Pending, setClaim3Plus1Pending] = useState(false);
  const [loginMode, setLoginMode] = useState<'subscriber' | 'admin' | 'executive'>('subscriber');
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

  // Login Card Form State (Starts completely blank until customer enters credentials)
  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [dob, setDob] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [authStatusMessage, setAuthStatusMessage] = useState('');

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

  // Session persistence, browser history sync & load customers from customers.csv
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const validTabs: ('landing' | 'discover' | 'plans' | 'checkout' | 'dashboard' | 'admin' | 'executive' | 'contact-us')[] = [
      'landing', 'discover', 'plans', 'checkout', 'dashboard', 'admin', 'executive', 'contact-us'
    ];

    // Read URL hash (#discover, #checkout, etc.) or fallback to landing
    const initialHash = window.location.hash.replace('#', '') as any;
    const initialTab = validTabs.includes(initialHash) ? initialHash : 'landing';

    _setActiveTab(initialTab);
    window.history.replaceState({ tab: initialTab }, '', initialTab === 'landing' ? window.location.pathname : '#' + initialTab);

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

    // Check promotional popup session dismissal
    try {
      const dismissed = sessionStorage.getItem(STUVVY_3_PLUS_1_CONFIG.popupDismissKey);
      if (!dismissed && initialTab !== 'admin') {
        const timer = setTimeout(() => {
          setShow3Plus1Popup(true);
        }, 1200);
        // Note: timer runs once on load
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
              const matched = data.customers.find((c: any) => {
                const cDigits = (c.mobileNo || '').replace(/\D/g, '').slice(-10);
                if (cDigits !== userDigits) return false;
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

                if (matched.plan) {
                  const normPlan = matched.plan.toLowerCase().trim();
                  const p = SUBSCRIPTION_PLANS.find(sp => sp.id === normPlan || normPlan.includes(sp.id) || sp.name.toLowerCase().includes(normPlan));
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
                  plan: matched.plan || prevUser.plan,
                  startDate: matched.startDate || prevUser.startDate,
                  purchaseDate: matched.purchaseDate || prevUser.purchaseDate,
                  email: matched.email || prevUser.email,
                  locality: matched.locality || prevUser.locality,
                  paymentStatus: matched.paymentStatus || prevUser.paymentStatus,
                  paymentAmount: matched.paymentAmount || prevUser.paymentAmount,
                  orderStatus: matched.orderStatus || (prevUser as any).orderStatus,
                  requestedMeals: matched.requestedMeals || (prevUser as any).requestedMeals,
                  hasInsulatedLunchBox: (matched as any).hasInsulatedLunchBox ?? prevUser.hasInsulatedLunchBox,
                  lunchBoxDeposit: (matched as any).lunchBoxDeposit ?? prevUser.lunchBoxDeposit,
                  subscriberType: matched.subscriberType || (prevUser as any).subscriberType,
                  previousPlan: matched.previousPlan || (prevUser as any).previousPlan,
                  consecutiveMonths: (matched as any).consecutiveMonths || prevUser.consecutiveMonths || 1,
                  subscriptionHistory: (matched as any).subscriptionHistory || prevUser.subscriptionHistory,
                  starsEarned: prevUser.starsEarned || 1
                };
              }
            }
            return prevUser;
          });
        }
      })
      .catch(err => console.log('Notice: Could not load customers from Google Sheets API:', err));

    // Handle Browser Back / Forward buttons
    const handlePopState = (event: PopStateEvent) => {
      // If a modal or drawer is open when back is pressed, close it first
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
      if (showLoginCard && activeTab === 'landing') {
        setShowLoginCard(false);
        return;
      }

      const targetTab = event.state?.tab || (window.location.hash.replace('#', '') as any);
      if (validTabs.includes(targetTab)) {
        _setActiveTab(targetTab);
      } else {
        _setActiveTab('landing');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [isTestimonialPopupOpen, isAdminContactOpen, isCartOpen, planMenuModal.isOpen, showLoginCard, activeTab]);

  // Save current active tab whenever it changes & reset login transient state on landing
  useEffect(() => {
    if (activeTab === 'landing') {
      setIsSuccess(false);
      setIsVerifying(false);
    }
    try {
      if (activeTab === 'landing') {
        sessionStorage.removeItem('stuvvy_tab');
      } else {
        sessionStorage.setItem('stuvvy_tab', activeTab);
      }
    } catch { }
  }, [activeTab]);

  // Touch/Click anywhere on landing page to reveal login card
  const handleLandingScreenClick = () => {
    if (!showLoginCard) {
      setShowLoginCard(true);
    }
  };

  const handleVerifyAndStart = () => {
    const authResult = validateCustomerLogin(fullName, mobileNumber, dob);

    if (!authResult.isValid) {
      setAuthStatusMessage(authResult.message || 'Invalid login details.');
      return;
    }

    setAuthStatusMessage('');
    setIsVerifying(true);
    setTimeout(() => {
      setIsVerifying(false);
      setIsSuccess(true);
      setIsGuestUser(false); // Full subscriber mode

      setTimeout(() => {
        const custAddrs = authResult.customer?.addresses && authResult.customer.addresses.length > 0
          ? authResult.customer.addresses
          : (authResult.customer?.address ? [authResult.customer.address] : []);
        const primaryAddr = custAddrs[0] || authResult.customer?.address || '';

        const updatedUser: UserProfile = {
          ...user,
          fullName: authResult.customer?.name || fullName.trim(),
          mobileNumber: authResult.customer?.mobileNo || mobileNumber,
          dob: dob,
          address: primaryAddr,
          addresses: custAddrs,
          selectedAddress: primaryAddr,
          plan: authResult.customer?.plan,
          startDate: authResult.customer?.startDate,
          purchaseDate: authResult.customer?.purchaseDate,
          email: authResult.customer?.email,
          locality: authResult.customer?.locality,
          paymentStatus: authResult.customer?.paymentStatus,
          paymentAmount: authResult.customer?.paymentAmount,
          orderStatus: (authResult.customer as any)?.orderStatus,
          requestedMeals: (authResult.customer as any)?.requestedMeals,
          hasInsulatedLunchBox: (authResult.customer as any)?.hasInsulatedLunchBox,
          lunchBoxDeposit: (authResult.customer as any)?.lunchBoxDeposit,
          subscriberType: (authResult.customer as any)?.subscriberType,
          previousPlan: (authResult.customer as any)?.previousPlan,
          consecutiveMonths: (authResult.customer as any)?.consecutiveMonths || ((authResult.customer as any)?.previousPlan || (authResult.customer as any)?.subscriberType === 'Upgrade' ? 2 : 1),
          starsEarned: 1,
          isVerified: true
        };

        setUser(updatedUser);

        // If customer has a pre-assigned plan in CSV, automatically initialize selectedPlan
        if (authResult.customer?.plan) {
          const normPlan = authResult.customer.plan.toLowerCase().trim();
          const matchedPlan = SUBSCRIPTION_PLANS.find(p =>
            p.id === normPlan || normPlan.includes(p.id) || p.name.toLowerCase().includes(normPlan)
          );
          if (matchedPlan) {
            const actualPaid = authResult.customer?.paymentAmount
              ? parseInt(authResult.customer.paymentAmount.replace(/\D/g, ''), 10) || matchedPlan.price
              : matchedPlan.price;
            setSelectedPlan({ ...matchedPlan, price: actualPaid });
            setSelectedDays(matchedPlan.defaultDays);
            setCalculatedPrice(actualPaid);
          }
        }

        try {
          localStorage.setItem('stuvvy_user', JSON.stringify(updatedUser));
        } catch { }

        if (claim3Plus1Pending) {
          setClaim3Plus1Pending(false);
          const pricing = calculate3Plus1Pricing(updatedUser);
          setSelectedPlan(PLAN_3_PLUS_1);
          setSelectedDays(120);
          setCalculatedPrice(pricing.finalPayable);
          setCheckoutMode('subscription');
          setActiveTab('checkout');
        } else {
          setActiveTab('discover');
        }
        setIsSuccess(false);
      }, 500);
    }, 800);
  };

  const handleClaim3Plus1 = () => {
    try {
      sessionStorage.setItem(STUVVY_3_PLUS_1_CONFIG.popupDismissKey, 'true');
    } catch { }
    setShow3Plus1Popup(false);

    // If guest or not verified, guide through login/registration first
    if (!user.isVerified) {
      setClaim3Plus1Pending(true);
      setShowLoginCard(true);
      setActiveTab('landing');
    } else {
      // Verified user: direct to 3+1 checkout with authoritative calculation
      const pricing = calculate3Plus1Pricing(user);
      setSelectedPlan(PLAN_3_PLUS_1);
      setSelectedDays(120);
      setCalculatedPrice(pricing.finalPayable);
      setCheckoutMode('subscription');
      setActiveTab('checkout');
    }
  };

  const handleContinueAsGuest = () => {
    setIsGuestUser(true);
    try {
      localStorage.removeItem('stuvvy_user');
    } catch { }
    setUser({
      ...INITIAL_USER,
      fullName: 'Guest Explorer',
      isVerified: false
    });
    setActiveTab('discover');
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
      setShowLoginCard(false);
      setActiveTab('admin');
    } else {
      setAdminCodeError('Invalid 4-digit Admin Code.');
    }
  };



  const handleSelectPlan = (plan: PlanOption, customDays?: number, price?: number) => {
    const days = customDays || plan.defaultDays || 7;
    const calcPrice = price || Math.round(days * (plan.ratePerDay || 98.43));
    setSelectedPlan(plan);
    setSelectedDays(days);
    setCalculatedPrice(calcPrice);
    setCheckoutMode('subscription');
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

  const handleLogout = () => {
    setIsGuestUser(true);
    setShowLoginCard(false);
    setIsSuccess(false);
    setIsVerifying(false);
    setAuthStatusMessage('');
    try {
      localStorage.removeItem('stuvvy_user');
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
    setShowLoginCard(false);
    setIsGuestUser(true);
    setActiveTab('plans');
  };

  const totalCartCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#181A18] flex flex-col font-sans relative overflow-x-hidden selection:bg-[#EA7317] selection:text-white">

      {/* NAVBAR PRESENT IN EXECUTIVE VIEW */}
      {activeTab === 'executive' && (
        <Navbar
          activeTab={activeTab}
          setActiveTab={(tab) => {
            if (tab === 'landing') {
              setShowLoginCard(false);
              setActiveTab('landing');
            } else {
              setActiveTab(tab);
            }
          }}
          selectedPlan={selectedPlan}
          cartCount={totalCartCount}
          user={user}
          isGuestUser={isGuestUser}
          executiveName={authenticatedExecutive?.name}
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
          <div className="w-full min-h-screen bg-[#FAF8F4] md:bg-white relative flex flex-col md:items-center md:justify-center md:h-screen md:overflow-hidden select-none">

            {/* DESKTOP AUTO-OPENING FLOATING REVIEW POPUP (HIDDEN ON MOBILE) */}
            <LandingReviewPopup
              isOpen={showLandingReviewPopup && !showLoginCard}
              onClose={() => setShowLandingReviewPopup(false)}
            />

            {/* DESKTOP & TABLET CLASSIC HERO VIEW */}
            <div
              onClick={handleLandingScreenClick}
              className="hidden md:flex w-full h-full items-center justify-center cursor-pointer relative"
            >
              <img
                src="/landing_page.png"
                alt="Stuvvy Home Food Landing Page"
                className="w-full h-full object-contain max-h-screen p-4"
              />

              {!showLoginCard && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex items-center justify-center gap-2 bg-white/95 backdrop-blur-xl border border-[#EAE6DF] shadow-2xl rounded-2xl p-2 px-3 max-w-[94vw] flex-wrap"
                >
                  <button
                    type="button"
                    onClick={handleContinueAsGuest}
                    className="bg-zinc-100 hover:bg-zinc-200 text-zinc-900 font-extrabold text-xs px-4 py-2.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer border border-zinc-200 whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5 text-zinc-700" />
                    <span>Explore as Guest</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setLoginMode('subscriber');
                      setShowLoginCard(true);
                    }}
                    className="bg-[#134E26] hover:bg-[#0E3A1C] text-white font-black text-xs px-4 py-2.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-sm whitespace-nowrap"
                  >
                    <LogIn className="w-3.5 h-3.5 text-orange-300" />
                    <span>Customer Login</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setLoginMode('admin');
                      setShowLoginCard(true);
                    }}
                    className="bg-purple-900 hover:bg-purple-950 text-white font-black text-xs px-4 py-2.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-sm whitespace-nowrap"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-purple-200" />
                    <span>Admin Login</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (authenticatedExecutive) {
                        setActiveTab('executive');
                      } else {
                        setLoginMode('executive');
                        setShowLoginCard(true);
                      }
                    }}
                    className="bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs px-4 py-2.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-sm whitespace-nowrap"
                  >
                    <Truck className="w-3.5 h-3.5 text-emerald-200" />
                    <span>Delivery Executive Login</span>
                  </button>
                </div>
              )}
            </div>

            {/* MOBILE HOMEPAGE (REDESIGNED FIRST-SCREEN EXPERIENCE FOR WWW.STUVVY.IN) */}
            <div className="md:hidden w-full min-h-screen flex flex-col bg-[#FAF8F4] text-[#181A18]">
              {/* STICKY TOP NAVIGATION HEADER */}
              <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#EAE6DF] px-4 py-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl overflow-hidden border border-[#EAE6DF] bg-white shrink-0">
                    <img
                      src="/STUVVY-LOGO.jpeg"
                      alt="Stuvvy Logo"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 text-left">
                    <div className="font-heading text-lg font-black text-[#134E26] leading-none">
                      Stuvvy
                    </div>
                    <div className="text-[10px] font-bold text-[#6B726C] tracking-wide mt-0.5 truncate">
                      Taste of Home Food
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setIsGuestUser(true);
                      setActiveTab('discover');
                    }}
                    className="px-2.5 py-2 rounded-xl bg-[#FAF8F4] border border-[#EAE6DF] text-[11px] font-black text-[#181A18] cursor-pointer"
                  >
                    Menu
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsGuestUser(true);
                      setActiveTab('plans');
                    }}
                    className="px-2.5 py-2 rounded-xl bg-[#FAF8F4] border border-[#EAE6DF] text-[11px] font-black text-[#181A18] cursor-pointer"
                  >
                    Plans
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginMode('subscriber');
                      setShowLoginCard(true);
                    }}
                    className="px-3 py-2 rounded-xl bg-[#134E26] text-white text-[11px] font-black flex items-center gap-1 cursor-pointer shadow-2xs"
                  >
                    <LogIn className="w-3 h-3 text-orange-300" />
                    <span>Sign In</span>
                  </button>
                </div>
              </header>

              {/* HERO CONTENT CONTAINER */}
              <div className="flex-1 px-4 py-4 space-y-4 max-w-md mx-auto w-full pb-8">
                {/* BRAND HERO CARD */}
                <div className="bg-white border border-[#EAE6DF] rounded-3xl p-4 sm:p-5 shadow-xs space-y-3.5 text-left">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EAF7EE] border border-[#C9E7D2] text-[10px] font-black uppercase tracking-wider text-[#134E26]">
                    <Sparkles className="w-3 h-3 text-[#EA7317]" />
                    <span>Coimbatore Fresh Home Kitchen</span>
                  </div>

                  <div className="space-y-1.5">
                    <h1 className="font-heading text-2xl font-black text-[#181A18] leading-tight tracking-tight">
                      Authentic South Indian Home Food, Delivered Daily.
                    </h1>
                    <p className="text-xs text-[#6B726C] font-medium leading-relaxed">
                      Stone-ground batters, balanced homely recipes, and flexible Breakfast, Lunch &amp; Dinner plans.
                    </p>
                  </div>

                  {/* SIGNATURE BANNER ARTWORK FRAMED CLEANLY */}
                  <div className="rounded-2xl bg-[#FAF8F4] border border-[#EAE6DF] p-2 overflow-hidden flex items-center justify-center">
                    <img
                      src="/landing_page.png"
                      alt="Stuvvy Home Food Illustration"
                      className="w-full h-36 object-contain"
                    />
                  </div>

                  {/* PRIMARY LOGIN & ORDER OPTIONS (CLEARLY ACCESSIBLE) */}
                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setLoginMode('subscriber');
                        setShowLoginCard(true);
                      }}
                      className="w-full py-3.5 px-4 rounded-2xl bg-[#134E26] hover:bg-[#0E3A1C] text-white font-black text-xs shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <LogIn className="w-4 h-4 text-orange-300" />
                      <span>Customer Login (Manage Plan &amp; Meals)</span>
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleContinueAsGuest}
                        className="py-3 px-3 rounded-2xl bg-[#FAF8F4] hover:bg-[#F1ECE2] text-[#181A18] border border-[#EAE6DF] font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#134E26]" />
                        <span>Explore Menu</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsGuestUser(true);
                          setActiveTab('plans');
                        }}
                        className="py-3 px-3 rounded-2xl bg-[#FFF4E6] hover:bg-[#FCE6CD] text-[#9A4205] border border-[#FADCB9] font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Utensils className="w-3.5 h-3.5 text-[#EA7317]" />
                        <span>View Plans (₹149+)</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* TEAM & PORTAL ACCESS ROW (ADMIN | DELIVERY EXECUTIVE) */}
                <div className="bg-white border border-[#EAE6DF] rounded-2xl p-3 space-y-2 text-left">
                  <div className="text-[10px] font-black uppercase tracking-wider text-[#6B726C] px-1">
                    Operations &amp; Delivery Portals
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setLoginMode('admin');
                        setShowLoginCard(true);
                      }}
                      className="py-2.5 px-3 rounded-xl bg-purple-900 hover:bg-purple-950 text-white font-black text-[11px] flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-purple-200 shrink-0" />
                      <span>Admin Login</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (authenticatedExecutive) {
                          setActiveTab('executive');
                        } else {
                          setLoginMode('executive');
                          setShowLoginCard(true);
                        }
                      }}
                      className="py-2.5 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-black text-[11px] flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <Truck className="w-3.5 h-3.5 text-emerald-200 shrink-0" />
                      <span>Delivery Exec</span>
                    </button>
                  </div>
                </div>

                {/* VERIFIED CUSTOMER REVIEW CARD (IN-FLOW, ZERO OVERLAP) */}
                <InlineLandingReviewCard />

                {/* QUICK SERVICE HIGHLIGHTS */}
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-white border border-[#EAE6DF] rounded-2xl p-3">
                    <div className="text-xs font-black text-[#134E26]">3 Meals</div>
                    <div className="text-[10px] font-medium text-[#6B726C] mt-0.5">Breakfast, Lunch, Dinner</div>
                  </div>
                  <div className="bg-white border border-[#EAE6DF] rounded-2xl p-3">
                    <div className="text-xs font-black text-[#134E26]">100% Home</div>
                    <div className="text-[10px] font-medium text-[#6B726C] mt-0.5">No Preservatives</div>
                  </div>
                  <div className="bg-white border border-[#EAE6DF] rounded-2xl p-3">
                    <div className="text-xs font-black text-[#134E26]">Flex Pause</div>
                    <div className="text-[10px] font-medium text-[#6B726C] mt-0.5">Extend Missed Days</div>
                  </div>
                </div>
              </div>
            </div>

            {/* LOGIN MODAL CARD (CENTERED ON MOBILE, SLIDES RIGHT ON DESKTOP) */}
            {showLoginCard && (
              <div
                onClick={() => setShowLoginCard(false)}
                className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 md:bg-transparent md:backdrop-blur-none md:pointer-events-none"
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-[400px] max-h-[90vh] overflow-y-auto md:pointer-events-auto md:absolute md:right-12 lg:right-24 md:top-1/2 login-card-slide-in"
                >
                <div className="bg-white/95 backdrop-blur-xl border border-zinc-200/90 shadow-2xl rounded-[28px] sm:rounded-[32px] p-5 sm:p-8 text-center space-y-4">

                  <div className="flex items-center justify-between">
                    <div className="text-left">
                      <h2 className="text-2xl sm:text-3xl font-normal font-serif italic text-zinc-950 tracking-tight">
                        Welcome to Stuvvy
                      </h2>
                      <p className="text-[11px] text-zinc-500 font-medium mt-0.5">
                        Authentic South Indian Homely Meals
                      </p>
                    </div>

                    <button
                      onClick={() => setShowLoginCard(false)}
                      className="w-7 h-7 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-600 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* 3 LOGIN OPTIONS: CUSTOMER | ADMIN | DELIVERY EXECUTIVE */}
                  <div className="grid grid-cols-3 gap-1 bg-zinc-100 p-1 rounded-2xl border border-zinc-200">
                    <button
                      type="button"
                      onClick={() => {
                        setLoginMode('subscriber');
                        setAdminCodeError('');
                      }}
                      className={`py-2 px-1 rounded-xl text-[11px] font-black transition-all cursor-pointer ${loginMode === 'subscriber'
                          ? 'bg-zinc-950 text-white shadow-xs'
                          : 'text-zinc-600 hover:text-zinc-950'
                        }`}
                    >
                      Customer
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLoginMode('admin');
                        setAuthStatusMessage('');
                      }}
                      className={`py-2 px-1 rounded-xl text-[11px] font-black transition-all flex items-center justify-center gap-1 cursor-pointer ${loginMode === 'admin'
                          ? 'bg-purple-900 text-white shadow-xs'
                          : 'text-zinc-600 hover:text-zinc-950'
                        }`}
                    >
                      <ShieldCheck className="w-3 h-3" />
                      <span>Admin</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLoginMode('executive');
                        setAuthStatusMessage('');
                        setAdminCodeError('');
                      }}
                      className={`py-2 px-1 rounded-xl text-[11px] font-black transition-all flex items-center justify-center gap-1 cursor-pointer ${loginMode === 'executive'
                          ? 'bg-emerald-700 text-white shadow-xs'
                          : 'text-zinc-600 hover:text-zinc-950'
                        }`}
                    >
                      <Truck className="w-3 h-3" />
                      <span>Delivery</span>
                    </button>
                  </div>

                  {loginMode === 'executive' ? (
                    <ExecutiveLoginForm
                      compact
                      onLoginSuccess={(exec) => {
                        setAuthenticatedExecutive(exec);
                        setShowLoginCard(false);
                        setActiveTab('executive');
                      }}
                    />
                  ) : loginMode === 'admin' ? (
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
                  ) : (
                    <>
                      {authStatusMessage && (
                        <div className="py-2 px-4 bg-red-50 border border-red-200 text-red-600 rounded-2xl text-xs font-black tracking-wider text-center animate-shake uppercase">
                          {authStatusMessage}
                        </div>
                      )}

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleVerifyAndStart();
                        }}
                        className="space-y-3 pt-1"
                      >
                        <div>
                          <label className="block text-left text-[11px] font-bold text-zinc-700 mb-1">
                            Full Name
                          </label>
                          <input
                            type="text"
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Enter your full name"
                            className="w-full px-4 py-2.5 bg-white border border-zinc-300 rounded-2xl text-xs font-bold text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-orange-500 transition-colors shadow-2xs"
                          />
                        </div>

                        <div>
                          <label className="block text-left text-[11px] font-bold text-zinc-700 mb-1">
                            MOBILE NUMBER
                          </label>
                          <input
                            type="tel"
                            required
                            value={mobileNumber}
                            onChange={(e) => setMobileNumber(e.target.value)}
                            placeholder="MOBILE NO (e.g. 9344795832)"
                            className="w-full px-4 py-2.5 bg-white border border-zinc-300 rounded-2xl text-xs font-bold text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-orange-500 transition-colors shadow-2xs"
                          />
                        </div>

                        <div>
                          <label className="block text-left text-[11px] font-bold text-zinc-700 mb-1">
                            DATE OF BIRTH (YYYY/MM/DD)
                          </label>
                          <input
                            type="text"
                            value={dob}
                            onChange={(e) => setDob(e.target.value)}
                            placeholder="DOB (YYYY/MM/DD, optional if not in Form)"
                            className="w-full px-4 py-2.5 bg-white border border-zinc-300 rounded-2xl text-xs font-bold text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-orange-500 transition-colors shadow-2xs"
                          />
                        </div>

                        <div className="pt-2 space-y-2">
                          {isSuccess ? (
                            <div className="bg-emerald-600 text-white font-extrabold py-3.5 rounded-2xl flex items-center justify-center gap-2 text-xs shadow-md animate-bounce">
                              <CheckCircle2 className="w-4 h-4 text-white" />
                              <span>Verified! Opening Menu...</span>
                            </div>
                          ) : (
                            <button
                              type="submit"
                              disabled={isVerifying}
                              className="w-full bg-zinc-950 hover:bg-zinc-800 text-white font-extrabold py-3.5 rounded-2xl text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.01]"
                            >
                              <LogIn className="w-4 h-4 text-orange-400" />
                              <span>{isVerifying ? 'Verifying...' : 'Verify and Enter'}</span>
                            </button>
                          )}

                          {/* GUEST PERSPECTIVE SELECTION BUTTON */}
                          <button
                            type="button"
                            onClick={handleContinueAsGuest}
                            className="w-full bg-zinc-100 hover:bg-zinc-200 text-zinc-900 font-extrabold py-2.5 rounded-2xl text-xs border border-zinc-300 transition-all flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <Eye className="w-4 h-4 text-zinc-700" />
                            <span>Continue as Guest (Preview Mon–Wed)</span>
                          </button>
                        </div>
                      </form>
                    </>
                  )}

                  <div className="pt-2 border-t border-zinc-100 flex items-center justify-center text-[11px] font-bold text-zinc-500">
                    <button
                      type="button"
                      onClick={() => setIsAdminContactOpen(true)}
                      className="text-zinc-950 underline font-black hover:text-zinc-700 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Need help? Contact Administrator</span>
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
        {(activeTab === 'discover' || activeTab === 'plans' || activeTab === 'checkout' || activeTab === 'dashboard' || activeTab === 'contact-us') && (
          <StuvvySidebarShell
            navItems={[
              { id: 'landing', label: 'Home', icon: <HomeIcon className="w-4 h-4" /> },
              { id: 'discover', label: 'Daily Menu', icon: <Utensils className="w-4 h-4" /> },
              { id: 'plans', label: 'Subscription Plans', icon: <Sparkles className="w-4 h-4" /> },
              { id: 'dashboard', label: 'My Account', icon: <UserIcon className="w-4 h-4" /> },
              { id: 'stuvvy-card', label: 'Stuvvy Card', icon: <CreditCard className="w-4 h-4" /> },
              { id: 'meal-pause', label: 'Plan & Meal Pause', icon: <PauseCircle className="w-4 h-4" /> },
              { id: 'delivery-logs', label: 'Delivery Logs', icon: <Package className="w-4 h-4" /> },
              { id: 'subscription-logs', label: 'Subscription History', icon: <FileText className="w-4 h-4" /> },
              { id: 'contact-us', label: 'Contact Us', icon: <Phone className="w-4 h-4" /> },
            ]}
            activeId={
              activeTab === 'dashboard'
                ? customerSubScreen === 'stuvvy-cards'
                  ? 'stuvvy-card'
                  : customerSubScreen === 'calendar-schedule'
                    ? 'meal-pause'
                    : customerSubScreen === 'delivery-logs'
                      ? 'delivery-logs'
                      : customerSubScreen === 'subscription-logs'
                        ? 'subscription-logs'
                        : 'dashboard'
                : activeTab
            }
            onSelect={(id) => {
              if (id === 'landing') {
                setShowLoginCard(false);
                setActiveTab('landing');
              } else if (id === 'dashboard') {
                setCustomerSubScreen('menu');
                setAccountNavTick((t) => t + 1);
                setActiveTab('dashboard');
              } else if (id === 'stuvvy-card') {
                setCustomerSubScreen('stuvvy-cards');
                setAccountNavTick((t) => t + 1);
                setActiveTab('dashboard');
              } else if (id === 'meal-pause') {
                setCustomerSubScreen('calendar-schedule');
                setAccountNavTick((t) => t + 1);
                setOpenPauseModalTick((t) => t + 1);
                setActiveTab('dashboard');
              } else if (id === 'delivery-logs') {
                setCustomerSubScreen('delivery-logs');
                setAccountNavTick((t) => t + 1);
                setActiveTab('dashboard');
              } else if (id === 'subscription-logs') {
                setCustomerSubScreen('subscription-logs');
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
                    : activeTab === 'contact-us'
                      ? 'Contact Us'
                      : 'My Stuvvy Account'
            }
            headerSubtitle="Fresh stone-ground South Indian home food delivered across Coimbatore"
            onLogoClick={() => {
              setShowLoginCard(false);
              setActiveTab('landing');
            }}
            topRightActions={
              <>
                {isGuestUser ? (
                  <button
                    type="button"
                    onClick={() => {
                      setShowLoginCard(true);
                      setActiveTab('landing');
                    }}
                    className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-white border border-[#EAE6DF] hover:bg-[#EAF7EE] text-[11px] sm:text-xs font-black text-[#134E26] flex items-center gap-1 sm:gap-1.5 cursor-pointer shrink-0"
                  >
                    <LogIn className="w-3.5 h-3.5 shrink-0" />
                    <span><span className="hidden sm:inline">Customer </span>Login</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveTab('dashboard')}
                    className="px-2 sm:px-3 py-1.5 rounded-xl bg-white border border-[#EAE6DF] text-xs font-black text-[#181A18] flex items-center gap-1.5 cursor-pointer"
                    title={user?.fullName || 'Account'}
                  >
                    <span className="w-5 h-5 rounded-full bg-[#134E26] text-white text-[10px] flex items-center justify-center font-black shrink-0">
                      {(user?.fullName || 'S').slice(0, 1).toUpperCase()}
                    </span>
                    <span className="hidden sm:inline max-w-[110px] truncate">{user?.fullName || 'Account'}</span>
                  </button>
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
                  className="bg-[#134E26] hover:bg-[#0F3F1E] text-white text-[11px] sm:text-xs font-black px-2.5 sm:px-3.5 py-2 rounded-xl flex items-center gap-1 cursor-pointer shadow-2xs shrink-0"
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
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-[#FADCB9] hover:bg-white/10 text-xs font-bold transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Log Out</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setShowLoginCard(true);
                    setActiveTab('landing');
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors cursor-pointer"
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
                  <div className="bg-[#134E26] text-white px-4 py-2.5 rounded-2xl text-xs font-bold flex flex-col sm:flex-row items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Eye className="w-4 h-4 text-[#F8C25C]" />
                      <span>Viewing as <strong>Guest Explorer</strong> • Preview available for Today &amp; Next 3 Days</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => {
                          setShowLoginCard(true);
                          setActiveTab('landing');
                        }}
                        className="bg-white text-[#134E26] px-3 py-1 rounded-xl text-[11px] font-black hover:bg-[#EAF7EE] cursor-pointer"
                      >
                        Subscriber Log In
                      </button>
                      <button
                        onClick={() => setIsAdminContactOpen(true)}
                        className="text-[#D5E8DA] hover:text-white underline text-[11px] font-bold cursor-pointer"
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
                    setShowLoginCard(true);
                    setActiveTab('landing');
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
                      const updated: UserProfile = {
                        ...prev,
                        currentPlan: is3Plus1 ? 'Stuvvy 3+1 Meal Pass' : selectedPlan.name,
                        plan: is3Plus1 ? 'Stuvvy 3+1 Meal Pass' : selectedPlan.name,
                        consecutiveMonths: is3Plus1 ? Math.max(4, prev.consecutiveMonths || 4) : prev.consecutiveMonths,
                        planDurationDays: is3Plus1 ? 120 : (selectedPlan.defaultDays || 7),
                        hasInsulatedLunchBox: orderMeta?.insulatedLunchBox ?? prev.hasInsulatedLunchBox,
                        lunchBoxDeposit: orderMeta?.depositAmount ?? prev.lunchBoxDeposit,
                        paymentAmount: orderMeta?.totalPaid ? String(orderMeta.totalPaid) : (calculatedPrice ? String(calculatedPrice) : prev.paymentAmount),
                        paymentStatus: 'PAID',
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
                    setShowLoginCard(true);
                    setActiveTab('landing');
                  }}
                  isGuestUser={isGuestUser && (!user?.fullName || user.fullName.toLowerCase() === 'guest explorer')}
                  requestedScreen={customerSubScreen}
                  navigationTick={accountNavTick}
                  openPauseModalTick={openPauseModalTick}
                  onActiveScreenChange={(s) => setCustomerSubScreen(s)}
                />
              </div>
            )}

            {activeTab === 'contact-us' && (
              <div className="pb-16 lg:pb-8 max-w-4xl mx-auto">
                <div className="bg-white border border-[#EAE6DF] rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
                  <div className="flex items-center gap-3 border-b border-zinc-100 pb-4">
                    <div className="w-11 h-11 rounded-2xl bg-[#134E26] text-white flex items-center justify-center shrink-0">
                      <Phone className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-xl font-black font-heading text-zinc-950">
                        Contact Stuvvy Support & Teams
                      </h2>
                      <p className="text-xs text-zinc-500 font-medium">
                        Reach out directly to our kitchen operations, corporate desk, or official support emails.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* STUVVY KITCHEN TEAM */}
                    <div className="p-4 bg-zinc-50 rounded-2xl border border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                          <Phone className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-[10px] text-zinc-500 font-bold block uppercase tracking-wider">Stuvvy Kitchen Team</span>
                          <span className="font-extrabold text-zinc-900 text-sm">+91 9344795832</span>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto shrink-0">
                        <a
                          href="tel:+919344795832"
                          className="px-3.5 py-2 bg-[#134E26] text-white font-bold rounded-xl text-xs hover:bg-zinc-800 transition-colors text-center"
                        >
                          Call
                        </a>
                        <a
                          href="https://wa.me/919344795832"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3.5 py-2 bg-emerald-600 text-white font-bold rounded-xl text-xs hover:bg-emerald-700 transition-colors flex items-center justify-center gap-1"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>
                      </div>
                    </div>

                    {/* CORPORATE TEAM */}
                    <div className="p-4 bg-zinc-50 rounded-2xl border border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                          <Phone className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-[10px] text-zinc-500 font-bold block uppercase tracking-wider">Corporate Team</span>
                          <span className="font-extrabold text-zinc-900 text-sm">+91 8438714796</span>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto shrink-0">
                        <a
                          href="tel:+918438714796"
                          className="px-3.5 py-2 bg-[#134E26] text-white font-bold rounded-xl text-xs hover:bg-zinc-800 transition-colors text-center"
                        >
                          Call
                        </a>
                        <a
                          href="https://wa.me/918438714796"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3.5 py-2 bg-emerald-600 text-white font-bold rounded-xl text-xs hover:bg-emerald-700 transition-colors flex items-center justify-center gap-1"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>
                      </div>
                    </div>

                    {/* ORDERS EMAIL */}
                    <div className="p-4 bg-zinc-50 rounded-2xl border border-zinc-200 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#EAF7EE] text-[#134E26] flex items-center justify-center shrink-0">
                          <Mail className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-[10px] text-zinc-500 font-bold block uppercase tracking-wider">Orders Email</span>
                          <span className="font-extrabold text-zinc-900 text-sm break-all">Orders@stuvvy.in</span>
                        </div>
                      </div>
                      <a
                        href="mailto:Orders@stuvvy.in"
                        className="px-3.5 py-2 bg-zinc-900 text-white font-bold rounded-xl text-xs hover:bg-zinc-800 transition-colors shrink-0"
                      >
                        Email
                      </a>
                    </div>

                    {/* SUPPORT EMAIL */}
                    <div className="p-4 bg-zinc-50 rounded-2xl border border-zinc-200 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-zinc-900 text-white flex items-center justify-center shrink-0">
                          <Mail className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-[10px] text-zinc-500 font-bold block uppercase tracking-wider">Support &amp; Care Email</span>
                          <span className="font-extrabold text-zinc-900 text-sm break-all">Stuvvy.in@gmail.com</span>
                        </div>
                      </div>
                      <a
                        href="mailto:Stuvvy.in@gmail.com"
                        className="px-3.5 py-2 bg-zinc-900 text-white font-bold rounded-xl text-xs hover:bg-zinc-800 transition-colors shrink-0"
                      >
                        Email
                      </a>
                    </div>

                    {/* CORPORATE ADDRESS */}
                    <div className="md:col-span-2 p-4 bg-zinc-50 rounded-2xl border border-zinc-200 flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                        <MapPin className="w-5 h-5" />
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
              </div>
            )}
          </StuvvySidebarShell>
        )}

        {/* 6. ADMIN DELIVERY LOGS & DISPATCH PORTAL */}
        {activeTab === 'admin' && (
          <div className="w-full flex-1 bg-[#FAF8F4] page-fade-in overflow-y-auto">
            <AdminDeliveryPortal
              onBackToApp={() => setActiveTab('dashboard')}
              onSwitchToCustomerLogin={() => {
                setLoginMode('subscriber');
                setShowLoginCard(true);
                setActiveTab('landing');
              }}
            />
          </div>
        )}

        {/* 7. DELIVERY EXECUTIVE DASHBOARD (ISOLATED BY PERMANENT ACCESS CODE) */}
        {activeTab === 'executive' && (
          <div className="w-full flex-1 bg-[#FAF8F4] page-fade-in overflow-y-auto pt-4 sm:pt-6 pb-20 sm:pb-12">
            <div className="w-full max-w-6xl mx-auto px-3 sm:px-6">
              {authenticatedExecutive ? (
                <ExecutiveDashboard
                  executive={authenticatedExecutive}
                  onLogout={() => {
                    setAuthenticatedExecutive(null);
                    setActiveTab('landing');
                  }}
                  onSessionExpired={() => {
                    setAuthenticatedExecutive(null);
                    setLoginMode('executive');
                    setShowLoginCard(true);
                    setActiveTab('landing');
                  }}
                />
              ) : (
                <div className="min-h-[75vh] flex items-center justify-center p-4">
                  <div className="bg-white border border-[#EAE6DF] rounded-[28px] p-6 sm:p-8 max-w-md w-full shadow-lg space-y-4">
                    <h2 className="text-xl font-black font-heading text-[#181A18] text-center">
                      Delivery Executive Login
                    </h2>
                    <ExecutiveLoginForm
                      onLoginSuccess={(exec) => setAuthenticatedExecutive(exec)}
                      onSwitchToCustomer={() => {
                        setLoginMode('subscriber');
                        setShowLoginCard(true);
                        setActiveTab('landing');
                      }}
                      onSwitchToAdmin={() => setActiveTab('admin')}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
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

      {/* Footer on Executive screen only (Sidebar Shell handles customer & admin footers) */}
      {activeTab === 'executive' && (
        <footer className="bg-[#FAF8F4] border-t border-[#EAE6DF] py-6 px-6 text-center text-xs text-[#6B726C] font-medium relative z-20">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 font-bold text-zinc-900 font-heading">
              <div className="w-5 h-5 rounded-full bg-zinc-950 text-white text-[10px] flex items-center justify-center font-black">
                S
              </div>
              <span>Stuvvy Subscriptions</span>
            </div>

            <p>© 2026 Stuvvy Food Platform Inc. All rights reserved.</p>

            <div className="flex items-center gap-4 text-zinc-500 font-bold">
              <button
                onClick={() => {
                  setShowLoginCard(false);
                  setActiveTab('landing');
                }}
                className="hover:text-zinc-900 cursor-pointer"
              >
                Landing
              </button>
              <button
                onClick={() => setActiveTab('discover')}
                className="hover:text-zinc-900 cursor-pointer"
              >
                Menu
              </button>
              <button
                onClick={() => setActiveTab('dashboard')}
                className="hover:text-zinc-900 cursor-pointer"
              >
                Account
              </button>
            </div>
          </div>
        </footer>
      )}

      {/* STUVVY 3+1 MEAL PASS PROMOTIONAL POPUP (HIDDEN IN ADMIN/EXECUTIVE PORTALS) */}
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
          setShowLoginCard(true);
          setActiveTab('landing');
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
        cartCount={cart.reduce((sum, item) => sum + item.quantity, 0)}
        onOpenCart={() => setIsCartOpen(true)}
        isAdminMode={activeTab === 'admin'}
      />
    </div>
  );
}


