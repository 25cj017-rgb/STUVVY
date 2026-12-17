'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Users, CheckCircle2, Quote, ArrowRight, Phone, Building2 } from 'lucide-react';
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
      {/* HEADER */}
      <section className="bg-white border border-[#E3DAC8] rounded-3xl p-6 sm:p-10 shadow-sm space-y-4">
        <div className="inline-flex items-center gap-2 bg-[#EFE8D8] border border-[#D8C79D] text-[#183B2B] px-3.5 py-1.5 rounded-full text-[11px] font-black uppercase tracking-wider">
          <Users className="w-3.5 h-3.5" />
          <span>Founders &amp; Leadership</span>
        </div>

        <h1 className="text-3xl sm:text-4xl font-black font-heading text-zinc-950 tracking-tight">
          Our Team
        </h1>

        <p className="text-sm sm:text-base text-zinc-600 max-w-3xl leading-relaxed font-medium">
          Meet the founding leadership building Stuvvy — connecting traditional South Indian home-style food values with reliable daily meal delivery and structured digital operations.
        </p>

        <div className="pt-1 flex flex-wrap items-center gap-3">
          {onNavigateAbout ? (
            <button
              type="button"
              onClick={onNavigateAbout}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F7F3E9] hover:bg-[#EFE8D8] text-zinc-900 border border-[#E3DAC8] text-xs font-black transition-colors cursor-pointer"
            >
              <Building2 className="w-3.5 h-3.5 text-[#183B2B]" />
              <span>Read Our Story (About Us)</span>
            </button>
          ) : (
            <Link
              href="/about-us"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F7F3E9] hover:bg-[#EFE8D8] text-zinc-900 border border-[#E3DAC8] text-xs font-black transition-colors"
            >
              <Building2 className="w-3.5 h-3.5 text-[#183B2B]" />
              <span>Read Our Story (About Us)</span>
            </Link>
          )}

          {onNavigateContact ? (
            <button
              type="button"
              onClick={onNavigateContact}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#183B2B] hover:bg-[#122D21] text-white text-xs font-black transition-colors cursor-pointer"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Contact Our Team</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <Link
              href="/contact-us"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#183B2B] hover:bg-[#122D21] text-white text-xs font-black transition-colors"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Contact Our Team</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </section>

      {/* TWO-COLUMN DESKTOP / ONE-COLUMN MOBILE LEADERSHIP CARDS */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {members.map((member) => (
          <article
            key={member.id}
            className="bg-white border border-[#E3DAC8] rounded-3xl p-6 sm:p-8 shadow-sm space-y-6 h-full flex flex-col"
          >
            {/* PROFILE HEADER WITH CROPPED SQUARE HEADSHOT */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-5 border-b border-zinc-100 pb-5">
              <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-2xl overflow-hidden border-2 border-[#D8C79D] bg-[#F7F3E9] shadow-md shrink-0">
                <img
                  src={member.photoUrl}
                  alt={`${member.name} — ${member.designation}`}
                  className="w-full h-full object-cover object-top"
                />
              </div>

              <div className="space-y-2 min-w-0">
                <span className="inline-block text-[10px] font-black uppercase tracking-wider bg-[#EFE8D8] text-[#183B2B] border border-[#D8C79D] px-3 py-1 rounded-full">
                  {member.designation}
                </span>
                <h2 className="text-2xl font-black font-heading text-zinc-950 tracking-tight break-words">
                  {member.name}
                </h2>
              </div>
            </div>

            {/* BIOGRAPHY PARAGRAPHS */}
            <div className="space-y-3 text-sm text-zinc-700 leading-relaxed">
              {member.bioParagraphs.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>

            {/* AREAS OF EXPERIENCE / RESPONSIBILITY */}
            {member.highlights && member.highlights.length > 0 && (
              <div className="space-y-2.5 pt-2">
                <h3 className="text-xs font-black uppercase tracking-wider text-zinc-500">
                  {member.highlightsTitle}
                </h3>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {member.highlights.map((item) => (
                    <li
                      key={item}
                      className="p-2.5 rounded-xl bg-[#F7F3E9] border border-[#E3DAC8] text-xs font-bold text-zinc-800 flex items-start gap-2"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#183B2B] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* OPTIONAL FOUNDER MESSAGE BLOCKQUOTE */}
            {member.quote && (
              <div className="mt-auto pt-4">
                <div className="bg-[#EFE8D8]/70 border border-[#D8C79D] rounded-2xl p-4 sm:p-5 space-y-2">
                  <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-wider text-[#183B2B]">
                    <Quote className="w-3.5 h-3.5" />
                    <span>{member.quoteTitle || 'Message'}</span>
                  </div>
                  <p className="text-xs sm:text-sm italic text-[#102A18] leading-relaxed font-medium">
                    “{member.quote}”
                  </p>
                </div>
              </div>
            )}
          </article>
        ))}
      </section>
    </div>
  );
};
