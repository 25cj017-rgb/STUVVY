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
      className={`text-left space-y-4 ${className}`}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') handlePrev();
        if (e.key === 'ArrowRight') handleNext();
      }}
    >
      {/* Header Row with Counter & Arrow Controls */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-black uppercase tracking-widest text-[#7A1F28]">
              {eyebrow}
            </span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#FAF8F2] border border-[#E4D9C5] text-[10px] font-bold text-[#144D2E]">
              {total} Verified {total === 1 ? 'Review' : 'Reviews'}
            </span>
          </div>
          <h2 className={isCompact ? 'text-lg sm:text-xl font-extrabold font-heading text-[#0B261A]' : 'heading-section font-heading text-[#0B261A]'}>
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs sm:text-sm text-[#525B55] max-w-2xl leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>

        {/* Navigation Controls */}
        <div className="flex items-center gap-2 self-start sm:self-end shrink-0">
          <span className="text-xs font-mono font-black text-[#6E470A] bg-[#FAF6EC] border border-[#D8C79D] px-3 py-1.5 rounded-full tabular-nums">
            {activeIndex + 1} / {total}
          </span>
          <button
            type="button"
            onClick={handlePrev}
            disabled={total <= 1}
            aria-label="Previous customer review"
            className="w-10 h-10 rounded-full bg-white hover:bg-[#DCF2E3] border border-[#D8CCB6] hover:border-[#82CAA0] text-[#144D2E] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 shadow-2xs"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            disabled={total <= 1}
            aria-label="Next customer review"
            className="w-10 h-10 rounded-full bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 shadow-2xs"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Focused Single-Place Review Card */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className={`bg-white border border-[#D8CCB6] rounded-3xl shadow-sm relative overflow-hidden transition-all ${
          isCompact ? 'p-4 sm:p-6' : 'p-5 sm:p-8'
        }`}
      >
        <div className="h-1 bg-gradient-to-r from-[#D49B35] via-[#E6BE68] to-[#82CAA0] absolute top-0 left-0 right-0" />

        <div className="space-y-4">
          {/* Top Metadata: Stars + Badges */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-1" aria-label={`${current.rating || 5} out of 5 stars`}>
              {Array.from({ length: 5 }).map((_, idx) => (
                <Star
                  key={idx}
                  className={`w-4 h-4 ${
                    idx < (current.rating || 5)
                      ? 'text-[#D49B35] fill-[#D49B35]'
                      : 'text-zinc-200'
                  }`}
                />
              ))}
              <span className="ml-1.5 text-[11px] font-black text-[#6E470A]">
                {(current.rating || 5).toFixed(1)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {current.isFirstCustomer && (
                <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-[#FEF4D6] border border-[#E5C166] text-[#6E470A]">
                  Our First Subscriber
                </span>
              )}
              {current.hasUpgraded && (
                <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-[#ECFDF5] border border-[#BBF7D0] text-[#144D2E]">
                  Upgraded Subscriber
                </span>
              )}
              <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-[#FBF7EE] border border-[#E4D9C5] text-[#144D2E] inline-flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-[#227347]" />
                <span>Verified Customer</span>
              </span>
            </div>
          </div>

          {/* Quote Body */}
          <div className="flex items-start gap-3">
            <Quote className="w-6 h-6 text-[#D49B35] shrink-0 mt-0.5" />
            <blockquote
              className={`font-medium text-[#1A2B21] leading-relaxed ${
                isCompact ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'
              }`}
            >
              “{current.review}”
            </blockquote>
          </div>

          {/* Footer: Author + Locality + Journey */}
          <div className="pt-3 border-t border-[#F2E9D5] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="text-sm font-black text-[#0B261A] tracking-wide">
                {current.name}
              </span>
              {current.locality && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#525B55] bg-[#FAF8F2] border border-[#E4D9C5] px-2.5 py-0.5 rounded-full">
                  <MapPin className="w-3 h-3 text-[#8C3B2B] shrink-0" />
                  <span>{current.locality}</span>
                </span>
              )}
            </div>

            {current.journeySteps && current.journeySteps.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-[#144D2E]">
                {current.journeySteps.map((step, idx) => (
                  <React.Fragment key={`${step}-${idx}`}>
                    <span className="px-2 py-0.5 rounded-md bg-[#EAF6EE] border border-[#CBE2D3]">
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

      {/* Interactive Pagination Dots + Next/Prev Hint */}
      {total > 1 && (
        <div className="flex items-center justify-between gap-3 pt-0.5">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
            {items.map((item, idx) => (
              <button
                key={item.id || idx}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`View review ${idx + 1} by ${item.name}`}
                className={`h-2 rounded-full transition-all cursor-pointer shrink-0 ${
                  idx === activeIndex
                    ? 'w-6 bg-[#144D2E]'
                    : 'w-2 bg-[#D8CCB6] hover:bg-[#82CAA0]'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={handleNext}
            className="text-xs font-extrabold text-[#144D2E] hover:text-[#0B261A] inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>Next Review</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
