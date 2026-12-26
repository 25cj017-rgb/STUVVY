'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  CheckCircle2,
  Quote,
  ArrowRight,
  Phone,
  Building2,
  Utensils,
  Sparkles,
} from 'lucide-react';
import { DEFAULT_TEAM_MEMBERS, TeamMemberProfile } from '../config/corporateConfig';

interface OurTeamSectionProps {
  initialMembers?: TeamMemberProfile[];
  onNavigateAbout?: () => void;
  onNavigateContact?: () => void;
}

export const OurTeamSection: React.FC<OurTeamSectionProps> = ({
  initialMembers,
  onNavigateAbout,
  onNavigateContact,
}) => {
  const [members, setMembers] = useState<TeamMemberProfile[]>(
    initialMembers && initialMembers.length > 0 ? initialMembers : DEFAULT_TEAM_MEMBERS
  );

  useEffect(() => {
    fetch('/api/team', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.members) && data.members.length > 0) {
          setMembers(data.members);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-8 text-left">
      {/* LUXURY EDITORIAL HEADER */}
      <section className="bg-[#0B261A] text-white border border-[#D49B35]/40 rounded-3xl p-6 sm:p-10 shadow-lg space-y-5">
        <div className="inline-flex items-center gap-2 bg-white/10 border border-[#D49B35]/50 text-[#F5C451] px-3.5 py-1.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider">
          <Users className="w-3.5 h-3.5" />
          <span>Founding Leadership • Coimbatore</span>
        </div>

        <div className="space-y-2 max-w-3xl">
          <h1 className="text-3xl sm:text-5xl font-extrabold font-heading text-white tracking-tight">
            Our Founding Team
          </h1>
          <p className="text-sm sm:text-base text-[#F2E9D5]/90 leading-relaxed font-medium">
            Meet the leadership behind Stuvvy — connecting traditional South Indian home-style kitchen values with reliable daily meal delivery and seamless digital subscription care.
          </p>
        </div>

        <div className="pt-1 flex flex-wrap items-center gap-3">
          {onNavigateAbout ? (
            <button
              type="button"
              onClick={onNavigateAbout}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/25 text-xs font-extrabold transition-colors cursor-pointer"
            >
              <Building2 className="w-4 h-4 text-[#F5C451]" />
              <span>Read Our Story (About Us)</span>
            </button>
          ) : (
            <Link
              href="/about-us"
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/25 text-xs font-extrabold transition-colors"
            >
              <Building2 className="w-4 h-4 text-[#F5C451]" />
              <span>Read Our Story (About Us)</span>
            </Link>
          )}

          {onNavigateContact ? (
            <button
              type="button"
              onClick={onNavigateContact}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D49B35] hover:bg-[#E2AA42] text-[#0B261A] text-xs font-extrabold transition-colors cursor-pointer shadow-sm"
            >
              <Phone className="w-4 h-4" />
              <span>Connect With Our Team</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <Link
              href="/contact-us"
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D49B35] hover:bg-[#E2AA42] text-[#0B261A] text-xs font-extrabold transition-colors shadow-sm"
            >
              <Phone className="w-4 h-4" />
              <span>Connect With Our Team</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          )}
        </div>
      </section>

      {/* EQUAL-HEIGHT TWO-COLUMN LEADERSHIP PROFILES */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {members.map((member, index) => (
          <article
            key={member.id}
            className="bg-white border border-[#E4D9C5] rounded-3xl overflow-hidden shadow-sm flex flex-col h-full"
          >
            {/* PROFILE BAND WITH FRAMED PORTRAIT */}
            <div className="p-6 sm:p-8 bg-gradient-to-br from-[#F2E9D5] to-white border-b border-[#F2E9D5] flex flex-col sm:flex-row sm:items-center gap-5">
              <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-2xl overflow-hidden ring-4 ring-[#D49B35]/30 border border-[#D49B35]/60 bg-white shadow-md shrink-0">
                <img
                  src={member.photoUrl}
                  alt={`${member.name} — ${member.designation}`}
                  loading="eager"
                  decoding="sync"
                  fetchPriority="high"
                  className="w-full h-full object-cover object-top"
                />
              </div>

              <div className="space-y-2.5 min-w-0">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider bg-[#0B261A] text-[#F5C451] px-3 py-1 rounded-full">
                  <Sparkles className="w-3 h-3" />
                  <span>{member.designation}</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold font-heading text-[#0B261A] tracking-tight break-words">
                  {member.name}
                </h2>
                <div className="text-xs font-semibold text-[#525B55]">
                  {index === 0
                    ? 'Business Strategy, Partnerships & Brand Vision'
                    : 'Digital Platform, Customer Experience & Operations'}
                </div>
              </div>
            </div>

            {/* BIOGRAPHY & CORE AREAS */}
            <div className="p-6 sm:p-8 space-y-6 flex-1 flex flex-col justify-between">
              <div className="space-y-5">
                <div className="space-y-3 text-sm text-[#252820] leading-relaxed">
                  {member.bioParagraphs.map((para, idx) => (
                    <p key={idx}>{para}</p>
                  ))}
                </div>

                {member.highlights && member.highlights.length > 0 && (
                  <div className="space-y-3 pt-2 border-t border-[#F2E9D5]">
                    <h3 className="text-[11px] font-black uppercase tracking-wider text-[#7A1F28]">
                      {member.highlightsTitle}
                    </h3>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {member.highlights.map((item) => (
                        <li
                          key={item}
                          className="p-3 rounded-xl bg-[#F2E9D5] border border-[#E4D9C5] text-xs font-bold text-[#0B261A] flex items-start gap-2"
                        >
                          <CheckCircle2 className="w-4 h-4 text-[#0F4F2B] shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {member.quote && (
                <div className="pt-4">
                  <div className="bg-[#0B261A] text-white border border-[#D49B35]/40 rounded-2xl p-5 space-y-2">
                    <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-wider text-[#F5C451]">
                      <Quote className="w-3.5 h-3.5" />
                      <span>{member.quoteTitle || 'Message'}</span>
                    </div>
                    <p className="text-xs sm:text-sm italic text-[#F2E9D5] leading-relaxed font-medium">
                      “{member.quote}”
                    </p>
                  </div>
                </div>
              )}
            </div>
          </article>
        ))}
      </section>

      {/* BOTTOM DISCOVERY STRIP */}
      <section className="bg-[#F2E9D5] border border-[#D49B35]/40 rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-lg sm:text-xl font-extrabold font-heading text-[#0B261A]">
            Ready to experience Stuvvy&apos;s home-style meals?
          </div>
          <p className="text-xs sm:text-sm text-[#525B55]">
            Browse our fresh 3-day menu preview or compare Daily, Weekly, and Monthly plans.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            href="/menu"
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B261A] hover:bg-[#133B29] text-white text-xs font-extrabold inline-flex items-center gap-2 transition-colors"
          >
            <Utensils className="w-4 h-4 text-[#D49B35]" />
            <span>Explore Menu</span>
          </Link>
          <Link
            href="/plans"
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white hover:bg-[#F2E9D5] border border-[#E4D9C5] text-[#0B261A] text-xs font-extrabold inline-flex items-center gap-2 transition-colors"
          >
            <span>View Meal Plans</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>
    </div>
  );
};
