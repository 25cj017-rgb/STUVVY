import { NextResponse } from 'next/server';
import { getSavedExecStore, decryptAccessCode } from '@/lib/deliveryExecutiveStorage';
import { getLiveLocationsStore, getLocationFreshness } from '@/lib/liveLocationStorage';
import { getSavedAttendanceStore, getTodayIstDate } from '@/lib/attendanceStorage';
import { getSavedLogs } from '@/lib/deliveryStorage';
import { getSessionFromServerCookies } from '@/lib/authSession';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

async function isAdminAuthorized(request: Request): Promise<boolean> {
  const pin = (request.headers.get('x-admin-pin') || '').trim();
  if (pin === '8825') return true;
  const session = await getSessionFromServerCookies();
  return session?.role === 'admin';
}

export async function GET(request: Request) {
  if (!(await isAdminAuthorized(request))) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized: Admin authentication required' },
      { status: 401 }
    );
  }

  const todayStr = getTodayIstDate();
  const [execStore, locStore, attendanceStore, savedLogs] = await Promise.all([
    getSavedExecStore(),
    getLiveLocationsStore(),
    getSavedAttendanceStore(),
    getSavedLogs({ forceFresh: true }),
  ]);

  const todayLogs = savedLogs.filter((l) => l.date === todayStr);

  const fleet = execStore.executives.map((exec) => {
    const loc = locStore.locations[exec.id] || null;
    const freshness = getLocationFreshness(loc?.updatedAt, loc?.isSharing);
    const todayAttendance = attendanceStore.records.find(
      (r) =>
        r.date === todayStr &&
        ((r.executiveMobile && r.executiveMobile === exec.mobile) ||
          r.executiveName.toUpperCase() === exec.name.toUpperCase())
    );

    const assignedKeys = Object.values(execStore.assignments)
      .filter((a) => a.executiveId === exec.id)
      .map((a) => a.customerMobile);

    const execTodayDelivered = todayLogs.filter(
      (l) => assignedKeys.includes((l.customerMobile || '').replace(/\D/g, '').slice(-10)) && l.status === 'delivered'
    ).length;

    const accessCode = decryptAccessCode(exec.accessCodeCipher);

    return {
      executiveId: exec.id,
      executiveName: exec.name,
      executiveMobile: exec.mobile,
      areas: exec.areas,
      active: exec.active,
      assignedCustomersCount: assignedKeys.length,
      deliveredTodayCount: execTodayDelivered,
      attendanceStatus: todayAttendance?.status || 'not_marked',
      checkInTime: todayAttendance?.checkInTime || null,
      location: loc,
      freshness,
      traccarEndpointHint: accessCode
        ? `/api/executive/location?id=${encodeURIComponent(exec.id)}&key=${encodeURIComponent(accessCode)}`
        : null,
    };
  });

  const liveCount = fleet.filter((f) => f.freshness === 'live').length;

  return NextResponse.json(
    {
      success: true,
      date: todayStr,
      liveCount,
      totalExecutives: fleet.length,
      fleet,
    },
    {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      },
    }
  );
}
