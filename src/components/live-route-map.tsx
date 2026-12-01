"use client";

import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import type {
  Map as LeafletMap,
  Marker,
  Polyline,
} from "leaflet";
import type { LatLngTuple } from "@/lib/location";

type LeafletModule = typeof import("leaflet");

function providerIcon(L: LeafletModule) {
  return L.divIcon({
    className: "fh-map-icon",
    html: `<div style="display:grid;place-items:center;width:46px;height:46px;border-radius:9999px;background:linear-gradient(135deg,#2563eb,#0ea5e9);border:3px solid #fff;box-shadow:0 10px 24px rgba(37,99,235,.45);font-size:23px;line-height:1;">🛵</div>`,
    iconSize: [46, 46],
    iconAnchor: [23, 23],
  });
}

function destinationIcon(L: LeafletModule) {
  return L.divIcon({
    className: "fh-map-icon",
    html: `<div style="display:grid;place-items:center;width:40px;height:40px;border-radius:9999px;background:#059669;border:3px solid #fff;box-shadow:0 8px 18px rgba(5,150,105,.35);font-size:19px;line-height:1;">🏠</div>`,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
  });
}

export function LiveRouteMap({
  provider,
  destination,
  routeCoordinates,
  className = "h-72 w-full",
}: {
  provider: { latitude: number; longitude: number };
  destination: { latitude: number; longitude: number; label?: string | null };
  routeCoordinates: LatLngTuple[];
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const leafletRef = useRef<LeafletModule | null>(null);
  const bikeRef = useRef<Marker | null>(null);
  const homeRef = useRef<Marker | null>(null);
  const lineRef = useRef<Polyline | null>(null);
  const lastPositionRef = useRef<LatLngTuple | null>(null);
  const rafRef = useRef<number | null>(null);
  const routeKeyRef = useRef("");
  const [ready, setReady] = useState(false);

  // สร้างแผนที่ครั้งเดียว
  useEffect(() => {
    let cancelled = false;
    let map: LeafletMap | null = null;
    let observer: ResizeObserver | null = null;

    void import("leaflet").then((mod) => {
      if (cancelled || !containerRef.current) return;
      const L = (mod as unknown as { default?: LeafletModule }).default ?? mod;

      map = L.map(containerRef.current, {
        zoomControl: false,
        scrollWheelZoom: false,
        zoomSnap: 0.5,
      }).setView([provider.latitude, provider.longitude], 15);

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
      }).addTo(map);

      L.control.zoom({ position: "bottomright" }).addTo(map);
      map.attributionControl.setPrefix(false);

      mapRef.current = map;
      leafletRef.current = L;
      setReady(true);

      observer = new ResizeObserver(() => map?.invalidateSize());
      observer.observe(containerRef.current);
    });

    return () => {
      cancelled = true;
      observer?.disconnect();
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      map?.remove();
      mapRef.current = null;
      leafletRef.current = null;
      bikeRef.current = null;
      homeRef.current = null;
      lineRef.current = null;
      routeKeyRef.current = "";
      setReady(false);
    };
    // ตำแหน่งเริ่มต้นใช้ตอนสร้างแผนที่เท่านั้น หลังจากนั้น sync ด้วย effect ด้านล่าง
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // อัปเดต marker/เส้นทางเมื่อตำแหน่งหรือเส้นทางเปลี่ยน
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!ready || !L || !map) return;

    // marker ช่าง + อนิเมชันเลื่อนตำแหน่ง
    if (!bikeRef.current) {
      bikeRef.current = L.marker([provider.latitude, provider.longitude], {
        icon: providerIcon(L),
        zIndexOffset: 600,
        keyboard: false,
        title: "ตำแหน่งช่าง",
      }).addTo(map);
      lastPositionRef.current = [provider.latitude, provider.longitude];
    } else {
      const from = lastPositionRef.current ?? [
        provider.latitude,
        provider.longitude,
      ];
      const to: LatLngTuple = [provider.latitude, provider.longitude];
      if (from[0] !== to[0] || from[1] !== to[1]) {
        const marker = bikeRef.current;
        if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
        const startedAt = performance.now();
        const duration = 900;
        const step = (timestamp: number) => {
          const progress = Math.min(1, (timestamp - startedAt) / duration);
          const eased = 1 - (1 - progress) ** 3;
          marker.setLatLng([
            from[0] + (to[0] - from[0]) * eased,
            from[1] + (to[1] - from[1]) * eased,
          ]);
          if (progress < 1) {
            rafRef.current = requestAnimationFrame(step);
          }
        };
        rafRef.current = requestAnimationFrame(step);
        lastPositionRef.current = to;
      }
    }

    // marker จุดนัดหมาย
    if (!homeRef.current) {
      homeRef.current = L.marker(
        [destination.latitude, destination.longitude],
        {
          icon: destinationIcon(L),
          keyboard: false,
          title: destination.label ?? "จุดนัดหมาย",
        },
      ).addTo(map);
    } else {
      homeRef.current.setLatLng([destination.latitude, destination.longitude]);
    }

    // เส้นทาง
    const points =
      routeCoordinates.length > 1
        ? routeCoordinates
        : ([
            [provider.latitude, provider.longitude],
            [destination.latitude, destination.longitude],
          ] satisfies LatLngTuple[]);

    if (!lineRef.current) {
      lineRef.current = L.polyline(points, {
        color: "#2563eb",
        weight: 6,
        opacity: 0.9,
        lineCap: "round",
        lineJoin: "round",
      }).addTo(map);
    } else {
      lineRef.current.setLatLngs(points);
    }

    // zoom ให้เห็นทั้งเส้นทางเมื่อเส้นทางเปลี่ยน (ไม่กระตุกทุกวินาที)
    const routeKey = `${points[0]?.join(",")}|${points.at(-1)?.join(",")}|${points.length}`;
    if (routeKeyRef.current !== routeKey) {
      routeKeyRef.current = routeKey;
      const bounds = L.latLngBounds(points);
      if (bounds.isValid()) {
        map.flyToBounds(bounds, {
          padding: [42, 42],
          maxZoom: 16,
          duration: 0.7,
        });
      }
    }
  }, [
    ready,
    provider.latitude,
    provider.longitude,
    destination.latitude,
    destination.longitude,
    destination.label,
    routeCoordinates,
  ]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
      <div
        ref={containerRef}
        className={className}
        role="application"
        aria-label="แผนที่ติดตามตำแหน่งช่าง"
      />
      {!ready ? (
        <div className="absolute inset-0 grid place-items-center bg-slate-100 text-xs text-slate-500">
          กำลังโหลดแผนที่...
        </div>
      ) : null}
    </div>
  );
}
