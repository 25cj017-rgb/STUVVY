import { NextResponse } from 'next/server';
import { fetchCustomersFromSource } from '@/lib/customerSheets';
import {
  STUVVY_3_PLUS_1_CONFIG,
  THREE_PLUS_ONE_MEAL_TIERS,
  calculate3Plus1Pricing,
} from '@/config/subscriptionConfig';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  return NextResponse.json({
    success: true,
    planId: STUVVY_3_PLUS_1_CONFIG.planId,
    planName: STUVVY_3_PLUS_1_CONFIG.name,
    packagePrice: STUVVY_3_PLUS_1_CONFIG.packagePrice,
    freeMonthsCount: 1,
    totalDurationDays: STUVVY_3_PLUS_1_CONFIG.totalDays,
  });
}

/**
 * Backend Authoritative Pricing Endpoint for Stuvvy 3+1 Meal Pass
 * Validates whether a mobile number has an eligible paid monthly subscription
 * and calculates the exact final payable amount.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const { mobileNumber, selectedMealsCount } = body;
    const mealCount = Number(selectedMealsCount) || 3;
    const calc = calculate3Plus1Pricing(null, mealCount);

    let isEligibleMonthly = false;
    let customerRecord: any = null;

    if (mobileNumber) {
      const cleanMobile = String(mobileNumber).replace(/\D/g, '').slice(-10);
      const { customers } = await fetchCustomersFromSource();
      
      const found = customers.find(c => {
        const cMob = (c.mobileNo || '').replace(/\D/g, '').slice(-10);
        return cMob === cleanMobile;
      });

      if (found) {
        customerRecord = found;
        const plan = (found.plan || '').toLowerCase();
        const hasMonthlyPlan = plan.includes('month');
        const paidAmount = parseInt((found.paymentAmount || '0').replace(/\D/g, ''), 10);
        const isPaid = found.paymentStatus?.toUpperCase() === 'PAID' || paidAmount >= 2400;

        // An eligible monthly subscriber has an active/ongoing monthly plan with verified payment
        if (hasMonthlyPlan && isPaid) {
          isEligibleMonthly = true;
        }
      }
    }

    return NextResponse.json({
      success: true,
      planId: STUVVY_3_PLUS_1_CONFIG.planId,
      planName: STUVVY_3_PLUS_1_CONFIG.name,
      isEligibleMonthlySubscriber: isEligibleMonthly,
      packagePrice: calc.packagePrice,
      alreadyPaidCredit: 0,
      upgradeDiscount: 0,
      finalPayableAmount: calc.finalPayable,
      tiers: THREE_PLUS_ONE_MEAL_TIERS,
      freeMonthsCount: 1,
      totalDurationDays: STUVVY_3_PLUS_1_CONFIG.totalDays, // 120 days
      freeMonthEntitlement: {
        status: 'UPCOMING',
        startsOnDay: 91,
        durationDays: 30,
        guaranteedFree: true
      },
      message: calc.message,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Pricing calculation failed' },
      { status: 500 }
    );
  }
}
