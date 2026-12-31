'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  Clock,
  CheckCircle2,
  Radio,
  Truck,
  ExternalLink,
  MessageSquare,
  Ticket,
  X,
} from 'lucide-react';
import { LiveTrackingMap, MapPinItem } from './LiveTrackingMap';
import { CustomerSupportTicketWidget } from './CustomerSupportTicketWidget';

interface TrackDeliveryResponse {
  success: boolean;
  date?: string;
  mealSession?: 'Breakfast' | 'Lunch' | 'Dinner';
  deliveryStatus?: string;
  outForDeliveryAt?: string | null;
  todayMealStatuses?: Array<{
    mealSession: string;
    status: string;
    isPaused?: boolean;
    deliveredAt?: string | null;
  }>;
  isCancelled?: boolean;
  isPaused?: boolean;
  executive?: {
    id: string;
    name: string;
    mobile: string;
    areas: string[];
    isOverride: boolean;
  } | null;
  destinationZone?: {
    lat: number;
    lng: number;
    label: string;
  };
  trackingAvailable?: boolean;
  freshness?: 'live' | 'recent' | 'offline';
  distanceKm?: number | null;
  etaMinutes?: number | null;
  riderLocation?: {
    lat: number;
    lng: number;
    updatedAt: string;
    mealSession?: string;
    speed?: number | null;
  } | null;
  message?: string;
}

interface CustomerLiveTrackCardProps {
  customerName: string;
  customerMobile: string;
}

function formatUpdatedAgo(iso?: string): string {
  if (!iso) return '';
  const secs = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (secs < 60) return `${secs}s ago`;
  return `${Math.round(secs / 60)}m ago`;
}

export const CustomerLiveTrackCard: React.FC<CustomerLiveTrackCardProps> = ({
  customerName,
  customerMobile,
}) => {
  const [data, setData] = useState<TrackDeliveryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showLiveSupportModal, setShowLiveSupportModal] = useState(false);

  const cleanMob = (customerMobile || '').replace(/\D/g, '').slice(-10);

  const fetchTracking = async (silent = false) => {
    if (!cleanMob) {
      setLoading(false);
      return;
    }
    if (!silent) setRefreshing(true);
    try {
      const qs = new URLSearchParams({ mobile: cleanMob, name: customerName || '' });
      const res = await fetch(`/api/customer/track-delivery?${qs.toString()}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (json?.success) {
        setData(json);
      }
    } catch {
      // ignore silent polling failures
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchTracking(false);
    const interval = setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        fetchTracking(true);
      }
    }, 12000);
    return () => clearInterval(interval);
  }, [cleanMob, customerName]);

  const mapPins: MapPinItem[] = useMemo(() => {
    if (!data) return [];
    const list: MapPinItem[] = [];
    if (data.trackingAvailable && data.riderLocation && data.executive) {
      list.push({
        id: data.executive.id,
        label: data.executive.name,
        sublabel: `Your Delivery Executive • Updated ${formatUpdatedAgo(data.riderLocation.updatedAt)}`,
        lat: data.riderLocation.lat,
        lng: data.riderLocation.lng,
        kind: 'executive',
        isLive: data.freshness === 'live',
      });
    }
    if (data.destinationZone) {
      list.push({
        id: 'customer-zone',
        label: data.destinationZone.label || 'Your Delivery Area',
        sublabel: 'Delivery Destination Area',
        lat: data.destinationZone.lat,
        lng: data.destinationZone.lng,
        kind: 'customer',
      });
    }
    return list;
  }, [data]);

  if (loading && !data) {
    return (
      <div className="bg-white border border-[#E4D9C5] rounded-2xl p-5 text-xs font-bold text-[#6B726C]">
        Checking live delivery status...
      </div>
    );
  }

  if (!data || data.isCancelled) return null;

  const statusRaw = (data.deliveryStatus || 'pending').toLowerCase();
  const statusLabel = data.isPaused
    ? `${data.mealSession} Paused`
    : statusRaw === 'delivered'
    ? 'Delivered'
    : statusRaw === 'out_for_delivery'
    ? 'Out for Delivery'
    : 'Preparing / Scheduled';

  const statusTone = data.isPaused
    ? 'bg-amber-50 text-amber-900 border-amber-200'
    : statusRaw === 'delivered'
    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
    : statusRaw === 'out_for_delivery'
    ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-[#82CAA0] animate-pulse'
    : 'bg-[#FBF7EE] text-[#0B261A] border-[#E4D9C5]';

  return (
    <div className="bg-white border border-[#E4D9C5] rounded-2xl p-4 sm:p-6 shadow-xs space-y-4 text-left">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F2E9D5] pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#FEF0C7] border border-[#E6C26B] text-[#6E470A]">
              <Truck className="w-3 h-3" />
              <span>Live Tracking of Food</span>
            </span>
            <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border ${statusTone}`}>
              {data.mealSession} • {statusLabel}
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-black font-heading text-[#0B261A]">
            {data.executive
              ? `Executive: ${data.executive.name}`
              : 'Delivery Route Assignment'}
          </h3>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {data.executive?.mobile && (
            <a
              href={`tel:+91${data.executive.mobile}`}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#EAF7EE] hover:bg-[#DCF1E3] text-[#134E26] border border-[#C9E7D2] text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Call Rider</span>
            </a>
          )}
          <button
            type="button"
            onClick={() => fetchTracking(false)}
            disabled={refreshing}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FBF7EE] hover:bg-[#F2E9D5] border border-[#E4D9C5] text-xs font-bold text-[#0B261A] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {data.trackingAvailable && data.riderLocation && data.executive ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-[#EAF7EE] border border-[#C9E7D2]">
              <span className="text-[10px] font-bold uppercase text-[#1A5D30] flex items-center gap-1">
                <Radio className="w-3 h-3 text-[#1E8E3E]" /> Live Signal
              </span>
              <span className="font-black text-[#102A18] mt-0.5 block">
                Updated {formatUpdatedAgo(data.riderLocation.updatedAt)}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5]">
              <span className="text-[10px] font-bold uppercase text-[#6B726C] flex items-center gap-1">
                <Navigation className="w-3 h-3 text-[#0B261A]" /> Distance to Zone
              </span>
              <span className="font-black text-[#0B261A] mt-0.5 block">
                {data.distanceKm !== null && data.distanceKm !== undefined ? `~${data.distanceKm} km away` : 'On Route'}
              </span>
            </div>
            <div className={`p-3 rounded-xl border col-span-2 sm:col-span-1 ${
              statusRaw === 'out_for_delivery'
                ? 'bg-[#EAF7EE] border-[#82CAA0]/40'
                : 'bg-[#FBF7EE] border-[#E4D9C5]'
            }`}>
              <span className="text-[10px] font-bold uppercase text-[#6B726C] flex items-center justify-between gap-1">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3 h-3 text-[#EA7317]" /> Estimated Arrival
                </span>
                {statusRaw === 'out_for_delivery' && (
                  <span className="text-[9px] font-black uppercase bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] px-1.5 py-0.5 rounded-full">
                    Out for Delivery
                  </span>
                )}
              </span>
              <span className="font-black text-[#0B261A] mt-0.5 block">
                {data.etaMinutes
                  ? `~${data.etaMinutes} mins${statusRaw === 'out_for_delivery' ? ' • On the way' : ''}`
                  : statusRaw === 'out_for_delivery'
                  ? 'Out for Delivery • Arriving soon'
                  : 'Arriving soon'}
              </span>
            </div>
          </div>

          <LiveTrackingMap
            pins={mapPins}
            drawRouteLine
            heightClassName="h-56 sm:h-72"
          />

          <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] text-[#6B726C]">
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#1E8E3E]" />
              <span>Only your assigned rider&apos;s live pin is shown (Free OpenStreetMap).</span>
            </span>
            <a
              href={`https://www.google.com/maps?q=${data.riderLocation.lat},${data.riderLocation.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-[#0B261A] hover:underline inline-flex items-center gap-1"
            >
              <MapPin className="w-3 h-3 text-[#EA7317]" />
              <span>View Pin in Google Maps</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {statusRaw === 'out_for_delivery' && data.executive && (
            <div className="p-3.5 rounded-xl bg-[#EAF7EE] border border-[#82CAA0]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-black text-[#102A18]">
                <Truck className="w-4 h-4 text-[#134E26] shrink-0" />
                <span>
                  Your {data.mealSession} is OUT FOR DELIVERY with {data.executive.name}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] px-2.5 py-1 rounded-full self-start sm:self-center">
                <Clock className="w-3 h-3" /> Est. Arrival: Arriving Soon
              </span>
            </div>
          )}

          <div className="p-4 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-xs text-[#525B55] flex items-start gap-2.5">
            <MapPin className="w-4 h-4 text-[#D49B35] shrink-0 mt-0.5" />
            <div className="space-y-1 flex-1 min-w-0">
              <div className="font-extrabold text-[#0B261A]">
                {data.executive
                  ? `${data.executive.name} is assigned to your ${data.destinationZone?.label || 'Coimbatore'} route`
                  : 'Awaiting Executive Assignment'}
              </div>
              <p className="text-[11px] leading-relaxed">
                {data.isPaused
                  ? `Your ${data.mealSession} meal is currently paused for today.`
                  : statusRaw === 'out_for_delivery'
                  ? 'Your meal has left the kitchen! Live map coordinates appear automatically here as soon as rider GPS signal syncs.'
                  : 'Live map coordinates appear automatically here as soon as your delivery executive starts live GPS sharing or marks Out for Delivery.'}
              </p>
              {data.todayMealStatuses && data.todayMealStatuses.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  {data.todayMealStatuses.map((ms) => (
                    <span
                      key={ms.mealSession}
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                        ms.status === 'out_for_delivery'
                          ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-[#82CAA0]'
                          : ms.status === 'delivered'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : ms.isPaused || ms.status === 'paused'
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-white text-zinc-700 border-zinc-200'
                      }`}
                    >
                      {ms.mealSession}:{' '}
                      {ms.status === 'out_for_delivery'
                        ? 'Out for Delivery'
                        : ms.status === 'delivered'
                        ? `Delivered${ms.deliveredAt ? ` (${ms.deliveredAt})` : ''}`
                        : ms.isPaused || ms.status === 'paused'
                        ? 'Paused'
                        : 'Scheduled'}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* LIVE DELIVERY SUPPORT & TICKET STRIP */}
      <div className="pt-3 border-t border-[#F2E9D5] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="text-[11px] font-semibold text-[#525B55]">
          Need delivery updates, missing item help, or quick gate instructions?
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => setShowLiveSupportModal(true)}
            className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#F7D774]" />
            <span>Live Admin Chat</span>
          </button>
          <button
            type="button"
            onClick={() => setShowLiveSupportModal(true)}
            className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#FAF8F2] hover:bg-[#FEF0C7] border border-[#E4D9C5] text-[#6E470A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Ticket className="w-3.5 h-3.5" />
            <span>Raise Ticket</span>
          </button>
        </div>
      </div>

      {/* LIVE TRACKING SUPPORT & ADMIN CHAT MODAL */}
      {showLiveSupportModal && (
        <div
          className="fixed inset-0 z-[75] bg-black/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Live delivery support chat"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowLiveSupportModal(false);
          }}
        >
          <div className="bg-white border border-[#D49B35]/60 rounded-3xl max-w-2xl w-full shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col">
            <div className="px-5 py-3.5 bg-[#FAF8F2] border-b border-[#E4D9C5] flex items-center justify-between gap-2 shrink-0">
              <div className="text-xs font-black uppercase tracking-wider text-[#144D2E]">
                Live Delivery Tracking Support
              </div>
              <button
                type="button"
                onClick={() => setShowLiveSupportModal(false)}
                aria-label="Close delivery support chat"
                className="w-8 h-8 rounded-full bg-white border border-[#E4D9C5] text-[#0B261A] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-5 overflow-y-auto">
              <CustomerSupportTicketWidget
                compact
                customerName={customerName}
                customerMobile={cleanMob}
                initialCategory="delivery_delay"
                onRequestCloseWindow={() => setShowLiveSupportModal(false)}
                deliveryContext={{
                  mealSession: data.mealSession,
                  deliveryStatus: statusLabel,
                  executiveName: data.executive?.name,
                  executiveMobile: data.executive?.mobile,
                  etaMinutes: data.etaMinutes,
                  distanceKm: data.distanceKm,
                  zoneLabel: data.destinationZone?.label,
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
