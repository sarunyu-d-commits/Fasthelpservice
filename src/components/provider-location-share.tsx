"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { formatTime } from "@/lib/format";
import { haversineDistanceKm } from "@/lib/location";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { ProviderLocation } from "@/lib/types";

const MIN_SEND_MS = 5_000;
const HEARTBEAT_MS = 15_000;
const MIN_MOVE_M = 15;

type Coordinates = {
  latitude: number;
  longitude: number;
  accuracy: number;
  heading: number | null;
  speed: number | null;
};

export function ProviderLocationShare({
  bookingId,
  providerId,
}: {
  bookingId: string;
  providerId: string;
}) {
  const [sharing, setSharing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const lastSentAtRef = useRef(0);
  const lastPointRef = useRef<Coordinates | null>(null);
  const sharingRef = useRef(false);
  const supabaseRef = useRef<ReturnType<typeof createClient> | null>(null);

  useEffect(() => {
    sharingRef.current = sharing;
  }, [sharing]);

  const stopWatch = useCallback(() => {
    if (watchIdRef.current === null) return;
    navigator.geolocation.clearWatch(watchIdRef.current);
    watchIdRef.current = null;
  }, []);

  const pushLocation = useCallback(
    async (coords: Coordinates) => {
      const supabase = supabaseRef.current;
      if (!supabase) return;

      const now = Date.now();
      const previous = lastPointRef.current;
      const movedMeters = previous
        ? haversineDistanceKm(
            previous.latitude,
            previous.longitude,
            coords.latitude,
            coords.longitude,
          ) * 1000
        : Infinity;
      const elapsed = now - lastSentAtRef.current;
      // ขยับหรือครบ heartbeat แล้วเท่านั้น → ไม่เขียน DB ถี่เกินไป
      if (elapsed < HEARTBEAT_MS && (elapsed < MIN_SEND_MS || movedMeters < MIN_MOVE_M)) {
        return;
      }

      lastSentAtRef.current = now;
      lastPointRef.current = coords;
      const updatedAt = new Date().toISOString();
      const { error: writeError } = await supabase.from("provider_locations").upsert(
        {
          booking_id: bookingId,
          provider_id: providerId,
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracy_m: Math.round(coords.accuracy),
          heading_deg: coords.heading,
          speed_mps: coords.speed,
          is_sharing: true,
          updated_at: updatedAt,
        } satisfies Partial<ProviderLocation>,
        { onConflict: "booking_id" },
      );

      if (writeError) {
        setError("อัปเดตตำแหน่งไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
        return;
      }
      setError(null);
      setLastUpdated(updatedAt);
      setAccuracy(Math.round(coords.accuracy));
    },
    [bookingId, providerId],
  );

  const stopSharing = useCallback(async () => {
    stopWatch();
    setSharing(false);
    lastPointRef.current = null;
    lastSentAtRef.current = 0;
    const supabase = supabaseRef.current;
    if (!supabase) return;
    await supabase
      .from("provider_locations")
      .update({ is_sharing: false, updated_at: new Date().toISOString() })
      .eq("booking_id", bookingId);
  }, [bookingId, stopWatch]);

  const startWatching = useCallback(() => {
    if (!isSupabaseConfigured()) {
      setError("ยังไม่ได้ตั้งค่า Supabase");
      return;
    }
    if (!supabaseRef.current) supabaseRef.current = createClient();
    if (!navigator.geolocation) {
      setError("อุปกรณ์นี้ไม่รองรับการระบุตำแหน่ง");
      return;
    }
    if (watchIdRef.current !== null) return;

    setError(null);
    setSharing(true);

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const heading = position.coords.heading;
        const speed = position.coords.speed;
        void pushLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy ?? 0,
          heading:
            typeof heading === "number" && Number.isFinite(heading)
              ? ((heading % 360) + 360) % 360
              : null,
          speed:
            typeof speed === "number" && Number.isFinite(speed) && speed >= 0
              ? speed
              : null,
        });
      },
      (positionError) => {
        stopWatch();
        setSharing(false);
        setError(
          positionError.code === 1
            ? "ไม่อนุญาตให้ใช้ตำแหน่ง กรุณาอนุญาตใน browser แล้วลองใหม่"
            : positionError.code === 2
              ? "ไม่พบสัญญาณตำแหน่ง กรุณาอยู่ในที่ที่สัญญาณดีแล้วลองใหม่"
              : "ใช้ตำแหน่งไม่สำเร็จ กรุณาลองใหม่",
        );
        void stopSharing();
      },
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 10_000 },
    );
  }, [pushLocation, stopSharing, stopWatch]);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    supabaseRef.current = supabase;
    let active = true;

    void (async () => {
      const { data } = await supabase
        .from("provider_locations")
        .select("*")
        .eq("booking_id", bookingId)
        .maybeSingle();
      if (!active || !data) return;
      const row = data as ProviderLocation;
      setLastUpdated(row.updated_at);
      setAccuracy(row.accuracy_m);
      if (row.is_sharing) startWatching();
    })();

    return () => {
      active = false;
      stopWatch();
      if (sharingRef.current && supabaseRef.current) {
        void supabaseRef.current
          .from("provider_locations")
          .update({ is_sharing: false, updated_at: new Date().toISOString() })
          .eq("booking_id", bookingId);
      }
    };
  }, [bookingId, startWatching, stopWatch]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-3.5 py-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">
            {sharing ? "กำลังแชร์ตำแหน่งให้ลูกค้า" : "ยังไม่ได้แชร์ตำแหน่ง"}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {sharing
              ? lastUpdated
                ? `อัปเดตล่าสุด ${formatTime(lastUpdated)} น.${accuracy !== null ? ` · แม่นยำ ~${accuracy} ม.` : ""}`
                : "กำลังรอตำแหน่งจากอุปกรณ์..."
              : "กดแชร์เพื่อให้ลูกค้าเห็นว่าคุณเดินทางถึงไหนแล้ว"}
          </p>
        </div>
        <span
          className={`size-2.5 shrink-0 rounded-full ${
            sharing ? "animate-pulse bg-emerald-500" : "bg-slate-300"
          }`}
          aria-hidden="true"
        />
      </div>

      {error ? (
        <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
          {error}
        </p>
      ) : null}

      <button
        type="button"
        onClick={() => (sharing ? void stopSharing() : startWatching())}
        className={`w-full rounded-full px-4 py-2.5 text-sm font-semibold transition ${
          sharing
            ? "border border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
            : "bg-gradient-to-r from-blue-600 to-sky-600 text-white shadow-lg shadow-blue-600/25 hover:from-blue-700 hover:to-sky-700"
        }`}
      >
        {sharing ? "หยุดแชร์ตำแหน่ง" : "เริ่มแชร์ตำแหน่งระหว่างเดินทาง"}
      </button>

      <p className="text-[11px] leading-relaxed text-slate-400">
        ตำแหน่งจะแชร์ให้เฉพาะลูกค้าในงานนี้และแอดมิน และจะหยุดอัตโนมัติเมื่องานเสร็จ
      </p>
    </div>
  );
}
