import { NextResponse, after } from 'next/server';
import {
  getSavedPauseStore,
  getCustomerPauseState,
  normalizeCustomerPauseState,
  recordMealPause,
  bulkRecordAdminMealPause,
  cancelMealPause,
  normalizeMobile,
} from '@/lib/pauseStorage';
import { dispatchCustomerNotification } from '@/lib/notificationStorage';
import {
  dispatchAdminNotification,
  buildMealPauseAdminNotificationPayload,
  notifyAssignedExecutiveForCustomerChange,
} from '@/lib/adminNotificationStorage';
import { fetchCustomersFromSource } from '@/lib/customerSheets';
import { getRegistrationStatusStore } from '@/lib/registrationStatusStorage';
import { DEMO_CUSTOMERS_DATABASE } from '@/data/customerAuth';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * GET: Retrieve meal-wise pause state & audit history
 * - ?mobile=XXXXXXXXXX -> returns normalized meal-wise pause state & history
 * - ?admin=true -> returns all customer meal-wise pause states, stats, and global audit events
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const mobile = searchParams.get('mobile');
    const isAdmin = searchParams.get('admin') === 'true';

    const store = await getSavedPauseStore();

    if (mobile) {
      const norm = normalizeMobile(mobile);
      const raw = store.customers[norm];
      const state = raw
        ? normalizeCustomerPauseState(raw)
        : await getCustomerPauseState(norm);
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

    // Normalize all customer pause states consistently for Admin / callers
    const normalizedCustomers: Record<string, ReturnType<typeof normalizeCustomerPauseState>> = {};
    for (const [k, rawState] of Object.entries(store.customers || {})) {
      normalizedCustomers[k] = normalizeCustomerPauseState(rawState);
    }

    if (isAdmin) {
      const customersList = Object.values(normalizedCustomers);
      const totalCustomersWithPauses = customersList.filter(
        (c) => (c.activePausedDates || []).length > 0
      ).length;
      const totalPausedDaysAcrossAll = customersList.reduce(
        (sum, c) => sum + (c.fullPausedDays ?? c.totalPausedDays ?? 0),
        0
      );
      const totalPausedMealsAcrossAll = customersList.reduce(
        (sum, c) => sum + (c.totalPausedMeals || 0),
        0
      );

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
        totalPausedMealsAcrossAll,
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
          customers: normalizedCustomers,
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
      customers: normalizedCustomers,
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
 * POST: Record Meal-wise Pause(s)
 * Accepts `dateMeals` (`[{ date, meals }]`), `mealsByDate`, or legacy `datesToPause`.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Atomic Admin Bulk Pause (Daily Dispatches checkbox selection or All Customers)
    if (body?.action === 'bulk_admin_pause') {
      const pauseDate = String(body?.pauseDate || '').trim();
      const rawScope = String(body?.mealScope || 'ALL').trim();
      const mealScope: 'ALL' | 'Breakfast' | 'Lunch' | 'Dinner' =
        rawScope === 'Breakfast' || rawScope === 'Lunch' || rawScope === 'Dinner'
          ? rawScope
          : 'ALL';
      const targets = Array.isArray(body?.targets) ? body.targets : [];

      const batchRes = await bulkRecordAdminMealPause({
        pauseDate,
        mealScope,
        targets,
        performerName: body?.performerName || 'Stuvvy Kitchen Admin',
        reason: body?.reason || 'Admin Bulk Pause',
        note: body?.note,
        allowCutoffOverride: true,
        allowLimitOverride: body?.allowLimitOverride !== false,
      });

      if (!batchRes.success && batchRes.statusCode === 400) {
        return NextResponse.json(
          { success: false, error: batchRes.error },
          { status: 400 }
        );
      }

      if (!batchRes.success && batchRes.statusCode === 422) {
        const firstErr = batchRes.results.find((r) => r.status === 'failed')?.message;
        return NextResponse.json(
          {
            ...batchRes,
            success: false,
            error: firstErr || 'Could not apply bulk pause for the chosen date.',
          },
          { status: 422 }
        );
      }

      const pausedItems = batchRes.results.filter((r) => r.status === 'paused');
      if (pausedItems.length > 0) {
        after(async () => {
          await Promise.allSettled([
            ...pausedItems.map((item) =>
              dispatchCustomerNotification({
                customerMobile: item.customerMobile,
                customerName: item.customerName,
                category: 'meal_pause',
                title: '⏸️ Meal Pause Confirmed',
                message: `${item.message}${item.revisedEndDate ? ` Valid till ${item.revisedEndDate}.` : ''}`,
                actionUrl: '/#calendar-schedule',
                createdBy: 'admin',
              })
            ),
            ...pausedItems.map((item) =>
              notifyAssignedExecutiveForCustomerChange({
                customerName: item.customerName,
                customerMobile: item.customerMobile,
                category: 'pause_change',
                title: `Bulk Meal Paused: ${item.customerName}`,
                message: `${item.customerName} (${item.pausedMeals.join(', ')}) paused for ${pauseDate} by Kitchen Admin.`,
                date: pauseDate,
              })
            ),
            dispatchAdminNotification({
              category: 'meal_pause',
              priority: 'normal',
              title: `⏸️ Bulk Pause Applied (${pausedItems.length} Customer${pausedItems.length > 1 ? 's' : ''})`,
              message: `Paused ${mealScope === 'ALL' ? 'All Scheduled Meals' : mealScope} on ${pauseDate} for ${pausedItems.length} customer(s)${batchRes.skippedCount > 0 ? ` (${batchRes.skippedCount} skipped)` : ''}. Reason: ${body?.reason || 'Admin Bulk Pause'}.`,
              createdBy: 'admin',
            }),
          ]);
        });
      }

      return NextResponse.json(
        {
          ...batchRes,
          message:
            pausedItems.length > 0
              ? `Paused ${mealScope === 'ALL' ? 'All Meals' : mealScope} on ${pauseDate} for ${pausedItems.length} customer${pausedItems.length > 1 ? 's' : ''}${batchRes.skippedCount > 0 ? ` (${batchRes.skippedCount} skipped)` : ''}.`
              : `No eligible customers paused (${batchRes.skippedCount} skipped, ${batchRes.failedCount} failed).`,
        },
        {
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
          },
        }
      );
    }

    const {
      customerMobile,
      customerName,
      planName,
      originalStartDate,
      originalEndDate,
      originalDurationDays,
      requestedMeals,
      datesToPause,
      dateMeals,
      mealsByDate,
      replaceForDates,
      performedBy = 'customer',
      performerName,
      reason,
      note,
    } = body;

    const hasMealPayload =
      (Array.isArray(dateMeals) && dateMeals.length > 0) ||
      (mealsByDate && typeof mealsByDate === 'object' && Object.keys(mealsByDate).length > 0) ||
      (Array.isArray(datesToPause) && datesToPause.length > 0);

    if (!customerMobile || !hasMealPayload) {
      return NextResponse.json(
        { success: false, error: 'Customer mobile and at least one date/meal selection are required' },
        { status: 400 }
      );
    }

    if (performedBy !== 'admin') {
      const cleanMob = normalizeMobile(customerMobile);
      const [custData, regStore] = await Promise.all([
        fetchCustomersFromSource().catch(() => ({ allSubmissions: [], customers: [] })),
        getRegistrationStatusStore().catch(() => ({ records: {} })),
      ]);
      const inSheet = [...(custData.allSubmissions || []), ...(custData.customers || [])].some(
        (c) => normalizeMobile(c.mobileNo) === cleanMob
      );
      const inReg = Object.values(regStore.records || {}).some(
        (r: any) => normalizeMobile(r?.customerMobile) === cleanMob
      );
      const inDemo = DEMO_CUSTOMERS_DATABASE.some(
        (d) => normalizeMobile(d.mobileNo) === cleanMob
      );
      if (!inSheet && !inReg && !inDemo) {
        return NextResponse.json(
          {
            success: false,
            error: `No active Stuvvy subscription found for +91 ${cleanMob}. Please verify your registered mobile number.`,
          },
          { status: 403 }
        );
      }
    }

    const result = await recordMealPause({
      customerMobile,
      customerName: customerName || 'Customer',
      planName: planName || 'Standard Plan',
      originalStartDate: originalStartDate || new Date().toISOString().split('T')[0],
      originalEndDate: originalEndDate || new Date().toISOString().split('T')[0],
      originalDurationDays: originalDurationDays || 7,
      requestedMeals,
      datesToPause,
      dateMeals,
      mealsByDate,
      replaceForDates: Boolean(replaceForDates),
      performedBy,
      performerName,
      reason,
      note,
      allowCutoffOverride: Boolean(body.allowCutoffOverride),
      allowLimitOverride: Boolean(performedBy === 'admin' && body.allowLimitOverride),
    });

    if (!result.success && result.statusCode === 422) {
      return NextResponse.json(
        {
          success: false,
          code: result.code,
          error: result.message,
          used: result.used,
          limit: result.limit,
          remaining: result.remaining,
          state: result.state,
        },
        {
          status: 422,
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
          },
        }
      );
    }

    if (result.success) {
      const resolvedCustName = customerName || result.state.customerName || 'Customer';
      const affectedDates = result.event?.pausedDates || [];
      const pausedMealsMap = result.event?.pausedMealsByDate || {};
      const actionKind = body.replaceForDates
        ? 'modified'
        : result.event?.actionType === 'subscription_extended'
        ? 'extended'
        : 'paused';

      after(async () => {
        await Promise.allSettled([
          dispatchCustomerNotification({
            customerMobile,
            customerName: resolvedCustName,
            category: 'meal_pause',
            title: '⏸️ Meal Pause Confirmed',
            message: `${result.message}${result.state.currentEndDate ? ` Valid till ${result.state.currentEndDate}.` : ''}`,
            actionUrl: '/#calendar-schedule',
            createdBy: performedBy === 'admin' ? 'admin' : 'system',
          }),
          dispatchAdminNotification(
            buildMealPauseAdminNotificationPayload({
              action: actionKind,
              customerName: resolvedCustName,
              customerMobile: normalizeMobile(customerMobile),
              affectedDates,
              pausedMealsByDate: pausedMealsMap,
              totalPausedDays: result.state.totalPausedDays || affectedDates.length,
              performedBy: performedBy === 'admin' ? 'admin' : 'customer',
            })
          ),
          notifyAssignedExecutiveForCustomerChange({
            customerName: resolvedCustName,
            customerMobile: normalizeMobile(customerMobile),
            category: 'pause_change',
            title: `Meal Paused: ${resolvedCustName}`,
            message: `${resolvedCustName} paused meals for ${affectedDates.join(', ')}. Removed from those dispatch sessions.`,
            date: affectedDates[0],
          }),
        ]);
      });
    }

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
          pausedDates: result.event?.pausedDates || [],
          pausedMealsByDate: result.event?.pausedMealsByDate || {},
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
 * DELETE: Resume specific meals or full dates
 * Accepts `dateMeals` (`[{ date, meals }]`), `mealsByDate`, or legacy `datesToResume`.
 */
export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const {
      customerMobile,
      datesToResume,
      dateMeals,
      mealsByDate,
      performedBy = 'customer',
      performerName,
      reason,
    } = body;

    const hasResumePayload =
      (Array.isArray(dateMeals) && dateMeals.length > 0) ||
      (mealsByDate && typeof mealsByDate === 'object' && Object.keys(mealsByDate).length > 0) ||
      (Array.isArray(datesToResume) && datesToResume.length > 0);

    if (!customerMobile || !hasResumePayload) {
      return NextResponse.json(
        { success: false, error: 'Customer mobile and at least one date/meal to resume are required' },
        { status: 400 }
      );
    }

    const result = await cancelMealPause({
      customerMobile,
      datesToResume,
      dateMeals,
      mealsByDate,
      performedBy,
      performerName,
      reason,
    });

    if (result.success) {
      const resolvedCustName = result.state.customerName || 'Customer';
      const resumedDates = result.event?.pausedDates || [];
      const resumedMealsMap = result.event?.pausedMealsByDate || {};

      after(async () => {
        await Promise.allSettled([
          dispatchCustomerNotification({
            customerMobile,
            customerName: resolvedCustName,
            category: 'meal_pause',
            title: '▶️ Meals Resumed',
            message: `${result.message}${result.state.currentEndDate ? ` Valid till ${result.state.currentEndDate}.` : ''}`,
            actionUrl: '/#calendar-schedule',
            createdBy: performedBy === 'admin' ? 'admin' : 'system',
          }),
          dispatchAdminNotification(
            buildMealPauseAdminNotificationPayload({
              action: 'resumed',
              customerName: resolvedCustName,
              customerMobile: normalizeMobile(customerMobile),
              affectedDates: resumedDates,
              pausedMealsByDate: resumedMealsMap,
              totalPausedDays: result.state.totalPausedDays || 0,
              performedBy: performedBy === 'admin' ? 'admin' : 'customer',
            })
          ),
          notifyAssignedExecutiveForCustomerChange({
            customerName: resolvedCustName,
            customerMobile: normalizeMobile(customerMobile),
            category: 'pause_change',
            title: `Meals Resumed: ${resolvedCustName}`,
            message: `${resolvedCustName} resumed meals for ${resumedDates.join(', ')}. Added back to active dispatch.`,
            date: resumedDates[0],
          }),
        ]);
      });
    }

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
          resumedDates: result.event?.pausedDates || [],
          resumedMealsByDate: result.event?.pausedMealsByDate || {},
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
