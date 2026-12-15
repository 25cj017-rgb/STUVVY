'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Sparkles, ArrowRight, ShieldCheck, PauseCircle } from 'lucide-react';
import { SUBSCRIPTION_PLANS, PLAN_3_PLUS_1, PlanOption } from './PricingSection';
import { useAuth } from '@/context/AuthContext';

export const PlansPageClient: React.FC = () => {
  const { user, openLogin } = useAuth();
  const router = useRouter();

  const handleSubscribe = (plan: PlanOption) => {
    if (!user?.isVerified) {
      openLogin({ type: 'subscribe', planId: plan.id });
      return;
    }
    router.push(`/?checkoutPlan=${encodeURIComponent(plan.id)}#checkout`);
  };

  return (
    <div className="space-y-8 text-left">
      <section className="bg-white border border-[#E2DDD2] rounded-3xl p-6 sm:p-10 shadow-sm space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#ECFDF5] border border-[#BBF7D0] text-[#155E34] text-xs font-bold">
          <Sparkles className="w-4 h-4" />
          <span>Transparent Subscription Pricing</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#183B2B]">
          Meal Plans &amp; Subscriptions
        </h1>
        <p className="text-sm sm:text-base text-[#525B55] max-w-2xl">
          Every subscription measures validity in <strong>active service days</strong>, not calendar windows. Monthly plans include up to 5 pause days per cycle—every paused full day automatically extends your valid end date.
        </p>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        {[...SUBSCRIPTION_PLANS, PLAN_3_PLUS_1].map((plan) => (
          <div
            key={plan.id}
            className={`rounded-3xl p-6 border flex flex-col justify-between transition-all ${
              plan.id === 'monthly'
                ? 'bg-[#183B2B] text-white border-[#C69A45]/60 shadow-lg'
                : 'bg-white text-[#1A1F1C] border-[#E2DDD2] shadow-2xs'
            }`}
          >
            <div className="space-y-4">
              <div className="space-y-1.5">
                {plan.savingsBadge && (
                  <span
                    className={`inline-block text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                      plan.id === 'monthly'
                        ? 'bg-[#C69A45] text-[#183B2B]'
                        : 'bg-[#ECFDF5] text-[#155E34] border border-[#BBF7D0]'
                    }`}
                  >
                    {plan.savingsBadge}
                  </span>
                )}
                <h2 className="text-xl font-extrabold">{plan.name}</h2>
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold">
                    Rs. {plan.price.toLocaleString('en-IN')}
                  </span>
                  <span className={`text-xs ${plan.id === 'monthly' ? 'text-[#EFECE4]/80' : 'text-[#525B55]'}`}>
                    {plan.period}
                  </span>
                </div>
                <p className={`text-xs leading-relaxed ${plan.id === 'monthly' ? 'text-[#EFECE4]/90' : 'text-[#525B55]'}`}>
                  {plan.description}
                </p>
              </div>

              <ul className="space-y-2 text-xs font-medium">
                {plan.features.slice(0, 5).map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        plan.id === 'monthly' ? 'text-[#C69A45]' : 'text-[#155E34]'
                      }`}
                    />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={() => handleSubscribe(plan)}
              className={`mt-6 w-full min-h-[48px] rounded-xl font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                plan.id === 'monthly'
                  ? 'bg-[#C69A45] hover:bg-[#d8ab54] text-[#183B2B]'
                  : 'bg-[#183B2B] hover:bg-[#1F4E39] text-white'
              }`}
            >
              <span>Subscribe Now</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ))}
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="bg-white border border-[#E2DDD2] rounded-2xl p-5 flex items-start gap-3">
          <PauseCircle className="w-5 h-5 text-[#C62828] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-extrabold text-[#183B2B]">Pause Days Extend Your Plan</div>
            <p className="text-[#525B55] leading-relaxed">
              Monthly plan allows up to 5 pause days per 30-service-day cycle. Paused days extend your end date automatically (`end_date = start_date + 30 service days + paused days`).
            </p>
          </div>
        </div>
        <div className="bg-white border border-[#E2DDD2] rounded-2xl p-5 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#155E34] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-extrabold text-[#183B2B]">Optional Insulated Box Deposit</div>
            <p className="text-[#525B55] leading-relaxed">
              Insulated refillable tiffin box deposit (Rs. 699) is tracked separately from meal subscription fees and refunded upon return in acceptable condition.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
