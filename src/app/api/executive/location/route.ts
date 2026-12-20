import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  EXEC_SESSION_COOKIE_NAME,
  getSavedExecStore,
  verifyExecSessionToken,
  verifyAccessCodeHash,
} from '@/lib/deliveryExecutiveStorage';
import {
  getLiveLocationsStore,
  saveExecutiveLocation,
  getLocationFreshness,
  ExecutiveLocationRecord,
} from '@/lib/liveLocationStorage';
import { getSavedAttendanceStore, getTodayIstDate } from '@/lib/attendanceStorage';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

async function resolveAuthenticatedExecutive(request: Request, accessCodeHint?: string, deviceIdHint?: string) {
  const store = await getSavedExecStore();

  // 1. Cookie session (Executive Browser Dashboard)
  const cookieStore = await cookies();
  const token = cookieStore.get(EXEC_SESSION_COOKIE_NAME)?.value;
  const payload = verifyExecSessionToken(token);
  if (payload) {
    const exec = store.executives.find((e) => e.id === payload.execId);
    if (exec && exec.active && exec.sessionVersion === payload.sv) {
      return { exec, source: 'browser' as const };
    }
  }

  // 2. Traccar Client / Webhook key verification (?id=MOBILE_OR_EXEC_ID&key=ACCESS_CODE)
  if (accessCodeHint && deviceIdHint) {
    const cleanDev = deviceIdHint.replace(/\D/g, '').slice(-10);
    const exec = store.executives.find(
      (e) =>
        e.active &&
        (e.id === deviceIdHint || (cleanDev && e.mobile === cleanDev)) &&
        verifyAccessCodeHash(accessCodeHint, e.accessCodeSalt, e.accessCodeHash)
    );
    if (exec) {
      return { exec, source: 'traccar' as const };
    }
  }

  // 3. Admin PIN override for testing/support
  const adminPin = (request.headers.get('x-admin-pin') || '').trim();
  if (adminPin === '8825' && deviceIdHint) {
    const exec = store.executives.find((e) => e.id === deviceIdHint || e.mobile === deviceIdHint);
    if (exec) return { exec, source: 'admin' as const };
  }

  return null;
}

export async function GET(request: Request) {
  const auth = await resolveAuthenticatedExecutive(request);
  if (!auth) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const locStore = await getLiveLocationsStore();
  const current = locStore.locations[auth.exec.id] || null;
  const freshness = getLocationFreshness(current?.updatedAt, current?.isSharing);

  return NextResponse.json(
    {
      success: true,
      location: current,
      freshness,
      executiveId: auth.exec.id,
      executiveName: auth.exec.name,
    },
    {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      },
    }
  );
}

export async function POST(request: Request) {
  try {
    const url = new URL(request.url);
    const qId = url.searchParams.get('id') || undefined;
    const qKey = url.searchParams.get('key') || undefined;
    const qLat = url.searchParams.get('lat');
    const qLon = url.searchParams.get('lon') || url.searchParams.get('lng');
    const qSpeed = url.searchParams.get('speed');

    let body: any = {};
    const contentType = request.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      body = await request.json().catch(() => ({}));
    }

    const auth = await resolveAuthenticatedExecutive(
      request,
      qKey || body.accessCode,
      qId || body.executiveId || body.mobile
    );

    if (!auth) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized executive session' },
        { status: 401 }
      );
    }

    const action = body.action as string | undefined;
    const locStore = await getLiveLocationsStore();
    const prev = locStore.locations[auth.exec.id];

    if (action === 'stop' || body.isSharing === false) {
      const stopped: ExecutiveLocationRecord = {
        executiveId: auth.exec.id,
        executiveName: auth.exec.name,
        executiveMobile: auth.exec.mobile,
        lat: prev?.lat ?? 11.0168,
        lng: prev?.lng ?? 76.9558,
        isSharing: false,
        mealSession: body.mealSession || prev?.mealSession,
        source: auth.source,
        updatedAt: new Date().toISOString(),
      };
      await saveExecutiveLocation(stopped, { forceSync: true });
      return NextResponse.json({
        success: true,
        location: stopped,
        freshness: 'offline',
        message: 'Live location sharing paused',
      });
    }

    const latNum = Number(body.lat ?? qLat);
    const lngNum = Number(body.lng ?? body.lon ?? qLon);

    if (auth.source !== 'admin') {
      const todayIst = getTodayIstDate();
      const attStore = await getSavedAttendanceStore();
      const todayAtt = attStore.records.find(
        (r) =>
          r.date === todayIst &&
          ((r.executiveMobile && r.executiveMobile === auth.exec.mobile) ||
            r.executiveName.toUpperCase() === auth.exec.name.toUpperCase())
      );
      const isCheckedIn = Boolean(
        todayAtt &&
          (todayAtt.status === 'present' || todayAtt.status === 'half_day') &&
          !todayAtt.checkOutTime
      );
      if (!isCheckedIn) {
        return NextResponse.json(
          {
            success: false,
            code: 'CHECK_IN_REQUIRED',
            error: 'Please mark Check In first before starting Live GPS tracking.',
          },
          { status: 403 }
        );
      }
    }

    if (
      !Number.isFinite(latNum) ||
      !Number.isFinite(lngNum) ||
      latNum < -90 ||
      latNum > 90 ||
      lngNum < -180 ||
      lngNum > 180
    ) {
      return NextResponse.json(
        { success: false, error: 'Valid latitude and longitude coordinates are required' },
        { status: 400 }
      );
    }

    const record: ExecutiveLocationRecord = {
      executiveId: auth.exec.id,
      executiveName: auth.exec.name,
      executiveMobile: auth.exec.mobile,
      lat: latNum,
      lng: lngNum,
      accuracy: typeof body.accuracy === 'number' ? Math.round(body.accuracy) : undefined,
      speed: body.speed != null ? Number(body.speed) : qSpeed != null ? Number(qSpeed) : null,
      heading: body.heading != null ? Number(body.heading) : null,
      mealSession: body.mealSession || prev?.mealSession || 'Lunch',
      isSharing: true,
      source: auth.source,
      updatedAt: new Date().toISOString(),
    };

    const wasOffline = !prev?.isSharing;
    await saveExecutiveLocation(record, { forceSync: wasOffline });

    return NextResponse.json({
      success: true,
      location: record,
      freshness: 'live',
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update executive location' },
      { status: 500 }
    );
  }
}
