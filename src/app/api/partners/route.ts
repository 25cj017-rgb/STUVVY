import { NextRequest, NextResponse, after } from 'next/server';
import {
  ALL_PARTNER_STATUSES,
  FSSAI_STATUS_LABELS,
  PARTNER_STATUS_LABELS,
  PARTNER_TRACK_LABELS,
  toPublicPartnerTrackView,
  validatePartnerSubmissionInput,
  type PartnerApplicationStatus,
} from '@/utils/partnerTypes';
import {
  createPartnerApplication,
  getPartnerStore,
  lookupPartnerApplicationForTracking,
  updatePartnerApplicationReview,
} from '@/lib/partnerStorage';
import { dispatchAdminNotification } from '@/lib/adminNotificationStorage';

function isAdminAuthorized(req: NextRequest, bodyAdminCode?: string): boolean {
  const headerPin = (req.headers.get('x-admin-pin') || '').trim();
  const queryPin = (req.nextUrl.searchParams.get('adminCode') || '').trim();
  const bodyPin = (bodyAdminCode || '').trim();
  return headerPin === '8825' || queryPin === '8825' || bodyPin === '8825';
}

export async function GET(req: NextRequest) {
  try {
    const trackId = req.nextUrl.searchParams.get('trackId');
    const mobile = req.nextUrl.searchParams.get('mobile');

    // Public Applicant Tracking Lookup (verified via Tracking ID + 10-digit Mobile)
    if (trackId !== null || mobile !== null) {
      if (!trackId || !mobile) {
        return NextResponse.json(
          { success: false, error: 'Please provide both Application Tracking ID and registered 10-digit Mobile Number.' },
          { status: 400 }
        );
      }
      const tracked = await lookupPartnerApplicationForTracking(trackId, mobile);
      if (!tracked) {
        return NextResponse.json(
          {
            success: false,
            error: 'No matching application found. Please verify your Tracking ID (e.g. STV-PTN-...) and 10-digit mobile number.',
          },
          { status: 404 }
        );
      }
      return NextResponse.json({ success: true, application: tracked });
    }

    // Admin Full List Lookup
    if (!isAdminAuthorized(req)) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 403 });
    }

    const store = await getPartnerStore();
    return NextResponse.json({
      success: true,
      applications: store.applications,
      updatedAt: store.updatedAt,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load partner applications' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validation = validatePartnerSubmissionInput(body);
    if (!validation.ok) {
      return NextResponse.json({ success: false, error: validation.error }, { status: 400 });
    }

    const result = await createPartnerApplication(validation.payload);
    if (!result.saved) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Could not save your application right now. Please try again or reach our partnerships desk at +91 8438714796.',
        },
        { status: 500 }
      );
    }

    const rec = result.record;
    const trackLabel = PARTNER_TRACK_LABELS[rec.applicationType];
    const fssaiLabel =
      rec.fssaiStatus === 'have_fssai'
        ? `FSSAI: ${rec.fssaiNumber}`
        : FSSAI_STATUS_LABELS[rec.fssaiStatus];

    const notifMessage =
      rec.applicationType === 'gym_partner'
        ? `${rec.businessOrKitchenName || rec.applicantName} (${rec.applicantName}) applied as a Stuvvy Pro Gym Partner in ${rec.primaryArea}, ${rec.city} • +91 ${rec.mobileNumber} • Address: ${rec.fullAddress}${rec.mapLocationUrl ? ` • Map: ${rec.mapLocationUrl}` : ''} • Tracking ID: ${rec.id}`
        : `${rec.applicantName}${rec.businessOrKitchenName ? ` (${rec.businessOrKitchenName})` : ''} applied for ${trackLabel} covering ${rec.primaryArea}, ${rec.city} (${rec.pincode}) • +91 ${rec.mobileNumber} • Capacity: ${rec.dailyMealCapacity} • ${fssaiLabel} • Tracking ID: ${rec.id}`;

    after(async () => {
      await dispatchAdminNotification({
        category: 'enquiry',
        priority: 'high',
        createdBy: 'customer',
        title: `New ${trackLabel} Request: ${rec.businessOrKitchenName || rec.applicantName} (${rec.city})`,
        message: notifMessage,
        dedupeKey: `partner-app-${rec.id}`,
        metadata: {
          customerName: rec.applicantName,
          customerMobile: rec.mobileNumber,
          enquiryId: rec.id,
          department: trackLabel,
          fullMessage: rec.notes || `${rec.fullAddress} (${rec.serviceableAreas.join(', ')})`,
          targetScreen: 'partner-applications',
        },
      }).catch(() => {});
    });

    return NextResponse.json({
      success: true,
      application: toPublicPartnerTrackView(rec),
      persistedCloud: result.persistedCloud,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Unable to submit partner application.' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    if (!isAdminAuthorized(req, body?.adminCode)) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 403 });
    }

    const id = String(body?.id || '').trim();
    const status = String(body?.status || '').trim() as PartnerApplicationStatus;
    if (!id || !ALL_PARTNER_STATUSES.includes(status)) {
      return NextResponse.json({ success: false, error: 'Invalid application review update payload.' }, { status: 400 });
    }

    const result = await updatePartnerApplicationReview({
      id,
      status,
      adminPublicNote: typeof body?.adminPublicNote === 'string' ? body.adminPublicNote : undefined,
      adminInternalNote: typeof body?.adminInternalNote === 'string' ? body.adminInternalNote : undefined,
    });

    if (!result.saved || !result.record) {
      return NextResponse.json(
        { success: false, error: 'Application not found or could not save update.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      application: result.record,
      applications: result.applications,
      statusLabel: PARTNER_STATUS_LABELS[status],
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update partner application' },
      { status: 500 }
    );
  }
}
