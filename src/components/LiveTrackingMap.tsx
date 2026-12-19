'use client';

import React, { useEffect, useRef } from 'react';
import 'leaflet/dist/leaflet.css';

export interface MapPinItem {
  id: string;
  label: string;
  sublabel?: string;
  lat: number;
  lng: number;
  kind: 'executive' | 'customer' | 'kitchen';
  isLive?: boolean;
}

interface LiveTrackingMapProps {
  pins: MapPinItem[];
  drawRouteLine?: boolean;
  heightClassName?: string;
  focusPinId?: string | null;
}

export const LiveTrackingMap: React.FC<LiveTrackingMapProps> = ({
  pins,
  drawRouteLine = false,
  heightClassName = 'h-64 sm:h-80',
  focusPinId = null,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const layerGroupRef = useRef<any>(null);
  const leafletRef = useRef<any>(null);

  useEffect(() => {
    let mounted = true;

    async function initMap() {
      if (!containerRef.current || mapRef.current) return;
      const L = (await import('leaflet')).default;
      if (!mounted || !containerRef.current) return;

      leafletRef.current = L;

      const defaultCenter: [number, number] =
        pins.length > 0 ? [pins[0].lat, pins[0].lng] : [11.0168, 76.9558];

      const map = L.map(containerRef.current, {
        center: defaultCenter,
        zoom: 13,
        zoomControl: true,
        attributionControl: true,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      const group = L.layerGroup().addTo(map);
      mapRef.current = map;
      layerGroupRef.current = group;
      renderPins();
    }

    function renderPins() {
      const L = leafletRef.current;
      const map = mapRef.current;
      const group = layerGroupRef.current;
      if (!L || !map || !group) return;

      group.clearLayers();
      if (pins.length === 0) return;

      const bounds: Array<[number, number]> = [];
      let execPin: MapPinItem | undefined;
      let custPin: MapPinItem | undefined;

      for (const pin of pins) {
        bounds.push([pin.lat, pin.lng]);
        if (pin.kind === 'executive') execPin = pin;
        if (pin.kind === 'customer') custPin = pin;

        const isExec = pin.kind === 'executive';
        const bg = isExec
          ? pin.isLive
            ? '#155E34'
            : '#525B55'
          : pin.kind === 'customer'
          ? '#EA7317'
          : '#183B2B';
        const ring = isExec && pin.isLive ? 'box-shadow:0 0 0 6px rgba(30,142,62,0.28);' : '';
        const emoji = isExec ? '🛵' : pin.kind === 'customer' ? '📍' : '🏠';

        const icon = L.divIcon({
          className: 'stuvvy-map-pin',
          html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
            <div style="background:${bg};color:#fff;border:2px solid #fff;border-radius:9999px;padding:4px 10px;font-size:11px;font-weight:800;white-space:nowrap;${ring}box-shadow:0 4px 12px rgba(0,0,0,0.22);">
              ${emoji} ${pin.label}
            </div>
            <div style="width:2px;height:6px;background:${bg};"></div>
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        const marker = L.marker([pin.lat, pin.lng], { icon }).addTo(group);
        if (pin.sublabel) {
          marker.bindPopup(
            `<div style="font-family:system-ui,sans-serif;font-size:12px;"><strong>${pin.label}</strong><br/><span style="color:#525B55;">${pin.sublabel}</span></div>`
          );
        }
      }

      if (drawRouteLine && execPin && custPin) {
        L.polyline(
          [
            [execPin.lat, execPin.lng],
            [custPin.lat, custPin.lng],
          ],
          {
            color: '#183B2B',
            weight: 3,
            dashArray: '6, 8',
            opacity: 0.75,
          }
        ).addTo(group);
      }

      if (focusPinId) {
        const target = pins.find((p) => p.id === focusPinId);
        if (target) {
          map.setView([target.lat, target.lng], 14, { animate: true });
          return;
        }
      }

      if (bounds.length === 1) {
        map.setView(bounds[0], 14, { animate: true });
      } else if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [42, 42], maxZoom: 14 });
      }
    }

    initMap().then(() => renderPins());

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!L || !map || !group) return;

    group.clearLayers();
    if (pins.length === 0) return;

    const bounds: Array<[number, number]> = [];
    let execPin: MapPinItem | undefined;
    let custPin: MapPinItem | undefined;

    for (const pin of pins) {
      bounds.push([pin.lat, pin.lng]);
      if (pin.kind === 'executive') execPin = pin;
      if (pin.kind === 'customer') custPin = pin;

      const isExec = pin.kind === 'executive';
      const bg = isExec
        ? pin.isLive
          ? '#155E34'
          : '#525B55'
        : pin.kind === 'customer'
        ? '#EA7317'
        : '#183B2B';
      const ring = isExec && pin.isLive ? 'box-shadow:0 0 0 6px rgba(30,142,62,0.28);' : '';
      const emoji = isExec ? '🛵' : pin.kind === 'customer' ? '📍' : '🏠';

      const icon = L.divIcon({
        className: 'stuvvy-map-pin',
        html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
          <div style="background:${bg};color:#fff;border:2px solid #fff;border-radius:9999px;padding:4px 10px;font-size:11px;font-weight:800;white-space:nowrap;${ring}box-shadow:0 4px 12px rgba(0,0,0,0.22);">
            ${emoji} ${pin.label}
          </div>
          <div style="width:2px;height:6px;background:${bg};"></div>
        </div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([pin.lat, pin.lng], { icon }).addTo(group);
      if (pin.sublabel) {
        marker.bindPopup(
          `<div style="font-family:system-ui,sans-serif;font-size:12px;"><strong>${pin.label}</strong><br/><span style="color:#525B55;">${pin.sublabel}</span></div>`
        );
      }
    }

    if (drawRouteLine && execPin && custPin) {
      L.polyline(
        [
          [execPin.lat, execPin.lng],
          [custPin.lat, custPin.lng],
        ],
        {
          color: '#183B2B',
          weight: 3,
          dashArray: '6, 8',
          opacity: 0.75,
        }
      ).addTo(group);
    }

    if (focusPinId) {
      const target = pins.find((p) => p.id === focusPinId);
      if (target) {
        map.setView([target.lat, target.lng], 14, { animate: true });
        return;
      }
    }

    if (bounds.length === 1) {
      map.setView(bounds[0], 14, { animate: true });
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [42, 42], maxZoom: 14 });
    }
  }, [pins, drawRouteLine, focusPinId]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={`w-full ${heightClassName} rounded-2xl overflow-hidden border border-[#E2DDD2] bg-[#FAF8F4] z-0 relative`}
    />
  );
};
