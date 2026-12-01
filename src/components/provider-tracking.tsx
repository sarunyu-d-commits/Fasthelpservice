"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { LiveRouteMap } from "@/components/live-route-map";
import { ChatIcon, CheckIcon, PhoneIcon, StarIcon } from "@/components/icons";
import { formatTime } from "@/lib/format";
import {
  fetchDrivingRoute,
  formatDistance,
  googleMapsDirectionsLink,
  haversineDistanceKm,
  isProviderLocationStale,
  type DrivingRoute,
} from "@/lib/location";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { BookingStatus, ProviderLocation } from "@/lib/types";

type MeetingPoint = {
  latitude: number;
  longitude: number;
  label?: string | null;
};

const ROUTE_THROTTLE_MS = 12_000;
const ROUTE_MIN_MOVE_M = 80;
const NEAR_DISTANCE_KM = 0.15;

export function ProviderTracking({
  bookingId,
  providerName,
  providerAvatarUrl,
  providerPhone,
  providerRating,
  providerRatingCount,
  status,
  meetingPoint,
}: {
  bookingId: string;
  providerName: string;
  providerAvatarUrl: string | null;
  providerPhone: string | null;
  providerRating: number | null;
  providerRatingCount: number;
  status: BookingStatus;
  meetingPoint: MeetingPoint | null;
}) {
  const [location, setLocation] = useState<ProviderLocation | null>(null);
  const [route, setRoute] = useState<DrivingRoute | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const lastRouteRequestRef = useRef<{
    at: number;
    latitude: number;
    longitude: number;
  } | null>(null);
  const routeControllerRef = useRef<AbortController | null>(null);
  const routeRequestIdRef = useRef(0);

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
      if (!active) return;
      if (!data) {
        setLocation(null);
        return;
      }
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
          setNow(Date.now());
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

  // ยกเลิก request ค้างเมื่อออกจากหน้าเท่านั้น (ไม่ยกเลิกทุกครั้งที่ตำแหน่งอัปเดต)
  useEffect(() => {
    return () => {
      routeRequestIdRef.current += 1;
      routeControllerRef.current?.abort();
    };
  }, []);

  // คำนวณเส้นทางขับรถจริง + ETA (ถ้า OSRM ใช้งานไม่ได้จะ fallback อัตโนมัติ)
  useEffect(() => {
    if (!location || !meetingPoint) return;

    const last = lastRouteRequestRef.current;
    const nowMs = Date.now();
    const movedM = last
      ? haversineDistanceKm(
          last.latitude,
          last.longitude,
          location.latitude,
          location.longitude,
        ) * 1000
      : Infinity;

    // ไม่ยิง OSRM ถี่เกินไป: ขยับน้อยและยังไม่ครบ 12 วินาทีให้ใช้เส้นทางเดิม
    if (last && nowMs - last.at < ROUTE_THROTTLE_MS && movedM < ROUTE_MIN_MOVE_M) {
      return;
    }

    const requestId = ++routeRequestIdRef.current;
    const controller = new AbortController();
    routeControllerRef.current = controller;

    const timer = setTimeout(() => {
      // บันทึกเวลาที่ยิงจริง (ไม่ใช่ตอน schedule) กันเคส timer ถูกยกเลิกแล้วเข้าใจผิดว่ายิงไปแล้ว
      lastRouteRequestRef.current = {
        at: Date.now(),
        latitude: location.latitude,
        longitude: location.longitude,
      };
      setRouteLoading(true);
      void fetchDrivingRoute(location, meetingPoint, controller.signal)
        .then((next) => {
          if (routeRequestIdRef.current === requestId) setRoute(next);
        })
        .finally(() => {
          // clear เมื่อเป็น request ล่าสุด (กันป้าย "กำลังคำนวณ" ค้าง)
          if (routeRequestIdRef.current === requestId) setRouteLoading(false);
        });
    }, 250);

    return () => clearTimeout(timer);
  }, [location, meetingPoint]);

  const straightKm = useMemo(() => {
    if (!location || !meetingPoint) return null;
    return haversineDistanceKm(
      location.latitude,
      location.longitude,
      meetingPoint.latitude,
      meetingPoint.longitude,
    );
  }, [location, meetingPoint]);

  const remainingKm =
    route?.distanceKm ??
    (straightKm !== null ? Math.max(straightKm * 1.3, 0.01) : null);
  const etaMin =
    route?.durationMin ??
    (remainingKm !== null
      ? Math.max(1, Math.round((remainingKm / 24) * 60))
      : null);
  const arriveAt =
    etaMin !== null ? new Date(now + etaMin * 60_000) : null;

  const stale = location
    ? isProviderLocationStale(location.updated_at, now)
    : false;
  const isLive = Boolean(location) && !stale;
  const isNear =
    remainingKm !== null && remainingKm <= NEAR_DISTANCE_KM;
  const isAtWork = status === "in_progress";

  let headline = "รอช่างแชร์ตำแหน่ง";
  let subline = "ช่างจะเริ่มแชร์ตำแหน่งเมื่อออกเดินทางมาหาคุณ";
  if (isAtWork) {
    headline = "ช่างถึงจุดนัดหมายแล้ว";
    subline = "กำลังให้บริการตามนัดหมาย";
  } else if (location) {
    if (stale) {
      headline = "ตำแหน่งล่าสุดของช่าง";
      subline = `อัปเดตล่าสุด ${formatTime(location.updated_at)} น.`;
    } else if (isNear) {
      headline = "ช่างใกล้ถึงแล้ว";
      subline =
        remainingKm !== null
          ? `อีกประมาณ ${formatDistance(remainingKm)}`
          : "อีกไม่ไกลแล้ว";
    } else {
      headline = "ช่างกำลังเดินทางมาหาคุณ";
      subline =
        remainingKm !== null
          ? `อีก ${formatDistance(remainingKm)}${
              etaMin !== null ? ` · ประมาณ ${etaMin} นาที` : ""
            }`
          : "กำลังอัปเดตตำแหน่ง";
    }
  }

  const steps = [
    { label: "รับงาน", done: status !== "pending" },
    {
      label: "กำลังเดินทาง",
      done: Boolean(location) || isAtWork,
      active: !location && status === "accepted",
    },
    {
      label: "ถึงจุดนัดหมาย",
      done: isNear || isAtWork,
      active: Boolean(location) && isNear && !isAtWork,
    },
    {
      label: "เริ่มให้บริการ",
      done: isAtWork,
      active: isAtWork,
    },
  ];
  const doneCount = steps.filter((step) => step.done).length;
  const progress =
    steps.length > 1
      ? Math.min(100, Math.max(0, ((doneCount - 1) / (steps.length - 1)) * 100))
      : 0;

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-600">
            <span className="relative flex size-2">
              {isLive ? (
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              ) : null}
              <span
                className={`relative inline-flex size-2 rounded-full ${
                  isLive ? "bg-emerald-500" : "bg-slate-300"
                }`}
              />
            </span>
            ติดตามช่าง
          </p>
          <p className="mt-1 font-display text-lg font-bold leading-snug text-ink">
            {headline}
          </p>
          <p className="mt-0.5 text-sm text-slate-500">{subline}</p>
        </div>
        <span
          className={`mt-0.5 inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
            isAtWork
              ? "bg-blue-50 text-blue-700"
              : isLive
                ? "bg-emerald-50 text-emerald-700"
                : stale
                  ? "bg-amber-50 text-amber-700"
                  : "bg-slate-100 text-slate-500"
          }`}
        >
          {isAtWork ? "กำลังให้บริการ" : isLive ? "LIVE" : stale ? "ตำแหน่งล่าสุด" : "รอแชร์"}
        </span>
      </div>

      {location && etaMin !== null && !isAtWork ? (
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 to-sky-600 p-4 text-white shadow-lg shadow-blue-900/15">
          <div className="pointer-events-none absolute -right-8 -top-10 size-32 rounded-full bg-white/10 blur-xl" />
          <div className="relative flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-100">
                ถึงจุดนัดหมายใน
              </p>
              <p className="mt-0.5 font-display text-3xl font-extrabold leading-none">
                {etaMin}
                <span className="ml-1 text-base font-bold">นาที</span>
              </p>
              <p className="mt-1.5 text-xs text-blue-100/90">
                อีก {formatDistance(remainingKm ?? 0)}
                {arriveAt ? ` · ประมาณ ${formatTime(arriveAt)} น.` : ""}
              </p>
            </div>
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15 text-2xl backdrop-blur">
              🛵
            </span>
          </div>
          {stale ? (
            <p className="relative mt-2 rounded-lg bg-black/15 px-2.5 py-1.5 text-[11px] text-amber-100">
              ตำแหน่งอาจไม่ใช่ปัจจุบัน · อัปเดตล่าสุด {formatTime(location.updated_at)} น.
            </p>
          ) : null}
        </div>
      ) : !location ? (
        <div className="rounded-2xl border border-dashed border-blue-200 bg-blue-50/50 px-4 py-5 text-center">
          <span className="text-3xl" aria-hidden="true">
            🛵
          </span>
          <p className="mt-2 text-sm font-semibold text-slate-800">
            รอช่างเริ่มแชร์ตำแหน่ง
          </p>
          <p className="mt-1 text-xs text-slate-500">
            เมื่อช่างกด “เริ่มแชร์ตำแหน่ง” แผนที่และเวลาถึงจะแสดงที่นี่แบบสด
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-700">
          ช่างอยู่ที่จุดนัดหมาย กำลังให้บริการ
        </div>
      )}

      <ol className="relative grid grid-cols-4 gap-1 pt-1">
        <div className="absolute left-[12.5%] right-[12.5%] top-3.5 h-0.5 bg-slate-200">
          <div
            className="h-full rounded-full bg-blue-500 transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
        {steps.map((step) => (
          <li
            key={step.label}
            className="relative z-10 flex min-w-0 flex-col items-center gap-1.5 text-center"
          >
            <span
              className={`grid size-6 place-items-center rounded-full border-2 text-[10px] font-bold transition ${
                step.done
                  ? "border-blue-600 bg-blue-600 text-white"
                  : step.active
                    ? "border-blue-500 bg-white text-blue-600 ring-4 ring-blue-500/10"
                    : "border-slate-200 bg-white text-slate-400"
              }`}
            >
              {step.done ? (
                <CheckIcon className="size-3.5" />
              ) : step.active ? (
                <span className="size-1.5 animate-pulse rounded-full bg-blue-500" />
              ) : null}
            </span>
            <span
              className={`text-[10px] font-medium leading-tight sm:text-[11px] ${
                step.done || step.active ? "text-slate-700" : "text-slate-400"
              }`}
            >
              {step.label}
            </span>
          </li>
        ))}
      </ol>

      {location && meetingPoint ? (
        <div className="relative">
          <LiveRouteMap
            provider={{
              latitude: location.latitude,
              longitude: location.longitude,
            }}
            destination={meetingPoint}
            routeCoordinates={
              route?.coordinates ?? [
                [location.latitude, location.longitude],
                [meetingPoint.latitude, meetingPoint.longitude],
              ]
            }
          />
          <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold text-slate-700 shadow-sm ring-1 ring-slate-200">
              <span
                className={`size-1.5 rounded-full ${
                  isLive ? "animate-pulse bg-emerald-500" : "bg-amber-500"
                }`}
              />
              {isLive ? "LIVE" : "ตำแหน่งล่าสุด"}
            </span>
            {routeLoading ? (
              <span className="rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-medium text-slate-500 shadow-sm ring-1 ring-slate-200">
                กำลังคำนวณเส้นทาง...
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      {location && meetingPoint ? (
        <a
          href={googleMapsDirectionsLink(
            location.latitude,
            location.longitude,
            meetingPoint.latitude,
            meetingPoint.longitude,
          )}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 underline decoration-blue-300 underline-offset-2 transition hover:text-blue-900"
        >
          เปิดเส้นทางใน Google Maps ↗
        </a>
      ) : null}

      <div className="flex items-center gap-3 rounded-2xl border border-slate-200/70 bg-slate-50/60 p-3">
        <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-2xl bg-gradient-to-br from-blue-100 to-sky-100 font-bold text-blue-700 ring-1 ring-white">
          {providerAvatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={providerAvatarUrl}
              alt=""
              className="size-full object-cover"
            />
          ) : (
            providerName.charAt(0) || "ช"
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-900">
            {providerName}
          </p>
          <p className="flex items-center gap-1 text-xs text-slate-500">
            <StarIcon className="size-3.5 text-amber-400" />
            {providerRatingCount > 0 && providerRating !== null
              ? `${providerRating.toFixed(1)} (${providerRatingCount} รีวิว)`
              : "ช่างใหม่"}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {providerPhone ? (
            <a
              href={`tel:${providerPhone}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
            >
              <PhoneIcon className="size-3.5" />
              โทร
            </a>
          ) : null}
          <a
            href="#chat"
            className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            <ChatIcon className="size-3.5" />
            แชท
          </a>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-slate-400">
        <span>
          {location
            ? `ตำแหน่งอัปเดต ${formatTime(location.updated_at)} น.${
                location.accuracy_m !== null
                  ? ` · แม่นยำ ~${Math.round(location.accuracy_m)} ม.`
                  : ""
              }`
            : "ตำแหน่งจะอัปเดตอัตโนมัติทุก 5 วินาที"}
        </span>
        <span>เห็นเฉพาะคุณ ช่างในงานนี้ และแอดมิน</span>
      </div>
    </div>
  );
}
