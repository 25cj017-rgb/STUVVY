'use client';

import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Store,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Search,
  Send,
  Clock,
  Phone,
  ArrowRight,
  Building2,
  Dumbbell,
} from 'lucide-react';
import { STUVVY_CORPORATE } from '@/config/corporateConfig';
import { CustomerReviewsCarousel } from './CustomerReviewsCarousel';
import { StuvvyProGymSection } from './StuvvyProGymSection';
import {
  PARTNER_STATUS_LABELS,
  PARTNER_TRACK_LABELS,
  KITCHEN_READINESS_LABELS,
  type FssaiComplianceStatus,
  type KitchenReadinessStatus,
  type PartnerApplicationType,
  type PartnerPublicTrackView,
  type RiderAvailabilityStatus,
} from '@/utils/partnerTypes';
import {
  computeDaysSinceKitchenLaunch,
  type StuvvyPublicMilestones,
} from '@/utils/publicStats';

const TRACK_OPTIONS: Array<{
  id: 'franchise' | 'location_partner';
  badge: string;
  title: string;
  subtitle: string;
  image: string;
  highlights: string[];
}> = [
  {
    id: 'franchise',
    badge: 'Brand Expansion',
    title: 'Cloud Kitchen Franchise',
    subtitle:
      'Launch an official Stuvvy Cloud Kitchen in your city or neighborhood using our daily subscription recipes, SOPs, and platform software.',
    image: '/dishes/south_thali.jpg',
    highlights: [
      'Complete Stuvvy brand & menu playbook',
      'Subscription ordering & dispatch software',
      'Guided FSSAI & kitchen setup assistance',
    ],
  },
  {
    id: 'location_partner',
    badge: 'Kitchen Collaboration',
    title: 'Location-Based Delivery Partner',
    subtitle:
      'Running an active cloud kitchen, tiffin center, or catering hub? Partner with Stuvvy to prepare & deliver daily meals across your local zone.',
    image: '/dishes/masala_dosa.jpg',
    highlights: [
      'Use your existing kitchen & culinary staff',
      'Consistent daily subscription volume',
      'Hyperlocal 3 to 10 km delivery coverage',
    ],
  },
];

const PIPELINE_STEPS: Array<{ key: string; label: string }> = [
  { key: 'submitted', label: 'Submitted' },
  { key: 'under_review', label: 'Admin Review' },
  { key: 'site_verification', label: 'Location Check' },
  { key: 'approved', label: 'Approved' },
];

export const PartnerWithUsSection: React.FC = () => {
  const searchParams = useSearchParams();
  const initialMode: 'apply' | 'track' | 'stuvvy_pro' =
    searchParams?.get('tab') === 'stuvvy-pro' || searchParams?.get('tab') === 'gym'
      ? 'stuvvy_pro'
      : searchParams?.get('tab') === 'track' || searchParams?.get('track')
      ? 'track'
      : 'apply';
  const initialTrackType: 'franchise' | 'location_partner' =
    searchParams?.get('type') === 'location_partner' ? 'location_partner' : 'franchise';

  const [activeMode, setActiveMode] = useState<'apply' | 'track' | 'stuvvy_pro'>(initialMode);
  const [stats, setStats] = useState<StuvvyPublicMilestones | null>(null);
  const [fallbackDays, setFallbackDays] = useState<number>(51);

  // Application Form State
  const [applicationType, setApplicationType] = useState<'franchise' | 'location_partner'>(initialTrackType);
  const [applicantName, setApplicantName] = useState('');
  const [businessOrKitchenName, setBusinessOrKitchenName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [sameAsWhatsapp, setSameAsWhatsapp] = useState(true);
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [email, setEmail] = useState('');
  const [experienceBackground, setExperienceBackground] = useState('Currently running a Cloud Kitchen');

  const [city, setCity] = useState('Coimbatore');
  const [state, setState] = useState('Tamil Nadu');
  const [primaryArea, setPrimaryArea] = useState('');
  const [pincode, setPincode] = useState('');
  const [fullAddress, setFullAddress] = useState('');
  const [deliveryRadiusKm, setDeliveryRadiusKm] = useState('3–5 km');
  const [serviceableAreasText, setServiceableAreasText] = useState('');

  const [kitchenReadiness, setKitchenReadiness] = useState<KitchenReadinessStatus>('active_kitchen');
  const [dailyMealCapacity, setDailyMealCapacity] = useState('50–150 meals/day');
  const [kitchenAreaSqFt, setKitchenAreaSqFt] = useState('');
  const [mealSessions, setMealSessions] = useState<Array<'Breakfast' | 'Lunch' | 'Dinner'>>([
    'Breakfast',
    'Lunch',
    'Dinner',
  ]);
  const [riderAvailability, setRiderAvailability] =
    useState<RiderAvailabilityStatus>('need_stuvvy_riders');
  const [riderCount, setRiderCount] = useState('');
  const [investmentCapacity, setInvestmentCapacity] = useState('');

  const [fssaiStatus, setFssaiStatus] = useState<FssaiComplianceStatus>('have_fssai');
  const [fssaiNumber, setFssaiNumber] = useState('');
  const [fssaiExpiryDate, setFssaiExpiryDate] = useState('');
  const [fssaiFileName, setFssaiFileName] = useState('');
  const [formStep, setFormStep] = useState<1 | 2 | 3>(1);
  const [gstNumber, setGstNumber] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedApp, setSubmittedApp] = useState<PartnerPublicTrackView | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  // Tracker State
  const [trackIdInput, setTrackIdInput] = useState(searchParams?.get('track') || '');
  const [trackMobileInput, setTrackMobileInput] = useState('');
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState('');
  const [trackedApp, setTrackedApp] = useState<PartnerPublicTrackView | null>(null);

  useEffect(() => {
    setFallbackDays(computeDaysSinceKitchenLaunch());
    fetch('/api/public-stats', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && data?.stats) setStats(data.stats);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const t = searchParams?.get('track');
    const m = searchParams?.get('mobile');
    if (t) {
      setTrackIdInput(t);
      setActiveMode('track');
      if (m) setTrackMobileInput(m);
    }
  }, [searchParams]);

  const toggleMealSession = (session: 'Breakfast' | 'Lunch' | 'Dinner') => {
    setMealSessions((prev) => {
      if (prev.includes(session)) {
        return prev.length > 1 ? prev.filter((s) => s !== session) : prev;
      }
      return [...prev, session];
    });
  };

  const handleCopyId = (id: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(id);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    const cleanMob = mobileNumber.replace(/\D/g, '').slice(-10);
    if (applicantName.trim().length < 2) {
      setSubmitError('Please enter your full name.');
      return;
    }
    if (cleanMob.length !== 10) {
      setSubmitError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setSubmitError('Please enter a valid email address.');
      return;
    }
    if (city.trim().length < 2 || primaryArea.trim().length < 2) {
      setSubmitError('Please enter your city and primary locality/area.');
      return;
    }
    if (pincode.replace(/\D/g, '').length !== 6) {
      setSubmitError('Please enter a valid 6-digit pincode for your location.');
      return;
    }
    if (fullAddress.trim().length < 8) {
      setSubmitError('Please enter the full kitchen or site address.');
      return;
    }
    if (fssaiStatus === 'have_fssai' && fssaiNumber.replace(/\D/g, '').length < 8) {
      setSubmitError(
        'Please enter your FSSAI registration/license number, or choose "No FSSAI Yet (Guided Support)".'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/partners', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          applicationType,
          applicantName: applicantName.trim(),
          businessOrKitchenName: businessOrKitchenName.trim(),
          mobileNumber: cleanMob,
          whatsappNumber: sameAsWhatsapp
            ? cleanMob
            : whatsappNumber.replace(/\D/g, '').slice(-10) || cleanMob,
          email: email.trim(),
          experienceBackground,
          city: city.trim(),
          state: state.trim(),
          primaryArea: primaryArea.trim(),
          pincode: pincode.replace(/\D/g, '').slice(0, 6),
          fullAddress: fullAddress.trim(),
          deliveryRadiusKm,
          serviceableAreas: serviceableAreasText,
          kitchenReadiness,
          dailyMealCapacity,
          kitchenAreaSqFt: kitchenAreaSqFt.trim(),
          mealSessions,
          riderAvailability,
          riderCount: riderCount.trim(),
          investmentCapacity: investmentCapacity.trim(),
          fssaiStatus,
          fssaiNumber: fssaiNumber.trim(),
          fssaiExpiryDate: fssaiExpiryDate.trim(),
          gstNumber: gstNumber.trim(),
          notes: notes.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.success || !data?.application) {
        setSubmitError(
          data?.error || 'Could not submit application. Please try again or call +91 8438714796.'
        );
        return;
      }

      setSubmittedApp(data.application);
      setTrackIdInput(data.application.id);
      setTrackMobileInput(cleanMob);
      setTrackedApp(data.application);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch {
      setSubmitError('Network error while submitting application. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrackLookup = async (e?: React.FormEvent, overrideId?: string, overrideMob?: string) => {
    if (e) e.preventDefault();
    setTrackingError('');
    setTrackedApp(null);

    const idToSearch = (overrideId ?? trackIdInput).trim().toUpperCase();
    const mobToSearch = (overrideMob ?? trackMobileInput).replace(/\D/g, '').slice(-10);

    if (!idToSearch || mobToSearch.length !== 10) {
      setTrackingError('Please enter both your Tracking ID (e.g. STV-PTN-...) and 10-digit Mobile Number.');
      return;
    }

    setTrackingLoading(true);
    try {
      const res = await fetch(
        `/api/partners?trackId=${encodeURIComponent(idToSearch)}&mobile=${encodeURIComponent(mobToSearch)}`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      if (!res.ok || !data?.success || !data?.application) {
        setTrackingError(data?.error || 'Application not found. Check your Tracking ID and mobile number.');
        return;
      }
      setTrackedApp(data.application);
    } catch {
      setTrackingError('Unable to check status right now. Please try again shortly.');
    } finally {
      setTrackingLoading(false);
    }
  };

  const getStepIndex = (status: string): number => {
    if (status === 'approved') return 3;
    if (status === 'site_verification') return 2;
    if (status === 'under_review' || status === 'on_hold') return 1;
    return 0;
  };

  const activeTrack = TRACK_OPTIONS.find((t) => t.id === applicationType) || TRACK_OPTIONS[0];
  const otherTrack = TRACK_OPTIONS.find((t) => t.id !== applicationType) || TRACK_OPTIONS[1];

  return (
    <div className="max-w-6xl mx-auto space-y-10 text-left">
      {/* ================================================================= */}
      {/* EDITORIAL HEADER & UNIFIED TRACK SWITCHER                         */}
      {/* ================================================================= */}
      <header className="space-y-6 border-b border-[#E4D9C5] pb-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          <div className="lg:col-span-6 space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C2410C]">
              Stuvvy Partner Network
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold font-heading text-[#144D2E] tracking-tight leading-[1.06]">
              Partner or Franchise with Stuvvy
            </h1>
            <p className="text-sm sm:text-base text-[#4D6155] leading-relaxed max-w-2xl">
              Launch a Cloud Kitchen Franchise, collaborate from your existing kitchen, or partner your gym with Stuvvy Pro nutrition bowls.
            </p>
          </div>

          {/* Clean Hairline KPI Bar (Zero Cluttered Boxes) */}
          <div className="lg:col-span-6 grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-3 xl:grid-cols-5 gap-y-4 border-t lg:border-t-0 lg:border-l border-[#E4D9C5] pt-4 lg:pt-0 lg:pl-6">
            <div>
              <div className="text-xl sm:text-2xl font-black font-heading tabular-nums text-[#144D2E]">
                {stats ? `${stats.totalMealsDelivered.toLocaleString('en-IN')}+` : '2,500+'}
              </div>
              <div className="text-[11px] font-semibold text-[#525B55]">Meals Delivered</div>
            </div>
            <div className="sm:border-l lg:border-l-0 xl:border-l border-[#E4D9C5] sm:pl-4 lg:pl-0 xl:pl-4">
              <div className="text-xl sm:text-2xl font-black font-heading tabular-nums text-[#144D2E]">
                {stats?.daysCookingSinceLaunch ?? fallbackDays}d
              </div>
              <div className="text-[11px] font-semibold text-[#525B55]">Fresh Daily</div>
            </div>
            <div className="sm:border-l lg:border-l-0 xl:border-l border-[#E4D9C5] sm:pl-4 lg:pl-0 xl:pl-4">
              <div className="text-xl sm:text-2xl font-black font-heading tabular-nums text-[#144D2E]">
                {stats ? stats.totalSubscriptionsBooked : '70+'}
              </div>
              <div className="text-[11px] font-semibold text-[#525B55]">Plans Booked</div>
            </div>
            <div className="sm:border-l lg:border-l-0 xl:border-l border-[#E4D9C5] sm:pl-4 lg:pl-0 xl:pl-4">
              <div className="text-xl sm:text-2xl font-black font-heading tabular-nums text-[#144D2E]">
                {stats ? stats.totalSubscribers : '45+'}
              </div>
              <div className="text-[11px] font-semibold text-[#525B55]">Subscribers</div>
            </div>
            <div className="sm:border-l lg:border-l-0 xl:border-l border-[#E4D9C5] sm:pl-4 lg:pl-0 xl:pl-4">
              <div className="text-xl sm:text-2xl font-black font-heading tabular-nums text-[#C2410C]">
                {stats ? `${stats.repeatRatePercent}%` : '45%'}
              </div>
              <div className="text-[11px] font-semibold text-[#525B55]">Repeat Rate</div>
            </div>
          </div>
        </div>

        {/* Single Clean Segmented Navigation Bar */}
        <nav
          aria-label="Partnership Models"
          className="flex flex-wrap items-center gap-2 pt-2"
        >
          <button
            type="button"
            onClick={() => {
              setApplicationType('franchise');
              setActiveMode('apply');
              setSubmitError('');
            }}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all border ${
              activeMode === 'apply' && applicationType === 'franchise'
                ? 'bg-[#144D2E] text-white border-[#144D2E] shadow-xs'
                : 'bg-white text-[#144D2E] border-[#E4D9C5] hover:border-[#82CAA0]'
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            <span>Cloud Kitchen Franchise</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setApplicationType('location_partner');
              setActiveMode('apply');
              setSubmitError('');
            }}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all border ${
              activeMode === 'apply' && applicationType === 'location_partner'
                ? 'bg-[#144D2E] text-white border-[#144D2E] shadow-xs'
                : 'bg-white text-[#144D2E] border-[#E4D9C5] hover:border-[#82CAA0]'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Location Kitchen Partner</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveMode('stuvvy_pro')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all border ${
              activeMode === 'stuvvy_pro'
                ? 'bg-[#EA580C] text-white border-[#EA580C] shadow-xs'
                : 'bg-[#FFF7ED] text-[#C2410C] border-[#FDBA74] hover:border-[#EA580C]'
            }`}
          >
            <Dumbbell className="w-3.5 h-3.5" />
            <span>Gym Partner (Stuvvy Pro)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveMode('track')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all border sm:ml-auto ${
              activeMode === 'track'
                ? 'bg-[#DCF2E3] text-[#144D2E] border-[#1F7A47]'
                : 'bg-[#FBF7EE] text-[#4D6155] border-[#E4D9C5] hover:text-[#144D2E]'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>Track Application</span>
          </button>
        </nav>
      </header>

      {/* ================================================================= */}
      {/* Stuvvy Pro GYM PARTNERSHIP VIEW                                   */}
      {/* ================================================================= */}
      {activeMode === 'stuvvy_pro' && <StuvvyProGymSection />}

      {/* CONFIRMATION BANNER AFTER KITCHEN/FRANCHISE SUBMISSION */}
      {submittedApp && activeMode === 'apply' && (
        <div className="bg-[#ECFDF5] border border-[#82CAA0] rounded-2xl p-6 sm:p-8 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-[#144D2E] shrink-0 mt-0.5" />
              <div>
                <div className="text-[11px] font-black uppercase tracking-wider text-[#144D2E]">
                  Application Received &amp; Admin Notified
                </div>
                <h2 className="text-xl font-extrabold text-[#144D2E] mt-0.5">
                  Thank you, {submittedApp.applicantName}
                </h2>
                <p className="text-xs sm:text-sm text-[#314E3D] mt-1">
                  Your <strong>{submittedApp.trackLabel}</strong> application for{' '}
                  <strong>
                    {submittedApp.primaryArea}, {submittedApp.city}
                  </strong>{' '}
                  has been sent to our Expansion Review Desk.
                </p>
              </div>
            </div>

            <div className="bg-white border border-[#96D4AE] rounded-xl px-4 py-3 flex items-center gap-3 shrink-0">
              <div>
                <div className="text-[10px] font-bold uppercase text-[#525B55]">Tracking ID</div>
                <div className="text-sm font-mono font-black text-[#144D2E]">{submittedApp.id}</div>
              </div>
              <button
                type="button"
                onClick={() => handleCopyId(submittedApp.id)}
                className="p-2 rounded-lg bg-[#FBF7EE] hover:bg-[#DCF2E3] text-[#144D2E] cursor-pointer"
                title="Copy Tracking ID"
              >
                {copiedId ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                setActiveMode('track');
                setSubmittedApp(null);
              }}
              className="px-5 py-2.5 rounded-xl bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Track Application Status</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSubmittedApp(null);
                setApplicantName('');
                setBusinessOrKitchenName('');
                setPrimaryArea('');
                setPincode('');
                setFullAddress('');
                setServiceableAreasText('');
                setNotes('');
              }}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-[#FBF7EE] border border-[#C9E7D2] text-[#144D2E] text-xs font-bold cursor-pointer"
            >
              Submit Another Application
            </button>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* EDITORIAL TWO-COLUMN FRANCHISE / LOCATION APPLICATION             */}
      {/* ================================================================= */}
      {activeMode === 'apply' && !submittedApp && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT RAIL: MODEL SUMMARY & DIRECT PARTNER LINKS */}
          <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
            <div className="bg-white border border-[#E4D9C5] rounded-2xl overflow-hidden">
              <div className="h-44 overflow-hidden bg-[#FBF7EE]">
                <img
                  src={activeTrack.image}
                  alt={activeTrack.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5 sm:p-6 space-y-4">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-[0.16em] text-[#C2410C]">
                    {activeTrack.badge}
                  </span>
                  <h2 className="text-xl font-extrabold font-heading text-[#144D2E] mt-1">
                    {activeTrack.title}
                  </h2>
                  <p className="text-xs text-[#4D6155] leading-relaxed mt-1.5">
                    {activeTrack.subtitle}
                  </p>
                </div>

                <ul className="space-y-2 pt-3 border-t border-[#E4D9C5]">
                  {activeTrack.highlights.map((h) => (
                    <li key={h} className="text-xs font-semibold text-[#1E3B2B] flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#227347] shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>

                <div className="pt-3 border-t border-[#E4D9C5] flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setApplicationType(otherTrack.id)}
                    className="text-left text-xs font-bold text-[#144D2E] hover:text-[#C2410C] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Switch to {otherTrack.title}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveMode('stuvvy_pro')}
                    className="text-left text-xs font-bold text-[#C2410C] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Looking for Gym Partnership? Open Stuvvy Pro</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-[#FBF7EE] border border-[#E4D9C5] rounded-2xl p-5 space-y-2 text-xs">
              <div className="font-extrabold text-[#144D2E]">Direct Expansion Desk</div>
              <p className="text-[#4D6155]">
                Prefer to discuss cities or multi-kitchen plans directly? Reach our team anytime.
              </p>
              <div className="pt-1 flex flex-col gap-1 font-semibold text-[#144D2E]">
                <a href={STUVVY_CORPORATE.departments.corporate.phoneHref} className="hover:underline">
                  {STUVVY_CORPORATE.departments.corporate.phoneDisplay}
                </a>
                <a href={STUVVY_CORPORATE.departments.corporate.emailHref} className="text-[#C2410C] hover:underline">
                  {STUVVY_CORPORATE.departments.corporate.email}
                </a>
              </div>
            </div>
          </aside>

          {/* RIGHT WORKSPACE: SINGLE CLEAN EDITORIAL APPLICATION DOCUMENT */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-8 bg-white border border-[#E4D9C5] rounded-2xl p-6 sm:p-8 space-y-8"
          >
            {submitError && (
              <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-bold flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
            )}

            {/* Step Progress Header */}
            <div className="grid grid-cols-3 gap-2 p-1.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5]">
              {[
                { step: 1 as const, label: 'Contact Details' },
                { step: 2 as const, label: 'Location & Kitchen' },
                { step: 3 as const, label: 'FSSAI & Submit' },
              ].map((s) => {
                const active = formStep === s.step;
                const done = formStep > s.step;
                return (
                  <button
                    key={s.step}
                    type="button"
                    onClick={() => {
                      if (s.step < formStep) {
                        setSubmitError('');
                        setFormStep(s.step);
                      }
                    }}
                    className={`px-2.5 py-2 rounded-lg text-[11px] font-bold transition-colors text-center truncate ${
                      active
                        ? 'bg-[#144D2E] text-white'
                        : done
                        ? 'bg-[#DCF2E3] text-[#144D2E] cursor-pointer'
                        : 'text-[#6B726C] cursor-default'
                    }`}
                  >
                    {done ? `✓ ${s.label}` : s.label}
                  </button>
                );
              })}
            </div>

            {/* 1. CONTACT & BACKGROUND */}
            <div className={formStep === 1 ? 'space-y-4' : 'hidden'}>
              <div className="border-b border-[#E4D9C5] pb-2.5">
                <h3 className="text-base font-extrabold text-[#144D2E]">
                  Contact Details
                </h3>
                <p className="text-xs text-[#525B55]">
                  Who should our partnerships desk speak with regarding this {activeTrack.title.toLowerCase()}?
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#1E3B2B] mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={applicantName}
                    onChange={(e) => setApplicantName(e.target.value)}
                    placeholder="e.g. Karthik Sundaram"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E3B2B] mb-1">
                    Kitchen / Business Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={businessOrKitchenName}
                    onChange={(e) => setBusinessOrKitchenName(e.target.value)}
                    placeholder="e.g. Kongu Kitchen Hub"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E3B2B] mb-1">Mobile Number *</label>
                  <input
                    type="tel"
                    required
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-[#1E3B2B]">WhatsApp Number</label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#144D2E] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sameAsWhatsapp}
                        onChange={(e) => setSameAsWhatsapp(e.target.checked)}
                        className="accent-[#144D2E]"
                      />
                      <span>Same as mobile</span>
                    </label>
                  </div>
                  <input
                    type="tel"
                    disabled={sameAsWhatsapp}
                    value={sameAsWhatsapp ? mobileNumber : whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    placeholder="WhatsApp number"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium disabled:opacity-60 focus:outline-none focus:border-[#227347]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E3B2B] mb-1">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E3B2B] mb-1">Experience *</label>
                  <select
                    value={experienceBackground}
                    onChange={(e) => setExperienceBackground(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-semibold focus:outline-none focus:border-[#227347]"
                  >
                    <option value="Currently running a Cloud Kitchen">Currently running a Cloud Kitchen</option>
                    <option value="Tiffin Center / Catering / Mess Operator">Tiffin Center / Catering Operator</option>
                    <option value="Restaurant / Cafe Owner">Restaurant / Cafe Owner</option>
                    <option value="New Food Entrepreneur / Investor">New Food Entrepreneur / Investor</option>
                    <option value="Hyperlocal Delivery Hub / Fleet Partner">Delivery Hub / Fleet Partner</option>
                  </select>
                </div>
              </div>
            </div>

            {/* 2. LOCATION & SERVICE COVERAGE */}
            <div className={formStep === 2 ? 'space-y-4' : 'hidden'}>
              <div className="pt-2">
                <h3 className="text-base font-extrabold text-[#144D2E]">
                  Location &amp; Delivery Coverage
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#1E3B2B] mb-1">City / Town *</label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Coimbatore"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E3B2B] mb-1">State *</label>
                  <input
                    type="text"
                    required
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    placeholder="Tamil Nadu"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E3B2B] mb-1">Primary Locality *</label>
                  <input
                    type="text"
                    required
                    value={primaryArea}
                    onChange={(e) => setPrimaryArea(e.target.value)}
                    placeholder="Peelamedu, Adyar"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E3B2B] mb-1">Pincode *</label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                    placeholder="641004"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-mono font-bold focus:outline-none focus:border-[#227347]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#1E3B2B] mb-1">
                    Full Kitchen / Site Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullAddress}
                    onChange={(e) => setFullAddress(e.target.value)}
                    placeholder="Door No, Street, Landmark"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E3B2B] mb-1">Delivery Radius</label>
                  <select
                    value={deliveryRadiusKm}
                    onChange={(e) => setDeliveryRadiusKm(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-semibold focus:outline-none focus:border-[#227347]"
                  >
                    <option value="Up to 3 km">Up to 3 km</option>
                    <option value="3–5 km">3–5 km</option>
                    <option value="5–8 km">5–8 km</option>
                    <option value="8–12 km+">8–12 km+</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1E3B2B] mb-1">
                  Nearby Areas You Can Serve (Comma Separated, Optional)
                </label>
                <input
                  type="text"
                  value={serviceableAreasText}
                  onChange={(e) => setServiceableAreasText(e.target.value)}
                  placeholder="Peelamedu, Singanallur, Hopes College"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                />
              </div>
            </div>

            {/* 3. KITCHEN & OPERATIONS */}
            <div className={formStep === 2 ? 'space-y-4 pt-4 border-t border-[#E4D9C5]' : 'hidden'}>
              <div className="pt-2">
                <h3 className="text-base font-extrabold text-[#144D2E]">
                  Kitchen Readiness &amp; Operations
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#1E3B2B] mb-1">Kitchen Status</label>
                  <select
                    value={kitchenReadiness}
                    onChange={(e) => setKitchenReadiness(e.target.value as KitchenReadinessStatus)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-semibold focus:outline-none focus:border-[#227347]"
                  >
                    <option value="active_kitchen">{KITCHEN_READINESS_LABELS.active_kitchen}</option>
                    <option value="setting_up">{KITCHEN_READINESS_LABELS.setting_up}</option>
                    <option value="new_location">{KITCHEN_READINESS_LABELS.new_location}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E3B2B] mb-1">Daily Capacity</label>
                  <select
                    value={dailyMealCapacity}
                    onChange={(e) => setDailyMealCapacity(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-semibold focus:outline-none focus:border-[#227347]"
                  >
                    <option value="Up to 50 meals/day">Up to 50 meals/day</option>
                    <option value="50–150 meals/day">50–150 meals/day</option>
                    <option value="150–300 meals/day">150–300 meals/day</option>
                    <option value="300+ meals/day">300+ meals/day</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E3B2B] mb-1">
                    Kitchen Area (Sq. Ft.)
                  </label>
                  <input
                    type="text"
                    value={kitchenAreaSqFt}
                    onChange={(e) => setKitchenAreaSqFt(e.target.value)}
                    placeholder="e.g. 450 sq ft"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E3B2B] mb-1">Meal Sessions</label>
                  <div className="flex flex-wrap gap-1.5">
                    {(['Breakfast', 'Lunch', 'Dinner'] as const).map((s) => {
                      const active = mealSessions.includes(s);
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() => toggleMealSession(s)}
                          className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#DCF2E3] border-[#82CAA0] text-[#144D2E]'
                              : 'bg-[#FBF7EE] border-[#E4D9C5] text-[#525B55]'
                          }`}
                        >
                          {s}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E3B2B] mb-1">Delivery Riders</label>
                  <select
                    value={riderAvailability}
                    onChange={(e) => setRiderAvailability(e.target.value as RiderAvailabilityStatus)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-semibold focus:outline-none focus:border-[#227347]"
                  >
                    <option value="yes_own_fleet">Own riders available</option>
                    <option value="partial_fleet">Partial (Need extra support)</option>
                    <option value="need_stuvvy_riders">Need Stuvvy rider network</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E3B2B] mb-1">
                    {applicationType === 'franchise' ? 'Budget (Optional)' : 'Rider Count (Optional)'}
                  </label>
                  {applicationType === 'franchise' ? (
                    <input
                      type="text"
                      value={investmentCapacity}
                      onChange={(e) => setInvestmentCapacity(e.target.value)}
                      placeholder="e.g. ₹3–5 Lakhs"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                    />
                  ) : (
                    <input
                      type="text"
                      value={riderCount}
                      onChange={(e) => setRiderCount(e.target.value)}
                      placeholder="e.g. 2 riders"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                    />
                  )}
                </div>
              </div>
            </div>

            {/* 4. FSSAI & SUBMIT */}
            <div className={formStep === 3 ? 'space-y-4' : 'hidden'}>
              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-[#144D2E]">FSSAI Compliance</h3>
                <span className="text-xs text-[#525B55]">No FSSAI yet? Stuvvy guides onboarding.</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  { id: 'have_fssai' as const, title: 'Yes, Have FSSAI' },
                  { id: 'applied' as const, title: 'Applied / In Progress' },
                  { id: 'not_yet' as const, title: 'No FSSAI Yet (Guided Support)' },
                ].map((item) => {
                  const active = fssaiStatus === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setFssaiStatus(item.id)}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold text-left flex items-center justify-between cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#DCF2E3] border-[#1F7A47] text-[#144D2E]'
                          : 'bg-[#FBF7EE] border-[#E4D9C5] text-[#4D6155] hover:border-[#82CAA0]'
                      }`}
                    >
                      <span>{item.title}</span>
                      {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {fssaiStatus !== 'not_yet' && (
                  <div>
                    <label className="block text-xs font-bold text-[#1E3B2B] mb-1">
                      {fssaiStatus === 'have_fssai' ? 'FSSAI License No. *' : 'Application Ref (Optional)'}
                    </label>
                    <input
                      type="text"
                      value={fssaiNumber}
                      onChange={(e) => setFssaiNumber(e.target.value)}
                      placeholder="14-digit FSSAI No."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-mono font-semibold focus:outline-none focus:border-[#227347]"
                    />
                  </div>
                )}

                {fssaiStatus === 'have_fssai' && (
                  <div>
                    <label className="block text-xs font-bold text-[#1E3B2B] mb-1">
                      Valid Till (Optional)
                    </label>
                    <input
                      type="text"
                      value={fssaiExpiryDate}
                      onChange={(e) => setFssaiExpiryDate(e.target.value)}
                      placeholder="e.g. Oct 2028"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-[#1E3B2B] mb-1">
                    GST Number (Optional)
                  </label>
                  <input
                    type="text"
                    value={gstNumber}
                    onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                    placeholder="Optional GSTIN"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-mono uppercase focus:outline-none focus:border-[#227347]"
                  />
                </div>
              </div>

              {/* Optional FSSAI Certificate Upload */}
              <div>
                <label className="block text-xs font-bold text-[#1E3B2B] mb-1">
                  Upload FSSAI Certificate (Optional)
                </label>
                <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-dashed border-[#82CAA0] text-xs font-semibold text-[#144D2E] cursor-pointer hover:bg-[#EFF7F1] transition-colors">
                  <span className="truncate">
                    {fssaiFileName
                      ? `Selected: ${fssaiFileName}`
                      : 'Choose PDF or image — optional if you do not have one yet'}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-white border border-[#C6E1CF] text-[10.5px] font-bold shrink-0">
                    {fssaiFileName ? 'Change' : 'Browse'}
                  </span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setFssaiFileName(file.name);
                        setNotes((prev) =>
                          prev.includes(file.name)
                            ? prev
                            : `${prev ? `${prev} | ` : ''}FSSAI file: ${file.name}`
                        );
                      }
                    }}
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1E3B2B] mb-1">
                  Additional Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Share preferred launch timeline, culinary strengths, or questions..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-[#E4D9C5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {formStep > 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    setSubmitError('');
                    setFormStep((s) => (s === 3 ? 2 : 1));
                  }}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#FBF7EE] hover:bg-[#F2E9D5] border border-[#E4D9C5] text-[#144D2E] text-xs font-bold cursor-pointer"
                >
                  ← Back
                </button>
              ) : (
                <span className="text-xs text-[#525B55]">
                  Our partnerships desk responds within 24 hours.
                </span>
              )}

              {formStep < 3 ? (
                <button
                  type="button"
                  onClick={() => {
                    setSubmitError('');
                    if (formStep === 1) {
                      if (applicantName.trim().length < 2) {
                        setSubmitError('Please enter your full name to continue.');
                        return;
                      }
                      if (mobileNumber.replace(/\D/g, '').length < 10) {
                        setSubmitError('Please enter a valid 10-digit mobile number.');
                        return;
                      }
                      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
                        setSubmitError('Please enter a valid email address.');
                        return;
                      }
                      setFormStep(2);
                    } else if (formStep === 2) {
                      if (!city.trim() || !state.trim() || !primaryArea.trim()) {
                        setSubmitError('Please enter city, state, and primary locality.');
                        return;
                      }
                      if (pincode.replace(/\D/g, '').length < 6) {
                        setSubmitError('Please enter a valid 6-digit pincode.');
                        return;
                      }
                      setFormStep(3);
                    }
                  }}
                  className="min-h-[44px] px-7 py-2.5 rounded-xl bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                >
                  <span>Next Step →</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[46px] px-7 py-3 rounded-xl bg-[#144D2E] hover:bg-[#0F3B22] disabled:bg-zinc-400 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {submitting
                      ? 'Submitting Application...'
                      : applicationType === 'franchise'
                      ? 'Submit Franchise Application'
                      : 'Submit Partner Application'}
                  </span>
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* ================================================================= */}
      {/* TRACK APPLICATION STATUS                                          */}
      {/* ================================================================= */}
      {activeMode === 'track' && (
        <div className="space-y-6">
          <form
            onSubmit={handleTrackLookup}
            className="bg-white border border-[#E4D9C5] rounded-2xl p-6 sm:p-8 space-y-5"
          >
            <div>
              <h2 className="text-xl font-extrabold text-[#144D2E] flex items-center gap-2">
                <Search className="w-5 h-5 text-[#227347]" />
                <span>Track Application Status</span>
              </h2>
              <p className="text-xs sm:text-sm text-[#525B55] mt-1">
                Enter your Tracking ID and registered 10-digit mobile number to view review progress.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block text-xs font-bold text-[#1E3B2B] mb-1">
                  Tracking ID *
                </label>
                <input
                  type="text"
                  required
                  value={trackIdInput}
                  onChange={(e) => setTrackIdInput(e.target.value.toUpperCase())}
                  placeholder="STV-PTN-2026-..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-mono font-bold uppercase focus:outline-none focus:border-[#227347]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1E3B2B] mb-1">
                  Registered Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={trackMobileInput}
                  onChange={(e) => setTrackMobileInput(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                />
              </div>

              <button
                type="submit"
                disabled={trackingLoading}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#144D2E] hover:bg-[#0F3B22] disabled:bg-zinc-400 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Search className="w-4 h-4" />
                <span>{trackingLoading ? 'Checking...' : 'Check Status'}</span>
              </button>
            </div>

            {trackingError && (
              <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{trackingError}</span>
              </div>
            )}
          </form>

          {trackedApp && (
            <div className="bg-white border border-[#96D4AE] rounded-2xl p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E4D9C5] pb-5">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono font-black px-2.5 py-1 rounded-lg bg-[#FBF7EE] border border-[#E4D9C5] text-[#144D2E]">
                      {trackedApp.id}
                    </span>
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0]">
                      {trackedApp.trackLabel}
                    </span>
                  </div>
                  <h3 className="text-xl font-extrabold text-[#144D2E] pt-1">
                    {trackedApp.applicantName}
                    {trackedApp.businessOrKitchenName ? ` • ${trackedApp.businessOrKitchenName}` : ''}
                  </h3>
                  <div className="text-xs text-[#525B55] flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#C2410C]" />
                      {trackedApp.primaryArea}, {trackedApp.city}
                      {trackedApp.pincode ? ` (${trackedApp.pincode})` : ''}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#227347]" />
                      Submitted: {trackedApp.submittedDateDisplay}
                    </span>
                  </div>
                </div>

                <div
                  className={`px-4 py-2 rounded-xl border text-xs font-black self-start sm:self-center ${
                    trackedApp.status === 'approved'
                      ? 'bg-[#DCF2E3] text-[#144D2E] border-[#82CAA0]'
                      : trackedApp.status === 'rejected'
                      ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                      : trackedApp.status === 'on_hold'
                      ? 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]'
                      : 'bg-[#FFF8EB] text-[#C2410C] border-[#E4D9C5]'
                  }`}
                >
                  {PARTNER_STATUS_LABELS[trackedApp.status] || trackedApp.statusLabel}
                </div>
              </div>

              {trackedApp.status !== 'rejected' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {PIPELINE_STEPS.map((st, idx) => {
                    const currentIdx = getStepIndex(trackedApp.status);
                    const done = idx <= currentIdx;
                    return (
                      <div
                        key={st.key}
                        className={`p-3.5 rounded-xl border ${
                          done
                            ? 'bg-[#ECFDF5] border-[#82CAA0] text-[#144D2E]'
                            : 'bg-[#FBF7EE] border-[#E4D9C5] text-[#64748B]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] font-black">
                          <span>Step 0{idx + 1}</span>
                          {done && <CheckCircle2 className="w-4 h-4 text-[#227347]" />}
                        </div>
                        <div className="text-xs font-extrabold mt-1">{st.label}</div>
                      </div>
                    );
                  })}
                </div>
              )}

              {trackedApp.adminPublicNote && (
                <div className="p-4 rounded-xl bg-[#FBF7EE] border border-[#D8C79D] space-y-1">
                  <div className="text-[11px] font-black uppercase tracking-wider text-[#C2410C]">
                    Review Update from Stuvvy Desk
                  </div>
                  <p className="text-xs sm:text-sm text-[#1E3B2B] font-medium leading-relaxed">
                    {trackedApp.adminPublicNote}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* SUBSCRIBER REVIEWS & BOTTOM DESK ROW                              */}
      {/* ================================================================= */}
      <section className="pt-4 border-t border-[#E4D9C5]">
        <CustomerReviewsCarousel
          eyebrow="Subscriber Feedback"
          title="Trusted Across Coimbatore"
          subtitle="Verified reviews from active daily, weekly, monthly, and Stuvvy Pro patrons."
        />
      </section>

      <footer className="bg-[#FBF7EE] border border-[#E4D9C5] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Building2 className="w-5 h-5 text-[#C2410C] shrink-0 mt-0.5" />
          <div>
            <div className="text-sm font-extrabold text-[#144D2E]">
              Multi-city franchise, gym partnership, or bulk enquiries
            </div>
            <div className="text-xs text-[#525B55] mt-0.5">
              Call{' '}
              <a href={STUVVY_CORPORATE.departments.corporate.phoneHref} className="font-bold text-[#144D2E] hover:underline">
                {STUVVY_CORPORATE.departments.corporate.phoneDisplay}
              </a>{' '}
              or write to{' '}
              <a href={STUVVY_CORPORATE.departments.corporate.emailHref} className="font-bold text-[#144D2E] hover:underline">
                {STUVVY_CORPORATE.departments.corporate.email}
              </a>.
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <a
            href={STUVVY_CORPORATE.departments.corporate.phoneHref}
            className="px-4 py-2.5 rounded-xl bg-white hover:bg-[#DCF2E3] border border-[#E4D9C5] text-xs font-extrabold text-[#144D2E] inline-flex items-center gap-1.5"
          >
            <Phone className="w-3.5 h-3.5" />
            <span>Call Desk</span>
          </a>
          <Link
            href="/delivery-areas"
            className="px-4 py-2.5 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-xs font-extrabold text-[#144D2E] inline-flex items-center gap-1.5"
          >
            <span>Active Service Zones</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </footer>
    </div>
  );
};
