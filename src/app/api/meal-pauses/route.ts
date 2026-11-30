import { NextResponse } from 'next/server';
import {
  getSavedPauseStore,
  getCustomerPauseState,
  recordMealPause,
  cancelMealPause,
  normalizeMobile,
} from '@/lib/pauseStorage';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * GET: Retrieve pause state & audit history
 * - ?mobile=XXXXXXXXXX -> returns pause state & history for this customer
 * - ?admin=true -> returns all customer pause states, stats, and global audit events
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const mobile = searchParams.get('mobile');
    const isAdmin = searchParams.get('admin') === 'true';

    const store = await getSavedPauseStore();

    if (mobile) {
      const norm = normalizeMobile(mobile);
      const state = store.customers[norm] || (await getCustomerPauseState(norm));
      return NextResponse.json(
        {
          success: true,
          mobile: norm,
          state,
          pauseState: state,
          events: state.events || [],
          globalEvents: state.events || [],
        },
        {
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            Pragma: 'no-cache',
            Expires: '0',
          },
        }
      );
    }

    if (isAdmin) {
      // Calculate dashboard reporting stats
      const customersList = Object.values(store.customers || {});
      const totalCustomersWithPauses = customersList.filter((c) => c.totalPausedDays > 0).length;
      const totalPausedDaysAcrossAll = customersList.reduce((sum, c) => sum + c.totalPausedDays, 0);

      const todayStr = new Date().toISOString().split('T')[0];
      let upcomingPausedDatesCount = 0;
      for (const c of customersList) {
        upcomingPausedDatesCount += (c.activePausedDates || []).filter((d) => d >= todayStr).length;
      }

      const customerInitiatedCount = (store.events || []).filter((e) => e.actionType === 'customer_meal_pause').length;
      const adminInitiatedCount = (store.events || []).filter((e) => e.actionType === 'admin_meal_pause').length;

      const statsObj = {
        totalCustomersWithPauses,
        totalPausedDaysAcrossAll,
        upcomingPausedDatesCount,
        customerInitiatedCount,
        adminInitiatedCount,
        totalEventsCount: (store.events || []).length,
      };

      return NextResponse.json(
        {
          success: true,
          stats: statsObj,
          metrics: statsObj,
          customers: store.customers || {},
          events: store.events || [],
          globalEvents: store.events || [],
        },
        {
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            Pragma: 'no-cache',
            Expires: '0',
          },
        }
      );
    }

    return NextResponse.json({
      success: true,
      customers: store.customers || {},
      events: store.events || [],
      globalEvents: store.events || [],
    });
  } catch (error: any) {
    console.error('Error fetching meal pause records:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch meal pause records' },
      { status: 500 }
    );
  }
}

/**
 * POST: Record a new Meal Pause
 * Body: {
 *   customerMobile, customerName, planName, originalStartDate, originalEndDate,
 *   originalDurationDays, datesToPause: string[], performedBy: 'customer' | 'admin',
 *   performerName?, reason?, note?
 * }
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      customerMobile,
      customerName,
      planName,
      originalStartDate,
      originalEndDate,
      originalDurationDays,
      datesToPause,
      performedBy = 'customer',
      performerName,
      reason,
      note,
    } = body;

    if (!customerMobile || !Array.isArray(datesToPause) || datesToPause.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Customer mobile and at least one dateToPause are required' },
        { status: 400 }
      );
    }

    const result = await recordMealPause({
      customerMobile,
      customerName: customerName || 'Customer',
      planName: planName || 'Standard Plan',
      originalStartDate: originalStartDate || new Date().toISOString().split('T')[0],
      originalEndDate: originalEndDate || new Date().toISOString().split('T')[0],
      originalDurationDays: originalDurationDays || 7,
      datesToPause,
      performedBy,
      performerName,
      reason,
      note,
    });

    return NextResponse.json(
      {
        success: result.success,
        state: result.state,
        event: result.event,
        message: result.message,
        notification: {
          title: 'Meal Pause Confirmed',
          message: result.message,
          actionBy: performedBy,
          pausedDates: datesToPause,
          revisedEndDate: result.state.currentEndDate,
        },
      },
      {
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
        },
      }
    );
  } catch (error: any) {
    console.error('Error recording meal pause:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to record meal pause' },
      { status: 500 }
    );
  }
}

/**
 * DELETE: Cancel a Meal Pause / Resume Meals
 * Body: {
 *   customerMobile, datesToResume: string[], performedBy: 'customer' | 'admin',
 *   performerName?, reason?
 * }
 */
export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const {
      customerMobile,
      datesToResume,
      performedBy = 'customer',
      performerName,
      reason,
    } = body;

    if (!customerMobile || !Array.isArray(datesToResume) || datesToResume.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Customer mobile and at least one dateToResume are required' },
        { status: 400 }
      );
    }

    const result = await cancelMealPause({
      customerMobile,
      datesToResume,
      performedBy,
      performerName,
      reason,
    });

    return NextResponse.json(
      {
        success: result.success,
        state: result.state,
        event: result.event,
        message: result.message,
        notification: {
          title: 'Meals Resumed',
          message: result.message,
          actionBy: performedBy,
          resumedDates: datesToResume,
          revisedEndDate: result.state.currentEndDate,
        },
      },
      {
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
        },
      }
    );
  } catch (error: any) {
    console.error('Error cancelling meal pause:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to cancel meal pause' },
      { status: 500 }
    );
  }
}
