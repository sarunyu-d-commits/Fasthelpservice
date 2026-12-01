"use client";

import { useEffect, useMemo, useState } from "react";
import { GoogleMap } from "@/components/google-map";
import { formatTime } from "@/lib/format";
import {
  formatDistance,
  googleMapsDirectionsLink,
  haversineDistanceKm,
  isProviderLocationStale,
} from "@/lib/location";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { ProviderLocation } from "@/lib/types";

export function ProviderTracking({
  bookingId,
  providerName,
  meetingPoint,
}: {
  bookingId: string;
  providerName: string;
  meetingPoint: { latitude: number; longitude: number; label?: string | null } | null;
}) {
  const [location, setLocation] = useState<ProviderLocation | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    let active = true;

    async function refresh() {
      if (document.visibilityState !== "visible") return;
      const { data } = await supabase
        .from("provider_locations")
        .select("*")
        .eq("booking_id", bookingId)
        .maybeSingle();
      if (!active || !data) return;
      const row = data as ProviderLocation;
      setLocation(row.is_sharing ? row : null);
    }

    void refresh();
    const refreshTimer = setInterval(refresh, 5_000);
    const clockTimer = setInterval(() => setNow(Date.now()), 5_000);
    document.addEventListener("visibilitychange", refresh);

    const channel = supabase
      .channel(`provider-location-${bookingId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "provider_locations",
          filter: `booking_id=eq.${bookingId}`,
        },
        (payload) => {
          if (payload.eventType === "DELETE") {
            setLocation(null);
            return;
          }
          const row = payload.new as ProviderLocation;
          setLocation(row.is_sharing ? row : null);
        },
      )
      .subscribe(() => void refresh());

    return () => {
      active = false;
      clearInterval(refreshTimer);
      clearInterval(clockTimer);
      document.removeEventListener("visibilitychange", refresh);
      void supabase.removeChannel(channel);
    };
  }, [bookingId]);

  const distance = useMemo(() => {
    if (!location || !meetingPoint) return null;
    return haversineDistanceKm(
      location.latitude,
      location.longitude,
      meetingPoint.latitude,
      meetingPoint.longitude,
    );
  }, [location, meetingPoint]);

  if (!location) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-center">
        <p className="text-sm font-medium text-slate-700">
          ช่างยังไม่ได้เปิดแชร์ตำแหน่ง
        </p>
        <p className="mt-1 text-xs text-slate-500">
          เมื่อช่างเริ่มเดินทางและกดแชร์ ตำแหน่งจะอัปเดตที่นี่แบบ realtime
        </p>
      </div>
    );
  }

  const stale = isProviderLocationStale(location.updated_at, now);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-900">
            {providerName} กำลังเดินทางมาหาคุณ
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {distance !== null
              ? `ห่างจากจุดนัดหมายประมาณ ${formatDistance(distance)}`
              : "ตำแหน่งปัจจุบันของช่าง"}
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
            stale
              ? "bg-amber-50 text-amber-700"
              : "bg-emerald-50 text-emerald-700"
          }`}
        >
          <span
            className={`size-1.5 rounded-full ${
              stale ? "bg-amber-500" : "animate-pulse bg-emerald-500"
            }`}
          />
          {stale ? "ตำแหน่งไม่อัปเดต" : "อัปเดตสด"}
        </span>
      </div>

      <GoogleMap
        latitude={location.latitude}
        longitude={location.longitude}
        label="ตำแหน่งช่าง"
        className="h-52 w-full rounded-2xl border border-slate-200"
      />

      <p className="text-xs text-slate-500">
        อัปเดตล่าสุด {formatTime(location.updated_at)} น.
        {location.accuracy_m !== null
          ? ` · ความแม่นยำ ~${Math.round(location.accuracy_m)} ม.`
          : ""}
      </p>

      {meetingPoint ? (
        <a
          href={googleMapsDirectionsLink(
            location.latitude,
            location.longitude,
            meetingPoint.latitude,
            meetingPoint.longitude,
          )}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 underline decoration-blue-300 underline-offset-2 transition hover:text-blue-900"
        >
          ดูเส้นทางไปจุดนัดหมาย ↗
        </a>
      ) : null}

      <p className="text-[11px] leading-relaxed text-slate-400">
        ตำแหน่งนี้เห็นได้เฉพาะคุณ ช่างในงานนี้ และแอดมิน
      </p>
    </div>
  );
}
