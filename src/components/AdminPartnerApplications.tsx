'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Store,
  MapPin,
  Phone,
  Mail,
  Search,
  RefreshCw,
  CheckCircle2,
  Clock,
  ShieldCheck,
  AlertCircle,
  Truck,
  ChefHat,
  Save,
  ExternalLink,
} from 'lucide-react';
import {
  ALL_PARTNER_STATUSES,
  FSSAI_STATUS_LABELS,
  KITCHEN_READINESS_LABELS,
  PARTNER_STATUS_LABELS,
  PARTNER_TRACK_LABELS,
  RIDER_AVAILABILITY_LABELS,
  formatIstShortDate,
  type PartnerApplicationRecord,
  type PartnerApplicationStatus,
} from '@/utils/partnerTypes';

interface AdminPartnerApplicationsProps {
  onShowToast?: (msg: string, isError?: boolean) => void;
  onPendingCountChange?: (count: number) => void;
}

const STATUS_BADGE_MAP: Record<PartnerApplicationStatus, string> = {
  submitted: 'bg-blue-50 text-blue-900 border-blue-200',
  under_review: 'bg-amber-50 text-amber-900 border-amber-200',
  site_verification: 'bg-purple-50 text-purple-900 border-purple-200',
  approved: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  on_hold: 'bg-orange-50 text-orange-900 border-orange-200',
  rejected: 'bg-red-50 text-red-900 border-red-200',
};

export const AdminPartnerApplications: React.FC<AdminPartnerApplicationsProps> = ({
  onShowToast,
  onPendingCountChange,
}) => {
  const [applications, setApplications] = useState<PartnerApplicationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [trackFilter, setTrackFilter] = useState<'all' | 'franchise' | 'location_partner'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | PartnerApplicationStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Local draft edits per application ID
  const [drafts, setDrafts] = useState<
    Record<
      string,
      {
        status: PartnerApplicationStatus;
        adminPublicNote: string;
        adminInternalNote: string;
      }
    >
  >({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const syncPendingCount = (list: PartnerApplicationRecord[]) => {
    const pending = list.filter(
      (a) => a.status === 'submitted' || a.status === 'under_review' || a.status === 'site_verification'
    ).length;
    onPendingCountChange?.(pending);
  };

  const fetchApplications = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/partners', {
        cache: 'no-store',
        headers: { 'x-admin-pin': '8825' },
      });
      const data = await res.json();
      if (res.ok && data?.success && Array.isArray(data.applications)) {
        const list: PartnerApplicationRecord[] = data.applications;
        setApplications(list);
        syncPendingCount(list);

        const nextDrafts: typeof drafts = {};
        for (const a of list) {
          nextDrafts[a.id] = {
            status: a.status,
            adminPublicNote: a.adminPublicNote || '',
            adminInternalNote: a.adminInternalNote || '',
          };
        }
        setDrafts(nextDrafts);
      } else {
        onShowToast?.(data?.error || 'Could not load partner applications.', true);
      }
    } catch {
      onShowToast?.('Network error loading partner applications.', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications();
  }, []);

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applications.filter((a) => {
      if (trackFilter !== 'all' && a.applicationType !== trackFilter) return false;
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (!q) return true;
      const hay = [
        a.id,
        a.applicantName,
        a.businessOrKitchenName,
        a.mobileNumber,
        a.city,
        a.primaryArea,
        a.pincode,
        a.fssaiNumber,
        ...a.serviceableAreas,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [applications, trackFilter, statusFilter, searchQuery]);

  const stats = useMemo(() => {
    return {
      total: applications.length,
      pending: applications.filter(
        (a) => a.status === 'submitted' || a.status === 'under_review' || a.status === 'site_verification'
      ).length,
      approved: applications.filter((a) => a.status === 'approved').length,
      franchise: applications.filter((a) => a.applicationType === 'franchise').length,
      locationPartner: applications.filter((a) => a.applicationType === 'location_partner').length,
      needFssaiHelp: applications.filter((a) => a.fssaiStatus === 'not_yet').length,
    };
  }, [applications]);

  const handleSaveReview = async (id: string) => {
    const draft = drafts[id];
    if (!draft) return;
    setSavingId(id);
    try {
      const res = await fetch('/api/partners', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-pin': '8825',
        },
        body: JSON.stringify({
          id,
          status: draft.status,
          adminPublicNote: draft.adminPublicNote,
          adminInternalNote: draft.adminInternalNote,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        onShowToast?.(data?.error || 'Could not save review update.', true);
        return;
      }
      const nextList: PartnerApplicationRecord[] = data.applications || applications;
      setApplications(nextList);
      syncPendingCount(nextList);
      onShowToast?.(`Updated ${id} -> ${PARTNER_STATUS_LABELS[draft.status]}`);
    } catch {
      onShowToast?.('Failed to save review update.', true);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6 text-left">
      {/* KPI SUMMARY STRIP */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Requests', value: stats.total, tone: 'bg-white border-[#EAE6DF] text-zinc-950' },
          { label: 'Pending Review', value: stats.pending, tone: 'bg-amber-50 border-amber-200 text-amber-950' },
          { label: 'Approved Partners', value: stats.approved, tone: 'bg-emerald-50 border-emerald-200 text-emerald-950' },
          { label: 'Franchise Track', value: stats.franchise, tone: 'bg-[#FAF8F2] border-[#E4D9C5] text-[#144D2E]' },
          { label: 'Location Partners', value: stats.locationPartner, tone: 'bg-[#FAF8F2] border-[#E4D9C5] text-[#144D2E]' },
          { label: 'Need FSSAI Guide', value: stats.needFssaiHelp, tone: 'bg-blue-50 border-blue-200 text-blue-950' },
        ].map((kpi) => (
          <div key={kpi.label} className={`rounded-2xl border p-3.5 shadow-2xs ${kpi.tone}`}>
            <div className="text-[10px] font-black uppercase tracking-wider opacity-75">{kpi.label}</div>
            <div className="text-2xl font-black mt-1">{kpi.value}</div>
          </div>
        ))}
      </div>

      {/* HEADER & FILTER TOOLBAR */}
      <div className="bg-white border border-[#EAE6DF] rounded-2xl p-5 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-black font-heading text-zinc-950 flex items-center gap-2">
              <Store className="w-5 h-5 text-[#144D2E]" />
              <span>Franchise &amp; Cloud Kitchen Partner Requests</span>
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Review locations, daily kitchen capacity &amp; FSSAI status, then update status so applicants can track live progress.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/partner-with-us"
              target="_blank"
              rel="noreferrer"
              className="px-3 py-2 rounded-xl bg-[#FAF8F2] hover:bg-[#DCF2E3] border border-[#E4D9C5] text-xs font-bold text-[#144D2E] inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Public Portal</span>
            </a>
            <button
              type="button"
              onClick={fetchApplications}
              className="px-3.5 py-2 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-xs font-black text-[#144D2E] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-2 relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, kitchen, city, area, pincode, ID or FSSAI..."
              className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-[#FAF8F2] border border-[#E4D9C5] text-xs font-semibold focus:outline-none focus:border-[#227347]"
            />
          </div>

          <select
            value={trackFilter}
            onChange={(e) => setTrackFilter(e.target.value as any)}
            className="px-3 py-2 rounded-xl bg-[#FAF8F2] border border-[#E4D9C5] text-xs font-bold text-zinc-800"
          >
            <option value="all">All Collaboration Tracks</option>
            <option value="gym_partner">STUVVY PRO Gym Partner</option>
            <option value="franchise">Cloud Kitchen Franchise</option>
            <option value="location_partner">Location-Based Partner</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="px-3 py-2 rounded-xl bg-[#FAF8F2] border border-[#E4D9C5] text-xs font-bold text-zinc-800"
          >
            <option value="all">All Application Statuses</option>
            {ALL_PARTNER_STATUSES.map((st) => (
              <option key={st} value={st}>
                {PARTNER_STATUS_LABELS[st]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* APPLICATIONS LIST */}
      {loading ? (
        <div className="bg-white border border-[#EAE6DF] rounded-2xl p-10 text-center text-xs font-bold text-zinc-500">
          Loading franchise &amp; partner applications...
        </div>
      ) : filteredApps.length === 0 ? (
        <div className="bg-white border border-[#EAE6DF] rounded-2xl p-10 text-center space-y-2">
          <AlertCircle className="w-7 h-7 text-zinc-300 mx-auto" />
          <div className="text-sm font-bold text-zinc-700">No Matching Applications</div>
          <p className="text-xs text-zinc-500">
            New applications submitted on /partner-with-us will appear here automatically with live alerts.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredApps.map((app) => {
            const draft = drafts[app.id] || {
              status: app.status,
              adminPublicNote: app.adminPublicNote || '',
              adminInternalNote: app.adminInternalNote || '',
            };
            const updateDraft = (patch: Partial<typeof draft>) =>
              setDrafts((prev) => ({
                ...prev,
                [app.id]: { ...draft, ...patch },
              }));

            return (
              <div
                key={app.id}
                className="bg-white border border-[#EAE6DF] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-5"
              >
                {/* TOP HEADER */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-zinc-100 pb-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-mono font-black px-2.5 py-0.5 rounded-lg bg-[#FAF8F2] border border-[#E4D9C5] text-[#144D2E]">
                        {app.id}
                      </span>
                      <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0]">
                        {PARTNER_TRACK_LABELS[app.applicationType]}
                      </span>
                      <span
                        className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${
                          STATUS_BADGE_MAP[app.status]
                        }`}
                      >
                        {PARTNER_STATUS_LABELS[app.status]}
                      </span>
                    </div>

                    <div className="text-base font-black text-zinc-950 pt-1">
                      {app.applicantName}
                      {app.businessOrKitchenName && (
                        <span className="text-zinc-500 font-bold"> • {app.businessOrKitchenName}</span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600 font-semibold">
                      <a
                        href={`tel:+91${app.mobileNumber}`}
                        className="inline-flex items-center gap-1 text-[#144D2E] hover:underline"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>+91 {app.mobileNumber}</span>
                      </a>
                      {app.email && (
                        <a
                          href={`mailto:${app.email}`}
                          className="inline-flex items-center gap-1 hover:underline"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>{app.email}</span>
                        </a>
                      )}
                      <span className="inline-flex items-center gap-1 text-zinc-500">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Applied: {formatIstShortDate(app.createdAt)}</span>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <a
                      href={`https://wa.me/91${app.whatsappNumber || app.mobileNumber}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs font-bold"
                    >
                      WhatsApp Applicant
                    </a>
                  </div>
                </div>

                {/* STRUCTURED DETAILS GRID */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  {/* LOCATION */}
                  <div className="p-4 rounded-2xl bg-[#FAF8F2] border border-[#E4D9C5] space-y-1.5">
                    <div className="text-[10px] font-black uppercase text-[#8C5B12] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>Location &amp; Coverage</span>
                    </div>
                    <div className="font-bold text-zinc-900">
                      {app.primaryArea}, {app.city}, {app.state}{app.pincode ? ` (${app.pincode})` : ''}
                    </div>
                    <div className="text-zinc-600">{app.fullAddress}</div>
                    {app.mapLocationUrl && (
                      <div className="pt-1">
                        <a
                          href={app.mapLocationUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#144D2E] hover:underline"
                        >
                          <MapPin className="w-3 h-3 text-[#C2410C]" />
                          <span>Open Map Location</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    )}
                    {app.applicationType === 'gym_partner' ? (
                      <div className="pt-1.5 mt-1.5 border-t border-[#E4D9C5] space-y-1">
                        <div className="text-[10px] font-black uppercase text-[#C2410C]">
                          Gym Reception Scanner URL
                        </div>
                        <div className="font-mono text-[10.5px] text-[#144D2E] break-all select-all">
                          {app.scannerUrl ||
                            `https://stuvvy.in/pro?gym=${encodeURIComponent(app.businessOrKitchenName || app.applicantName)}&loc=${encodeURIComponent(`${app.primaryArea}, ${app.city}`)}&partner=${encodeURIComponent(app.id)}`}
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="text-zinc-700 pt-1">
                          <strong>Serviceable Areas:</strong> {app.serviceableAreas.join(', ')}
                        </div>
                        <div className="text-zinc-700">
                          <strong>Radius:</strong> {app.deliveryRadiusKm}
                        </div>
                      </>
                    )}
                  </div>

                  {/* KITCHEN & DELIVERY */}
                  <div className="p-4 rounded-2xl bg-[#FAF8F2] border border-[#E4D9C5] space-y-1.5">
                    <div className="text-[10px] font-black uppercase text-[#8C5B12] flex items-center gap-1.5">
                      <ChefHat className="w-3.5 h-3.5" />
                      <span>Kitchen &amp; Operations</span>
                    </div>
                    <div className="font-bold text-zinc-900">
                      {KITCHEN_READINESS_LABELS[app.kitchenReadiness]}
                    </div>
                    <div className="text-zinc-700">
                      <strong>Background:</strong> {app.experienceBackground}
                    </div>
                    <div className="text-zinc-700">
                      <strong>Capacity:</strong> {app.dailyMealCapacity}
                      {app.kitchenAreaSqFt ? ` • ${app.kitchenAreaSqFt}` : ''}
                    </div>
                    <div className="text-zinc-700">
                      <strong>Sessions:</strong> {app.mealSessions.join(', ')}
                    </div>
                    <div className="text-zinc-700 flex items-center gap-1">
                      <Truck className="w-3.5 h-3.5 text-[#227347] shrink-0" />
                      <span>
                        {RIDER_AVAILABILITY_LABELS[app.riderAvailability]}
                        {app.riderCount ? ` (${app.riderCount})` : ''}
                      </span>
                    </div>
                    {app.investmentCapacity && (
                      <div className="text-zinc-700">
                        <strong>Budget/Investment:</strong> {app.investmentCapacity}
                      </div>
                    )}
                  </div>

                  {/* FSSAI & COMPLIANCE */}
                  <div className="p-4 rounded-2xl bg-[#FAF8F2] border border-[#E4D9C5] space-y-1.5">
                    <div className="text-[10px] font-black uppercase text-[#8C5B12] flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>FSSAI &amp; Compliance</span>
                    </div>
                    <div
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-black border ${
                        app.fssaiStatus === 'have_fssai'
                          ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                          : app.fssaiStatus === 'applied'
                          ? 'bg-amber-50 text-amber-900 border-amber-200'
                          : 'bg-blue-50 text-blue-900 border-blue-200'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{FSSAI_STATUS_LABELS[app.fssaiStatus]}</span>
                    </div>
                    {app.fssaiNumber && (
                      <div className="font-mono font-bold text-zinc-900 pt-1">
                        FSSAI #: {app.fssaiNumber}
                        {app.fssaiExpiryDate ? ` (Valid till ${app.fssaiExpiryDate})` : ''}
                      </div>
                    )}
                    {app.gstNumber && (
                      <div className="font-mono text-zinc-700">GST: {app.gstNumber}</div>
                    )}
                    {app.notes && (
                      <div className="text-zinc-600 pt-1 border-t border-[#E4D9C5]/70">
                        <strong>Notes:</strong> {app.notes}
                      </div>
                    )}
                  </div>
                </div>

                {/* ADMIN REVIEW WORKFLOW */}
                <div className="p-4 rounded-2xl bg-[#F4F9F5] border border-[#CBE0D2] space-y-3">
                  <div className="text-xs font-black text-[#144D2E]">
                    Admin Review &amp; Applicant Tracker Update
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[10px] font-black uppercase text-zinc-600 mb-1">
                        Review Stage
                      </label>
                      <select
                        value={draft.status}
                        onChange={(e) =>
                          updateDraft({ status: e.target.value as PartnerApplicationStatus })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#CBE0D2] text-xs font-black text-zinc-900"
                      >
                        {ALL_PARTNER_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {PARTNER_STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-black uppercase text-zinc-600 mb-1">
                        Remarks Shown on Public Tracker
                      </label>
                      <input
                        type="text"
                        value={draft.adminPublicNote}
                        onChange={(e) => updateDraft({ adminPublicNote: e.target.value })}
                        placeholder="e.g. Kitchen inspection scheduled for Friday 11 AM"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#CBE0D2] text-xs font-medium"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-black uppercase text-zinc-600 mb-1">
                        Private Internal Admin Note (Hidden from Applicant)
                      </label>
                      <input
                        type="text"
                        value={draft.adminInternalNote}
                        onChange={(e) => updateDraft({ adminInternalNote: e.target.value })}
                        placeholder="Internal evaluation / margin notes"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#CBE0D2] text-xs font-medium"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-zinc-500">
                      Last updated: {formatIstShortDate(app.updatedAt)}
                    </span>
                    <button
                      type="button"
                      disabled={savingId === app.id}
                      onClick={() => handleSaveReview(app.id)}
                      className="px-4 py-2 rounded-xl bg-[#144D2E] hover:bg-[#0F3B22] disabled:bg-zinc-400 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{savingId === app.id ? 'Saving...' : 'Save Review Update'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
