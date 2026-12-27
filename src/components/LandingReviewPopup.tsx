'use client';

import React, { useState, useEffect } from 'react';
import { X, CheckCircle2, Heart, ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { evaluateTestimonialReview } from '@/utils/reviewFilter';

export interface LandingReviewEntry {
  id: string;
  name: string;
  tag: string;
  reviewText: string;
  rating?: number;
}

// Fallback genuine 5-star purely positive customer feedback reviews
export const DEFAULT_LANDING_REVIEWS: LandingReviewEntry[] = [
  {
    id: 'review-sanjana-1',
    name: 'SANJANA',
    tag: 'Our First Customer',
    rating: 5,
    reviewText:
      "Hi, The food is really good. And importantly it's exactly like home food. Especially I liked ur packing please keep doing the same. I'm really happy with ur service. I believe and wish you keep doing the same work all the time. I'm honestly happy with the taste and work.",
  },
  {
    id: 'review-yamuna-1',
    name: 'YAMUNA J N',
    tag: 'Monthly Subscriber',
    rating: 5,
    reviewText:
      "Exceeded all my expectations. Stuvvy beats other delivery services on both price and service. Food exceeded all my expectation, quality wise, quantity wise, and taste wise. I can't even point out a single standout dish because I genuinely enjoyed every single one. Wishing great heights for Stuvvy!",
  },
  {
    id: 'review-shalini-1',
    name: 'SHALINI',
    tag: 'Monthly Subscriber',
    rating: 5,
    reviewText:
      "Good packaging, good quality, good taste. Maintain the same quality and taste, don't change.",
  },
  {
    id: 'review-chhaya-1',
    name: 'CHHAYA MARY',
    tag: 'Weekly Subscriber',
    rating: 5,
    reviewText:
      "One the best food service i had from stuvvy. Best part is delivering food on proper time. Packing is perfect. Food is tasty and healthy as exact home cooked meal.",
  },
  {
    id: 'review-pradeep-1',
    name: 'PRADEEP J',
    tag: 'Weekly Subscriber',
    rating: 5,
    reviewText:
      "The food is very delicious, fresh, and well prepared. The overall quality and taste of the food are excellent. Food is served with good care, and the variety of food provided is satisfying. Rice and side dishes, are flavourful and well balanced. The food is served at the right temperature, and the portions are also adequate. Appreciate the team for maintaining good hygiene, food quality, and timely service. I am highly satisfied with the food supply. Keep up the excellent work!",
  },
  {
    id: 'review-kishore-1',
    name: 'KISHORE K',
    tag: 'Verified Subscriber',
    rating: 5,
    reviewText:
      "The food was absolutely delicious and tasted just like homemade food! Everything was fresh, flavourful, and perfectly prepared. The packaging was really good and handled with great care. Truly felt like eating a home-cooked meal.",
  },
];

interface LandingReviewPopupProps {
  isOpen: boolean;
  onClose: () => void;
  reviews?: LandingReviewEntry[];
}

function useLandingReviews(initialReviews?: LandingReviewEntry[]) {
  const [reviews, setReviews] = useState<LandingReviewEntry[]>(
    initialReviews && initialReviews.length > 0 ? initialReviews : DEFAULT_LANDING_REVIEWS
  );
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/testimonials', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (data?.success && Array.isArray(data.testimonials)) {
          const validReviews: LandingReviewEntry[] = [];
          for (const item of data.testimonials) {
            if (item.review && item.review.trim().length > 0) {
              const evalRes = evaluateTestimonialReview({
                reviewText: item.review,
                rating: item.rating,
              });
              if (!evalRes.approved) continue;
              const isSanjana = item.name.toUpperCase().includes('SANJANA') || item.isFirstCustomer;
              const tag = isSanjana
                ? 'Our First Customer'
                : item.hasUpgraded
                ? 'Upgraded Subscriber'
                : 'Verified Subscriber';
              validReviews.push({
                id: item.id,
                name: item.name,
                tag,
                reviewText: evalRes.cleanedReviewText,
                rating: item.rating || 5,
              });
            }
          }
          if (validReviews.length > 0) {
            setReviews(validReviews);
          }
        }
      })
      .catch((err) => console.warn('Notice: Could not load live reviews for landing popup:', err));

    return () => {
      cancelled = true;
    };
  }, []);

  const totalReviews = reviews.length;
  const currentReview = reviews[currentIndex] || reviews[0];
  const handlePrev = () => setCurrentIndex((prev) => (prev - 1 + totalReviews) % totalReviews);
  const handleNext = () => setCurrentIndex((prev) => (prev + 1) % totalReviews);

  return { reviews, currentReview, currentIndex, totalReviews, handlePrev, handleNext };
}

export const LandingReviewPopup: React.FC<LandingReviewPopupProps> = ({
  isOpen,
  onClose,
  reviews: initialReviews,
}) => {
  const { currentReview, currentIndex, totalReviews, handlePrev, handleNext } =
    useLandingReviews(initialReviews);

  if (!isOpen || !currentReview) return null;

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="hidden md:block fixed top-5 right-5 z-40 w-[350px] max-w-[36vw] animate-in fade-in duration-200"
      role="dialog"
      aria-label="Customer Review"
    >
      <div className="bg-white/95 backdrop-blur-xl border border-zinc-200/90 rounded-[24px] shadow-2xl p-4 sm:p-5 space-y-3">
        {/* TOP ROW: NAME ON LEFT TOP, X MARK ON RIGHT TOP */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-full bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] font-black text-[11px] flex items-center justify-center shrink-0">
              {currentReview.name.slice(0, 1)}
            </div>
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
              <span className="text-xs sm:text-sm font-black tracking-wide text-zinc-950">
                {currentReview.name}
              </span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-orange-50 text-orange-800 border border-orange-200 px-2 py-0.5 rounded-full">
                <Heart className="w-2.5 h-2.5 fill-orange-500 text-orange-500" />
                <span>{currentReview.tag}</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {/* If there are multiple reviews, show subtle prev/next controls */}
            {totalReviews > 1 && (
              <div className="flex items-center gap-0.5 mr-1 bg-zinc-100 rounded-full p-0.5 border border-zinc-200">
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Previous review"
                  className="w-5 h-5 rounded-full hover:bg-zinc-200 flex items-center justify-center text-zinc-600 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-3 h-3" />
                </button>
                <span className="text-[9px] font-bold text-zinc-500 px-1">
                  {currentIndex + 1}/{totalReviews}
                </span>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Next review"
                  className="w-5 h-5 rounded-full hover:bg-zinc-200 flex items-center justify-center text-zinc-600 transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close review popup"
              className="w-7 h-7 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-700 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* REVIEW PARAGRAPH (CLEAN & READABLE) */}
        <div className="rounded-2xl bg-zinc-50 border border-zinc-200/80 p-3.5 sm:p-4 space-y-2 max-h-[52vh] overflow-y-auto">
          {currentReview.rating && (
            <div className="flex items-center gap-0.5">
              {Array.from({ length: currentReview.rating }).map((_, idx) => (
                <Star key={idx} className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
              ))}
            </div>
          )}
          <p className="text-xs sm:text-[13px] leading-relaxed font-medium text-zinc-800">
            &ldquo;{currentReview.reviewText}&rdquo;
          </p>
        </div>
      </div>
    </div>
  );
};

export const InlineLandingReviewCard: React.FC = () => {
  const { currentReview, currentIndex, totalReviews, handlePrev, handleNext } =
    useLandingReviews();

  if (!currentReview) return null;

  return (
    <div className="bg-white border border-[#EAE6DF] rounded-2xl p-4 shadow-2xs space-y-2.5 text-left">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-full bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] font-black text-[11px] flex items-center justify-center shrink-0">
            {currentReview.name.slice(0, 1)}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1 flex-wrap">
              <span className="text-xs font-black text-[#181A18] truncate">{currentReview.name}</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#9A4205]">
              <Heart className="w-2.5 h-2.5 fill-[#EA7317] text-[#EA7317]" />
              <span>{currentReview.tag}</span>
            </span>
          </div>
        </div>

        {totalReviews > 1 && (
          <div className="flex items-center gap-0.5 bg-[#FBF7EE] rounded-full p-0.5 border border-[#EAE6DF] shrink-0">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous review"
              className="w-6 h-6 rounded-full hover:bg-zinc-200 flex items-center justify-center text-zinc-600 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-[10px] font-bold text-zinc-600 px-1">
              {currentIndex + 1}/{totalReviews}
            </span>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next review"
              className="w-6 h-6 rounded-full hover:bg-zinc-200 flex items-center justify-center text-zinc-600 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      <p className="text-xs leading-relaxed font-medium text-[#4A4F4B] line-clamp-4">
        &ldquo;{currentReview.reviewText}&rdquo;
      </p>
    </div>
  );
};
