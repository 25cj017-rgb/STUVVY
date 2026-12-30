'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Sparkles, X, ArrowRight, CheckCircle2 } from 'lucide-react';
import {
  FestivalTheme,
  FestivalWish,
  getDailyThirukkural,
  getFestivalByMonthDayOrDate,
} from '@/data/dailyTamilWisdom';

const FESTIVAL_MODAL_SEEN_KEY = 'stuvvy_festival_popper_dismissed_v4';

const STUVVY_SCATTER_OFFSETS: Array<{ sx: string; sy: string; sr: string; delay: string; color: string }> = [
  { sx: '-40vw', sy: '-32vh', sr: '-32deg', delay: '40ms', color: 'text-[#144D2E]' },
  { sx: '38vw', sy: '-34vh', sr: '26deg', delay: '140ms', color: 'text-[#B87A14]' },
  { sx: '-36vw', sy: '30vh', sr: '-24deg', delay: '240ms', color: 'text-[#B91C1C]' },
  { sx: '-10vw', sy: '-40vh', sr: '20deg', delay: '340ms', color: 'text-[#0B261A]' },
  { sx: '36vw', sy: '30vh', sr: '-26deg', delay: '440ms', color: 'text-[#1E8E3E]' },
  { sx: '42vw', sy: '-6vh', sr: '30deg', delay: '540ms', color: 'text-[#D97706]' },
];

const AssemblingStuvvyWordmark: React.FC = () => {
  const letters = ['S', 'T', 'U', 'V', 'V', 'Y'];
  return (
    <div
      className="py-1 flex items-center justify-center gap-1 sm:gap-1.5 font-heading font-black text-3xl sm:text-5xl tracking-[0.14em] overflow-visible relative z-30"
      aria-label="STUVVY"
    >
      {letters.map((ch, idx) => {
        const cfg = STUVVY_SCATTER_OFFSETS[idx];
        return (
          <span
            key={idx}
            style={{
              ['--sx' as any]: cfg.sx,
              ['--sy' as any]: cfg.sy,
              ['--sr' as any]: cfg.sr,
              ['--letter-delay' as any]: cfg.delay,
            }}
            className={`fest-letter-gather drop-shadow-[0_4px_14px_rgba(212,155,53,0.35)] ${cfg.color}`}
          >
            {ch}
          </span>
        );
      })}
    </div>
  );
};

const NewYear2027Artwork: React.FC = () => (
  <svg viewBox="0 0 360 120" className="w-full max-w-[330px] h-auto mx-auto overflow-visible" fill="none" aria-hidden="true">
    {/* Warm Radiant Celebration Arc */}
    <ellipse cx="180" cy="108" rx="130" ry="9" fill="#0B261A" fillOpacity="0.1" />
    <circle cx="180" cy="56" r="44" fill="#FEF0C7" fillOpacity="0.7" stroke="#D49B35" strokeOpacity="0.45" strokeDasharray="4 4" />

    {/* Left Golden Party Popper Shooting Ribbons */}
    <g transform="translate(36, 44) rotate(-25)">
      <path d="M0 44 L22 0 L38 14 Z" fill="#D49B35" stroke="#8C5B12" strokeWidth="1.6" />
      <path d="M12 20 L29 7" stroke="#144D2E" strokeWidth="2.5" />
      <path d="M26 4 Q42 -12 58 -2" stroke="#E53935" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M32 8 Q52 -2 62 12" stroke="#1E8E3E" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="52" cy="-10" r="3" fill="#F5C451" />
      <circle cx="64" cy="4" r="2.5" fill="#E53935" />
    </g>

    {/* Right Emerald/Gold Party Popper Shooting Ribbons */}
    <g transform="translate(324, 44) scale(-1, 1) rotate(-25)">
      <path d="M0 44 L22 0 L38 14 Z" fill="#144D2E" stroke="#0B261A" strokeWidth="1.6" />
      <path d="M12 20 L29 7" stroke="#F5C451" strokeWidth="2.5" />
      <path d="M26 4 Q42 -12 58 -2" stroke="#D49B35" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M32 8 Q52 -2 62 12" stroke="#E53935" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="52" cy="-10" r="3" fill="#F5C451" />
      <circle cx="64" cy="4" r="2.5" fill="#1E8E3E" />
    </g>

    {/* Center 2027 Royal Numeral Crest */}
    <text
      x="180"
      y="68"
      textAnchor="middle"
      fill="#144D2E"
      fontSize="42"
      fontWeight="800"
      fontFamily="Georgia, serif"
      letterSpacing="3"
    >
      2027
    </text>
    <text
      x="180"
      y="86"
      textAnchor="middle"
      fill="#8C5B12"
      fontSize="10"
      fontWeight="800"
      letterSpacing="3.2"
    >
      NEW YEAR CELEBRATION
    </text>

    {/* Golden Star Bursts */}
    <path d="M112 24 L115 30 L121 31 L116 35 L117 41 L112 38 L107 41 L108 35 L103 31 L109 30 Z" fill="#D49B35" />
    <path d="M248 22 L251 28 L257 29 L252 33 L253 39 L248 36 L243 39 L244 33 L239 29 L245 28 Z" fill="#E53935" />
    <circle cx="144" cy="22" r="2.5" fill="#1E8E3E" />
    <circle cx="218" cy="22" r="2.5" fill="#D49B35" />
  </svg>
);

const PongalCowAndPotArtwork: React.FC = () => (
  <svg viewBox="0 0 360 155" className="w-full max-w-[330px] h-auto mx-auto" fill="none" aria-hidden="true">
    {/* Warm Morning Harvest Sun */}
    <circle cx="180" cy="46" r="26" fill="#F5C451" fillOpacity="0.35" />
    <circle cx="180" cy="46" r="18" fill="#F5C451" />
    {/* Sugarcane Stalks Behind */}
    <path d="M46 140 L62 22 M58 140 L74 28" stroke="#1E7B3A" strokeWidth="4" strokeLinecap="round" />
    <path d="M52 24 C40 16, 26 20, 22 30 M62 22 C74 12, 88 18, 92 26" stroke="#2CA04F" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M314 140 L298 22 M302 140 L286 28" stroke="#1E7B3A" strokeWidth="4" strokeLinecap="round" />
    <path d="M300 22 C314 14, 328 18, 332 28 M290 22 C278 12, 266 16, 262 26" stroke="#2CA04F" strokeWidth="2.5" strokeLinecap="round" />

    {/* Overflowing Pongal Mud/Brass Pot on Left-Center */}
    <ellipse cx="116" cy="134" rx="34" ry="8" fill="#0B261A" fillOpacity="0.2" />
    <path d="M90 95 C86 122, 98 134, 116 134 C134 134, 146 122, 142 95 Z" fill="#A64B2A" stroke="#7A3218" strokeWidth="2" />
    <ellipse cx="116" cy="95" rx="26" ry="7" fill="#D98A4E" stroke="#7A3218" strokeWidth="2" />
    {/* Boiling Pongal Foam */}
    <path d="M98 92 Q108 79 118 88 Q128 78 136 92 Q128 106 116 104 Q102 106 98 92 Z" fill="#FFFDF7" />
    {/* Turmeric Leaf Tied Around Pot */}
    <path d="M92 108 Q116 116 140 108" stroke="#D49B35" strokeWidth="3" />

    {/* Decorated Sacred Pongal Cow (Mattu Pongal Pasu) on Right-Center */}
    <ellipse cx="225" cy="136" rx="46" ry="8" fill="#0B261A" fillOpacity="0.2" />
    {/* Legs */}
    <path d="M196 112 V135 M210 114 V135 M238 114 V135 M252 110 V135" stroke="#FFFDF7" strokeWidth="6" strokeLinecap="round" />
    {/* Body & Hump */}
    <path d="M186 92 C186 78, 200 72, 224 72 C240 60, 254 66, 258 84 C264 96, 260 114, 242 116 L198 116 C188 114, 184 104, 186 92 Z" fill="#FFFDF7" stroke="#D49B35" strokeWidth="2" />
    {/* Traditional Kumkum & Turmeric Dots */}
    <circle cx="210" cy="92" r="2.2" fill="#D9381E" />
    <circle cx="224" cy="90" r="2.2" fill="#D49B35" />
    <circle cx="236" cy="94" r="2.2" fill="#D9381E" />
    {/* Flower Garland Around Neck */}
    <path d="M236 86 Q244 102 256 96" stroke="#EA7317" strokeWidth="4" strokeLinecap="round" />
    <circle cx="246" cy="97" r="3" fill="#F5C451" />
    {/* Cow Head & Face */}
    <ellipse cx="268" cy="82" rx="14" ry="11" fill="#FFFDF7" stroke="#D49B35" strokeWidth="2" />
    {/* Painted Red & Gold Pongal Horns */}
    <path d="M262 72 Q256 54 264 46" stroke="#D9381E" strokeWidth="4" strokeLinecap="round" />
    <path d="M274 72 Q284 54 280 46" stroke="#1E7B3A" strokeWidth="4" strokeLinecap="round" />
    <circle cx="264" cy="46" r="2.5" fill="#F5C451" />
    <circle cx="280" cy="46" r="2.5" fill="#F5C451" />
    {/* Gentle Eye & Tilak */}
    <circle cx="272" cy="80" r="1.6" fill="#0B261A" />
    <circle cx="268" cy="76" r="1.8" fill="#D9381E" />
  </svg>
);

const ChristmasTreeArtwork: React.FC = () => (
  <svg viewBox="0 0 340 150" className="w-full max-w-[320px] h-auto mx-auto overflow-visible" fill="none" aria-hidden="true">
    {/* Snowy Festive Ground Shadow */}
    <ellipse cx="170" cy="138" rx="138" ry="8" fill="#0B261A" fillOpacity="0.14" />

    {/* Decorated Christmas Tree on Left */}
    <g transform="translate(8, 6)">
      <path d="M90 18 L58 58 H74 L46 92 H66 L36 118 H144 L114 92 H134 L106 58 H122 Z" fill="#0F4F2B" stroke="#D49B35" strokeWidth="2" />
      <rect x="82" y="118" width="16" height="12" rx="2" fill="#7A1F28" />
      {/* Star & Ornaments */}
      <path d="M90 4 L94 12 L102 13 L96 19 L97 27 L90 23 L83 27 L84 19 L78 13 L86 12 Z" fill="#F5C451" />
      <circle cx="78" cy="74" r="4" fill="#E53935" />
      <circle cx="104" cy="80" r="4" fill="#F5C451" />
      <circle cx="86" cy="102" r="4.5" fill="#F5C451" />
      <circle cx="110" cy="106" r="4" fill="#E53935" />
      <circle cx="64" cy="106" r="4" fill="#FFFFFF" />
    </g>

    {/* Mini Dancing Santa Claus Carrying Gift Sack */}
    <g transform="translate(152, 22)">
      <g className="fest-santa-dance">
        {/* Red Gift Sack Behind Left Shoulder */}
        <ellipse cx="12" cy="74" rx="18" ry="22" fill="#B71C1C" stroke="#F5C451" strokeWidth="1.5" />
        <path d="M6 56 Q12 49 18 56" stroke="#F5C451" strokeWidth="2" strokeLinecap="round" />
        {/* Miniature Gift Peeking Out of Sack */}
        <rect x="4" y="47" width="11" height="10" rx="2" fill="#F5C451" />
        <path d="M9.5 47 V57" stroke="#E53935" strokeWidth="2" />

        {/* Santa Boots */}
        <ellipse cx="29" cy="112" rx="8" ry="4.5" fill="#1A1F1C" />
        <ellipse cx="47" cy="112" rx="8" ry="4.5" fill="#1A1F1C" />

        {/* Red Santa Coat Body */}
        <path d="M22 60 C22 52, 54 52, 54 60 L58 102 H18 Z" fill="#D9381E" />
        {/* White Fur Coat Hem & Center Trim */}
        <rect x="17" y="98" width="42" height="7" rx="3.5" fill="#FFFFFF" />
        <rect x="35" y="60" width="6" height="38" rx="2" fill="#FFFFFF" />
        {/* Black Belt & Gold Buckle */}
        <rect x="20" y="81" width="36" height="6" fill="#1A1F1C" />
        <rect x="33" y="80" width="10" height="8" rx="1.5" fill="none" stroke="#F5C451" strokeWidth="2.2" />

        {/* Santa Waving Right Arm Distributing Gifts */}
        <g className="fest-santa-arm">
          <path d="M51 64 L69 54" stroke="#D9381E" strokeWidth="9" strokeLinecap="round" />
          <circle cx="71" cy="53" r="5" fill="#FFFFFF" />
          {/* Held Small Gift Box */}
          <rect x="68" y="42" width="14" height="13" rx="2" fill="#0F4F2B" stroke="#F5C451" strokeWidth="1.2" />
          <path d="M75 42 V55 M68 48.5 H82" stroke="#F5C451" strokeWidth="2" />
        </g>

        {/* Santa Face & Rosy Cheeks */}
        <circle cx="38" cy="40" r="14" fill="#FAD7BE" />
        <circle cx="31" cy="43" r="2.5" fill="#F28B82" fillOpacity="0.65" />
        <circle cx="45" cy="43" r="2.5" fill="#F28B82" fillOpacity="0.65" />
        {/* Eyes & Smile */}
        <circle cx="33.5" cy="37.5" r="1.7" fill="#181A18" />
        <circle cx="42.5" cy="37.5" r="1.7" fill="#181A18" />
        {/* Fluffy White Beard & Mustache */}
        <path d="M24 42 C24 59, 52 59, 52 42 C47 46, 42 47, 38 45 C34 47, 29 46, 24 42 Z" fill="#FFFFFF" />
        <circle cx="38" cy="41.5" r="2.4" fill="#E57373" />

        {/* Red Santa Hat & Pom-Pom */}
        <path d="M23 32 C25 14, 48 10, 56 26 L52 32 Z" fill="#D9381E" />
        <rect x="22" y="29" width="32" height="6" rx="3" fill="#FFFFFF" />
        <circle cx="58" cy="27" r="4.5" fill="#FFFFFF" />
      </g>
    </g>

    {/* Distributed Gift Boxes Popping Out on Right */}
    <g transform="translate(242, 102)">
      <g className="fest-gift-pop" style={{ ['--gift-delay' as any]: '0ms' }}>
        <rect x="0" y="6" width="28" height="24" rx="3" fill="#E53935" stroke="#B71C1C" strokeWidth="1.2" />
        <path d="M14 6 V30 M0 18 H28" stroke="#F5C451" strokeWidth="3.5" />
        <path d="M14 6 C8 0, 5 5, 14 6 C23 5, 20 0, 14 6 Z" stroke="#F5C451" strokeWidth="2" fill="#F5C451" />
      </g>
    </g>

    <g transform="translate(274, 110)">
      <g className="fest-gift-pop" style={{ ['--gift-delay' as any]: '320ms' }}>
        <rect x="0" y="4" width="24" height="20" rx="3" fill="#0F4F2B" stroke="#0F3F1E" strokeWidth="1.2" />
        <path d="M12 4 V24 M0 14 H24" stroke="#F5C451" strokeWidth="3" />
        <path d="M12 4 C7 -1, 5 3, 12 4 C19 3, 17 -1, 12 4 Z" stroke="#F5C451" strokeWidth="1.8" fill="#F5C451" />
      </g>
    </g>

    <g transform="translate(256, 82)">
      <g className="fest-gift-pop" style={{ ['--gift-delay' as any]: '640ms' }}>
        <rect x="0" y="4" width="20" height="18" rx="3" fill="#F5C451" stroke="#D49B35" strokeWidth="1.2" />
        <path d="M10 4 V22 M0 13 H20" stroke="#E53935" strokeWidth="2.8" />
      </g>
    </g>
  </svg>
);

const DiwaliDiyasArtwork: React.FC = () => (
  <svg viewBox="0 0 260 110" className="w-56 h-auto mx-auto" fill="none" aria-hidden="true">
    {[65, 130, 195].map((cx, i) => (
      <g key={i}>
        <path d={`M${cx} 28 Q${cx + 8} 44 ${cx} 54 Q${cx - 8} 44 ${cx} 28 Z`} fill="#F5C451" />
        <path d={`M${cx} 36 Q${cx + 4} 46 ${cx} 53 Q${cx - 4} 46 ${cx} 36 Z`} fill="#FFFFFF" />
        <path d={`M${cx - 24} 62 Q${cx} 84 ${cx + 24} 62 Z`} fill="#7A1F28" stroke="#D49B35" strokeWidth="2" />
        <ellipse cx={cx} cy={62} rx={24} ry={5} fill="#D49B35" />
      </g>
    ))}
  </svg>
);

const FLOATING_PARTICLES: Array<{ left: string; dur: string; delay: string; color: string }> = [
  { left: '6%', dur: '6.8s', delay: '0s', color: '#E53935' },
  { left: '16%', dur: '7.6s', delay: '0.7s', color: '#F5C451' },
  { left: '28%', dur: '6.2s', delay: '1.2s', color: '#1E8E3E' },
  { left: '42%', dur: '8.1s', delay: '0.4s', color: '#EA7317' },
  { left: '58%', dur: '6.9s', delay: '1.5s', color: '#D49B35' },
  { left: '72%', dur: '7.4s', delay: '0.2s', color: '#E53935' },
  { left: '84%', dur: '6.5s', delay: '1.0s', color: '#1E8E3E' },
  { left: '92%', dur: '7.9s', delay: '0.8s', color: '#F5C451' },
];

export const FestivalCelebrationModal: React.FC = () => {
  const [istIsoDate, setIstIsoDate] = useState('');
  const [formattedDate, setFormattedDate] = useState('');
  const [activeFestival, setActiveFestival] = useState<FestivalWish | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const daily = getDailyThirukkural();
    setIstIsoDate(daily.istIsoDate);

    const params = new URLSearchParams(window.location.search);
    const previewKey = params.get('festivalPreview');
    const chosenFestival = previewKey
      ? getFestivalByMonthDayOrDate(previewKey)
      : daily.festival;

    if (previewKey === '01-01') {
      setFormattedDate('01 Jan 2027');
    } else {
      setFormattedDate(daily.formattedDate);
    }

    if (!chosenFestival) return;

    setActiveFestival(chosenFestival);
    if (previewKey) {
      setIsOpen(true);
      return;
    }

    try {
      const seen = sessionStorage.getItem(FESTIVAL_MODAL_SEEN_KEY);
      if (seen !== daily.istIsoDate) {
        const t = setTimeout(() => setIsOpen(true), 250);
        return () => clearTimeout(t);
      }
    } catch {
      setIsOpen(true);
    }
  }, []);

  const handleClose = () => {
    setIsOpen(false);
    try {
      sessionStorage.setItem(FESTIVAL_MODAL_SEEN_KEY, istIsoDate);
    } catch {}
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  if (!isOpen || !activeFestival) return null;

  const theme: FestivalTheme = activeFestival.theme;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 backdrop-blur-xs pt-[max(12px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))] px-3 sm:p-4 overflow-y-auto select-none"
      role="dialog"
      aria-modal="true"
      aria-label={activeFestival.titleEn}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      {/* Screen-wide Celebration Floating Balloons & Falling Poppers */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        {FLOATING_PARTICLES.map((p, idx) => (
          <React.Fragment key={idx}>
            {/* Rising Balloons / Lanterns */}
            <div
              style={{
                left: p.left,
                ['--dur' as any]: p.dur,
                ['--delay' as any]: p.delay,
              }}
              className="fest-float-balloon absolute -bottom-16"
            >
              <svg width="34" height="48" viewBox="0 0 34 48" fill="none">
                <ellipse
                  cx="17"
                  cy="17"
                  rx="13"
                  ry="16"
                  fill={
                    theme === 'national'
                      ? ['#FF9933', '#FFFFFF', '#138808'][idx % 3]
                      : theme === 'pongal'
                      ? ['#F5C451', '#1E8E3E', '#EA7317'][idx % 3]
                      : p.color
                  }
                  fillOpacity="0.92"
                />
                <path d="M17 33 Q14 40 18 47" stroke="#FBF7EE" strokeWidth="1.4" />
              </svg>
            </div>

            {/* Falling Confetti / Flower Petals */}
            <div
              style={{
                left: `${(idx * 12 + 7) % 94}%`,
                ['--dur' as any]: `${4.2 + (idx % 3) * 0.8}s`,
                ['--delay' as any]: `${(idx % 4) * 0.35}s`,
                backgroundColor:
                  theme === 'christmas'
                    ? ['#E53935', '#0F4F2B', '#F5C451', '#FFFFFF'][idx % 4]
                    : theme === 'pongal'
                    ? ['#F5C451', '#EA7317', '#1E8E3E', '#D49B35'][idx % 4]
                    : p.color,
              }}
              className="fest-fall-confetti absolute -top-6 w-3 h-3 rounded-sm shadow-xs"
            />

            {/* Drifting Festive Snowflakes & Star Sparkles */}
            <div
              style={{
                left: `${(idx * 13 + 3) % 96}%`,
                ['--dur' as any]: `${5.2 + (idx % 4) * 0.9}s`,
                ['--delay' as any]: `${(idx % 5) * 0.4}s`,
              }}
              className="fest-snow-drop absolute -top-6 text-[#FBF7EE] text-sm sm:text-base drop-shadow"
            >
              {theme === 'christmas' ? (idx % 2 === 0 ? '❄' : '✨') : '✨'}
            </div>
          </React.Fragment>
        ))}

        {/* Bottom-Left & Bottom-Right Screen-Wide Party Popper Cones & Confetti Bursts */}
        <div className="fixed bottom-4 left-4 text-3xl sm:text-4xl pointer-events-none select-none opacity-90 drop-shadow">
          🎉
        </div>
        <div className="fixed bottom-4 right-4 text-3xl sm:text-4xl pointer-events-none select-none opacity-90 drop-shadow scale-x-[-1]">
          🎉
        </div>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((b) => (
          <React.Fragment key={`burst-${b}`}>
            <span
              style={{
                left: `${16 + b * 10}px`,
                bottom: `${24 + (b % 4) * 14}px`,
                ['--dur' as any]: `${2.2 + (b % 3) * 0.45}s`,
                ['--delay' as any]: `${b * 0.16}s`,
                backgroundColor: ['#E53935', '#F5C451', '#1E8E3E', '#D49B35', '#EA7317', '#144D2E'][b % 6],
              }}
              className={`fest-popper-left absolute ${b % 2 === 0 ? 'w-3.5 h-3.5 rounded-full' : 'w-2 h-4 rounded-sm'} shadow-sm`}
            />
            <span
              style={{
                right: `${16 + b * 10}px`,
                bottom: `${24 + (b % 4) * 14}px`,
                ['--dur' as any]: `${2.2 + (b % 3) * 0.45}s`,
                ['--delay' as any]: `${b * 0.16}s`,
                backgroundColor: ['#F5C451', '#E53935', '#144D2E', '#EA7317', '#1E8E3E', '#D49B35'][b % 6],
              }}
              className={`fest-popper-right absolute ${b % 2 === 0 ? 'w-3.5 h-3.5 rounded-full' : 'w-2 h-4 rounded-sm'} shadow-sm`}
            />
          </React.Fragment>
        ))}
      </div>

      {/* Main Centered Festival Celebration Window (100% Light Colors, Overflow Visible for Flying STUVVY Letters) */}
      <div className="relative z-10 w-full max-w-2xl overflow-visible my-auto bento-bezel !p-1.5 shadow-2xl text-center">
        <div className="bento-core bg-gradient-to-b from-[#FAF8F2] to-[#EEF7F0] text-[#1A3B2A] overflow-visible relative">
        {/* Top Close X Mark */}
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close festival wishes"
          className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-white hover:bg-[#FEF0C7] border border-[#E6C26B] text-[#1A3B2A] shadow-sm flex items-center justify-center transition-colors cursor-pointer z-20"
        >
          <X className="w-4 h-4 stroke-[2.5]" />
        </button>

        {/* Traditional Visual Stage */}
        <div className="bg-[#FAF8F2] rounded-t-[1.5rem] px-5 pt-6 pb-4 border-b border-[#D49B35]/50">
          {theme === 'pongal' ? (
            <PongalCowAndPotArtwork />
          ) : theme === 'christmas' ? (
            <ChristmasTreeArtwork />
          ) : theme === 'diwali' ? (
            <DiwaliDiyasArtwork />
          ) : theme === 'newyear' ? (
            <NewYear2027Artwork />
          ) : (
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#FEF0C7] text-[#8C5B12] flex items-center justify-center shadow-sm border border-[#E6C26B]">
              <Sparkles className="w-8 h-8" />
            </div>
          )}
        </div>

        <div className="bg-si-kanjeevaram-border w-full" aria-hidden="true" />

        {/* Greeting Copy: STUVVY letters fly in from corners & wave into place, then show wishes + New Year Health Bowl Plan */}
        <div className="p-5 sm:p-7 space-y-3 overflow-visible">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF0C7] border border-[#E6C26B] text-[#6E470A] text-[10px] font-black uppercase tracking-wider">
            <Sparkles className="w-3 h-3" />
            <span>{activeFestival.badge} • {formattedDate}</span>
          </div>

          <AssemblingStuvvyWordmark />

          <div className="fest-wishes-reveal space-y-3">
            <div className="space-y-1">
              <div className="text-xl sm:text-2xl font-extrabold font-heading text-[#8C5B12] tracking-tight">
                {activeFestival.titleEn}
              </div>

              <h2 className="text-base sm:text-lg font-extrabold font-heading text-[#144D2E] leading-snug">
                {activeFestival.titleTa}
              </h2>
            </div>

            <p className="text-xs sm:text-sm text-[#3F5C4B] leading-relaxed font-medium max-w-lg mx-auto">
              {activeFestival.wishTa}
            </p>
            <p className="text-[11.5px] text-[#5A6D61] leading-relaxed max-w-lg mx-auto">
              {activeFestival.wishEn}
            </p>

            {/* NEW YEAR RESOLUTION HIGHLIGHT: START YOUR HEALTH BOWL PLAN */}
            {theme === 'newyear' && (
              <div className="mt-3 p-3.5 sm:p-4 rounded-2xl bg-white/95 border border-[#D49B35]/55 shadow-sm text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex -space-x-2.5 shrink-0">
                    <img
                      src="/bowls/sprouted-moong-kosambari.jpg"
                      alt="Stuvvy Health Protein Bowl"
                      className="w-12 h-12 rounded-full object-cover border-2 border-white ring-1 ring-[#82CAA0]"
                    />
                    <img
                      src="/bowls/paneer-bell-pepper.jpg"
                      alt="Paneer Protein Bowl"
                      className="w-12 h-12 rounded-full object-cover border-2 border-white ring-1 ring-[#D49B35]/60"
                    />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <span className="inline-flex items-center gap-1 text-[9.5px] font-black uppercase tracking-wider text-[#144D2E] bg-[#DCF2E3] px-2 py-0.5 rounded-full">
                      <CheckCircle2 className="w-2.5 h-2.5" />
                      <span>2027 Wellness Goal</span>
                    </span>
                    <div className="font-heading text-sm sm:text-base font-bold text-[#0B261A] leading-tight">
                      Start Your Health Bowl Plan
                    </div>
                    <div className="text-[11px] font-semibold text-[#525B55]">
                      Protein Bowl Plan • ₹3,499 / 30 Days • Swiggy Live Jan 01
                    </div>
                  </div>
                </div>

                <Link
                  href="/plans?plan=protein-bowl"
                  onClick={handleClose}
                  className="px-4 py-2.5 rounded-full bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors shadow-xs"
                >
                  <span>Start Health Bowl Plan</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#F7D774]" />
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={handleClose}
              className="mt-2 w-full min-h-[44px] px-5 py-2.5 rounded-full bg-[#F7D774] hover:bg-[#F2CA52] border border-[#DFB642] text-[#1A3B2A] text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
            >
              <span>Celebrate &amp; Continue to Stuvvy</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
};
