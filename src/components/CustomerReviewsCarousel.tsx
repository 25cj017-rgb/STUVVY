'use client';

import React, { useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Quote, Star, MapPin, CheckCircle2 } from 'lucide-react';
import type { CustomerTestimonialItem } from '@/app/api/testimonials/route';

interface CustomerReviewsCarouselProps {
  reviews?: CustomerTestimonialItem[];
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  variant?: 'editorial' | 'compact';
  className?: string;
}

export const CustomerReviewsCarousel: React.FC<CustomerReviewsCarouselProps> = ({
  reviews: initialReviews,
  eyebrow = 'மக்கள் நம்பிக்கை • Customer Trust',
  title = 'Words from Verified Stuvvy Subscribers',
  subtitle,
  variant = 'editorial',
  className = '',
}) => {
  const [fetchedReviews, setFetchedReviews] = useState<CustomerTestimonialItem[]>([]);
  const [loading, setLoading] = useState<boolean>(!Array.isArray(initialReviews));
  const [activeIndex, setActiveIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const items = Array.isArray(initialReviews) && initialReviews.length > 0 ? initialReviews : fetchedReviews;

  useEffect(() => {
    if (Array.isArray(initialReviews) && initialReviews.length > 0) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetch('/api/testimonials', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (data?.success && Array.isArray(data.testimonials)) {
          setFetchedReviews(data.testimonials);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialReviews]);

  useEffect(() => {
    if (items.length > 0 && activeIndex >= items.length) {
      setActiveIndex(0);
    }
  }, [items.length, activeIndex]);

  if (loading && items.length === 0) {
    return (
      <div className={`bg-white border border-[#E4D9C5] rounded-2xl p-6 text-center text-xs font-bold text-[#525B55] ${className}`}>
        Loading verified subscriber reviews...
      </div>
    );
  }

  if (items.length === 0) return null;

  const current = items[activeIndex] || items[0];
  const total = items.length;
  const safeRating = Math.max(1, Math.min(5, Number(current?.rating) || 5));

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + total) % total);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % total);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || total <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = touchStartX.current - endX;
    touchStartX.current = null;
    if (Math.abs(diff) > 40) {
      if (diff > 0) handleNext();
      else handlePrev();
    }
  };

  const isCompact = variant === 'compact';

  return (
    <div
      className={`text-left ${className}`}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') handlePrev();
        if (e.key === 'ArrowRight') handleNext();
      }}
    >
      <div className={`grid grid-cols-1 ${isCompact ? 'lg:grid-cols-12 gap-4 items-center' : 'lg:grid-cols-12 gap-5 lg:gap-8 items-center'}`}>
        {/* LEFT COLUMN: Compact Heading + Counter + Arrow Controls */}
        <div className="lg:col-span-5 space-y-3 min-w-0">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-black uppercase tracking-widest text-[#7A1F28]">
                {eyebrow}
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#FAF8F2] border border-[#E4D9C5] text-[10px] font-bold text-[#144D2E]">
                {total} Reviews
              </span>
            </div>
            <h2 className={isCompact ? 'text-lg sm:text-xl font-extrabold font-heading text-[#0B261A] leading-snug' : 'text-xl sm:text-2xl font-extrabold font-heading text-[#0B261A] leading-snug'}>
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[#525B55] leading-relaxed">
                {subtitle}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap pt-0.5">
            <button
              type="button"
              onClick={handlePrev}
              disabled={total <= 1}
              aria-label="Previous customer review"
              className="w-8 h-8 rounded-full bg-white hover:bg-[#DCF2E3] border border-[#D8CCB6] hover:border-[#82CAA0] text-[#144D2E] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 shadow-2xs"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-[11px] font-mono font-black text-[#6E470A] bg-[#FAF6EC] border border-[#D8C79D] px-2.5 py-1 rounded-full tabular-nums">
              {activeIndex + 1} / {total}
            </span>
            <button
              type="button"
              onClick={handleNext}
              disabled={total <= 1}
              aria-label="Next customer review"
              className="w-8 h-8 rounded-full bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 shadow-2xs"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {total > 1 && (
              <div className="flex items-center gap-1 ml-1">
                {items.map((item, idx) => (
                  <button
                    key={item.id || idx}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`View review ${idx + 1} by ${item.name}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer shrink-0 ${
                      idx === activeIndex
                        ? 'w-5 bg-[#144D2E]'
                        : 'w-1.5 bg-[#D8CCB6] hover:bg-[#82CAA0]'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Compact, Balanced Single Review Card */}
        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="lg:col-span-7 w-full max-w-2xl lg:ml-auto bg-white border border-[#D8CCB6] rounded-2xl p-4 sm:p-5 shadow-2xs relative overflow-hidden"
        >
          <div className="h-0.5 bg-gradient-to-r from-[#D49B35] via-[#E6BE68] to-[#82CAA0] absolute top-0 left-0 right-0" />

          <div className="space-y-2.5">
            {/* Top Metadata: Stars + Badges */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-0.5" aria-label={`${safeRating} out of 5 stars`}>
                {Array.from({ length: 5 }).map((_, idx) => (
                  <Star
                    key={idx}
                    className={`w-3.5 h-3.5 ${
                      idx < safeRating
                        ? 'text-[#D49B35] fill-[#D49B35]'
                        : 'text-zinc-200'
                    }`}
                  />
                ))}
                <span className="ml-1 text-[11px] font-black text-[#6E470A]">
                  {safeRating.toFixed(1)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {current.isFirstCustomer && (
                  <span className="text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full bg-[#FEF4D6] border border-[#E5C166] text-[#6E470A]">
                    Our First Subscriber
                  </span>
                )}
                {current.hasUpgraded && (
                  <span className="text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full bg-[#ECFDF5] border border-[#BBF7D0] text-[#144D2E]">
                    Upgraded Subscriber
                  </span>
                )}
                <span className="text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full bg-[#FBF7EE] border border-[#E4D9C5] text-[#144D2E] inline-flex items-center gap-1">
                  <CheckCircle2 className="w-2.5 h-2.5 text-[#227347]" />
                  <span>Verified</span>
                </span>
              </div>
            </div>

            {/* Quote Body */}
            <div className="flex items-start gap-2.5">
              <Quote className="w-4 h-4 text-[#D49B35] shrink-0 mt-0.5" />
              <blockquote className="text-xs sm:text-[13.5px] font-medium text-[#1A2B21] leading-relaxed">
                “{current.review}”
              </blockquote>
            </div>

            {/* Footer: Author + Locality + Journey */}
            <div className="pt-2.5 border-t border-[#F2E9D5] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <span className="text-xs font-black text-[#0B261A] tracking-wide">
                  {current.name}
                </span>
                {current.locality && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#525B55] bg-[#FAF8F2] border border-[#E4D9C5] px-2 py-0.5 rounded-full">
                    <MapPin className="w-2.5 h-2.5 text-[#8C3B2B] shrink-0" />
                    <span>{current.locality}</span>
                  </span>
                )}
              </div>

              {current.journeySteps && current.journeySteps.length > 0 && (
                <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold text-[#144D2E]">
                  {current.journeySteps.map((step, idx) => (
                    <React.Fragment key={`${step}-${idx}`}>
                      <span className="px-2 py-0.5 rounded bg-[#EAF6EE] border border-[#CBE2D3]">
                        {step}
                      </span>
                      {idx < current.journeySteps.length - 1 && (
                        <span className="text-[#8C5B12]">→</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
