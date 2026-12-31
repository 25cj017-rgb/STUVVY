'use client';

import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Sparkles, PhoneCall, Clock, MapPin, Plus } from 'lucide-react';
import { CustomerSupportTicketWidget } from './CustomerSupportTicketWidget';

export const HelpSupportInteractiveSection: React.FC = () => {
  const { user } = useAuth();
  const isVerified = Boolean(user && user.isVerified && user.fullName !== 'Guest Explorer');
  const [openModalSignal, setOpenModalSignal] = useState(0);
  const [agentOnline, setAgentOnline] = useState(false);

  return (
    <div className="space-y-6 text-left">
      {/* BOLD EDITORIAL FOREST HERO BANNER CARD */}
      <section className="relative overflow-hidden rounded-3xl border border-[#EAE2D3] bg-[#0D2F22] p-6 sm:p-8 text-white shadow-[0_20px_50px_-22px_rgba(13,47,34,0.28)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#D99B26]/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-10 -bottom-20 h-56 w-56 rounded-full bg-emerald-500/15 blur-3xl"
        />

        <div className="relative flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D99B26]/40 bg-[#D99B26]/15 px-3.5 py-1 text-[11px] font-bold tracking-[0.12em] uppercase text-[#D99B26] mb-3.5">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Customer Support</span>
            </div>
            <h1 className="font-heading text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.05]">
              Customer Care
            </h1>
            <p className="mt-2.5 text-sm sm:text-[15px] text-white/80 leading-relaxed max-w-xl">
              Sit back and relax: raise a ticket, chat with Stuvvy AI Assistant, or connect directly with our Coimbatore Kitchen Admin.
            </p>

            {/* Quick-Contact & Live Desk Status Pills */}
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <a
                href="tel:+919344795832"
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 hover:bg-white/20 backdrop-blur px-3.5 py-1.5 text-xs font-medium text-white transition"
              >
                <PhoneCall className="h-3.5 w-3.5 text-[#D99B26]" />
                <span className="font-mono">+91 93447 95832</span>
              </a>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white/90">
                <Clock className="h-3.5 w-3.5 text-emerald-300" />
                <span>{agentOnline ? 'Live Admin Online • ~4 mins' : 'AI Instant Desk • Avg. ~4 mins'}</span>
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white/90">
                <MapPin className="h-3.5 w-3.5 text-[#D99B26]" />
                <span>Active Kitchen: Coimbatore</span>
              </span>
            </div>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setOpenModalSignal((s) => s + 1)}
              className="inline-flex items-center gap-2.5 rounded-full bg-[#D99B26] px-6 py-3 text-sm font-bold text-[#0D2F22] shadow-lg hover:bg-[#e5a833] hover:-translate-y-0.5 transition cursor-pointer"
            >
              <Plus className="h-4 w-4 stroke-[2.6]" />
              <span>Raise New Ticket</span>
            </button>
          </div>
        </div>
      </section>

      {/* SPLIT-PANEL SUPPORT HUB */}
      <CustomerSupportTicketWidget
        customerName={isVerified && user ? user.fullName : ''}
        customerMobile={isVerified && user ? user.mobileNumber : ''}
        planName={isVerified && user ? user.plan : undefined}
        externalOpenModalSignal={openModalSignal}
        onPresenceChange={setAgentOnline}
      />
    </div>
  );
};
