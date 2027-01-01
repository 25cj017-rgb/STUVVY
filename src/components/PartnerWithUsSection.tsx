'use client';

import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Store,
  MapPin,
  ChefHat,
  ShieldCheck,
  Truck,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Search,
  Send,
  Clock,
  Sparkles,
  Phone,
  ArrowRight,
  ArrowLeft,
  Building2,
} from 'lucide-react';
import { STUVVY_CORPORATE } from '@/config/corporateConfig';
import { LiveMilestoneTicker } from './LiveMilestoneTicker';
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

const TRACK_OPTIONS: Array<{
  id: PartnerApplicationType;
  badge: string;
  title: string;
  subtitle: string;
  highlights: string[];
}> = [
  {
    id: 'franchise',
    badge: 'Brand Expansion Model',
    title: 'Cloud Kitchen Franchise',
    subtitle:
      'Launch or convert into an official Stuvvy Cloud Kitchen in your city or neighborhood with our SOPs, daily subscription recipes, and brand tech.',
    highlights: [
      'Complete Stuvvy brand & menu playbook',
      'Subscription platform & dispatch software',
      'FSSAI & kitchen setup guidance if needed',
    ],
  },
  {
    id: 'location_partner',
    badge: 'Active Kitchen Collaboration',
    title: 'Location-Based Delivery Partner',
    subtitle:
      'Already running a cloud kitchen, tiffin center, or catering hub? Collaborate with Stuvvy to prepare & deliver meals across your local zone.',
    highlights: [
      'Leverage your existing kitchen & staff',
      'Steady daily subscription orders in your area',
      'Hyperlocal 3–10 km delivery coverage sync',
    ],
  },
];

const PIPELINE_STEPS: Array<{ key: string; label: string }> = [
  { key: 'submitted', label: 'Submitted' },
  { key: 'under_review', label: 'Admin Review' },
  { key: 'site_verification', label: 'Kitchen & Location Check' },
  { key: 'approved', label: 'Approved & Onboarding' },
];

export const PartnerWithUsSection: React.FC = () => {
  const searchParams = useSearchParams();
  const initialMode: 'apply' | 'track' | 'stuvvy_pro' =
    searchParams?.get('tab') === 'stuvvy-pro' || searchParams?.get('tab') === 'gym'
      ? 'stuvvy_pro'
      : searchParams?.get('tab') === 'track' || searchParams?.get('track')
      ? 'track'
      : 'apply';
  const initialTrackType =
    searchParams?.get('type') === 'location_partner' ? 'location_partner' : 'franchise';

  const [activeMode, setActiveMode] = useState<'apply' | 'track' | 'stuvvy_pro'>(initialMode);
  const [formStep, setFormStep] = useState<1 | 2 | 3 | 4>(1);

  // Application Form State
  const [applicationType, setApplicationType] = useState<PartnerApplicationType>(initialTrackType);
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

  const validateStep = (step: 1 | 2 | 3 | 4): boolean => {
    setSubmitError('');
    if (step === 1) {
      const cleanMob = mobileNumber.replace(/\D/g, '').slice(-10);
      if (applicantName.trim().length < 2) {
        setSubmitError('Please enter your full name.');
        return false;
      }
      if (cleanMob.length !== 10) {
        setSubmitError('Please enter a valid 10-digit mobile number.');
        return false;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setSubmitError('Please enter a valid email address.');
        return false;
      }
    } else if (step === 2) {
      if (city.trim().length < 2 || primaryArea.trim().length < 2) {
        setSubmitError('Please enter your city and primary locality/area.');
        return false;
      }
      if (pincode.replace(/\D/g, '').length !== 6) {
        setSubmitError('Please enter a valid 6-digit pincode.');
        return false;
      }
      if (fullAddress.trim().length < 8) {
        setSubmitError('Please enter the full kitchen or proposed site address.');
        return false;
      }
    }
    return true;
  };

  const handleNextStep = () => {
    if (!validateStep(formStep)) return;
    setFormStep((prev) => (prev < 4 ? ((prev + 1) as 1 | 2 | 3 | 4) : prev));
  };

  const handlePrevStep = () => {
    setSubmitError('');
    setFormStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4) : prev));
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
      setSubmitError('Please enter a valid 6-digit pincode.');
      return;
    }
    if (fullAddress.trim().length < 8) {
      setSubmitError('Please enter the full kitchen or site address.');
      return;
    }
    if (fssaiStatus === 'have_fssai' && fssaiNumber.replace(/\D/g, '').length < 8) {
      setSubmitError(
        'Please enter your FSSAI registration/license number, or choose "No FSSAI Yet (No Worries)".'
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
      setFormStep(1);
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

  return (
    <div className="max-w-6xl mx-auto space-y-8 text-left">
      {/* HERO HEADER */}
      <section className="bg-white border border-[#E4D9C5] rounded-3xl p-6 sm:p-10 shadow-xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#DCF2E3] border border-[#96D4AE] text-[#144D2E] text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5 text-[#227347]" />
              <span>Expand Stuvvy Together • Franchise &amp; Kitchen Partnerships</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold font-heading text-[#0B261A] leading-tight">
              Partner or Franchise with Stuvvy
            </h1>
            <p className="text-sm sm:text-base text-[#525B55] leading-relaxed">
              Already running a cloud kitchen or planning to launch healthy home-style subscriptions in your neighborhood? Collaborate with{' '}
              <strong className="text-[#144D2E]">{STUVVY_CORPORATE.cloudKitchenName}</strong> through a{' '}
              <strong>Cloud Kitchen Franchise</strong> or a{' '}
              <strong>Location-Based Delivery Partnership</strong>. No FSSAI yet? No worries, apply now and our team will guide you!
            </p>
          </div>

          {/* Mode Toggle Pills */}
          <div className="inline-flex flex-wrap p-1.5 rounded-2xl bg-[#FBF7EE] border border-[#E4D9C5] shrink-0 self-start lg:self-center gap-1">
            <button
              type="button"
              onClick={() => setActiveMode('stuvvy_pro')}
              className={`px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all ${
                activeMode === 'stuvvy_pro'
                  ? 'bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0] shadow-2xs'
                  : 'text-[#144D2E] hover:bg-white'
              }`}
            >
              <span>STUVVY PRO (Gyms)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveMode('apply')}
              className={`px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all ${
                activeMode === 'apply'
                  ? 'bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0] shadow-2xs'
                  : 'text-[#525B55] hover:text-[#0B261A]'
              }`}
            >
              <Store className="w-4 h-4" />
              <span>Apply Now</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveMode('track')}
              className={`px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all ${
                activeMode === 'track'
                  ? 'bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0] shadow-2xs'
                  : 'text-[#525B55] hover:text-[#0B261A]'
              }`}
            >
              <Search className="w-4 h-4" />
              <span>Track Application</span>
            </button>
          </div>
        </div>
      </section>

      {/* STUVVY PRO FITNESS PARTNER QUICK BAR (ALWAYS ACCESSIBLE UNDER PARTNERSHIP) */}
      {activeMode !== 'stuvvy_pro' && (
        <div className="bg-[#FBF7EE] text-[#144D2E] border border-[#D8C79D] rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-white border border-[#D8C79D] p-1 shrink-0 flex items-center justify-center">
              <img src="/stuvvy-full-logo.png" alt="STUVVY" className="w-full h-full object-contain" />
            </div>
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#C2410C]">
                STUVVY PRO • YOUR WORKOUT. OUR FUEL.
              </div>
              <div className="text-xs sm:text-sm font-bold text-[#144D2E]">
                Gym &amp; Fitness Centre Partnership Proposal &amp; Reception QR Kit
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveMode('stuvvy_pro')}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#EFF7F1] border border-[#82CAA0] text-[#144D2E] text-xs font-extrabold cursor-pointer"
            >
              Open Gym Partner Programme
            </button>
            <a
              href="/brochures/stuvvy-pro-fitness-partnership-brochure.pdf"
              download="STUVVY-PRO-Fitness-Partnership-Brochure.pdf"
              className="px-3.5 py-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-extrabold"
            >
              Download Partner Brochure (PDF)
            </a>
            <a
              href="/brochures/stuvvy-pro-gym-reception-qr-standee.pdf"
              download="STUVVY-PRO-Gym-Reception-QR-Standee.pdf"
              className="px-3.5 py-2 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] text-xs font-extrabold"
            >
              Reception QR Standee (PDF)
            </a>
          </div>
        </div>
      )}

      {activeMode === 'stuvvy_pro' && <StuvvyProGymSection />}

      {/* LIVE STUVVY TRACTION & SUBSCRIBER COUNTS FOR PROSPECTIVE PARTNERS */}
      <LiveMilestoneTicker showSummaryGrid />

      {/* CONFIRMATION BANNER AFTER SUBMISSION */}
      {submittedApp && activeMode === 'apply' && (
        <div className="bg-[#ECFDF5] border-2 border-[#82CAA0] rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#DCF2E3] border border-[#82CAA0] flex items-center justify-center text-[#144D2E] shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs font-black uppercase tracking-wider text-[#144D2E]">
                  Application Received &amp; Admin Notified
                </div>
                <h2 className="text-xl font-extrabold text-[#0B261A] mt-0.5">
                  Thank you, {submittedApp.applicantName}!
                </h2>
                <p className="text-xs sm:text-sm text-[#314E3D] mt-1">
                  Your <strong>{submittedApp.trackLabel}</strong> application for{' '}
                  <strong>
                    {submittedApp.primaryArea}, {submittedApp.city}
                  </strong>{' '}
                  has been sent to our Expansion Review Desk. Save your Tracking ID below to check status anytime.
                </p>
              </div>
            </div>

            <div className="bg-white border border-[#96D4AE] rounded-2xl px-4 py-3 flex items-center gap-3 shrink-0">
              <div>
                <div className="text-[10px] font-bold uppercase text-[#525B55]">Tracking ID</div>
                <div className="text-sm font-mono font-black text-[#144D2E]">{submittedApp.id}</div>
              </div>
              <button
                type="button"
                onClick={() => handleCopyId(submittedApp.id)}
                className="p-2 rounded-xl bg-[#FBF7EE] hover:bg-[#DCF2E3] border border-[#E4D9C5] text-[#144D2E] cursor-pointer"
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
              <span>View Live Status Tracker</span>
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
      {/* MODE 1: APPLY FOR FRANCHISE OR LOCATION-BASED PARTNERSHIP        */}
      {/* ================================================================= */}
      {activeMode === 'apply' && !submittedApp && (
        <div className="space-y-5">
          {/* WIZARD PROGRESS BAR (1 -> 2 -> 3 -> 4) */}
          <div className="bg-white border border-[#E4D9C5] rounded-2xl p-2.5 shadow-2xs grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { step: 1 as const, label: 'Model & Owner', icon: Store },
              { step: 2 as const, label: 'Location & Zones', icon: MapPin },
              { step: 3 as const, label: 'Kitchen & Riders', icon: ChefHat },
              { step: 4 as const, label: 'FSSAI & Submit', icon: ShieldCheck },
            ].map((item) => {
              const Icon = item.icon;
              const isCurrent = formStep === item.step;
              const isCompleted = formStep > item.step;
              return (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => {
                    if (item.step < formStep) {
                      setSubmitError('');
                      setFormStep(item.step);
                    } else if (item.step > formStep && validateStep(formStep)) {
                      if (item.step <= formStep + 1) setFormStep(item.step);
                    }
                  }}
                  className={`px-3 py-2.5 rounded-xl text-left flex items-center gap-2.5 transition-all cursor-pointer border ${
                    isCurrent
                      ? 'bg-[#DCF2E3] border-[#82CAA0] text-[#144D2E] shadow-2xs'
                      : isCompleted
                      ? 'bg-[#ECFDF5] border-[#C9E7D2] text-[#144D2E]'
                      : 'bg-[#FBF7EE] border-transparent text-[#525B55] hover:border-[#E4D9C5]'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-lg text-[11px] font-black flex items-center justify-center shrink-0 ${
                      isCurrent
                        ? 'bg-[#144D2E] text-white'
                        : isCompleted
                        ? 'bg-[#227347] text-white'
                        : 'bg-white border border-[#E4D9C5] text-[#525B55]'
                    }`}
                  >
                    {isCompleted ? <Check className="w-3.5 h-3.5" /> : item.step}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider opacity-75">
                      Step {item.step} of 4
                    </div>
                    <div className="text-xs font-extrabold truncate flex items-center gap-1">
                      <Icon className="w-3 h-3 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* STEP-BY-STEP APPLICATION WIZARD */}
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-[#E4D9C5] rounded-3xl p-6 sm:p-8 shadow-xs space-y-6"
          >
            {submitError && (
              <div className="p-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-bold flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
            )}

            {/* =============================================================== */}
            {/* STEP 1: COLLABORATION MODEL & BASIC DETAILS                     */}
            {/* =============================================================== */}
            {formStep === 1 && (
              <div className="space-y-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-[#F2E9D5] pb-3">
                    <div>
                      <h3 className="text-base sm:text-lg font-extrabold text-[#0B261A]">
                        Collaboration Model &amp; Contact Details
                      </h3>
                      <p className="text-xs text-[#525B55]">
                        Select Cloud Kitchen Franchise or Location Partner and enter contact info.
                      </p>
                    </div>
                  </div>

                  {/* TRACK CARDS */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {TRACK_OPTIONS.map((opt) => {
                      const selected = applicationType === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setApplicationType(opt.id)}
                          className={`text-left rounded-2xl p-4 sm:p-5 border-2 transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                            selected
                              ? 'bg-[#ECFDF5] border-[#227347] shadow-xs'
                              : 'bg-[#FBF7EE]/60 border-[#E4D9C5] hover:border-[#D49B35]'
                          }`}
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                                  selected
                                    ? 'bg-[#DCF2E3] text-[#144D2E] border-[#82CAA0]'
                                    : 'bg-white text-[#8C5B12] border-[#E4D9C5]'
                                }`}
                              >
                                {opt.badge}
                              </span>
                              <span
                                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                                  selected ? 'border-[#144D2E] bg-[#144D2E] text-white' : 'border-[#CBD5E1]'
                                }`}
                              >
                                {selected && <Check className="w-3 h-3" />}
                              </span>
                            </div>
                            <h4 className="text-base font-extrabold text-[#0B261A]">{opt.title}</h4>
                            <p className="text-xs text-[#525B55] leading-relaxed">{opt.subtitle}</p>
                          </div>

                          <ul className="space-y-1 pt-2 border-t border-[#E4D9C5]/70">
                            {opt.highlights.map((h) => (
                              <li key={h} className="text-[11px] font-semibold text-[#1E3B2B] flex items-center gap-1.5">
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#227347] shrink-0" />
                                <span>{h}</span>
                              </li>
                            ))}
                          </ul>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#1E3B2B] mb-1.5">
                      Full Name *
                    </label>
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
                    <label className="block text-xs font-bold text-[#1E3B2B] mb-1.5">
                      Existing Cloud Kitchen / Business Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={businessOrKitchenName}
                      onChange={(e) => setBusinessOrKitchenName(e.target.value)}
                      placeholder="e.g. Kongu Spice Cloud Kitchen"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1E3B2B] mb-1.5">
                      Experience / Background *
                    </label>
                    <select
                      value={experienceBackground}
                      onChange={(e) => setExperienceBackground(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-semibold focus:outline-none focus:border-[#227347]"
                    >
                      <option value="Currently running a Cloud Kitchen">Currently running a Cloud Kitchen</option>
                      <option value="Tiffin Center / Catering / Mess Operator">Tiffin Center / Catering / Mess Operator</option>
                      <option value="Restaurant / Cafe Owner">Restaurant / Cafe Owner</option>
                      <option value="New Food Entrepreneur / Investor">New Food Entrepreneur / Investor</option>
                      <option value="Hyperlocal Delivery Hub / Fleet Partner">Hyperlocal Delivery Hub / Fleet Partner</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1E3B2B] mb-1.5">
                      Mobile Number (10 digits) *
                    </label>
                    <input
                      type="tel"
                      required
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value)}
                      placeholder="e.g. 9876543210"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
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
                      placeholder="WhatsApp contact number"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium disabled:opacity-60 focus:outline-none focus:border-[#227347]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1E3B2B] mb-1.5">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end pt-3 border-t border-[#F2E9D5]">
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-xs"
                  >
                    <span>Next: Location &amp; Delivery Coverage</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* =============================================================== */}
            {/* STEP 2: LOCATION & DELIVERY COVERAGE                            */}
            {/* =============================================================== */}
            {formStep === 2 && (
              <div className="space-y-5">
                <div className="flex items-center justify-between border-b border-[#F2E9D5] pb-3">
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-[#0B261A]">
                      Location &amp; Delivery Coverage
                    </h3>
                    <p className="text-xs text-[#525B55]">
                      Kitchen address, pincode, and serviceable localities.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#1E3B2B] mb-1.5">City / Town *</label>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. Coimbatore, Erode, Chennai"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1E3B2B] mb-1.5">State *</label>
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
                    <label className="block text-xs font-bold text-[#1E3B2B] mb-1.5">
                      Primary Area / Locality *
                    </label>
                    <input
                      type="text"
                      required
                      value={primaryArea}
                      onChange={(e) => setPrimaryArea(e.target.value)}
                      placeholder="e.g. Peelamedu, Perundurai Rd, Adyar"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1E3B2B] mb-1.5">Pincode *</label>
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

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <div className="lg:col-span-2">
                    <label className="block text-xs font-bold text-[#1E3B2B] mb-1.5">
                      Full Kitchen / Proposed Site Address *
                    </label>
                    <input
                      type="text"
                      required
                      value={fullAddress}
                      onChange={(e) => setFullAddress(e.target.value)}
                      placeholder="Door No, Street Name, Landmark, Area"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1E3B2B] mb-1.5">
                      Serviceable Delivery Radius
                    </label>
                    <select
                      value={deliveryRadiusKm}
                      onChange={(e) => setDeliveryRadiusKm(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-semibold focus:outline-none focus:border-[#227347]"
                    >
                      <option value="Up to 3 km">Up to 3 km (Hyperlocal)</option>
                      <option value="3–5 km">3–5 km</option>
                      <option value="5–8 km">5–8 km</option>
                      <option value="8–12 km+">8–12 km+ (Multi-zone)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E3B2B] mb-1.5">
                    Nearby Localities / Neighborhoods You Can Cover (comma separated)
                  </label>
                  <input
                    type="text"
                    value={serviceableAreasText}
                    onChange={(e) => setServiceableAreasText(e.target.value)}
                    placeholder="e.g. Peelamedu, Hopes College, Singanallur, Fun Mall Belt, IT Parks"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#F2E9D5]">
                  <button
                    type="button"
                    onClick={handlePrevStep}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#FBF7EE] hover:bg-[#F2E9D5] border border-[#E4D9C5] text-[#1E3B2B] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-xs"
                  >
                    <span>Next: Kitchen Capacity &amp; Riders</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* =============================================================== */}
            {/* STEP 3: KITCHEN INFRASTRUCTURE & DELIVERY CAPACITY              */}
            {/* =============================================================== */}
            {formStep === 3 && (
              <div className="space-y-5">
                <div className="flex items-center justify-between border-b border-[#F2E9D5] pb-3">
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-[#0B261A]">
                      Kitchen Infrastructure &amp; Delivery Capacity
                    </h3>
                    <p className="text-xs text-[#525B55]">
                      Kitchen readiness, daily capacity, and rider availability.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#1E3B2B] mb-1.5">
                      Current Kitchen Status
                    </label>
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
                    <label className="block text-xs font-bold text-[#1E3B2B] mb-1.5">
                      Daily Meal Preparation Capacity
                    </label>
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
                    <label className="block text-xs font-bold text-[#1E3B2B] mb-1.5">
                      Kitchen Area (Sq. Ft., Optional)
                    </label>
                    <input
                      type="text"
                      value={kitchenAreaSqFt}
                      onChange={(e) => setKitchenAreaSqFt(e.target.value)}
                      placeholder="e.g. 450 sq ft"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                  <div>
                    <label className="block text-xs font-bold text-[#1E3B2B] mb-1.5">
                      Meal Sessions You Can Handle
                    </label>
                    <div className="flex flex-wrap gap-2">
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
                    <label className="block text-xs font-bold text-[#1E3B2B] mb-1.5">
                      Delivery Riders Available?
                    </label>
                    <select
                      value={riderAvailability}
                      onChange={(e) => setRiderAvailability(e.target.value as RiderAvailabilityStatus)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-semibold focus:outline-none focus:border-[#227347]"
                    >
                      <option value="yes_own_fleet">Yes, we have own delivery riders</option>
                      <option value="partial_fleet">Partially (Need extra Stuvvy riders)</option>
                      <option value="need_stuvvy_riders">No riders yet (Need Stuvvy delivery support)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1E3B2B] mb-1.5">
                      {applicationType === 'franchise'
                        ? 'Investment Readiness / Setup Budget (Optional)'
                        : 'Number of Riders Available (Optional)'}
                    </label>
                    {applicationType === 'franchise' ? (
                      <input
                        type="text"
                        value={investmentCapacity}
                        onChange={(e) => setInvestmentCapacity(e.target.value)}
                        placeholder="e.g. ₹3–5 Lakhs / Existing Kitchen Ready"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                      />
                    ) : (
                      <input
                        type="text"
                        value={riderCount}
                        onChange={(e) => setRiderCount(e.target.value)}
                        placeholder="e.g. 2 riders, 0 if need support"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                      />
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#F2E9D5]">
                  <button
                    type="button"
                    onClick={handlePrevStep}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#FBF7EE] hover:bg-[#F2E9D5] border border-[#E4D9C5] text-[#1E3B2B] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-xs"
                  >
                    <span>Next: FSSAI &amp; Submit</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* =============================================================== */}
            {/* STEP 4: FSSAI COMPLIANCE, REVIEW SUMMARY & SUBMIT               */}
            {/* =============================================================== */}
            {formStep === 4 && (
              <div className="space-y-5">
                <div className="flex items-center justify-between border-b border-[#F2E9D5] pb-3">
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-[#0B261A]">
                      FSSAI Details &amp; Submit
                    </h3>
                    <p className="text-xs text-[#525B55]">
                      Enter your FSSAI certificate if available, or select No FSSAI Yet.
                    </p>
                  </div>
                </div>

                {/* QUICK SUMMARY STRIP */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#FAF8F2] border border-[#E4D9C5] rounded-2xl p-3.5 text-xs">
                  <div>
                    <div className="text-[10px] font-bold uppercase text-[#8C5B12]">Model &amp; Applicant</div>
                    <div className="font-extrabold text-[#0B261A] truncate">
                      {PARTNER_TRACK_LABELS[applicationType]} • {applicantName}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase text-[#8C5B12]">Target Location</div>
                    <div className="font-extrabold text-[#0B261A] truncate">
                      {primaryArea}, {city} ({pincode})
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase text-[#8C5B12]">Kitchen Capacity</div>
                    <div className="font-extrabold text-[#0B261A] truncate">
                      {dailyMealCapacity} • {mealSessions.join(', ')}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {[
                    {
                      id: 'have_fssai' as const,
                      title: 'Yes, I have FSSAI',
                      desc: 'Active FSSAI certificate ready',
                    },
                    {
                      id: 'applied' as const,
                      title: 'Applied / In Progress',
                      desc: 'Registration application submitted',
                    },
                    {
                      id: 'not_yet' as const,
                      title: 'No FSSAI Yet (No Worries)',
                      desc: 'Stuvvy team will guide me during onboarding',
                    },
                  ].map((item) => {
                    const active = fssaiStatus === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setFssaiStatus(item.id)}
                        className={`p-4 rounded-2xl border text-left cursor-pointer transition-all ${
                          active
                            ? 'bg-[#ECFDF5] border-[#227347]'
                            : 'bg-[#FBF7EE] border-[#E4D9C5] hover:border-[#D49B35]'
                        }`}
                      >
                        <div className="text-xs font-extrabold text-[#0B261A] flex items-center justify-between">
                          <span>{item.title}</span>
                          {active && <CheckCircle2 className="w-4 h-4 text-[#227347]" />}
                        </div>
                        <div className="text-[11px] text-[#525B55] mt-1">{item.desc}</div>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {fssaiStatus !== 'not_yet' && (
                    <div>
                      <label className="block text-xs font-bold text-[#1E3B2B] mb-1.5">
                        {fssaiStatus === 'have_fssai'
                          ? 'FSSAI Registration / License Number *'
                          : 'FSSAI Application Reference (Optional)'}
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
                      <label className="block text-xs font-bold text-[#1E3B2B] mb-1.5">
                        FSSAI Valid Till (Optional)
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
                    <label className="block text-xs font-bold text-[#1E3B2B] mb-1.5">
                      GST Number (Optional, Not Mandatory)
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

                <div>
                  <label className="block text-xs font-bold text-[#1E3B2B] mb-1.5">
                    Tell Us About Your Kitchen, Menu Experience &amp; Collaboration Goals (Optional)
                  </label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Share your kitchen strengths, cooking team size, preferred launch timeline, or any questions for our founder team..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                  />
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#F2E9D5]">
                  <button
                    type="button"
                    onClick={handlePrevStep}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#FBF7EE] hover:bg-[#F2E9D5] border border-[#E4D9C5] text-[#1E3B2B] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[46px] px-7 py-3 rounded-xl bg-[#144D2E] hover:bg-[#0F3B22] disabled:bg-zinc-400 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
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
                </div>
              </div>
            )}
          </form>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODE 2: TRACK APPLICATION STATUS                                  */}
      {/* ================================================================= */}
      {activeMode === 'track' && (
        <div className="space-y-6">
          <form
            onSubmit={handleTrackLookup}
            className="bg-white border border-[#E4D9C5] rounded-3xl p-6 sm:p-8 shadow-xs space-y-5"
          >
            <div>
              <h2 className="text-xl font-extrabold text-[#0B261A] flex items-center gap-2">
                <Search className="w-5 h-5 text-[#227347]" />
                <span>Track Your Franchise or Partner Application</span>
              </h2>
              <p className="text-xs sm:text-sm text-[#525B55] mt-1">
                Enter your Tracking ID (received on submission) along with your registered 10-digit mobile number to view review progress and admin remarks.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block text-xs font-bold text-[#1E3B2B] mb-1.5">
                  Application Tracking ID *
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
                <label className="block text-xs font-bold text-[#1E3B2B] mb-1.5">
                  Registered 10-Digit Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={trackMobileInput}
                  onChange={(e) => setTrackMobileInput(e.target.value)}
                  placeholder="e.g. 9876543210"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-sm font-medium focus:outline-none focus:border-[#227347]"
                />
              </div>

              <button
                type="submit"
                disabled={trackingLoading}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#144D2E] hover:bg-[#0F3B22] disabled:bg-zinc-400 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Search className="w-4 h-4" />
                <span>{trackingLoading ? 'Checking...' : 'Check Live Status'}</span>
              </button>
            </div>

            {trackingError && (
              <div className="p-3.5 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{trackingError}</span>
              </div>
            )}
          </form>

          {trackedApp && (
            <div className="bg-white border border-[#96D4AE] rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#F2E9D5] pb-5">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono font-black px-2.5 py-1 rounded-lg bg-[#FBF7EE] border border-[#E4D9C5] text-[#144D2E]">
                      {trackedApp.id}
                    </span>
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0]">
                      {trackedApp.trackLabel}
                    </span>
                  </div>
                  <h3 className="text-xl font-extrabold text-[#0B261A] pt-1">
                    {trackedApp.applicantName}
                    {trackedApp.businessOrKitchenName ? ` • ${trackedApp.businessOrKitchenName}` : ''}
                  </h3>
                  <div className="text-xs text-[#525B55] flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#8C5B12]" />
                      {trackedApp.primaryArea}, {trackedApp.city} – {trackedApp.pincode}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#227347]" />
                      Submitted: {trackedApp.submittedDateDisplay}
                    </span>
                  </div>
                </div>

                <div
                  className={`px-4 py-2 rounded-2xl border text-xs font-black self-start sm:self-center ${
                    trackedApp.status === 'approved'
                      ? 'bg-[#DCF2E3] text-[#144D2E] border-[#82CAA0]'
                      : trackedApp.status === 'rejected'
                      ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                      : trackedApp.status === 'on_hold'
                      ? 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]'
                      : 'bg-[#FFF8EB] text-[#8C5B12] border-[#E4D9C5]'
                  }`}
                >
                  {PARTNER_STATUS_LABELS[trackedApp.status] || trackedApp.statusLabel}
                </div>
              </div>

              {/* STAGE PROGRESS STEPPER */}
              {trackedApp.status !== 'rejected' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {PIPELINE_STEPS.map((st, idx) => {
                    const currentIdx = getStepIndex(trackedApp.status);
                    const done = idx <= currentIdx;
                    return (
                      <div
                        key={st.key}
                        className={`p-3.5 rounded-2xl border transition-all ${
                          done
                            ? 'bg-[#ECFDF5] border-[#82CAA0] text-[#144D2E]'
                            : 'bg-[#FBF7EE] border-[#E4D9C5] text-[#64748B]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] font-black">
                          <span>Step {idx + 1}</span>
                          {done && <CheckCircle2 className="w-4 h-4 text-[#227347]" />}
                        </div>
                        <div className="text-xs font-extrabold mt-1">{st.label}</div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* ADMIN REMARKS */}
              {trackedApp.adminPublicNote && (
                <div className="p-4 rounded-2xl bg-[#FBF7EE] border border-[#D49B35]/50 space-y-1">
                  <div className="text-[11px] font-black uppercase tracking-wider text-[#8C5B12]">
                    Review Update from Stuvvy Expansion Desk
                  </div>
                  <p className="text-xs sm:text-sm text-[#1E3B2B] font-medium leading-relaxed">
                    {trackedApp.adminPublicNote}
                  </p>
                </div>
              )}

              {/* DETAILS GRID */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="p-4 rounded-2xl bg-[#FAF8F2] border border-[#E4D9C5] space-y-1">
                  <div className="font-black text-[#8C5B12] uppercase text-[10px]">Coverage &amp; Zones</div>
                  <div className="font-bold text-[#0B261A]">{trackedApp.serviceableAreas.join(', ')}</div>
                  <div className="text-[#525B55]">Radius: {trackedApp.deliveryRadiusKm}</div>
                </div>
                <div className="p-4 rounded-2xl bg-[#FAF8F2] border border-[#E4D9C5] space-y-1">
                  <div className="font-black text-[#8C5B12] uppercase text-[10px]">Kitchen Capacity</div>
                  <div className="font-bold text-[#0B261A]">{trackedApp.dailyMealCapacity}</div>
                  <div className="text-[#525B55]">Sessions: {trackedApp.mealSessions.join(', ')}</div>
                </div>
                <div className="p-4 rounded-2xl bg-[#FAF8F2] border border-[#E4D9C5] space-y-1">
                  <div className="font-black text-[#8C5B12] uppercase text-[10px]">FSSAI Readiness</div>
                  <div className="font-bold text-[#0B261A]">{trackedApp.fssaiStatusLabel}</div>
                  <div className="text-[#525B55]">Last Updated: {trackedApp.updatedDateDisplay}</div>
                </div>
              </div>

              {/* STATUS HISTORY TIMELINE */}
              {trackedApp.statusHistory.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[#F2E9D5]">
                  <div className="text-xs font-extrabold text-[#0B261A]">Application Timeline</div>
                  <div className="space-y-2">
                    {trackedApp.statusHistory.map((ev, i) => (
                      <div
                        key={`${ev.status}-${i}`}
                        className="flex items-start justify-between gap-3 text-xs bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl px-3.5 py-2.5"
                      >
                        <div>
                          <span className="font-bold text-[#144D2E]">
                            {PARTNER_STATUS_LABELS[ev.status] || ev.status}
                          </span>
                          {ev.note && <span className="text-[#525B55]">: {ev.note}</span>}
                        </div>
                        <span className="text-[11px] font-semibold text-[#525B55] shrink-0">
                          {ev.dateDisplay}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* VERIFIED CUSTOMER REVIEWS FOR PROSPECTIVE PARTNERS & FRANCHISEES */}
      <section className="bg-white border border-[#E4D9C5] rounded-3xl p-5 sm:p-8 shadow-2xs">
        <CustomerReviewsCarousel
          eyebrow="Customer Proof • மக்கள் நம்பிக்கை"
          title="What Subscribers Say About Stuvvy"
          subtitle="See real verified subscriber feedback and repeat trust powering our Coimbatore cloud kitchen expansion."
        />
      </section>

      {/* DIRECT PARTNERSHIP DESK CONTACT */}
      <section className="bg-[#FAF8F2] border border-[#E4D9C5] rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Building2 className="w-6 h-6 text-[#8C5B12] shrink-0 mt-0.5" />
          <div>
            <div className="text-sm font-extrabold text-[#0B261A]">
              Want to discuss multi-city franchise or bulk kitchen collaboration directly?
            </div>
            <div className="text-xs text-[#525B55] mt-0.5">
              Call Management &amp; Partnerships Desk at{' '}
              <a href={STUVVY_CORPORATE.departments.corporate.phoneHref} className="font-bold text-[#144D2E] hover:underline">
                {STUVVY_CORPORATE.departments.corporate.phoneDisplay}
              </a>{' '}
              or email{' '}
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
            <span>Call Partnerships Desk</span>
          </a>
          <Link
            href="/delivery-areas"
            className="px-4 py-2.5 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-xs font-extrabold text-[#144D2E] inline-flex items-center gap-1.5"
          >
            <span>Active Service Zones</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>
    </div>
  );
};
