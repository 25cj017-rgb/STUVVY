'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Sparkles, ArrowRight, ShieldCheck, PauseCircle } from 'lucide-react';
import { SUBSCRIPTION_PLANS, PlanOption } from './PricingSection';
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
          Subscription Plans
        </h1>
        <p className="text-sm sm:text-base text-[#525B55] max-w-2xl">
          Every subscription measures validity in <strong>active service days</strong>, not calendar windows. Monthly plans include up to 5 pause days per cycle—every paused full day automatically extends your valid end date.
        </p>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {SUBSCRIPTION_PLANS.map((plan) => (
          <div
            key={plan.id}
            className={`rounded-3xl p-5 border flex flex-col justify-between transition-all ${
              plan.id === 'monthly'
                ? 'bg-[#183B2B] text-white border-[#C69A45]/60 shadow-lg'
                : plan.id === 'protein-bowl'
                ? 'bg-gradient-to-b from-[#FAF8F4] to-white text-[#1A1F1C] border-[#C69A45]/70 shadow-sm'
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
                        : plan.id === 'protein-bowl'
                        ? 'bg-[#183B2B] text-[#C69A45]'
                        : 'bg-[#ECFDF5] text-[#155E34] border border-[#BBF7D0]'
                    }`}
                  >
                    {plan.savingsBadge}
                  </span>
                )}
                <h2 className="text-xl font-extrabold">{plan.name}</h2>
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold tabular-nums">
                    ₹{plan.id === 'monthly' ? '1,399' : plan.id === '3plus1' ? '4,197' : plan.price.toLocaleString('en-IN')}
                  </span>
                  <span className={`text-xs ${plan.id === 'monthly' ? 'text-[#EFECE4]/80' : 'text-[#525B55]'}`}>
                    {plan.id === 'monthly' ? '/ mo onwards' : plan.id === '3plus1' ? '/ 4 mos onwards' : plan.period}
                  </span>
                </div>
                {plan.id === 'monthly' && (
                  <div className="text-[11px] font-bold text-[#FDE68A] bg-white/10 rounded-lg px-2.5 py-1.5 border border-white/15">
                    1 Meal: ₹1,399 • Any 2 Meals: ₹1,899 • All 3 Meals: ₹2,499
                  </div>
                )}
                {plan.id === '3plus1' && (
                  <div className="text-[11px] font-bold text-[#183B2B] bg-[#EFE8D8] rounded-lg px-2.5 py-1.5 border border-[#C69A45]/40">
                    1 Meal: ₹4,197 • Any 2 Meals: ₹5,697 • All 3 Meals: ₹7,999
                  </div>
                )}
                {plan.id === 'protein-bowl' && (
                  <div className="text-[11px] font-bold text-[#183B2B] bg-[#EFE8D8] rounded-lg px-2.5 py-1.5 border border-[#C69A45]/40">
                    1 Protein Meal/Day • Choose Breakfast OR Dinner
                  </div>
                )}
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

      {/* Structured Plan Comparison Matrix */}
      <section className="bg-white border border-[#E2DDD2] rounded-3xl p-5 sm:p-8 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold text-[#183B2B]">Plan Comparison</h2>
            <p className="text-xs text-[#525B55] mt-0.5">
              Compare service days, pause allowances, validity extension rules, and loyalty milestones side by side.
            </p>
          </div>
        </div>

        {/* Mobile Comparison Summary Cards (zero horizontal overflow or clipping on iPhone/Android) */}
        <div className="grid grid-cols-1 gap-3 md:hidden">
          {[
            {
              plan: SUBSCRIPTION_PLANS.find((p) => p.id === 'daily') || SUBSCRIPTION_PLANS[0],
              fee: 'Rs. 149 / day',
              days: '1 service day',
              pause: 'Not applicable',
              loyalty: 'Not eligible',
            },
            {
              plan: SUBSCRIPTION_PLANS.find((p) => p.id === 'weekly') || SUBSCRIPTION_PLANS[1],
              fee: 'Rs. 689 / week',
              days: '7 service days',
              pause: 'Up to 2 days (+extension)',
              loyalty: 'Not eligible',
            },
            {
              plan: SUBSCRIPTION_PLANS.find((p) => p.id === 'monthly') || SUBSCRIPTION_PLANS[2],
              fee: 'Rs. 1,399 (1M) • Rs. 1,899 (2M) • Rs. 2,499 (3M)',
              days: '30 service days',
              pause: 'Max 5 days / cycle (+extension)',
              loyalty: '+1 ★ / consecutive month',
            },
            {
              plan: SUBSCRIPTION_PLANS.find((p) => p.id === 'protein-bowl') || SUBSCRIPTION_PLANS[3],
              fee: 'Rs. 3,499 / month (Breakfast OR Dinner)',
              days: '30 service days (Mon–Sat)',
              pause: 'Max 5 days / cycle (+extension)',
              loyalty: '+1 ★ / consecutive month',
            },
            {
              plan: SUBSCRIPTION_PLANS.find((p) => p.id === '3plus1') || SUBSCRIPTION_PLANS[SUBSCRIPTION_PLANS.length - 1],
              fee: 'Rs. 4,197 (1M) • Rs. 5,697 (2M) • Rs. 7,999 (3M)',
              days: '120 service days',
              pause: '5 days / cycle (+extension)',
              loyalty: '4th month included',
            },
          ].map((row) => (
            <div
              key={row.plan.id}
              className={`rounded-2xl p-4 border space-y-2 text-xs ${
                row.plan.id === 'monthly'
                  ? 'bg-[#ECFDF5]/60 border-[#183B2B]/30'
                  : 'bg-[#FAF8F4] border-[#E2DDD2]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-sm text-[#183B2B]">{row.plan.name}</span>
                <button
                  type="button"
                  onClick={() => handleSubscribe(row.plan)}
                  className="px-3.5 py-1.5 rounded-xl bg-[#183B2B] text-white text-[11px] font-bold cursor-pointer shrink-0"
                >
                  Choose
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px] text-[#525B55] pt-1 border-t border-[#E2DDD2]/70">
                <div><strong className="text-[#183B2B] block">Fee</strong>{row.fee}</div>
                <div><strong className="text-[#183B2B] block">Service Days</strong>{row.days}</div>
                <div><strong className="text-[#183B2B] block">Pause Allowance</strong>{row.pause}</div>
                <div><strong className="text-[#183B2B] block">12-Star Loyalty</strong>{row.loyalty}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="hidden md:block overflow-x-auto rounded-2xl border border-[#E2DDD2]">
          <table className="w-full text-left border-collapse table-fixed min-w-[760px] text-xs">
            <thead className="bg-[#F7F5F0] border-b border-[#E2DDD2] text-[11px] font-extrabold uppercase tracking-wider text-[#525B55]">
              <tr>
                <th className="py-3.5 px-4 w-[20%]">Feature</th>
                <th className="py-3.5 px-3 w-[16%]">Daily Trial</th>
                <th className="py-3.5 px-3 w-[16%]">Weekly Plan</th>
                <th className="py-3.5 px-3 w-[16%] text-[#183B2B] bg-[#ECFDF5]/60">Monthly Plan</th>
                <th className="py-3.5 px-3 w-[16%] text-[#873F2B] bg-[#FFFBEB]/60">Protein Bowl</th>
                <th className="py-3.5 px-3 w-[16%]">3+1 Meal Pass</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE4] text-[#1A1F1C]">
              <tr>
                <td className="py-3 px-4 font-bold text-[#183B2B]">Subscription Fee</td>
                <td className="py-3 px-3 font-extrabold">Rs. 149 / day</td>
                <td className="py-3 px-3 font-extrabold">Rs. 689 / week</td>
                <td className="py-3 px-3 font-extrabold bg-[#ECFDF5]/40 text-[#155E34]">
                  Rs. 1,399 (1 Meal) • Rs. 1,899 (2 Meals) • Rs. 2,499 (3 Meals)
                </td>
                <td className="py-3 px-3 font-extrabold bg-[#FFFBEB]/40 text-[#873F2B]">
                  Rs. 3,499 / mo (1 Meal: Breakfast OR Dinner)
                </td>
                <td className="py-3 px-3 font-extrabold">
                  Rs. 4,197 (1 Meal) • Rs. 5,697 (2 Meals) • Rs. 7,999 (3 Meals)
                </td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-bold text-[#183B2B]">Active Service Days</td>
                <td className="py-3 px-3">1 day</td>
                <td className="py-3 px-3">7 service days</td>
                <td className="py-3 px-3 bg-[#ECFDF5]/40 font-semibold">30 service days</td>
                <td className="py-3 px-3 bg-[#FFFBEB]/40 font-semibold">30 service days (Mon–Sat)</td>
                <td className="py-3 px-3">120 service days</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-bold text-[#183B2B]">Max Pause Days</td>
                <td className="py-3 px-3 text-[#525B55]">—</td>
                <td className="py-3 px-3">Up to 2 days</td>
                <td className="py-3 px-3 bg-[#ECFDF5]/40 font-semibold">Max 5 days / cycle</td>
                <td className="py-3 px-3 bg-[#FFFBEB]/40 font-semibold">Max 5 days / cycle</td>
                <td className="py-3 px-3">5 days / cycle</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-bold text-[#183B2B]">Auto Validity Extension</td>
                <td className="py-3 px-3 text-[#525B55]">Single day</td>
                <td className="py-3 px-3 text-[#155E34] font-semibold">Yes (+paused days)</td>
                <td className="py-3 px-3 bg-[#ECFDF5]/40 text-[#155E34] font-bold">Yes (+paused days)</td>
                <td className="py-3 px-3 bg-[#FFFBEB]/40 text-[#155E34] font-bold">Yes (+paused days)</td>
                <td className="py-3 px-3 text-[#155E34] font-semibold">Yes (+paused days)</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-bold text-[#183B2B]">12-Star Loyalty Stars</td>
                <td className="py-3 px-3 text-[#525B55]">Not Eligible</td>
                <td className="py-3 px-3 text-[#525B55]">Not Eligible</td>
                <td className="py-3 px-3 bg-[#ECFDF5]/40 text-[#155E34] font-extrabold">+1 ★ / Consec. Month</td>
                <td className="py-3 px-3 bg-[#FFFBEB]/40 text-[#155E34] font-extrabold">+1 ★ / Consec. Month</td>
                <td className="py-3 px-3 text-[#155E34] font-bold">4th Month Included</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-bold text-[#183B2B]">Select Plan</td>
                {SUBSCRIPTION_PLANS.map((p) => (
                  <td key={p.id} className={`py-3 px-3 ${p.id === 'monthly' ? 'bg-[#ECFDF5]/40' : p.id === 'protein-bowl' ? 'bg-[#FFFBEB]/40' : ''}`}>
                    <button
                      type="button"
                      onClick={() => handleSubscribe(p)}
                      className="w-full py-2 px-2.5 rounded-xl bg-[#183B2B] hover:bg-[#1F4E39] text-white font-bold text-[11px] cursor-pointer transition-colors"
                    >
                      Choose
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="bg-white border border-[#E2DDD2] rounded-2xl p-5 flex items-start gap-3">
          <PauseCircle className="w-5 h-5 text-[#C62828] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-extrabold text-[#183B2B]">Pause Days Extend Your Plan</div>
            <p className="text-[#525B55] leading-relaxed">
              Monthly plan allows up to 5 pause days per 30-service-day cycle. Paused days extend your end date automatically (<code>end_date = start_date + 30 service days + paused days</code>).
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
