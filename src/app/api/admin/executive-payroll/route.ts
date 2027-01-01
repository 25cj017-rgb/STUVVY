import { NextRequest, NextResponse, after } from 'next/server';
import crypto from 'crypto';
import { getSavedExecStore } from '@/lib/deliveryExecutiveStorage';
import { dispatchExecutiveNotification } from '@/lib/adminNotificationStorage';
import {
  getSavedPayrollStore,
  savePayrollStore,
  ensureExecutivePayrollProfile,
  resolveEffectiveSalaryMonthRecord,
  getOrderedSalarySchedule,
  filterAttendanceRecordsForExecutive,
  filterLeaveRecordsForExecutive,
  ExecutivePersonalDetails,
  ExecutiveBankUpiDetails,
  PetrolClaimRecord,
} from '@/lib/executivePayrollStorage';
import { getSavedAttendanceStore } from '@/lib/attendanceStorage';
import {
  getCurrentIstMonthKey,
  getMonthSalaryDayIso,
  formatIsoToDisplayDate,
  formatMonthKeyLabel,
  getTodayIstIsoDate,
  addDaysToIsoDate,
  computePetrolClaimCycle,
  normalizePayoutMethod,
  isUpiAppMode,
  PetrolClaimStatus,
  SalaryMonthStatus,
} from '@/utils/executivePayrollUtils';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function isAdminAuthorized(request: NextRequest): boolean {
  const pin = request.headers.get('x-admin-pin') || '';
  return pin.trim() === '8825';
}

/**
 * GET /api/admin/executive-payroll?monthKey=YYYY-MM
 * Returns every executive's salary, personal details, UPI/bank details,
 * month-end salary status (Processed / Not Processed), and all petrol claims.
 */
export async function GET(request: NextRequest) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized Admin Access' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const selectedMonthKey = searchParams.get('monthKey') || getCurrentIstMonthKey();
    const todayIst = getTodayIstIsoDate();

    const [execStore, payrollStore, attendanceStore] = await Promise.all([
      getSavedExecStore(),
      getSavedPayrollStore(),
      getSavedAttendanceStore(),
    ]);

    const allClaimsSorted = [...payrollStore.petrolClaims].sort((a, b) =>
      (b.submittedAt || b.claimDate || '').localeCompare(a.submittedAt || a.claimDate || '')
    );

    const executiveProfiles = execStore.executives.map((exec) => {
      const profile = ensureExecutivePayrollProfile(payrollStore, exec);
      const execAttendance = filterAttendanceRecordsForExecutive(attendanceStore.records, exec);
      const execLeaves = filterLeaveRecordsForExecutive(attendanceStore.leaveRequests, exec);
      const selectedMonthSalary = resolveEffectiveSalaryMonthRecord(
        profile,
        selectedMonthKey,
        execAttendance,
        attendanceStore.holidays,
        execLeaves
      );
      const salarySchedule = getOrderedSalarySchedule(
        profile,
        selectedMonthKey,
        execAttendance,
        attendanceStore.holidays,
        execLeaves
      );
      const execClaims = allClaimsSorted.filter(
        (c) => c.executiveId === exec.id || (exec.mobile && c.executiveMobile === exec.mobile)
      );

      const cycle = computePetrolClaimCycle({
        claims: execClaims,
        anchorDateIso: profile.personalDetails?.joiningDate || exec.createdAt?.slice(0, 10),
        todayIst,
        adminNextClaimDate: profile.nextPetrolClaimDate,
        adminNextClaimStatus: profile.nextPetrolClaimStatus,
      });

      const pendingClaimsCount = execClaims.filter(
        (c) => c.status === 'submitted' || c.status === 'verified'
      ).length;
      const totalClaimedAmount = execClaims
        .filter((c) => c.status !== 'rejected')
        .reduce((sum, c) => sum + Number(c.claimAmount || 0), 0);
      const pendingPayoutPetrolAmount = execClaims
        .filter((c) => c.status === 'approved' || (c.status === 'verified' && c.approvedAmount !== undefined))
        .reduce((sum, c) => sum + Number(c.approvedAmount ?? c.claimAmount ?? 0), 0);
      const totalApprovedPetrolAmount = execClaims
        .filter((c) => c.status === 'approved' || c.status === 'paid' || (c.status === 'verified' && c.approvedAmount !== undefined))
        .reduce((sum, c) => sum + Number(c.approvedAmount ?? c.claimAmount ?? 0), 0);
      const totalPaidPetrolAmount = execClaims
        .filter((c) => c.status === 'paid')
        .reduce((sum, c) => sum + Number(c.paidAmount ?? c.approvedAmount ?? c.claimAmount ?? 0), 0);

      return {
        executiveId: exec.id,
        executiveName: exec.name,
        executiveMobile: exec.mobile,
        active: exec.active,
        areas: exec.areas,
        baseSalary: Number(profile.baseSalary || 0),
        personalDetails: profile.personalDetails || {},
        bankUpiDetails: profile.bankUpiDetails || {},
        selectedMonthSalary,
        salarySchedule,
        nextPetrolClaimDate: profile.nextPetrolClaimDate || '',
        nextPetrolClaimStatus: profile.nextPetrolClaimStatus || '',
        petrolCycle: cycle,
        petrolClaims: execClaims,
        pendingClaimsCount,
        totalClaimedAmount,
        pendingPayoutPetrolAmount,
        totalApprovedPetrolAmount,
        totalPaidPetrolAmount,
        updatedAt: profile.updatedAt,
      };
    });

    const selectedMonthSalaryDayIso = getMonthSalaryDayIso(selectedMonthKey);
    const pendingClaimsTotal = allClaimsSorted.filter(
      (c) => c.status === 'submitted' || c.status === 'verified'
    ).length;

    return NextResponse.json(
      {
        success: true,
        todayIst,
        selectedMonthKey,
        selectedMonthLabel: formatMonthKeyLabel(selectedMonthKey),
        selectedMonthSalaryDayIso,
        selectedMonthSalaryDayDisplay: formatIsoToDisplayDate(selectedMonthSalaryDayIso),
        profiles: executiveProfiles,
        petrolClaims: allClaimsSorted,
        pendingClaimsTotal,
      },
      { headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to load executive payroll & petrol claims' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/executive-payroll
 * Admin updates personal details, bank/UPI details, base salary, monthly salary processing status,
 * and petrol claim verification/payout statuses.
 */
export async function POST(request: NextRequest) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized Admin Access' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { action } = body;
    const nowIso = new Date().toISOString();

    const [execStore, payrollStore] = await Promise.all([
      getSavedExecStore(),
      getSavedPayrollStore(),
    ]);

    if (action === 'save_profile') {
      const { executiveId } = body;
      const exec = execStore.executives.find((e) => e.id === executiveId);
      if (!exec) {
        return NextResponse.json({ success: false, error: 'Executive not found' }, { status: 404 });
      }

      const profile = ensureExecutivePayrollProfile(payrollStore, exec);

      if (body.baseSalary !== undefined && body.baseSalary !== null && body.baseSalary !== '') {
        const parsedSalary = Number(body.baseSalary);
        if (Number.isNaN(parsedSalary) || parsedSalary < 0) {
          return NextResponse.json(
            { success: false, error: 'Monthly salary must be a valid non-negative number.' },
            { status: 400 }
          );
        }
        profile.baseSalary = Math.round(parsedSalary);
      }

      if (body.personalDetails && typeof body.personalDetails === 'object') {
        const pd = body.personalDetails as ExecutivePersonalDetails;
        profile.personalDetails = {
          address: pd.address !== undefined ? String(pd.address).trim() : profile.personalDetails.address,
          emergencyContactName:
            pd.emergencyContactName !== undefined
              ? String(pd.emergencyContactName).trim()
              : profile.personalDetails.emergencyContactName,
          emergencyContactPhone:
            pd.emergencyContactPhone !== undefined
              ? String(pd.emergencyContactPhone).replace(/\D/g, '').slice(-10)
              : profile.personalDetails.emergencyContactPhone,
          joiningDate:
            pd.joiningDate !== undefined ? String(pd.joiningDate).trim() : profile.personalDetails.joiningDate,
          dateOfBirth:
            pd.dateOfBirth !== undefined ? String(pd.dateOfBirth).trim() : profile.personalDetails.dateOfBirth,
          vehicleNumber:
            pd.vehicleNumber !== undefined
              ? String(pd.vehicleNumber).trim().toUpperCase()
              : profile.personalDetails.vehicleNumber,
          drivingLicenseNo:
            pd.drivingLicenseNo !== undefined
              ? String(pd.drivingLicenseNo).trim().toUpperCase()
              : profile.personalDetails.drivingLicenseNo,
          bloodGroup:
            pd.bloodGroup !== undefined
              ? String(pd.bloodGroup).trim().toUpperCase()
              : profile.personalDetails.bloodGroup,
          aadhaarLast4:
            pd.aadhaarLast4 !== undefined
              ? String(pd.aadhaarLast4).replace(/\D/g, '').slice(-4)
              : profile.personalDetails.aadhaarLast4,
        };
      }

      if (body.bankUpiDetails && typeof body.bankUpiDetails === 'object') {
        const bd = body.bankUpiDetails as ExecutiveBankUpiDetails;
        profile.bankUpiDetails = {
          upiId: bd.upiId !== undefined ? String(bd.upiId).trim() : profile.bankUpiDetails.upiId,
          accountHolderName:
            bd.accountHolderName !== undefined
              ? String(bd.accountHolderName).trim()
              : profile.bankUpiDetails.accountHolderName,
          accountNumber:
            bd.accountNumber !== undefined
              ? String(bd.accountNumber).trim().replace(/\s+/g, '')
              : profile.bankUpiDetails.accountNumber,
          ifscCode:
            bd.ifscCode !== undefined
              ? String(bd.ifscCode).trim().toUpperCase()
              : profile.bankUpiDetails.ifscCode,
          bankName:
            bd.bankName !== undefined ? String(bd.bankName).trim() : profile.bankUpiDetails.bankName,
          preferredPayoutMode: bd.preferredPayoutMode
            ? normalizePayoutMethod(bd.preferredPayoutMode)
            : profile.bankUpiDetails.preferredPayoutMode || 'gpay',
          updatedAt: nowIso,
          updatedBy: 'admin',
        };
      }

      if (body.nextPetrolClaimDate !== undefined) {
        profile.nextPetrolClaimDate = String(body.nextPetrolClaimDate || '').trim();
      }
      if (body.nextPetrolClaimStatus !== undefined) {
        profile.nextPetrolClaimStatus = String(body.nextPetrolClaimStatus || '').trim();
      }

      // Sync current month if not processed yet and baseSalary was updated
      const curMonthKey = getCurrentIstMonthKey();
      const curRec = profile.salaryMonths[curMonthKey];
      if (curRec && curRec.status === 'not_processed') {
        curRec.baseSalaryAmount = profile.baseSalary;
        curRec.netSalaryAmount = profile.baseSalary + (curRec.bonusOrAdjustment || 0);
        curRec.updatedAt = nowIso;
        curRec.updatedBy = 'admin';
      }

      profile.updatedAt = nowIso;
      await savePayrollStore(payrollStore);

      return NextResponse.json({
        success: true,
        message: `Saved salary, personal, and UPI/bank profile for ${exec.name}.`,
      });
    }

    if (action === 'update_salary_month') {
      const {
        executiveId,
        monthKey,
        status,
        baseSalaryAmount,
        bonusOrAdjustment,
        netSalaryAmount,
        payoutMethod,
        payoutTarget,
        paymentReference,
        adminNote,
        processedAt,
      } = body;

      const exec = execStore.executives.find((e) => e.id === executiveId);
      if (!exec) {
        return NextResponse.json({ success: false, error: 'Executive not found' }, { status: 404 });
      }
      if (!monthKey || !/^\d{4}-\d{2}$/.test(String(monthKey))) {
        return NextResponse.json({ success: false, error: 'Valid YYYY-MM monthKey is required' }, { status: 400 });
      }

      const attendanceStore = await getSavedAttendanceStore();
      const execAttendance = filterAttendanceRecordsForExecutive(attendanceStore.records, exec);
      const execLeaves = filterLeaveRecordsForExecutive(attendanceStore.leaveRequests, exec);
      const profile = ensureExecutivePayrollProfile(payrollStore, exec);
      const existing = resolveEffectiveSalaryMonthRecord(
        profile,
        monthKey,
        execAttendance,
        attendanceStore.holidays,
        execLeaves
      );
      const nextStatus: SalaryMonthStatus =
        status === 'processed'
          ? 'processed'
          : status === 'approved'
          ? 'approved'
          : 'not_processed';
      const nextBase =
        baseSalaryAmount !== undefined && baseSalaryAmount !== ''
          ? Math.max(0, Math.round(Number(baseSalaryAmount)))
          : existing.baseSalaryAmount;
      const nextBonus =
        bonusOrAdjustment !== undefined && bonusOrAdjustment !== ''
          ? Math.round(Number(bonusOrAdjustment))
          : existing.bonusOrAdjustment;

      if (baseSalaryAmount !== undefined && baseSalaryAmount !== '' && profile.baseSalary === 0) {
        profile.baseSalary = nextBase;
      }

      // Compute final payable: use Admin explicit netSalaryAmount if given, else attendance (approved regularisations only) + joining pro-rata calculated payable
      const resolvedBreakdown = resolveEffectiveSalaryMonthRecord(
        { ...profile, baseSalary: nextBase },
        monthKey,
        execAttendance,
        attendanceStore.holidays,
        execLeaves
      ).breakdown;
      const suggestedNet =
        resolvedBreakdown?.suggestedPayableSalary !== undefined
          ? resolvedBreakdown.suggestedPayableSalary
          : nextBase;
      const computedNet =
        netSalaryAmount !== undefined && netSalaryAmount !== ''
          ? Math.max(0, Math.round(Number(netSalaryAmount)))
          : Math.max(0, suggestedNet + nextBonus);

      const salaryDayIso = getMonthSalaryDayIso(monthKey);
      const salaryDayDisplay = formatIsoToDisplayDate(salaryDayIso);
      const monthLabel = formatMonthKeyLabel(monthKey);
      const defaultApprovedNote =
        'Approved — Salary processing has begun and will be credited within the next 24 hours.';

      profile.salaryMonths[monthKey] = {
        monthKey,
        monthLabel,
        salaryDayIso,
        salaryDayDisplay,
        baseSalaryAmount: nextBase,
        bonusOrAdjustment: nextBonus,
        netSalaryAmount: computedNet,
        status: nextStatus,
        payoutMethod: payoutMethod
          ? normalizePayoutMethod(payoutMethod)
          : existing.payoutMethod || profile.bankUpiDetails.preferredPayoutMode || 'gpay',
        payoutTarget:
          payoutTarget !== undefined ? String(payoutTarget).trim() : existing.payoutTarget,
        paymentReference:
          paymentReference !== undefined ? String(paymentReference).trim() : existing.paymentReference,
        approvedAt:
          nextStatus === 'approved' || nextStatus === 'processed'
            ? existing.approvedAt || nowIso
            : undefined,
        processedAt:
          nextStatus === 'processed'
            ? (processedAt && String(processedAt).trim()) || existing.processedAt || salaryDayIso
            : undefined,
        adminNote:
          adminNote !== undefined && String(adminNote).trim() !== ''
            ? String(adminNote).trim()
            : nextStatus === 'approved'
            ? defaultApprovedNote
            : existing.adminNote,
        updatedAt: nowIso,
        updatedBy: 'admin',
      };
      profile.updatedAt = nowIso;

      await savePayrollStore(payrollStore);

      if (nextStatus === 'approved' || nextStatus === 'processed') {
        after(async () => {
          await dispatchExecutiveNotification({
            executiveId: exec.id,
            category: 'salary_payroll',
            priority: 'normal',
            title:
              nextStatus === 'approved'
                ? `Salary Approved (${monthLabel}) • Credit in Next 24 Hours`
                : `Salary Processed (${monthLabel})`,
            message:
              nextStatus === 'approved'
                ? `Your ${monthLabel} salary (₹${computedNet.toLocaleString('en-IN')}) is Approved. Salary processing has begun and will be credited in the next 24 hours.`
                : `Your ${monthLabel} salary (₹${computedNet.toLocaleString('en-IN')}) has been processed${profile.salaryMonths[monthKey].paymentReference ? ` (Ref: ${profile.salaryMonths[monthKey].paymentReference})` : ''}.`,
          }).catch(() => {});
        });
      }

      const statusMsg =
        nextStatus === 'approved'
          ? 'Approved (Salary process started • credit in next 24 hours)'
          : nextStatus === 'processed'
          ? 'Processed'
          : 'Not Processed';

      return NextResponse.json({
        success: true,
        salaryRecord: profile.salaryMonths[monthKey],
        message: `${exec.name} • ${monthLabel} salary marked ${statusMsg} (Salary Day: ${salaryDayDisplay}).`,
      });
    }

    if (action === 'update_petrol_claim') {
      const {
        claimId,
        status,
        approvedAmount,
        paidAmount,
        adminRemarks,
        paymentReference,
        payoutMode,
        processedDate,
        nextPetrolClaimDate,
        nextPetrolClaimStatus,
      } = body;

      const claim = payrollStore.petrolClaims.find((c) => c.id === claimId);
      if (!claim) {
        return NextResponse.json({ success: false, error: 'Petrol claim not found' }, { status: 404 });
      }

      const validStatuses: PetrolClaimStatus[] = ['submitted', 'verified', 'approved', 'paid', 'rejected'];
      if (status && validStatuses.includes(status)) {
        claim.status = status;
      }
      if (approvedAmount !== undefined && approvedAmount !== '' && approvedAmount !== null) {
        const parsed = Number(approvedAmount);
        if (!Number.isNaN(parsed) && parsed >= 0) {
          claim.approvedAmount = Math.round(parsed);
        }
      }
      if (paidAmount !== undefined && paidAmount !== '' && paidAmount !== null) {
        const parsedPaid = Number(paidAmount);
        if (!Number.isNaN(parsedPaid) && parsedPaid >= 0) {
          claim.paidAmount = Math.round(parsedPaid);
        }
      }
      if (payoutMode) {
        claim.payoutMode = normalizePayoutMethod(payoutMode);
      }
      if (adminRemarks !== undefined) {
        claim.adminRemarks = String(adminRemarks).trim();
      }
      if (paymentReference !== undefined) {
        claim.paymentReference = String(paymentReference).trim();
      }
      if (processedDate !== undefined) {
        const cleanProc = String(processedDate || '').trim();
        claim.processedDate = /^\d{4}-\d{2}-\d{2}$/.test(cleanProc) ? cleanProc : claim.processedDate;
      }
      if ((claim.status === 'verified' || claim.status === 'approved') && !claim.verifiedAt) {
        claim.verifiedAt = nowIso;
      }
      if (claim.status === 'paid') {
        if (!claim.verifiedAt) claim.verifiedAt = nowIso;
        claim.paidAt = nowIso;
        if (!claim.processedDate) {
          claim.processedDate = getTodayIstIsoDate();
        }
        if (claim.approvedAmount === undefined) {
          claim.approvedAmount = claim.claimAmount;
        }
        // Always settle strictly against Admin-approved amount unless an explicit custom paidAmount was passed
        if (paidAmount === undefined || paidAmount === '' || paidAmount === null) {
          claim.paidAmount = claim.approvedAmount ?? claim.claimAmount;
        }
      } else if (claim.status === 'verified' || claim.status === 'approved') {
        if (claim.approvedAmount === undefined) {
          claim.approvedAmount = claim.claimAmount;
        }
        // Not paid yet: keep paidAmount cleared until Admin marks Paid later
        claim.paidAmount = undefined;
        claim.paidAt = undefined;
      } else if (claim.status === 'submitted' || claim.status === 'rejected') {
        if (claim.status === 'submitted') {
          claim.processedDate = undefined;
          claim.paidAt = undefined;
        } else {
          claim.approvedAmount = 0;
        }
        claim.paidAmount = undefined;
      }
      claim.updatedAt = nowIso;

      // Update ONLY this executive's profile & notify ONLY this executive
      const exec = execStore.executives.find((e) => e.id === claim.executiveId);
      if (exec) {
        const profile = ensureExecutivePayrollProfile(payrollStore, exec);
        if (nextPetrolClaimDate !== undefined) {
          profile.nextPetrolClaimDate = String(nextPetrolClaimDate || '').trim();
        }
        const incomingNextStatus =
          nextPetrolClaimStatus !== undefined ? String(nextPetrolClaimStatus || '').trim() : undefined;
        const nextCycleDateDisp = formatIsoToDisplayDate(
          profile.nextPetrolClaimDate || addDaysToIsoDate(claim.claimDate, 15)
        );
        if (claim.status === 'approved' || claim.status === 'verified') {
          const apprAmt = Number(claim.approvedAmount ?? claim.claimAmount);
          const autoApprovedMsg = `Claimed ₹${claim.claimAmount.toLocaleString('en-IN')} • Approved ₹${apprAmt.toLocaleString('en-IN')} (Only approved ₹${apprAmt.toLocaleString('en-IN')} will be paid out). Next 15-day cycle: ${nextCycleDateDisp}.`;
          if (!incomingNextStatus || incomingNextStatus.includes('submitted for Admin verification')) {
            profile.nextPetrolClaimStatus = autoApprovedMsg;
          } else {
            profile.nextPetrolClaimStatus = incomingNextStatus;
          }
        } else if (claim.status === 'paid') {
          const paidVal = Number(claim.paidAmount ?? claim.approvedAmount ?? claim.claimAmount);
          const autoPaidMsg = `Paid ₹${paidVal.toLocaleString('en-IN')} (Approved ₹${Number(claim.approvedAmount ?? paidVal).toLocaleString('en-IN')}) via ${claim.payoutMode.toUpperCase()}. Next 15-day cycle: ${nextCycleDateDisp}.`;
          if (!incomingNextStatus || incomingNextStatus.includes('submitted for Admin verification') || incomingNextStatus.includes('will be paid out')) {
            profile.nextPetrolClaimStatus = autoPaidMsg;
          } else {
            profile.nextPetrolClaimStatus = incomingNextStatus;
          }
        } else if (incomingNextStatus !== undefined) {
          profile.nextPetrolClaimStatus = incomingNextStatus;
        }
        profile.updatedAt = nowIso;
      }

      await savePayrollStore(payrollStore);

      if (exec && (claim.status === 'approved' || claim.status === 'paid' || claim.status === 'rejected')) {
        const apprAmt = Number(claim.approvedAmount ?? claim.claimAmount);
        const paidVal = Number(claim.paidAmount ?? apprAmt);
        const notifTitle =
          claim.status === 'paid'
            ? `Petrol Claim Paid: ₹${paidVal.toLocaleString('en-IN')}`
            : claim.status === 'approved'
            ? `Petrol Claim Approved: ₹${apprAmt.toLocaleString('en-IN')}`
            : `Petrol Claim Rejected (${formatIsoToDisplayDate(claim.claimDate)})`;
        const notifBody =
          claim.status === 'paid'
            ? `Your petrol claim (Applied ₹${claim.claimAmount.toLocaleString('en-IN')}, Approved ₹${apprAmt.toLocaleString('en-IN')}) has been paid as ₹${paidVal.toLocaleString('en-IN')} via ${claim.payoutMode.toUpperCase()}.`
            : claim.status === 'approved'
            ? `Admin approved ₹${apprAmt.toLocaleString('en-IN')} against your ₹${claim.claimAmount.toLocaleString('en-IN')} claim. Only the approved ₹${apprAmt.toLocaleString('en-IN')} will be paid out.`
            : `Your petrol claim for ₹${claim.claimAmount.toLocaleString('en-IN')} was rejected.${claim.adminRemarks ? ` Reason: ${claim.adminRemarks}` : ''}`;
        after(async () => {
          try {
            await dispatchExecutiveNotification({
              executiveId: exec.id,
              category: 'fuel_claim',
              priority: 'normal',
              title: notifTitle,
              message: notifBody,
              date: claim.claimDate,
            });
          } catch {}
        });
      }

      return NextResponse.json({
        success: true,
        claim,
        message: `Petrol claim for ${claim.executiveName} updated to ${claim.status.toUpperCase()}.`,
      });
    }

    if (action === 'create_petrol_claim') {
      const {
        executiveId,
        claimDate,
        periodStart,
        periodEnd,
        totalBillAmount,
        claimAmount,
        approvedAmount,
        paidAmount,
        payoutMode,
        upiId,
        accountHolderName,
        accountNumber,
        ifscCode,
        bankName,
        status = 'paid',
        processedDate,
        paymentReference,
        adminRemarks,
        billNote,
      } = body;

      const exec = execStore.executives.find((e) => e.id === executiveId);
      if (!exec) {
        return NextResponse.json({ success: false, error: 'Executive not found' }, { status: 404 });
      }

      const cleanClaimDate =
        claimDate && /^\d{4}-\d{2}-\d{2}$/.test(String(claimDate))
          ? String(claimDate)
          : getTodayIstIsoDate();
      const totalBill = Math.max(0, Math.round(Number(totalBillAmount || claimAmount || 0)));
      const claimAmt = Math.max(1, Math.round(Number(claimAmount || totalBill || 0)));
      const approvedAmt =
        approvedAmount !== undefined && approvedAmount !== ''
          ? Math.max(0, Math.round(Number(approvedAmount)))
          : claimAmt;
      const paidAmt =
        paidAmount !== undefined && paidAmount !== ''
          ? Math.max(0, Math.round(Number(paidAmount)))
          : approvedAmt;

      const normMode = normalizePayoutMethod(payoutMode);
      const validStatuses: PetrolClaimStatus[] = ['submitted', 'verified', 'approved', 'paid', 'rejected'];
      const claimStatus: PetrolClaimStatus = validStatuses.includes(status) ? status : 'paid';
      const cleanProcessedDate =
        processedDate && /^\d{4}-\d{2}-\d{2}$/.test(String(processedDate))
          ? String(processedDate)
          : claimStatus === 'paid' || claimStatus === 'approved'
          ? cleanClaimDate
          : undefined;

      const profile = ensureExecutivePayrollProfile(payrollStore, exec);
      const cleanUpi = String(upiId || profile.bankUpiDetails.upiId || '').trim();

      const newClaim: PetrolClaimRecord = {
        id: `PTR-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        executiveId: exec.id,
        executiveName: exec.name,
        executiveMobile: exec.mobile,
        claimDate: cleanClaimDate,
        periodStart: periodStart && /^\d{4}-\d{2}-\d{2}$/.test(String(periodStart))
          ? String(periodStart)
          : addDaysToIsoDate(cleanClaimDate, -14),
        periodEnd: periodEnd && /^\d{4}-\d{2}-\d{2}$/.test(String(periodEnd))
          ? String(periodEnd)
          : cleanClaimDate,
        totalBillAmount: totalBill || claimAmt,
        claimAmount: claimAmt,
        billNote: String(billNote || '').trim(),
        payoutMode: normMode,
        upiId: isUpiAppMode(normMode) ? cleanUpi : cleanUpi || undefined,
        accountHolderName: String(accountHolderName || profile.bankUpiDetails.accountHolderName || '').trim() || undefined,
        accountNumber: String(accountNumber || profile.bankUpiDetails.accountNumber || '').trim() || undefined,
        ifscCode: String(ifscCode || profile.bankUpiDetails.ifscCode || '').trim().toUpperCase() || undefined,
        bankName: String(bankName || profile.bankUpiDetails.bankName || '').trim() || undefined,
        status: claimStatus,
        approvedAmount: claimStatus === 'rejected' ? 0 : approvedAmt,
        paidAmount: claimStatus === 'paid' ? paidAmt : undefined,
        adminRemarks: String(adminRemarks || '').trim() || undefined,
        paymentReference: String(paymentReference || '').trim() || undefined,
        processedDate: cleanProcessedDate,
        verifiedAt: claimStatus !== 'submitted' ? nowIso : undefined,
        paidAt: claimStatus === 'paid' ? nowIso : undefined,
        submittedAt: `${cleanClaimDate}T12:00:00.000Z`,
        updatedAt: nowIso,
      };

      payrollStore.petrolClaims.unshift(newClaim);
      const nextCycleDate = addDaysToIsoDate(cleanClaimDate, 15);
      if (!profile.nextPetrolClaimDate || nextCycleDate > profile.nextPetrolClaimDate) {
        profile.nextPetrolClaimDate = nextCycleDate;
      }
      profile.updatedAt = nowIso;

      await savePayrollStore(payrollStore);
      return NextResponse.json({
        success: true,
        claim: newClaim,
        message: `Logged petrol claim ₹${newClaim.claimAmount} for ${exec.name}${cleanProcessedDate ? ` (Processed: ${formatIsoToDisplayDate(cleanProcessedDate)})` : ''}.`,
      });
    }

    if (action === 'update_next_claim_status') {
      const { executiveId, nextPetrolClaimDate, nextPetrolClaimStatus } = body;
      const exec = execStore.executives.find((e) => e.id === executiveId);
      if (!exec) {
        return NextResponse.json({ success: false, error: 'Executive not found' }, { status: 404 });
      }
      const profile = ensureExecutivePayrollProfile(payrollStore, exec);
      profile.nextPetrolClaimDate = String(nextPetrolClaimDate || '').trim();
      profile.nextPetrolClaimStatus = String(nextPetrolClaimStatus || '').trim();
      profile.updatedAt = nowIso;
      await savePayrollStore(payrollStore);

      return NextResponse.json({
        success: true,
        message: `Updated next petrol claim status shared with ${exec.name}.`,
      });
    }

    if (action === 'delete_petrol_claim') {
      const { claimId } = body;
      payrollStore.petrolClaims = payrollStore.petrolClaims.filter((c) => c.id !== claimId);
      await savePayrollStore(payrollStore);
      return NextResponse.json({ success: true, message: 'Petrol claim record removed.' });
    }

    return NextResponse.json({ success: false, error: 'Unsupported action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Payroll update failed' },
      { status: 500 }
    );
  }
}
