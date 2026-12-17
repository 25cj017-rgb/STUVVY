'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Phone, Mail, MapPin, MessageSquare, Building2, Utensils,
  Send, CheckCircle2, AlertCircle, ShieldCheck
} from 'lucide-react';
import { ENQUIRY_DEPARTMENTS, EnquiryDepartment, STUVVY_CORPORATE } from '../config/corporateConfig';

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
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedEnquiry, setSubmittedEnquiry] = useState<{
    id: string;
    department: string;
    createdAt: string;
  } | null>(null);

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
      setErrorMsg('Network error while saving your enquiry. Please try again or reach us directly via phone/email.');
    } finally {
      setSubmitting(false);
    }
  };

  const corp = STUVVY_CORPORATE.departments.corporate;
  const kitchen = STUVVY_CORPORATE.departments.kitchen;

  return (
    <div className="space-y-8 text-left">
      {/* PAGE HEADER */}
      <section className="bg-white border border-[#E3DAC8] rounded-3xl p-6 sm:p-10 shadow-sm space-y-4">
        <div className="inline-flex items-center gap-2 bg-[#EFE8D8] border border-[#D8C79D] text-[#183B2B] px-3.5 py-1.5 rounded-full text-[11px] font-black uppercase tracking-wider">
          <Phone className="w-3.5 h-3.5" />
          <span>Official Business Contact Directory</span>
        </div>

        <h1 className="text-3xl sm:text-4xl font-black font-heading text-zinc-950 tracking-tight">
          Contact Us
        </h1>

        <p className="text-sm sm:text-base text-zinc-600 max-w-3xl leading-relaxed font-medium">
          Reach our dedicated teams directly for daily food orders, meal subscriptions, pause assistance, corporate enquiries, and business partnerships.
        </p>

        <div className="flex flex-wrap items-center gap-2.5 pt-1 text-xs font-black">
          {onNavigateAbout ? (
            <button
              type="button"
              onClick={onNavigateAbout}
              className="px-3.5 py-2 rounded-xl bg-[#F7F3E9] hover:bg-[#EFE8D8] border border-[#E3DAC8] text-zinc-800 cursor-pointer"
            >
              About Us
            </button>
          ) : (
            <Link
              href="/about-us"
              className="px-3.5 py-2 rounded-xl bg-[#F7F3E9] hover:bg-[#EFE8D8] border border-[#E3DAC8] text-zinc-800"
            >
              About Us
            </Link>
          )}
          {onNavigateTeam ? (
            <button
              type="button"
              onClick={onNavigateTeam}
              className="px-3.5 py-2 rounded-xl bg-[#F7F3E9] hover:bg-[#EFE8D8] border border-[#E3DAC8] text-zinc-800 cursor-pointer"
            >
              Our Team
            </button>
          ) : (
            <Link
              href="/our-team"
              className="px-3.5 py-2 rounded-xl bg-[#F7F3E9] hover:bg-[#EFE8D8] border border-[#E3DAC8] text-zinc-800"
            >
              Our Team
            </Link>
          )}
        </div>
      </section>

      {/* TWO CLEARLY SEPARATED DEPARTMENTS */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* A. CORPORATE TEAM */}
        <div className="bg-white border border-[#E3DAC8] rounded-3xl p-6 sm:p-7 shadow-2xs space-y-5 flex flex-col h-full">
          <div className="flex items-start gap-3.5 border-b border-zinc-100 pb-4">
            <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-800 border border-amber-200 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 block">
                Department: {corp.department}
              </span>
              <h2 className="text-xl font-black font-heading text-zinc-950">
                A. {corp.title}
              </h2>
            </div>
          </div>

          <div className="space-y-3">
            <div className="p-3.5 rounded-2xl bg-[#F7F3E9] border border-[#E3DAC8] flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block">Phone</span>
                <a href={corp.phoneHref} className="text-sm font-black text-zinc-950 hover:underline">
                  {corp.phoneDisplay}
                </a>
              </div>
              <a
                href={corp.phoneHref}
                className="px-4 py-2 rounded-xl bg-[#183B2B] hover:bg-[#122D21] text-white text-xs font-black inline-flex items-center gap-1.5 shrink-0"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Call</span>
              </a>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#F7F3E9] border border-[#E3DAC8] flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block">Email</span>
                <a href={corp.emailHref} className="text-sm font-black text-zinc-950 break-all hover:underline">
                  {corp.email}
                </a>
              </div>
              <a
                href={corp.emailHref}
                className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-black inline-flex items-center gap-1.5 shrink-0"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Email</span>
              </a>
            </div>
          </div>

          <div className="space-y-2 pt-1 mt-auto">
            <div className="text-[10px] font-black uppercase tracking-wider text-zinc-400">For</div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs font-semibold text-zinc-700">
              {corp.topics.map((topic) => (
                <li key={topic} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#EA7317] shrink-0 mt-1.5" />
                  <span>{topic}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* B. KITCHEN & ORDERS TEAM */}
        <div className="bg-white border border-[#E3DAC8] rounded-3xl p-6 sm:p-7 shadow-2xs space-y-5 flex flex-col h-full">
          <div className="flex items-start gap-3.5 border-b border-zinc-100 pb-4">
            <div className="w-11 h-11 rounded-2xl bg-[#EFE8D8] text-[#183B2B] border border-[#D8C79D] flex items-center justify-center shrink-0">
              <Utensils className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-[#183B2B] block">
                Department: {kitchen.department}
              </span>
              <h2 className="text-xl font-black font-heading text-zinc-950">
                B. {kitchen.title}
              </h2>
            </div>
          </div>

          <div className="space-y-3">
            <div className="p-3.5 rounded-2xl bg-[#F7F3E9] border border-[#E3DAC8] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block">Phone &amp; WhatsApp</span>
                <a href={kitchen.phoneHref} className="text-sm font-black text-zinc-950 hover:underline">
                  {kitchen.phoneDisplay}
                </a>
              </div>
              <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                <a
                  href={kitchen.phoneHref}
                  className="px-3.5 py-2 rounded-xl bg-[#183B2B] hover:bg-[#122D21] text-white text-xs font-black inline-flex items-center justify-center gap-1.5"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Call</span>
                </a>
                <a
                  href={kitchen.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center justify-center gap-1.5"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#F7F3E9] border border-[#E3DAC8] flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block">Orders Email</span>
                <a href={kitchen.emailHref} className="text-sm font-black text-zinc-950 break-all hover:underline">
                  {kitchen.email}
                </a>
              </div>
              <a
                href={kitchen.emailHref}
                className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-black inline-flex items-center gap-1.5 shrink-0"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Email</span>
              </a>
            </div>
          </div>

          <div className="space-y-2 pt-1 mt-auto">
            <div className="text-[10px] font-black uppercase tracking-wider text-zinc-400">For</div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs font-semibold text-zinc-700">
              {kitchen.topics.map((topic) => (
                <li key={topic} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#183B2B] shrink-0 mt-1.5" />
                  <span>{topic}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* C. REGISTERED BUSINESS ADDRESS + D. CUSTOMER ENQUIRY FORM */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* BUSINESS ADDRESS */}
        <div className="lg:col-span-5 bg-white border border-[#E3DAC8] rounded-3xl p-6 sm:p-7 shadow-2xs space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 border border-amber-200 flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block">
                Official Location
              </span>
              <h2 className="text-xl font-black font-heading text-zinc-950">
                C. Business Address
              </h2>
            </div>
          </div>

          <address className="not-italic p-4 rounded-2xl bg-[#F7F3E9] border border-[#E3DAC8] text-sm font-bold text-zinc-900 leading-relaxed space-y-0.5">
            <div className="font-black text-[#183B2B]">{STUVVY_CORPORATE.address.entity}</div>
            <div>{STUVVY_CORPORATE.address.line1}</div>
            <div>{STUVVY_CORPORATE.address.line2}</div>
            <div>{STUVVY_CORPORATE.address.line3}</div>
            <div>{STUVVY_CORPORATE.address.cityPin}</div>
            <div>{STUVVY_CORPORATE.address.stateCountry}</div>
          </address>

          <div className="p-4 rounded-2xl bg-[#EFE8D8]/70 border border-[#D8C79D] flex items-start gap-3 text-xs text-[#102A18]">
            <ShieldCheck className="w-4 h-4 text-[#183B2B] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-black uppercase text-[10px] tracking-wider text-[#183B2B]">
                FSSAI Food Safety Registration
              </div>
              <div className="font-bold">
                Registration Number: <span className="font-mono font-black">{STUVVY_CORPORATE.fssai.registrationNumber}</span>
              </div>
              <div className="text-[11px] text-zinc-700">
                Registration Year: {STUVVY_CORPORATE.fssai.registrationYear}
              </div>
            </div>
          </div>
        </div>

        {/* CUSTOMER ENQUIRY FORM */}
        <div className="lg:col-span-7 bg-white border border-[#E3DAC8] rounded-3xl p-6 sm:p-8 shadow-2xs space-y-5">
          <div className="border-b border-zinc-100 pb-4">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#EA7317] block">
              Direct Enquiry Desk
            </span>
            <h2 className="text-xl sm:text-2xl font-black font-heading text-zinc-950">
              Customer Enquiry Form
            </h2>
            <p className="text-xs text-zinc-500 font-medium mt-0.5">
              Submit your questions, corporate meal requests, or feedback. Every enquiry is logged directly into our operations desk.
            </p>
          </div>

          {submittedEnquiry && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 flex items-start gap-3 text-xs">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-black text-sm">
                  Enquiry Recorded Successfully
                </div>
                <p className="font-medium leading-relaxed">
                  Your enquiry has been saved for the <strong>{submittedEnquiry.department}</strong> desk (Reference ID:{' '}
                  <span className="font-mono font-black">{submittedEnquiry.id}</span>). Our team will get back to you via phone or email.
                </p>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-900 flex items-start gap-2.5 text-xs font-bold">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider text-zinc-600 mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F3E9] border border-[#E3DAC8] text-xs font-bold text-zinc-900 focus:outline-none focus:border-[#183B2B]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider text-zinc-600 mb-1.5">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value.replace(/[^\d+\s-]/g, '').slice(0, 15))}
                  placeholder="10-digit mobile number"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F3E9] border border-[#E3DAC8] text-xs font-bold text-zinc-900 focus:outline-none focus:border-[#183B2B]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider text-zinc-600 mb-1.5">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F3E9] border border-[#E3DAC8] text-xs font-bold text-zinc-900 focus:outline-none focus:border-[#183B2B]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider text-zinc-600 mb-1.5">
                  Enquiry Department *
                </label>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value as EnquiryDepartment)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F3E9] border border-[#E3DAC8] text-xs font-bold text-zinc-900 focus:outline-none focus:border-[#183B2B]"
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
              <label className="block text-[11px] font-black uppercase tracking-wider text-zinc-600 mb-1.5">
                Subject *
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief subject of your enquiry"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F3E9] border border-[#E3DAC8] text-xs font-bold text-zinc-900 focus:outline-none focus:border-[#183B2B]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-zinc-600 mb-1.5">
                Message *
              </label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us about your requirement, meal plan question, or corporate enquiry..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F3E9] border border-[#E3DAC8] text-xs font-bold text-zinc-900 focus:outline-none focus:border-[#183B2B] resize-y"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#183B2B] hover:bg-[#122D21] disabled:bg-zinc-400 text-white font-black text-xs inline-flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Submitting Enquiry...' : 'Submit Enquiry'}</span>
            </button>
          </form>
        </div>
      </section>
    </div>
  );
};
