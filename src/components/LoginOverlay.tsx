'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  X,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
  User,
  Mail,
  RotateCcw,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export const LoginOverlay: React.FC = () => {
  const {
    isLoginOpen,
    closeLogin,
    pendingAction,
    clearPendingAction,
    setAuthenticatedUser,
    refreshSession,
  } = useAuth();
  const router = useRouter();

  const [step, setStep] = useState<'phone' | 'otp'>('phone');

  // OTP state
  const [mobileInput, setMobileInput] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [isNewUser, setIsNewUser] = useState(false);
  const [fullNameInput, setFullNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);
  const [deliveryChannel, setDeliveryChannel] = useState<'sms' | 'email' | 'fallback'>('fallback');
  const [deliveryProvider, setDeliveryProvider] = useState<string>('');
  const [maskedTarget, setMaskedTarget] = useState<string>('');
  const [otpCapabilities, setOtpCapabilities] = useState<{ smsConfigured: boolean; emailConfigured: boolean }>({
    smsConfigured: false,
    emailConfigured: false,
  });
  const [resendSeconds, setResendSeconds] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Mobile sheet swipe-down tracking
  const [dragY, setDragY] = useState(0);
  const dragStartY = useRef<number | null>(null);

  const panelRef = useRef<HTMLDivElement>(null);
  const firstInputRef = useRef<HTMLInputElement>(null);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (!isLoginOpen) return;
    setErrorMsg('');
    setSuccessMsg('');
    setDragY(0);
    fetch('/api/auth/otp', { cache: 'no-store' })
      .then((r) => r.json())
      .then((caps) => {
        if (caps?.success) {
          setOtpCapabilities({
            smsConfigured: Boolean(caps.smsConfigured),
            emailConfigured: Boolean(caps.emailConfigured),
          });
        }
      })
      .catch(() => {});
    setTimeout(() => {
      firstInputRef.current?.focus();
    }, 100);
  }, [isLoginOpen, step]);

  // Android Chrome WebOTP auto-read listener when SMS OTP step is active
  useEffect(() => {
    if (!isLoginOpen || step !== 'otp') return;
    if (typeof window === 'undefined' || !('OTPCredential' in window)) return;
    const ac = new AbortController();
    (navigator.credentials as any)
      ?.get({ otp: { transport: ['sms'] }, signal: ac.signal })
      .then((cred: any) => {
        const code = String(cred?.code || '').replace(/\D/g, '').slice(0, 6);
        if (code.length === 6) {
          setOtpDigits(code.split(''));
        }
      })
      .catch(() => {});
    return () => ac.abort();
  }, [isLoginOpen, step]);

  // Resend timer
  useEffect(() => {
    if (resendSeconds <= 0) return;
    const t = setTimeout(() => setResendSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendSeconds]);

  // Esc key & focus trap inside overlay
  useEffect(() => {
    if (!isLoginOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeLogin();
        return;
      }
      if (e.key === 'Tab' && panelRef.current) {
        const focusables = panelRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLoginOpen, closeLogin]);

  if (!isLoginOpen) return null;

  const completeAndResume = async () => {
    await refreshSession();
    const action = pendingAction;
    clearPendingAction();

    setTimeout(() => {
      closeLogin();
      if (action.type === 'subscribe') {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('stuvvy-checkout-plan', { detail: { planId: action.planId } }));
        }
        router.push(`/?checkoutPlan=${encodeURIComponent(action.planId)}#checkout`);
        setTimeout(() => window.dispatchEvent(new Event('hashchange')), 80);
      } else if (action.type === 'unlock-menu') {
        router.push('/menu');
      } else if (action.type === 'account') {
        router.push('/#dashboard');
        setTimeout(() => window.dispatchEvent(new Event('hashchange')), 80);
      }
    }, 350);
  };

  const handleRequestOtp = async (e?: React.FormEvent, preferredChannel: 'auto' | 'sms' | 'email' = 'auto') => {
    e?.preventDefault();
    setErrorMsg('');
    const clean = mobileInput.replace(/\D/g, '').slice(-10);
    if (!/^[6-9]\d{9}$/.test(clean)) {
      setErrorMsg('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobile: clean,
          email: emailInput.trim() || undefined,
          preferredChannel,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Could not send OTP.');
        return;
      }
      setIsNewUser(Boolean(data.isNewUser));
      if (data.existingName) setFullNameInput(data.existingName);
      setPreviewOtp(data.previewOtp || null);
      setDeliveryChannel(data.deliveryChannel || (data.previewOtp ? 'fallback' : 'sms'));
      setDeliveryProvider(data.deliveryProvider || '');
      setMaskedTarget(data.maskedTarget || `+91 ${clean}`);
      setOtpDigits(['', '', '', '', '', '']);
      setStep('otp');
      setResendSeconds(data.resendAfterSeconds || 30);
      setTimeout(() => otpRefs.current[0]?.focus(), 120);
    } catch {
      setErrorMsg('Network error sending OTP. Please check your connection.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOtpDigitChange = (idx: number, val: string) => {
    const cleanDigits = val.replace(/\D/g, '');
    if (cleanDigits.length > 1) {
      // Full OTP paste / iOS autofill
      const next = [...otpDigits];
      for (let i = 0; i < 6; i++) {
        next[i] = cleanDigits[i] || '';
      }
      setOtpDigits(next);
      otpRefs.current[Math.min(5, cleanDigits.length - 1)]?.focus();
      return;
    }

    const next = [...otpDigits];
    next[idx] = cleanDigits;
    setOtpDigits(next);
    if (cleanDigits && idx < 5) {
      otpRefs.current[idx + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[idx] && idx > 0) {
      otpRefs.current[idx - 1]?.focus();
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const otpCode = otpDigits.join('');
    if (otpCode.length !== 6) {
      setErrorMsg('Enter all 6 OTP digits.');
      return;
    }
    if (isNewUser && !fullNameInput.trim()) {
      setErrorMsg('Please enter your full name to create your Stuvvy account.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobile: mobileInput.replace(/\D/g, '').slice(-10),
          otp: otpCode,
          fullName: fullNameInput.trim(),
          email: emailInput.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        if (data.requiresRegistration) setIsNewUser(true);
        setErrorMsg(data.error || 'OTP verification failed.');
        return;
      }

      if (data.userProfile) {
        setAuthenticatedUser(data.userProfile, data.role || 'subscriber');
      }
      setSuccessMsg(data.message || 'Signed in cleanly!');
      await completeAndResume();
    } catch {
      setErrorMsg('Network error verifying OTP.');
    } finally {
      setSubmitting(false);
    }
  };

  const actionBannerText =
    pendingAction.type === 'subscribe'
      ? 'Sign in to complete your meal plan subscription'
      : pendingAction.type === 'unlock-menu'
      ? 'Sign in to unlock your full 30-day meal menu'
      : 'Welcome to Stuvvy';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-black/50 backdrop-blur-[2px] transition-opacity"
      role="dialog"
      aria-modal="true"
      aria-label="Login to Stuvvy"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeLogin();
      }}
    >
      {/* Desktop: Right Slide-in Drawer (~420px) | Mobile: Draggable Bottom Sheet (max 85dvh) */}
      <div
        ref={panelRef}
        style={{ transform: dragY > 0 ? `translateY(${dragY}px)` : undefined }}
        onTouchStart={(e) => {
          dragStartY.current = e.touches[0]?.clientY ?? null;
        }}
        onTouchMove={(e) => {
          if (dragStartY.current === null) return;
          const delta = (e.touches[0]?.clientY ?? 0) - dragStartY.current;
          if (delta > 0) setDragY(delta);
        }}
        onTouchEnd={() => {
          if (dragY > 85) {
            closeLogin();
          }
          setDragY(0);
          dragStartY.current = null;
        }}
        className="w-full sm:w-[420px] sm:max-w-[420px] max-h-[88dvh] sm:max-h-screen sm:h-full bg-white rounded-t-3xl sm:rounded-none shadow-2xl border-t sm:border-l border-[#E4D9C5] flex flex-col overflow-hidden transition-transform duration-200 pb-[env(safe-area-inset-bottom)]"
      >
        {/* Mobile Draggable Handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
          <div className="w-11 h-1.5 rounded-full bg-[#D2CBC0]" />
        </div>

        {/* Header */}
        <div className="px-6 py-4 border-b border-[#F2E9D5] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/STUVVY-LOGO.jpeg"
              alt="Stuvvy"
              className="w-9 h-9 rounded-xl object-cover border border-[#D49B35]/50 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-base font-extrabold text-[#0B261A] leading-tight">
                {actionBannerText}
              </div>
              <div className="text-xs text-[#525B55] truncate">
                OTP login takes less than 15 seconds
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={closeLogin}
            aria-label="Close login overlay"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#FBF7EE] hover:bg-[#F2E9D5] text-[#1A1F1C] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#C62828] text-xs font-semibold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#BBF7D0] text-[#0F4F2B] text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {step === 'phone' ? (
              <form id="otp-phone-form" onSubmit={handleRequestOtp} className="space-y-4">
                <div>
                  <label
                    htmlFor="stuvvy-otp-mobile"
                    className="block text-xs font-bold text-[#1A1F1C] mb-1.5"
                  >
                    Mobile Number
                  </label>
                  <div className="flex items-stretch rounded-xl border border-[#E4D9C5] focus-within:border-[#82CAA0] focus-within:ring-2 focus-within:ring-[#0B261A]/15 bg-[#FBF7EE] overflow-hidden">
                    <span className="px-3.5 flex items-center font-bold text-sm text-[#0B261A] bg-[#F2E9D5] border-r border-[#E4D9C5] select-none">
                      +91
                    </span>
                    <input
                      ref={firstInputRef}
                      id="stuvvy-otp-mobile"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      maxLength={10}
                      value={mobileInput}
                      onChange={(e) => setMobileInput(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder="10-digit mobile number"
                      className="w-full min-h-[48px] px-3.5 bg-transparent text-base font-semibold text-[#1A1F1C] outline-none"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="stuvvy-otp-email"
                    className="block text-xs font-bold text-[#1A1F1C] mb-1.5"
                  >
                    Email Address{' '}
                    <span className="font-semibold text-[#525B55]">
                      {otpCapabilities.emailConfigured
                        ? '(Free OTP delivery to Inbox + Receipts)'
                        : '(Optional, for receipts & plan alerts)'}
                    </span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#525B55] absolute left-3.5 top-3.5" />
                    <input
                      id="stuvvy-otp-email"
                      type="email"
                      autoComplete="email"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl border border-[#E4D9C5] focus:border-[#82CAA0] focus:ring-2 focus:ring-[#0B261A]/15 bg-[#FBF7EE] text-sm font-semibold text-[#1A1F1C] outline-none"
                    />
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-xs text-[#525B55] flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#0F4F2B] shrink-0 mt-0.5" />
                  <span>
                    {otpCapabilities.smsConfigured
                      ? 'SMS OTP enabled: your 6-digit verification code will be sent directly to your mobile.'
                      : otpCapabilities.emailConfigured
                      ? 'Free Verified Email OTP enabled: enter your email above (or use your registered subscriber email) to receive your 6-digit OTP.'
                      : 'Instant verification active: existing subscribers automatically unlock their active meal plan, calendar & Stuvvy Card.'}
                  </span>
                </div>
              </form>
            ) : (
              <form id="otp-verify-form" onSubmit={handleVerifyOtp} className="space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#525B55] font-medium">
                    OTP for <strong className="text-[#1A1F1C]">+91 {mobileInput}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setStep('phone');
                      setErrorMsg('');
                    }}
                    className="text-[#0F4F2B] font-bold hover:underline cursor-pointer"
                  >
                    Change number
                  </button>
                </div>

                {!previewOtp ? (
                  <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#BBF7D0] text-xs font-semibold text-[#0F4F2B] flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      6-digit verification code sent via{' '}
                      <strong>{deliveryProvider || (deliveryChannel === 'email' ? 'Free Email OTP' : 'SMS')}</strong> to{' '}
                      <strong className="text-[#0B261A]">{maskedTarget}</strong>.{' '}
                      {deliveryChannel === 'email' ? 'Please check your Inbox or Spam folder.' : 'Check your messages.'}
                    </span>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">
                        Quick-Verify Mode{' '}
                        <span className="font-normal text-[#B45309]">(SMS gateway standby)</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setOtpDigits(previewOtp.split('').slice(0, 6))}
                        className="px-2.5 py-1 rounded-lg bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] font-mono text-xs font-bold tracking-wider cursor-pointer transition-colors shrink-0"
                        title="Tap to fill your 6-digit code automatically"
                      >
                        Fill {previewOtp}
                      </button>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-[#1A1F1C] mb-2">
                    Enter 6-Digit OTP
                  </label>
                  <div className="grid grid-cols-6 gap-2">
                    {otpDigits.map((digit, i) => (
                      <input
                        key={i}
                        ref={(el) => {
                          otpRefs.current[i] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        autoComplete={i === 0 ? 'one-time-code' : 'off'}
                        maxLength={6}
                        value={digit}
                        onChange={(e) => handleOtpDigitChange(i, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(i, e)}
                        aria-label={`OTP digit ${i + 1}`}
                        className="w-full min-h-[48px] text-center text-lg font-extrabold rounded-xl border border-[#E4D9C5] focus:border-[#82CAA0] focus:ring-2 focus:ring-[#0B261A]/20 bg-[#FBF7EE] outline-none"
                      />
                    ))}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="text-[#525B55]">
                      {resendSeconds > 0
                        ? `Resend OTP in ${resendSeconds}s`
                        : 'Did not receive the code?'}
                    </span>
                    <button
                      type="button"
                      disabled={resendSeconds > 0 || submitting}
                      onClick={() => handleRequestOtp()}
                      className="font-bold text-[#0F4F2B] disabled:text-[#9CA3AF] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Resend</span>
                    </button>
                  </div>
                </div>

                {isNewUser && (
                  <div className="space-y-3 pt-2 border-t border-[#F2E9D5]">
                    <div className="text-xs font-bold text-[#0B261A]">
                      New to Stuvvy? Tell us your name:
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#525B55] mb-1">
                        Full Name *
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-[#525B55] absolute left-3 top-3.5" />
                        <input
                          type="text"
                          value={fullNameInput}
                          onChange={(e) => setFullNameInput(e.target.value)}
                          placeholder="Your full name"
                          required
                          className="w-full min-h-[48px] pl-10 pr-3.5 rounded-xl border border-[#E4D9C5] bg-[#FBF7EE] text-sm font-semibold outline-none focus:border-[#82CAA0]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#525B55] mb-1">
                        Email (optional, for receipts)
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#525B55] absolute left-3 top-3.5" />
                        <input
                          type="email"
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          placeholder="name@example.com"
                          className="w-full min-h-[48px] pl-10 pr-3.5 rounded-xl border border-[#E4D9C5] bg-[#FBF7EE] text-sm font-semibold outline-none focus:border-[#82CAA0]"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </form>
            )}
        </div>

        {/* Sticky Primary CTA Footer above keyboard */}
        <div className="p-5 bg-white border-t border-[#F2E9D5] space-y-3 shrink-0">
          {step === 'phone' ? (
            <button
              type="submit"
              form="otp-phone-form"
              disabled={submitting}
              className="w-full min-h-[48px] rounded-xl bg-[#F7D774] hover:bg-[#F2CA52] border border-[#DFB642] disabled:opacity-60 text-[#1A3B2A] font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
            >
              <span>{submitting ? 'Sending OTP...' : 'Continue with OTP'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="submit"
              form="otp-verify-form"
              disabled={submitting}
              className="w-full min-h-[48px] rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] disabled:opacity-60 text-[#144D2E] font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
            >
              <span>{submitting ? 'Verifying...' : 'Verify & Continue'}</span>
              <CheckCircle2 className="w-4 h-4" />
            </button>
          )}

          {step === 'phone' && (
            <button
              type="button"
              onClick={() => {
                setErrorMsg('Google Sign-In requires Google Client ID configuration; please sign in instantly with Mobile OTP above.');
              }}
              className="w-full min-h-[44px] rounded-xl bg-white hover:bg-[#FBF7EE] text-[#1A1F1C] border border-[#E4D9C5] font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span className="font-extrabold text-[#0B261A]">G</span>
              <span>Continue with Google</span>
            </button>
          )}

          <p className="text-[11px] text-center text-[#525B55]">
            By continuing, you agree to our{' '}
            <Link href="/terms-and-conditions" onClick={closeLogin} className="underline font-semibold text-[#0B261A]">
              Terms &amp; Conditions
            </Link>{' '}
            and{' '}
            <Link href="/privacy-policy" onClick={closeLogin} className="underline font-semibold text-[#0B261A]">
              Privacy Policy
            </Link>
            .
          </p>

          <div className="flex items-center justify-center gap-4 pt-1 border-t border-[#FBF7EE] text-[11px] font-semibold text-[#525B55]">
            <Link
              href="/#admin"
              onClick={() => {
                closeLogin();
                setTimeout(() => window.dispatchEvent(new Event('hashchange')), 80);
              }}
              className="hover:text-[#0B261A] hover:underline"
            >
              Admin Portal
            </Link>
            <span>•</span>
            <Link
              href="/#executive"
              onClick={() => {
                closeLogin();
                setTimeout(() => window.dispatchEvent(new Event('hashchange')), 80);
              }}
              className="hover:text-[#0B261A] hover:underline"
            >
              Delivery Executive
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
