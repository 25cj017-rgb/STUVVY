'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  MapPin,
  Navigation,
  RefreshCw,
  Phone,
  CheckCircle2,
  Clock,
  Users,
  ExternalLink,
  Radio,
  Copy,
  Check,
} from 'lucide-react';
import { LiveTrackingMap, MapPinItem } from './LiveTrackingMap';

interface FleetExecutiveItem {
  executiveId: string;
  executiveName: string;
  executiveMobile: string;
  areas: string[];
  active: boolean;
  assignedCustomersCount: number;
  deliveredTodayCount: number;
  attendanceStatus: string;
  checkInTime: string | null;
  freshness: 'live' | 'recent' | 'offline';
  traccarEndpointHint: string | null;
  location: {
    lat: number;
    lng: number;
    accuracy?: number;
    speed?: number | null;
    mealSession?: string;
    isSharing: boolean;
    source: string;
    updatedAt: string;
  } | null;
}

function formatTimeAgo(iso?: string): string {
  if (!iso) return 'No signal yet';
  const diffSec = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.round(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  return `${hrs}h ago`;
}

export const AdminLiveFleetTracker: React.FC<{ onShowToast?: (msg: string) => void; embedded?: boolean }> = ({
  onShowToast,
  embedded = false,
}) => {
  const [fleet, setFleet] = useState<FleetExecutiveItem[]>([]);
  const [liveCount, setLiveCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [focusExecId, setFocusExecId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fetchFleet = async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const res = await fetch('/api/admin/live-fleet', {
        cache: 'no-store',
        headers: { 'x-admin-pin': '8825' },
      });
      const data = await res.json();
      if (data?.success) {
        setFleet(data.fleet || []);
        setLiveCount(data.liveCount || 0);
      }
    } catch {
      // ignore transient network errors during background poll
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchFleet();
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        fetchFleet(true);
      }
    }, 12000);
    return () => clearInterval(timer);
  }, []);

  const mapPins: MapPinItem[] = useMemo(() => {
    const out: MapPinItem[] = [];
    for (const item of fleet) {
      if (item.location && Number.isFinite(item.location.lat) && Number.isFinite(item.location.lng)) {
        out.push({
          id: item.executiveId,
          label: item.executiveName,
          sublabel: `${item.freshness.toUpperCase()} • ${formatTimeAgo(item.location.updatedAt)} • ${item.location.mealSession || 'Route'}`,
          lat: item.location.lat,
          lng: item.location.lng,
          kind: 'executive',
          isLive: item.freshness === 'live',
        });
      }
    }
    if (out.length === 0) {
      out.push({
        id: 'coimbatore-kitchen',
        label: 'Stuvvy Central Kitchen',
        sublabel: 'Coimbatore Service Hub — Waiting for rider GPS pings',
        lat: 11.0168,
        lng: 76.9558,
        kind: 'kitchen',
      });
    }
    return out;
  }, [fleet]);

  const handleCopyTraccarUrl = async (item: FleetExecutiveItem) => {
    if (!item.traccarEndpointHint) return;
    const fullUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${item.traccarEndpointHint}`
        : `https://stuvvy.in${item.traccarEndpointHint}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedId(item.executiveId);
      onShowToast?.(`Copied Traccar GPS URL for ${item.executiveName}`);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      onShowToast?.(fullUrl);
    }
  };

  return (
    <div className="space-y-4 text-left">
      {/* Header Banner */}
      <div
        className={`bg-white rounded-2xl border border-[#EAE6DF] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          embedded ? 'p-4 sm:p-5' : 'p-5 sm:p-6'
        }`}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EAF7EE] border border-[#C9E7D2] text-[#134E26] text-[10px] font-black uppercase tracking-wider">
              <Radio className="w-3 h-3 text-[#1E8E3E]" />
              <span>100% Free OpenStreetMap Live Tracker</span>
            </span>
            <span className="text-[11px] font-bold text-[#6B726C]">
              Auto-refreshes every 12s
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-black font-heading text-[#181A18] flex items-center gap-2">
            <Navigation className="w-4 h-4 sm:w-5 sm:h-5 text-[#0B261A]" />
            <span>Live Delivery Executive GPS Map</span>
          </h3>
          <p className="text-xs text-[#6B726C]">
            Track all delivery riders in real time alongside today&apos;s shift check-ins when they enable live GPS in their Delivery Dashboard or Traccar Client app.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          <div className="px-3.5 py-2 rounded-xl bg-[#EAF7EE] border border-[#C9E7D2] text-xs font-black text-[#134E26]">
            {liveCount}/{fleet.length} Live Now
          </div>
          <button
            type="button"
            onClick={() => fetchFleet(false)}
            disabled={refreshing}
            className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Map + Fleet List Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Executive Roster */}
        <div className="lg:col-span-5 space-y-3">
          {loading ? (
            <div className="bg-white rounded-2xl border border-[#EAE6DF] p-6 text-center text-xs font-bold text-[#6B726C]">
              Loading live rider locations...
            </div>
          ) : fleet.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#EAE6DF] p-6 text-center text-xs text-[#6B726C]">
              No active delivery executives found.
            </div>
          ) : (
            fleet.map((exec) => {
              const isLive = exec.freshness === 'live';
              const isRecent = exec.freshness === 'recent';
              const isFocused = focusExecId === exec.executiveId;

              return (
                <div
                  key={exec.executiveId}
                  onClick={() => exec.location && setFocusExecId(exec.executiveId)}
                  className={`bg-white rounded-2xl border p-4 space-y-3 transition-all ${
                    exec.location ? 'cursor-pointer' : ''
                  } ${
                    isFocused
                      ? 'border-[#82CAA0] ring-2 ring-[#0B261A]/15 shadow-md'
                      : 'border-[#EAE6DF] hover:border-[#D49B35]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-heading font-black text-sm text-[#181A18]">
                          {exec.executiveName}
                        </span>
                        <span
                          className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${
                            isLive
                              ? 'bg-[#EAF7EE] text-[#134E26] border border-[#C9E7D2]'
                              : isRecent
                              ? 'bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]'
                              : 'bg-zinc-100 text-zinc-600 border border-zinc-200'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isLive ? 'bg-[#1E8E3E] animate-pulse' : isRecent ? 'bg-amber-500' : 'bg-zinc-400'
                            }`}
                          />
                          <span>{isLive ? 'Live GPS' : isRecent ? 'Recent' : 'Offline'}</span>
                        </span>
                        <span
                          className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                            exec.attendanceStatus === 'present'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : exec.attendanceStatus === 'half_day'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : exec.attendanceStatus === 'absent'
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : 'bg-zinc-50 text-zinc-500 border border-zinc-200'
                          }`}
                        >
                          {exec.attendanceStatus === 'present'
                            ? `Present${exec.checkInTime ? ` • ${exec.checkInTime}` : ''}`
                            : exec.attendanceStatus === 'half_day'
                            ? 'Half Day'
                            : exec.attendanceStatus === 'absent'
                            ? 'Absent'
                            : 'Not Checked In'}
                        </span>
                      </div>

                      <div className="text-[11px] text-[#525B55] font-semibold mt-0.5 flex items-center gap-2 flex-wrap">
                        <span>+91 {exec.executiveMobile}</span>
                        <span>•</span>
                        <span className="truncate">{exec.areas.join(', ') || 'Coimbatore'}</span>
                      </div>
                    </div>

                    <a
                      href={`tel:+91${exec.executiveMobile}`}
                      onClick={(e) => e.stopPropagation()}
                      className="w-8 h-8 rounded-xl bg-[#EAF7EE] text-[#134E26] border border-[#C9E7D2] flex items-center justify-center shrink-0 hover:bg-[#DCF1E3]"
                      title="Call Executive"
                    >
                      <Phone className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[11px] bg-[#FBF7EE] rounded-xl p-2.5 border border-[#EAE6DF]">
                    <div>
                      <span className="text-[9px] font-bold uppercase text-[#777B70] block">Last Signal</span>
                      <span className="font-bold text-[#181A18] flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[#0B261A]" />
                        <span>{formatTimeAgo(exec.location?.updatedAt)}</span>
                      </span>
                    </div>
                    <div>
                      <span className="text-[9px] font-bold uppercase text-[#777B70] block">Assigned</span>
                      <span className="font-bold text-[#181A18] flex items-center gap-1">
                        <Users className="w-3 h-3 text-[#0B261A]" />
                        <span>{exec.assignedCustomersCount} cust</span>
                      </span>
                    </div>
                    <div>
                      <span className="text-[9px] font-bold uppercase text-[#777B70] block">Done Today</span>
                      <span className="font-bold text-[#134E26] flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{exec.deliveredTodayCount}</span>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5 text-[11px]">
                    {exec.location ? (
                      <a
                        href={`https://www.google.com/maps?q=${exec.location.lat},${exec.location.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 font-bold text-[#0B261A] hover:underline"
                      >
                        <MapPin className="w-3 h-3 text-[#EA7317]" />
                        <span>Open Pin ({exec.location.lat.toFixed(4)}, {exec.location.lng.toFixed(4)})</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="text-[#777B70]">Waiting for rider to start GPS</span>
                    )}

                    {exec.traccarEndpointHint && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopyTraccarUrl(exec);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-bold text-[10px] cursor-pointer"
                        title="Copy webhook URL for free Traccar Client mobile app"
                      >
                        {copiedId === exec.executiveId ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
                            <span>Copied URL</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Traccar App URL</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right: Interactive OpenStreetMap Canvas */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#EAE6DF] p-3 sm:p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap px-1">
            <span className="text-xs font-extrabold text-[#0B261A]">
              Coimbatore Fleet Live View
            </span>
            {focusExecId && (
              <button
                type="button"
                onClick={() => setFocusExecId(null)}
                className="text-[11px] font-bold text-[#EA7317] hover:underline cursor-pointer"
              >
                Show All Riders
              </button>
            )}
          </div>
          <LiveTrackingMap
            pins={mapPins}
            heightClassName="h-[360px] sm:h-[460px]"
            focusPinId={focusExecId}
          />
          <p className="text-[11px] text-[#6B726C] px-1">
            Powered by OpenStreetMap &amp; Leaflet (₹0/month). For continuous background GPS even when riders lock their phone screen, install the free <strong>Traccar Client</strong> app and paste the rider&apos;s Traccar App URL.
          </p>
        </div>
      </div>
    </div>
  );
};
