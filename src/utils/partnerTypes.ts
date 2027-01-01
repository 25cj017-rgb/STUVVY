import { formatStandardDate } from './subscriptionUtils';

export type PartnerApplicationType = 'franchise' | 'location_partner' | 'gym_partner';

export type PartnerApplicationStatus =
  | 'submitted'
  | 'under_review'
  | 'site_verification'
  | 'approved'
  | 'on_hold'
  | 'rejected';

export type FssaiComplianceStatus = 'have_fssai' | 'applied' | 'not_yet';

export type KitchenReadinessStatus = 'active_kitchen' | 'setting_up' | 'new_location';

export type RiderAvailabilityStatus = 'yes_own_fleet' | 'partial_fleet' | 'need_stuvvy_riders';

export interface PartnerStatusEvent {
  status: PartnerApplicationStatus;
  updatedAt: string;
  dateDisplay: string;
  note?: string;
}

export interface PartnerApplicationRecord {
  id: string;
  applicationType: PartnerApplicationType;
  applicantName: string;
  businessOrKitchenName: string;
  mobileNumber: string;
  whatsappNumber: string;
  email: string;
  experienceBackground: string;
  city: string;
  state: string;
  primaryArea: string;
  pincode: string;
  fullAddress: string;
  mapLocationUrl?: string;
  scannerUrl?: string;
  serviceableAreas: string[];
  deliveryRadiusKm: string;
  kitchenReadiness: KitchenReadinessStatus;
  dailyMealCapacity: string;
  kitchenAreaSqFt: string;
  mealSessions: Array<'Breakfast' | 'Lunch' | 'Dinner'>;
  riderAvailability: RiderAvailabilityStatus;
  riderCount: string;
  investmentCapacity: string;
  fssaiStatus: FssaiComplianceStatus;
  fssaiNumber: string;
  fssaiExpiryDate: string;
  gstNumber: string;
  notes: string;
  status: PartnerApplicationStatus;
  adminPublicNote: string;
  adminInternalNote: string;
  statusHistory: PartnerStatusEvent[];
  createdAt: string;
  updatedAt: string;
  reviewedAt?: string;
}

/** Public-facing tracker projection — strips private internal admin notes & sensitive email/address if unneeded */
export interface PartnerPublicTrackView {
  id: string;
  applicationType: PartnerApplicationType;
  trackLabel: string;
  applicantName: string;
  businessOrKitchenName: string;
  mobileMasked: string;
  city: string;
  state: string;
  primaryArea: string;
  pincode: string;
  mapLocationUrl?: string;
  scannerUrl?: string;
  serviceableAreas: string[];
  deliveryRadiusKm: string;
  kitchenReadiness: KitchenReadinessStatus;
  dailyMealCapacity: string;
  mealSessions: Array<'Breakfast' | 'Lunch' | 'Dinner'>;
  fssaiStatus: FssaiComplianceStatus;
  fssaiStatusLabel: string;
  status: PartnerApplicationStatus;
  statusLabel: string;
  adminPublicNote: string;
  statusHistory: PartnerStatusEvent[];
  submittedDateDisplay: string;
  updatedDateDisplay: string;
}

export const PARTNER_TRACK_LABELS: Record<PartnerApplicationType, string> = {
  franchise: 'Cloud Kitchen Franchise',
  location_partner: 'Location-Based Delivery Partner',
  gym_partner: 'Stuvvy Pro Gym Partner',
};

export const PARTNER_STATUS_LABELS: Record<PartnerApplicationStatus, string> = {
  submitted: 'Application Submitted',
  under_review: 'Under Admin Review',
  site_verification: 'Kitchen & Location Verification',
  approved: 'Approved & Onboarding',
  on_hold: 'On Hold / Follow-Up Required',
  rejected: 'Not Approved at This Time',
};

export const FSSAI_STATUS_LABELS: Record<FssaiComplianceStatus, string> = {
  have_fssai: 'Active FSSAI Registered',
  applied: 'FSSAI Applied / In Progress',
  not_yet: 'No FSSAI Yet (Guided Support Needed)',
};

export const KITCHEN_READINESS_LABELS: Record<KitchenReadinessStatus, string> = {
  active_kitchen: 'Already Running a Cloud Kitchen',
  setting_up: 'Kitchen Setup in Progress',
  new_location: 'New Location / Fresh Setup',
};

export const RIDER_AVAILABILITY_LABELS: Record<RiderAvailabilityStatus, string> = {
  yes_own_fleet: 'Own Delivery Riders Available',
  partial_fleet: 'Partial Riders (Need Extra Support)',
  need_stuvvy_riders: 'Need Stuvvy Delivery Network',
};

export const ALL_PARTNER_STATUSES: PartnerApplicationStatus[] = [
  'submitted',
  'under_review',
  'site_verification',
  'approved',
  'on_hold',
  'rejected',
];

export function formatIstShortDate(isoOrDate?: string | Date): string {
  if (!isoOrDate) return formatStandardDate(new Date());
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (isNaN(d.getTime())) return formatStandardDate(String(isoOrDate));
  const istStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
  return formatStandardDate(istStr);
}

export function cleanIndianMobile(input: string): string {
  const digits = String(input || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

export function maskMobileNumber(mobile: string): string {
  const clean = cleanIndianMobile(mobile);
  if (clean.length < 10) return clean;
  return `${clean.slice(0, 2)}******${clean.slice(-2)}`;
}

export function validatePartnerSubmissionInput(raw: any): {
  ok: true;
  payload: Omit<
    PartnerApplicationRecord,
    'id' | 'status' | 'adminPublicNote' | 'adminInternalNote' | 'statusHistory' | 'createdAt' | 'updatedAt' | 'reviewedAt'
  >;
} | { ok: false; error: string } {
  const applicationType: PartnerApplicationType =
    raw?.applicationType === 'location_partner'
      ? 'location_partner'
      : raw?.applicationType === 'gym_partner'
      ? 'gym_partner'
      : raw?.applicationType === 'franchise'
      ? 'franchise'
      : ('' as any);
  if (
    applicationType !== 'franchise' &&
    applicationType !== 'location_partner' &&
    applicationType !== 'gym_partner'
  ) {
    return {
      ok: false,
      error: 'Please select whether you are applying for a Franchise, Location-Based Partner, or Gym Partner.',
    };
  }

  const applicantName = String(raw?.applicantName || '').trim();
  if (applicantName.length < 2) {
    return {
      ok: false,
      error:
        applicationType === 'gym_partner'
          ? 'Please enter the gym owner or manager name.'
          : 'Please enter the applicant full name.',
    };
  }

  const businessOrKitchenName = String(raw?.businessOrKitchenName || '').trim();
  if (applicationType === 'gym_partner' && businessOrKitchenName.length < 2) {
    return { ok: false, error: 'Please enter your Gym or Fitness Studio name.' };
  }

  const mobileNumber = cleanIndianMobile(String(raw?.mobileNumber || ''));
  if (mobileNumber.length !== 10) {
    return { ok: false, error: 'Please enter a valid 10-digit mobile number.' };
  }

  const whatsappRaw = cleanIndianMobile(String(raw?.whatsappNumber || ''));
  const whatsappNumber = whatsappRaw.length === 10 ? whatsappRaw : mobileNumber;

  const email = String(raw?.email || '').trim().toLowerCase();
  if (applicationType !== 'gym_partner' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }

  const city = String(raw?.city || '').trim();
  if (city.length < 2) {
    return { ok: false, error: 'Please enter your city or town.' };
  }

  const state = String(raw?.state || 'Tamil Nadu').trim() || 'Tamil Nadu';
  const primaryArea = String(raw?.primaryArea || '').trim();
  if (primaryArea.length < 2) {
    return { ok: false, error: 'Please enter your primary area / neighborhood.' };
  }

  const pincode = String(raw?.pincode || '').replace(/\D/g, '').slice(0, 6);
  if (applicationType !== 'gym_partner' && pincode.length !== 6) {
    return { ok: false, error: 'Please enter a valid 6-digit pincode for your location.' };
  }

  const fullAddress = String(raw?.fullAddress || '').trim();
  if (fullAddress.length < 8) {
    return {
      ok: false,
      error:
        applicationType === 'gym_partner'
          ? 'Please enter the complete gym address.'
          : 'Please enter the full kitchen or proposed premises address.',
    };
  }

  const rawAreas: string[] = Array.isArray(raw?.serviceableAreas)
    ? raw.serviceableAreas.map((a: any) => String(a || '').trim()).filter(Boolean)
    : String(raw?.serviceableAreas || '')
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
  const serviceableAreas: string[] = Array.from(new Set(rawAreas));
  if (serviceableAreas.length === 0) {
    serviceableAreas.push(primaryArea);
  }

  const fssaiStatus: FssaiComplianceStatus =
    raw?.fssaiStatus === 'have_fssai' || raw?.fssaiStatus === 'applied' || raw?.fssaiStatus === 'not_yet'
      ? raw.fssaiStatus
      : 'not_yet';
  const fssaiNumber = String(raw?.fssaiNumber || '').trim();
  if (fssaiStatus === 'have_fssai' && fssaiNumber.replace(/\D/g, '').length < 8) {
    return {
      ok: false,
      error: 'Please enter your FSSAI registration/license number, or choose "No FSSAI Yet (No Worries)".',
    };
  }

  const kitchenReadiness: KitchenReadinessStatus =
    raw?.kitchenReadiness === 'active_kitchen' ||
    raw?.kitchenReadiness === 'setting_up' ||
    raw?.kitchenReadiness === 'new_location'
      ? raw.kitchenReadiness
      : 'active_kitchen';

  const riderAvailability: RiderAvailabilityStatus =
    raw?.riderAvailability === 'yes_own_fleet' ||
    raw?.riderAvailability === 'partial_fleet' ||
    raw?.riderAvailability === 'need_stuvvy_riders'
      ? raw.riderAvailability
      : 'need_stuvvy_riders';

  const rawSessions = Array.isArray(raw?.mealSessions) ? raw.mealSessions : [];
  const validSessions = (['Breakfast', 'Lunch', 'Dinner'] as const).filter((s) => rawSessions.includes(s));
  const mealSessions: Array<'Breakfast' | 'Lunch' | 'Dinner'> =
    validSessions.length > 0 ? [...validSessions] : ['Breakfast', 'Lunch', 'Dinner'];

  const mapLocationUrl = String(raw?.mapLocationUrl || '').trim();
  const buildGymScannerUrl = (gym: string, areaLoc: string) =>
    `https://stuvvy.in/pro?gym=${encodeURIComponent(gym)}&loc=${encodeURIComponent(areaLoc)}`;

  return {
    ok: true,
    payload: {
      applicationType,
      applicantName,
      businessOrKitchenName,
      mobileNumber,
      whatsappNumber,
      email,
      experienceBackground: String(
        raw?.experienceBackground ||
          (applicationType === 'gym_partner'
            ? 'Gym / Fitness Centre Partnership'
            : 'Existing Cloud Kitchen Operator')
      ).trim(),
      city,
      state,
      primaryArea,
      pincode,
      fullAddress,
      mapLocationUrl: mapLocationUrl || undefined,
      scannerUrl:
        applicationType === 'gym_partner'
          ? buildGymScannerUrl(businessOrKitchenName, `${primaryArea}, ${city}`)
          : undefined,
      serviceableAreas,
      deliveryRadiusKm: String(raw?.deliveryRadiusKm || '3–5 km').trim(),
      kitchenReadiness,
      dailyMealCapacity: String(raw?.dailyMealCapacity || '50–150 meals/day').trim(),
      kitchenAreaSqFt: String(raw?.kitchenAreaSqFt || '').trim(),
      mealSessions,
      riderAvailability,
      riderCount: String(raw?.riderCount || '').trim(),
      investmentCapacity: String(raw?.investmentCapacity || '').trim(),
      fssaiStatus,
      fssaiNumber: fssaiStatus === 'not_yet' ? '' : fssaiNumber,
      fssaiExpiryDate: fssaiStatus === 'have_fssai' ? String(raw?.fssaiExpiryDate || '').trim() : '',
      gstNumber: String(raw?.gstNumber || '').trim().toUpperCase(),
      notes: String(raw?.notes || '').trim(),
    },
  };
}

export function toPublicPartnerTrackView(record: PartnerApplicationRecord): PartnerPublicTrackView {
  return {
    id: record.id,
    applicationType: record.applicationType,
    trackLabel: PARTNER_TRACK_LABELS[record.applicationType] || record.applicationType,
    applicantName: record.applicantName,
    businessOrKitchenName: record.businessOrKitchenName,
    mobileMasked: maskMobileNumber(record.mobileNumber),
    city: record.city,
    state: record.state,
    primaryArea: record.primaryArea,
    pincode: record.pincode,
    mapLocationUrl: record.mapLocationUrl,
    scannerUrl:
      record.applicationType === 'gym_partner'
        ? record.scannerUrl ||
          `https://stuvvy.in/pro?gym=${encodeURIComponent(record.businessOrKitchenName || record.applicantName)}&loc=${encodeURIComponent(`${record.primaryArea}, ${record.city}`)}&partner=${encodeURIComponent(record.id)}`
        : undefined,
    serviceableAreas: record.serviceableAreas,
    deliveryRadiusKm: record.deliveryRadiusKm,
    kitchenReadiness: record.kitchenReadiness,
    dailyMealCapacity: record.dailyMealCapacity,
    mealSessions: record.mealSessions,
    fssaiStatus: record.fssaiStatus,
    fssaiStatusLabel: FSSAI_STATUS_LABELS[record.fssaiStatus] || record.fssaiStatus,
    status: record.status,
    statusLabel: PARTNER_STATUS_LABELS[record.status] || record.status,
    adminPublicNote: record.adminPublicNote || '',
    statusHistory: Array.isArray(record.statusHistory) ? record.statusHistory : [],
    submittedDateDisplay: formatIstShortDate(record.createdAt),
    updatedDateDisplay: formatIstShortDate(record.updatedAt),
  };
}
