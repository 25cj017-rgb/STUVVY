import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import crypto from 'crypto';
import {
  EXEC_SESSION_COOKIE_NAME,
  getSavedExecStore,
  verifyExecSessionToken,
  DeliveryExecutiveAccount,
} from '@/lib/deliveryExecutiveStorage';
import {
  getSavedPayrollStore,
  savePayrollStore,
  ensureExecutivePayrollProfile,
  resolveEffectiveSalaryMonthRecord,
  getOrderedSalarySchedule,
  filterAttendanceRecordsForExecutive,
  filterLeaveRecordsForExecutive,
  PetrolClaimRecord,
} from '@/lib/executivePayrollStorage';
import { getSavedAttendanceStore, applyExecutiveLeave, editExecutiveLeave } from '@/lib/attendanceStorage';
import {
  getCurrentIstMonthKey,
  getTodayIstIsoDate,
  addDaysToIsoDate,
  formatIsoToDisplayDate,
  computePetrolClaimCycle,
  computeMonthlyLeaveBalance,
  validatePayoutDetailsInput,
  normalizePayoutMethod,
  isUpiAppMode,
  getAllMergedHolidays,
  getGovernmentHolidayForDate,
} from '@/utils/executivePayrollUtils';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

async function getAuthenticatedExecutive(): Promise<DeliveryExecutiveAccount | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(EXEC_SESSION_COOKIE_NAME)?.value;
  const payload = verifyExecSessionToken(token);
  if (!payload) return null;

  const store = await getSavedExecStore();
  const exec = store.executives.find((e) => e.id === payload.execId);
  if (!exec || !exec.active || exec.sessionVersion !== payload.sv) {
    return null;
  }
  return exec;
}

/**
 * GET /api/executive/payroll
 * Isolated endpoint returning only the authenticated executive's salary schedule,
 * personal details, UPI/bank details, petrol claims tracker, and 15-day petrol cycle status.
 */
export async function GET() {
  try {
    const exec = await getAuthenticatedExecutive();
    if (!exec) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized executive session' },
        { status: 401 }
      );
    }

    const todayIst = getTodayIstIsoDate();
    const currentMonthKey = getCurrentIstMonthKey();
    const [payrollStore, attendanceStore] = await Promise.all([
      getSavedPayrollStore(),
      getSavedAttendanceStore(),
    ]);
    const profile = ensureExecutivePayrollProfile(payrollStore, exec);
    const execAttendance = filterAttendanceRecordsForExecutive(attendanceStore.records, exec);
    const execLeaves = filterLeaveRecordsForExecutive(attendanceStore.leaveRequests, exec);

    const currentMonthSalary = resolveEffectiveSalaryMonthRecord(
      profile,
      currentMonthKey,
      execAttendance,
      attendanceStore.holidays,
      execLeaves
    );
    const salarySchedule = getOrderedSalarySchedule(
      profile,
      currentMonthKey,
      execAttendance,
      attendanceStore.holidays,
      execLeaves
    );

    const execClaims = payrollStore.petrolClaims
      .filter((c) => c.executiveId === exec.id || (exec.mobile && c.executiveMobile === exec.mobile))
      .sort((a, b) => (b.submittedAt || b.claimDate || '').localeCompare(a.submittedAt || a.claimDate || ''));

    const cycle = computePetrolClaimCycle({
      claims: execClaims,
      anchorDateIso: profile.personalDetails?.joiningDate || exec.createdAt?.slice(0, 10),
      todayIst,
      adminNextClaimDate: profile.nextPetrolClaimDate,
      adminNextClaimStatus: profile.nextPetrolClaimStatus,
    });

    const totalClaimed = execClaims
      .filter((c) => c.status !== 'rejected')
      .reduce((sum, c) => sum + Number(c.claimAmount || 0), 0);
    const totalApprovedAmount = execClaims
      .filter((c) => c.status === 'approved' || c.status === 'paid' || (c.status === 'verified' && c.approvedAmount !== undefined))
      .reduce((sum, c) => sum + Number(c.approvedAmount ?? c.claimAmount ?? 0), 0);
    const approvedPendingPayout = execClaims
      .filter((c) => c.status === 'approved' || (c.status === 'verified' && c.approvedAmount !== undefined))
      .reduce((sum, c) => sum + Number(c.approvedAmount ?? c.claimAmount ?? 0), 0);
    const totalPaidOut = execClaims
      .filter((c) => c.status === 'paid')
      .reduce((sum, c) => sum + Number(c.paidAmount ?? c.approvedAmount ?? c.claimAmount ?? 0), 0);
    const totalApprovedOrPaid = totalPaidOut + approvedPendingPayout;
    const pendingVerificationCount = execClaims.filter(
      (c) => c.status === 'submitted' || c.status === 'verified'
    ).length;

    return NextResponse.json(
      {
        success: true,
        todayIst,
        currentMonthKey,
        executive: {
          id: exec.id,
          name: exec.name,
          mobile: exec.mobile,
          areas: exec.areas,
        },
        baseSalary: Number(profile.baseSalary || 0),
        personalDetails: profile.personalDetails || {},
        bankUpiDetails: profile.bankUpiDetails || {},
        currentMonthSalary,
        salarySchedule,
        holidays: getAllMergedHolidays(attendanceStore.holidays),
        todayHoliday: getGovernmentHolidayForDate(todayIst, attendanceStore.holidays),
        leaveRequests: execLeaves,
        leaveBalance: computeMonthlyLeaveBalance({ monthKey: currentMonthKey, leaveRecords: execLeaves }),
        petrolClaims: execClaims,
        petrolCycle: cycle,
        petrolSummary: {
          totalClaimed,
          totalApprovedAmount,
          approvedPendingPayout,
          totalPaidOut,
          totalApprovedOrPaid,
          pendingVerificationCount,
          latestClaim: execClaims[0] || null,
        },
      },
      { headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to load payroll & petrol claim data' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/executive/payroll
 * Executive submits a petrol bill claim (with UPI or bank details) or updates payout account details.
 */
export async function POST(request: NextRequest) {
  try {
    const exec = await getAuthenticatedExecutive();
    if (!exec) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized executive session' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { action } = body;
    const nowIso = new Date().toISOString();
    const todayIst = getTodayIstIsoDate();

    const payrollStore = await getSavedPayrollStore();
    const profile = ensureExecutivePayrollProfile(payrollStore, exec);

    if (action === 'submit_petrol_claim') {
      const totalBillAmount = Number(body.totalBillAmount || 0);
      const claimAmount = Number(body.claimAmount || 0);
      const claimDate =
        body.claimDate && /^\d{4}-\d{2}-\d{2}$/.test(String(body.claimDate))
          ? String(body.claimDate)
          : todayIst;

      if (Number.isNaN(totalBillAmount) || totalBillAmount <= 0) {
        return NextResponse.json(
          { success: false, error: 'Please enter a valid Total Petrol Bill Amount greater than ₹0.' },
          { status: 400 }
        );
      }
      if (Number.isNaN(claimAmount) || claimAmount <= 0) {
        return NextResponse.json(
          { success: false, error: 'Please enter a valid Claim Amount greater than ₹0.' },
          { status: 400 }
        );
      }

      const payoutMode = normalizePayoutMethod(body.payoutMode);
      const upiId = String(body.upiId || '').trim();
      const accountHolderName = String(body.accountHolderName || '').trim();
      const accountNumber = String(body.accountNumber || '').trim().replace(/\s+/g, '');
      const ifscCode = String(body.ifscCode || '').trim().toUpperCase();
      const bankName = String(body.bankName || '').trim();

      const validation = validatePayoutDetailsInput({
        payoutMode,
        upiId,
        accountHolderName,
        accountNumber,
        ifscCode,
      });
      if (!validation.valid) {
        return NextResponse.json(
          { success: false, error: validation.error || 'Please fill valid GPay, PhonePe, UPI, or Bank Account details.' },
          { status: 400 }
        );
      }

      const periodEnd = body.periodEnd && /^\d{4}-\d{2}-\d{2}$/.test(String(body.periodEnd))
        ? String(body.periodEnd)
        : claimDate;
      const periodStart = body.periodStart && /^\d{4}-\d{2}-\d{2}$/.test(String(body.periodStart))
        ? String(body.periodStart)
        : addDaysToIsoDate(periodEnd, -14);

      const newClaim: PetrolClaimRecord = {
        id: `PTR-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        executiveId: exec.id,
        executiveName: exec.name,
        executiveMobile: exec.mobile,
        claimDate,
        periodStart,
        periodEnd,
        totalBillAmount: Math.round(totalBillAmount),
        claimAmount: Math.round(claimAmount),
        billNote: String(body.billNote || '').trim(),
        payoutMode,
        upiId: isUpiAppMode(payoutMode) ? upiId : upiId || profile.bankUpiDetails.upiId,
        accountHolderName:
          payoutMode === 'bank' ? accountHolderName : accountHolderName || profile.bankUpiDetails.accountHolderName,
        accountNumber:
          payoutMode === 'bank' ? accountNumber : accountNumber || profile.bankUpiDetails.accountNumber,
        ifscCode: payoutMode === 'bank' ? ifscCode : ifscCode || profile.bankUpiDetails.ifscCode,
        bankName: payoutMode === 'bank' ? bankName : bankName || profile.bankUpiDetails.bankName,
        status: 'submitted',
        submittedAt: nowIso,
        updatedAt: nowIso,
      };

      payrollStore.petrolClaims.unshift(newClaim);

      if (body.saveToProfile !== false) {
        profile.bankUpiDetails = {
          upiId: newClaim.upiId || profile.bankUpiDetails.upiId,
          accountHolderName: newClaim.accountHolderName || profile.bankUpiDetails.accountHolderName,
          accountNumber: newClaim.accountNumber || profile.bankUpiDetails.accountNumber,
          ifscCode: newClaim.ifscCode || profile.bankUpiDetails.ifscCode,
          bankName: newClaim.bankName || profile.bankUpiDetails.bankName,
          preferredPayoutMode: payoutMode,
          updatedAt: nowIso,
          updatedBy: 'executive',
        };
      }

      const nextCycleDateIso = addDaysToIsoDate(claimDate, 15);
      profile.nextPetrolClaimDate = nextCycleDateIso;
      profile.nextPetrolClaimStatus = `Claim ₹${newClaim.claimAmount} submitted for Admin verification. Next 15-day claim cycle: ${formatIsoToDisplayDate(nextCycleDateIso)}.`;
      profile.updatedAt = nowIso;

      await savePayrollStore(payrollStore);

      return NextResponse.json({
        success: true,
        claim: newClaim,
        message: `Petrol claim ₹${newClaim.claimAmount} submitted for Admin verification!`,
      });
    }

    if (action === 'apply_leave') {
      const res = await applyExecutiveLeave({
        executiveId: exec.id,
        executiveName: exec.name,
        executiveMobile: exec.mobile,
        date: String(body.date || ''),
        leaveType: body.leaveType || 'casual',
        reason: body.reason,
        receiptNote: body.receiptNote,
        receiptFileName: body.receiptFileName,
        receiptDataUrl: body.receiptDataUrl,
      });
      const execLeaves = filterLeaveRecordsForExecutive(res.store.leaveRequests, exec);
      return NextResponse.json({
        success: true,
        leaveRecord: res.record,
        leaveRequests: execLeaves,
        leaveBalance: computeMonthlyLeaveBalance({
          monthKey: res.record.date.slice(0, 7),
          leaveRecords: execLeaves,
        }),
        message: `Leave application submitted for ${res.record.date} (Admin approval pending).`,
      });
    }

    if (action === 'edit_leave') {
      const res = await editExecutiveLeave({
        leaveId: String(body.leaveId || ''),
        executiveId: exec.id,
        executiveName: exec.name,
        executiveMobile: exec.mobile,
        date: String(body.date || ''),
        leaveType: body.leaveType || 'casual',
        reason: body.reason,
        receiptNote: body.receiptNote,
        receiptFileName: body.receiptFileName,
        receiptDataUrl: body.receiptDataUrl,
      });
      const execLeaves = filterLeaveRecordsForExecutive(res.store.leaveRequests, exec);
      return NextResponse.json({
        success: true,
        leaveRecord: res.record,
        leaveRequests: execLeaves,
        leaveBalance: computeMonthlyLeaveBalance({
          monthKey: res.record.date.slice(0, 7),
          leaveRecords: execLeaves,
        }),
        message: `Leave request updated for ${res.record.date}.`,
      });
    }

    if (action === 'update_bank_upi') {
      const payoutMode = normalizePayoutMethod(body.payoutMode);
      const upiId = String(body.upiId || '').trim();
      const accountHolderName = String(body.accountHolderName || '').trim();
      const accountNumber = String(body.accountNumber || '').trim().replace(/\s+/g, '');
      const ifscCode = String(body.ifscCode || '').trim().toUpperCase();
      const bankName = String(body.bankName || '').trim();

      const validation = validatePayoutDetailsInput({
        payoutMode,
        upiId,
        accountHolderName,
        accountNumber,
        ifscCode,
      });
      if (!validation.valid) {
        return NextResponse.json({ success: false, error: validation.error }, { status: 400 });
      }

      profile.bankUpiDetails = {
        upiId: upiId || profile.bankUpiDetails.upiId,
        accountHolderName: accountHolderName || profile.bankUpiDetails.accountHolderName,
        accountNumber: accountNumber || profile.bankUpiDetails.accountNumber,
        ifscCode: ifscCode || profile.bankUpiDetails.ifscCode,
        bankName: bankName || profile.bankUpiDetails.bankName,
        preferredPayoutMode: payoutMode,
        updatedAt: nowIso,
        updatedBy: 'executive',
      };
      profile.updatedAt = nowIso;

      await savePayrollStore(payrollStore);
      return NextResponse.json({
        success: true,
        bankUpiDetails: profile.bankUpiDetails,
        message: 'Payout account & UPI details saved.',
      });
    }

    return NextResponse.json({ success: false, error: 'Unsupported action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Could not process executive payroll request' },
      { status: 500 }
    );
  }
}
