import { NextResponse, after } from 'next/server';
import {
  getSavedAttendanceStore,
  saveAttendanceStore,
  recordExecutiveAttendance,
  reviewExecutiveRegularisation,
  addCustomHoliday,
  removeCustomHoliday,
  applyExecutiveLeave,
  reviewExecutiveLeave,
  getTodayIstDate,
  AttendanceShift,
} from '@/lib/attendanceStorage';
import { getAllMergedHolidays, getGovernmentHolidayForDate } from '@/utils/executivePayrollUtils';
import { dispatchExecutiveNotification } from '@/lib/adminNotificationStorage';
import { getSavedExecStore } from '@/lib/deliveryExecutiveStorage';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * GET /api/admin/attendance
 * Query params:
 * - ?date=YYYY-MM-DD (optional filter for daily summary)
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const filterDate = searchParams.get('date') || getTodayIstDate();

    const store = await getSavedAttendanceStore();
    const mergedHolidays = getAllMergedHolidays(store.holidays);
    const todayHoliday = getGovernmentHolidayForDate(filterDate, store.holidays);

    const dailyRecords = store.records.filter((r) => r.date === filterDate);
    const presentCount = dailyRecords.filter((r) => r.status === 'present').length;
    const halfDayCount = dailyRecords.filter((r) => r.status === 'half_day').length;
    const absentCount = dailyRecords.filter((r) => r.status === 'absent').length;
    const checkedOutCount = dailyRecords.filter((r) => !!r.checkOutTime).length;
    const pendingRegularisationsCount = store.records.filter(
      (r) => r.isRegularised && r.regularisationStatus === 'pending'
    ).length;

    return NextResponse.json(
      {
        success: true,
        date: filterDate,
        executives: store.executives,
        records: store.records,
        dailyRecords,
        events: store.events,
        holidays: mergedHolidays,
        customHolidays: store.holidays || [],
        todayHoliday,
        leaveRequests: store.leaveRequests || [],
        stats: {
          totalExecutives: store.executives.length,
          presentCount,
          halfDayCount,
          absentCount,
          checkedOutCount,
          pendingRegularisationsCount,
          totalRecords: store.records.length,
        },
      },
      {
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          Pragma: 'no-cache',
          Expires: '0',
        },
      }
    );
  } catch (error: any) {
    console.error('Error fetching executive attendance:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch attendance logs' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/attendance
 * Mark check-in, check-out, half_day, or absent for a delivery executive.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      executiveName,
      executiveMobile,
      date,
      action = 'check_in',
      shift = 'Full Day',
      route,
      note,
      loggedBy = 'executive',
      recordId,
      reviewNote,
    } = body;

    if (action === 'add_holiday') {
      const store = await addCustomHoliday({
        date: String(body.date || ''),
        name: String(body.name || ''),
        kind: body.kind || 'company',
      });
      return NextResponse.json({
        success: true,
        holidays: getAllMergedHolidays(store.holidays),
        customHolidays: store.holidays || [],
        todayHoliday: getGovernmentHolidayForDate(getTodayIstDate(), store.holidays),
        message: `Added Paid Holiday: ${body.name} (${body.date})`,
      });
    }

    if (action === 'remove_holiday') {
      const store = await removeCustomHoliday(String(body.date || ''));
      return NextResponse.json({
        success: true,
        holidays: getAllMergedHolidays(store.holidays),
        customHolidays: store.holidays || [],
        todayHoliday: getGovernmentHolidayForDate(getTodayIstDate(), store.holidays),
        message: `Removed custom holiday on ${body.date}`,
      });
    }

    if (action === 'apply_leave') {
      const res = await applyExecutiveLeave({
        executiveId: body.executiveId,
        executiveName: String(body.executiveName || ''),
        executiveMobile: body.executiveMobile,
        date: String(body.date || ''),
        leaveType: body.leaveType || 'casual',
        reason: body.reason,
        receiptNote: body.receiptNote,
        receiptFileName: body.receiptFileName,
        receiptDataUrl: body.receiptDataUrl,
      });
      return NextResponse.json({
        success: true,
        leaveRecord: res.record,
        leaveRequests: res.store.leaveRequests || [],
        message: `Leave request submitted for ${res.record.date}.`,
      });
    }

    if (action === 'approve_leave' || action === 'reject_leave') {
      const decision: 'approved' | 'rejected' =
        action === 'approve_leave' ? 'approved' : 'rejected';
      const res = await reviewExecutiveLeave({
        leaveId: String(body.leaveId || ''),
        decision,
        reviewerName: 'Stuvvy Kitchen Admin',
      });
      return NextResponse.json({
        success: true,
        leaveRecord: res.record,
        leaveRequests: res.store.leaveRequests || [],
        message: `Leave ${decision} for ${res.record.executiveName} (${res.record.date}).`,
      });
    }

    if (action === 'approve_regularisation' || action === 'reject_regularisation') {
      if (!recordId || typeof recordId !== 'string') {
        return NextResponse.json(
          { success: false, error: 'Attendance recordId is required' },
          { status: 400 }
        );
      }
      const decision: 'approved' | 'rejected' =
        action === 'approve_regularisation' ? 'approved' : 'rejected';

      const result = await reviewExecutiveRegularisation({
        recordId,
        decision,
        reviewerName: 'Stuvvy Kitchen Admin',
        reviewNote,
      });

      const execStore = await getSavedExecStore().catch(() => ({ executives: [] }));
      const matchedExec = execStore.executives.find(
        (e: any) =>
          (e.mobile && result.record.executiveMobile && e.mobile === result.record.executiveMobile) ||
          (e.name || '').trim().toUpperCase() === result.record.executiveName.trim().toUpperCase()
      );
      if (matchedExec?.id) {
        after(async () => {
          await dispatchExecutiveNotification({
            executiveId: matchedExec.id,
            category: 'attendance_review',
            priority: 'normal',
            date: result.record.date,
            title:
              decision === 'approved'
                ? `Attendance Regularisation Approved (${result.record.date})`
                : `Attendance Regularisation Rejected (${result.record.date})`,
            message:
              decision === 'approved'
                ? `Your regularised attendance on ${result.record.date} (${result.record.status === 'half_day' ? 'Half Day' : 'Present'}) has been approved by Admin and included in salary calculation.`
                : `Your regularisation request for ${result.record.date} was not approved.${reviewNote ? ` Note: ${reviewNote}` : ''}`,
          }).catch(() => {});
        });
      }

      return NextResponse.json(
        {
          success: true,
          record: result.record,
          event: result.event,
          executives: result.store.executives,
          records: result.store.records,
          events: result.store.events,
          message: result.message,
        },
        {
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
          },
        }
      );
    }

    if (!executiveName || typeof executiveName !== 'string' || !executiveName.trim()) {
      return NextResponse.json(
        { success: false, error: 'Delivery executive name is required' },
        { status: 400 }
      );
    }

    const result = await recordExecutiveAttendance({
      executiveName,
      executiveMobile,
      date,
      action,
      shift: shift as AttendanceShift,
      route,
      note,
      loggedBy,
    });

    return NextResponse.json(
      {
        success: true,
        record: result.record,
        event: result.event,
        executives: result.store.executives,
        records: result.store.records,
        events: result.store.events,
        message: result.message,
      },
      {
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
        },
      }
    );
  } catch (error: any) {
    console.error('Error recording attendance:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to save attendance' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/admin/attendance
 * Admin action to delete a single attendance log record or remove an executive from roster.
 */
export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const { recordId, executiveId } = body;

    const store = await getSavedAttendanceStore();

    if (recordId) {
      store.records = store.records.filter((r) => r.id !== recordId);
      store.events = store.events.filter((e) => e.logId !== recordId);
    } else if (executiveId) {
      store.executives = store.executives.filter((e) => e.id !== executiveId);
    } else {
      return NextResponse.json(
        { success: false, error: 'recordId or executiveId is required' },
        { status: 400 }
      );
    }

    await saveAttendanceStore(store);

    return NextResponse.json({
      success: true,
      executives: store.executives,
      records: store.records,
      events: store.events,
      message: recordId ? 'Attendance record deleted' : 'Delivery executive removed from roster',
    });
  } catch (error: any) {
    console.error('Error deleting attendance record:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to delete attendance entry' },
      { status: 500 }
    );
  }
}
