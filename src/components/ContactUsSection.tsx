'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Phone,
  Mail,
  MapPin,
  MessageSquare,
  Building2,
  Utensils,
  Send,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Copy,
  Check,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { InstagramIcon } from './InstagramIcon';
import {
  ENQUIRY_DEPARTMENTS,
  EnquiryDepartment,
  STUVVY_CORPORATE,
} from '../config/corporateConfig';

interface ContactUsSectionProps {
  onNavigateAbout?: () => void;
  onNavigateTeam?: () => void;
}

export const ContactUsSection: React.FC<ContactUsSectionProps> = ({
  onNavigateAbout,
  onNavigateTeam,
}) => {
  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState<EnquiryDepartment>('Customer Support');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedEnquiry, setSubmittedEnquiry] = useState<{
    id: string;
    department: string;
    createdAt: string;
  } | null>(null);

  const handleCopyAddress = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(STUVVY_CORPORATE.address.singleLine);
      setCopiedAddr(true);
      setTimeout(() => setCopiedAddr(false), 2000);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmittedEnquiry(null);

    const digits = mobileNumber.replace(/\D/g, '');
    if (fullName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (digits.length < 10) {
      setErrorMsg('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (subject.trim().length < 3) {
      setErrorMsg('Please enter a clear subject.');
      return;
    }
    if (message.trim().length < 10) {
      setErrorMsg('Please write at least 10 characters in your message.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          mobileNumber: digits.slice(-10),
          email: email.trim(),
          department,
          subject: subject.trim(),
          message: message.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.success || !data?.enquiry?.id) {
        setErrorMsg(
          data?.error ||
            'Could not submit your enquiry right now. Please contact our team directly by phone or email.'
        );
        return;
      }

      setSubmittedEnquiry({
        id: data.enquiry.id,
        department: data.enquiry.department,
        createdAt: data.enquiry.createdAt,
      });
      setFullName('');
      setMobileNumber('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch {
      setErrorMsg(
        'Network error while saving your enquiry. Please try again or reach us directly via phone or email.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const corp = STUVVY_CORPORATE.departments.corporate;
  const kitchen = STUVVY_CORPORATE.departments.kitchen;

  return (
    <div className="space-y-8 text-left">
      {/* 1. LIGHT BOTANICAL & WARM IVORY HERO */}
      <section className="bg-gradient-to-br from-[#EDF7F0] via-[#FAF8F2] to-[#FEF7E4] text-[#1A3B2A] border border-[#CBE2D3] rounded-3xl p-6 sm:p-10 shadow-sm space-y-5">
        <div className="inline-flex items-center gap-2 bg-white border border-[#C6E1CF] text-[#8C5B12] px-3.5 py-1.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider shadow-2xs">
          <Phone className="w-3.5 h-3.5" />
          <span>Coimbatore Support &amp; Kitchen Desk</span>
        </div>

        <div className="space-y-2 max-w-3xl">
          <h1 className="text-3xl sm:text-5xl font-extrabold font-heading text-[#144D2E] tracking-tight">
            Contact Stuvvy
          </h1>
          <p className="text-sm sm:text-base text-[#3F5C4B] leading-relaxed font-medium">
            Reach our kitchen or management desk directly for meal subscriptions, menu questions, meal pause help, delivery coordination, and partnership enquiries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <a
            href={kitchen.phoneHref}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#F7D774] hover:bg-[#F2CA52] border border-[#DFB642] text-[#1A3B2A] text-xs font-extrabold inline-flex items-center gap-2 shadow-xs transition-colors"
          >
            <Phone className="w-4 h-4" />
            <span>Call Kitchen ({kitchen.phoneDisplay})</span>
          </a>
          <a
            href={kitchen.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] text-[#144D2E] border border-[#82CAA0] text-xs font-extrabold inline-flex items-center gap-2 transition-colors"
          >
            <MessageSquare className="w-4 h-4" />
            <span>WhatsApp ({STUVVY_CORPORATE.social.whatsappDisplay})</span>
          </a>
          <a
            href={STUVVY_CORPORATE.social.instagramHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white hover:bg-[#FDF2F8] text-[#9D174D] border border-[#E6C9D8] text-xs font-extrabold inline-flex items-center gap-2 transition-colors"
          >
            <InstagramIcon className="w-4 h-4" />
            <span>Instagram ({STUVVY_CORPORATE.social.instagramHandle})</span>
          </a>
          {onNavigateAbout ? (
            <button
              type="button"
              onClick={onNavigateAbout}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white hover:bg-[#EFF7F1] border border-[#C6E1CF] text-[#1A3B2A] text-xs font-bold cursor-pointer"
            >
              About Us
            </button>
          ) : (
            <Link
              href="/about-us"
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white hover:bg-[#EFF7F1] border border-[#C6E1CF] text-[#1A3B2A] text-xs font-bold inline-flex items-center"
            >
              About Us
            </Link>
          )}
          {onNavigateTeam ? (
            <button
              type="button"
              onClick={onNavigateTeam}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white hover:bg-[#EFF7F1] border border-[#C6E1CF] text-[#1A3B2A] text-xs font-bold cursor-pointer"
            >
              Our Team
            </button>
          ) : (
            <Link
              href="/our-team"
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white hover:bg-[#EFF7F1] border border-[#C6E1CF] text-[#1A3B2A] text-xs font-bold inline-flex items-center"
            >
              Our Team
            </Link>
          )}
        </div>
      </section>

      {/* 2. EQUAL-HEIGHT DEPARTMENT CARDS */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* A. CORPORATE / MANAGEMENT TEAM */}
        <div className="bg-white border border-[#E4D9C5] rounded-3xl overflow-hidden shadow-2xs flex flex-col h-full">
          <div className="p-6 bg-gradient-to-r from-[#FFF8EB] to-white border-b border-[#F2E9D5] flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#FEF0C7] border border-[#E6C26B] text-[#6E470A] flex items-center justify-center shrink-0 shadow-2xs">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-[#7A1F28] block">
                Corporate Growth Enquiries
              </span>
              <h2 className="text-xl font-extrabold font-heading text-[#0B261A]">
                Corporate Enquiries
              </h2>
            </div>
          </div>

          <div className="p-6 sm:p-7 space-y-5 flex-1 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-[#F2E9D5] border border-[#E4D9C5] flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#525B55] block">
                    Phone
                  </span>
                  <a href={corp.phoneHref} className="text-sm font-black text-[#0B261A] hover:underline">
                    {corp.phoneDisplay}
                  </a>
                </div>
                <a
                  href={corp.phoneHref}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Call</span>
                </a>
              </div>

              <div className="p-4 rounded-2xl bg-[#F2E9D5] border border-[#E4D9C5] flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#525B55] block">
                    Official Email
                  </span>
                  <a href={corp.emailHref} className="text-sm font-black text-[#0B261A] break-all hover:underline">
                    {corp.email}
                  </a>
                </div>
                <a
                  href={corp.emailHref}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-white hover:bg-[#EFF7F1] border border-[#C6E1CF] text-[#1A3B2A] text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Email</span>
                </a>
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[#F2E9D5]">
              <div className="text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                Best Contacted For
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-bold text-[#1A1F1C]">
                {[
                  'Partnerships & collaborations',
                  'Community & hostel tie-ups',
                  'Group orders & office meal plans',
                  'Brand & vendor enquiries',
                ].map((topic) => (
                  <li
                    key={topic}
                    className="p-2.5 rounded-xl bg-[#FBF7EE] border border-[#F2E9D5] flex items-start gap-2"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D49B35] shrink-0 mt-1.5" />
                    <span>{topic}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-2">
              <Link
                href="/partner-with-us"
                className="w-full min-h-[42px] px-4 py-2.5 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>Apply for Cloud Kitchen Franchise or Location Partner</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* B. KITCHEN & ORDERS TEAM */}
        <div className="bg-white border border-[#E4D9C5] rounded-3xl overflow-hidden shadow-2xs flex flex-col h-full">
          <div className="p-6 bg-gradient-to-r from-[#ECFDF5] to-white border-b border-[#F2E9D5] flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] flex items-center justify-center shrink-0 shadow-2xs">
              <Utensils className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-[#0F4F2B] block">
                Order Support Concierge
              </span>
              <h2 className="text-xl font-extrabold font-heading text-[#0B261A]">
                Kitchen Support Team
              </h2>
            </div>
          </div>

          <div className="p-6 sm:p-7 space-y-5 flex-1 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-[#F2E9D5] border border-[#E4D9C5] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#525B55] block">
                    Hotline
                  </span>
                  <a href={kitchen.phoneHref} className="text-sm font-black text-[#0B261A] hover:underline">
                    {kitchen.phoneDisplay}
                  </a>
                </div>
                <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                  <a
                    href={kitchen.phoneHref}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Call</span>
                  </a>
                  <a
                    href={kitchen.whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#FEF0C7] hover:bg-[#FDE49B] border border-[#E6C26B] text-[#6E470A] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#F2E9D5] border border-[#E4D9C5] flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#525B55] block">
                    Orders Email
                  </span>
                  <a href={kitchen.emailHref} className="text-sm font-black text-[#0B261A] break-all hover:underline">
                    {kitchen.email}
                  </a>
                </div>
                <a
                  href={kitchen.emailHref}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#252820] hover:bg-[#CBEAD5] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Email</span>
                </a>
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[#F2E9D5]">
              <div className="text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                Best Contacted For
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-bold text-[#1A1F1C]">
                {kitchen.topics.slice(0, 6).map((topic) => (
                  <li
                    key={topic}
                    className="p-2.5 rounded-xl bg-[#FBF7EE] border border-[#F2E9D5] flex items-start gap-2"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#48A670] shrink-0 mt-1.5" />
                    <span>{topic}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-2">
              <Link
                href="/partner-with-us"
                className="w-full min-h-[42px] px-4 py-2.5 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>Apply for Cloud Kitchen Franchise or Location Partner</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 3. EQUAL-HEIGHT ADDRESS + DIRECT ENQUIRY FORM */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* LEFT: ADDRESS & FSSAI SEAL */}
        <div className="lg:col-span-5 bg-white border border-[#E4D9C5] rounded-3xl p-6 sm:p-8 shadow-2xs flex flex-col justify-between space-y-5 h-full">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-[#F2E9D5] pb-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#FFF4E6] text-[#7A1F28] border border-[#FADCB9] flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#525B55] block">
                    Official Location
                  </span>
                  <h2 className="text-xl font-extrabold font-heading text-[#0B261A]">
                    Registered Cloud Kitchen Address
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCopyAddress}
                className="px-3 py-1.5 rounded-xl bg-[#F2E9D5] hover:bg-[#F2E9D5] border border-[#E4D9C5] text-[11px] font-bold text-[#0B261A] inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                {copiedAddr ? <Check className="w-3.5 h-3.5 text-[#0F4F2B]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedAddr ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <address className="not-italic p-5 rounded-2xl bg-[#F2E9D5] border border-[#E4D9C5] text-sm font-bold text-[#1A1F1C] leading-relaxed space-y-0.5">
              <div className="font-black text-[#0B261A] text-base mb-1">{STUVVY_CORPORATE.address.entity}</div>
              <div>{STUVVY_CORPORATE.address.line1}</div>
              <div>{STUVVY_CORPORATE.address.line2}</div>
              <div>{STUVVY_CORPORATE.address.line3}</div>
              <div>{STUVVY_CORPORATE.address.cityPin}</div>
              <div>{STUVVY_CORPORATE.address.stateCountry}</div>
            </address>

            <div className="p-4 rounded-2xl bg-[#EFF7F1] text-[#1A3B2A] border border-[#BCE0CA] flex items-start gap-3 text-xs">
              <ShieldCheck className="w-5 h-5 text-[#227347] shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-black uppercase text-[10px] tracking-wider text-[#8C5B12]">
                  FSSAI Food Safety Registration
                </div>
                <div className="font-bold">
                  Reg. Number:{' '}
                  <span className="font-mono font-black tracking-wide">
                    {STUVVY_CORPORATE.fssai.registrationNumber}
                  </span>
                </div>
                <div className="text-[11px] text-[#456352]">
                  Registration Year: {STUVVY_CORPORATE.fssai.registrationYear}
                </div>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#FBF7EE] border border-[#E4D9C5] flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-[#0B261A] font-bold">
              <Clock className="w-4 h-4 text-[#D49B35] shrink-0" />
              <span>Daily Support: 7:00 AM – 9:30 PM IST</span>
            </div>
            <Link href="/faq" className="font-extrabold text-[#0F4F2B] hover:underline inline-flex items-center gap-1 shrink-0">
              <span>FAQs</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* RIGHT: CUSTOMER ENQUIRY FORM */}
        <div className="lg:col-span-7 bg-white border border-[#E4D9C5] rounded-3xl p-6 sm:p-8 shadow-2xs space-y-5 h-full">
          <div className="border-b border-[#F2E9D5] pb-4">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#7A1F28] block">
              Direct Enquiry Desk
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold font-heading text-[#0B261A]">
              Customer Enquiry Form
            </h2>
            <p className="text-xs text-[#525B55] font-medium mt-0.5">
              Send your questions, subscription requests, or meal feedback. Every enquiry is logged directly with our Coimbatore operations team.
            </p>
          </div>

          {submittedEnquiry && (
            <div className="p-4 rounded-2xl bg-[#ECFDF5] border border-[#BBF7D0] text-[#0F4F2B] flex items-start gap-3 text-xs">
              <CheckCircle2 className="w-5 h-5 text-[#0F4F2B] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-black text-sm">Enquiry Recorded Successfully</div>
                <p className="font-medium leading-relaxed">
                  Saved for <strong>{submittedEnquiry.department}</strong> (Ref:{' '}
                  <span className="font-mono font-black">{submittedEnquiry.id}</span>). We will contact you shortly via phone or email.
                </p>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#C62828] flex items-start gap-2.5 text-xs font-bold">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider text-[#525B55] mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#F2E9D5] border border-[#E4D9C5] text-xs font-bold text-[#1A1F1C] focus:outline-none focus:border-[#82CAA0]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider text-[#525B55] mb-1.5">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value.replace(/[^\d+\s-]/g, '').slice(0, 15))}
                  placeholder="10-digit mobile number"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#F2E9D5] border border-[#E4D9C5] text-xs font-bold text-[#1A1F1C] focus:outline-none focus:border-[#82CAA0]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider text-[#525B55] mb-1.5">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#F2E9D5] border border-[#E4D9C5] text-xs font-bold text-[#1A1F1C] focus:outline-none focus:border-[#82CAA0]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider text-[#525B55] mb-1.5">
                  Enquiry Department *
                </label>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value as EnquiryDepartment)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#F2E9D5] border border-[#E4D9C5] text-xs font-bold text-[#1A1F1C] focus:outline-none focus:border-[#82CAA0]"
                >
                  {ENQUIRY_DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-[#525B55] mb-1.5">
                Subject *
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief subject of your enquiry"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#F2E9D5] border border-[#E4D9C5] text-xs font-bold text-[#1A1F1C] focus:outline-none focus:border-[#82CAA0]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-[#525B55] mb-1.5">
                Message *
              </label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us about your meal plan question, delivery area, or feedback..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F2E9D5] border border-[#E4D9C5] text-xs font-bold text-[#1A1F1C] focus:outline-none focus:border-[#82CAA0] resize-y"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto min-h-[48px] px-7 py-3 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] disabled:opacity-50 text-[#144D2E] font-extrabold text-xs inline-flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs"
            >
              <Send className="w-4 h-4 text-[#227347]" />
              <span>{submitting ? 'Submitting Enquiry...' : 'Submit Enquiry'}</span>
            </button>
          </form>
        </div>
      </section>
    </div>
  );
};
