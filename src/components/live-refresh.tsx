"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

type LiveTable = "bookings" | "reviews";

/**
 * อัปเดตหน้าแบบไม่ต้องกด refresh เมื่อข้อมูลในตารางเปลี่ยน
 * - ใช้ Supabase Realtime เมื่อตารางอยู่ใน publication
 * - มี polling สำรองเผื่อโปรเจกต์ที่ยังไม่ได้เปิด realtime
 */
export function LiveRefresh({
  table = "bookings",
  filter,
  intervalMs = 5_000,
  enabled = true,
}: {
  table?: LiveTable;
  filter?: string;
  intervalMs?: number;
  enabled?: boolean;
}) {
  const router = useRouter();
  const refreshingRef = useRef(false);

  useEffect(() => {
    if (!enabled || !isSupabaseConfigured()) return;

    const supabase = createClient();
    let disposed = false;

    function refresh() {
      if (disposed || refreshingRef.current) return;
      if (document.visibilityState !== "visible") return;

      // กัน router.refresh ซ้อนกันหลายรอบเมื่อมี event หลายรายการพร้อมกัน
      refreshingRef.current = true;
      router.refresh();
      window.setTimeout(() => {
        refreshingRef.current = false;
      }, 1_000);
    }

    const channel = supabase
      .channel(`live-${table}-${filter ?? "all"}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table,
          ...(filter ? { filter } : {}),
        },
        refresh,
      )
      .subscribe();

    const timer = window.setInterval(refresh, intervalMs);
    document.addEventListener("visibilitychange", refresh);

    return () => {
      disposed = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      void supabase.removeChannel(channel);
    };
  }, [enabled, filter, intervalMs, router, table]);

  return null;
}
