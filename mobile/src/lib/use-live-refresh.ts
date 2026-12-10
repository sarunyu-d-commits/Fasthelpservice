import { useEffect } from "react";
import { AppState } from "react-native";

import { isSupabaseConfigured, supabase } from "./supabase";

type LiveTable = "bookings" | "reviews";

/**
 * อัปเดตข้อมูลแบบไม่ต้องดึงหน้าจอใหม่ เมื่อตารางที่เกี่ยวข้องเปลี่ยน
 * - ใช้ Supabase Realtime เมื่อตารางอยู่ใน publication
 * - มี polling สำรองทุกไม่กี่วินาทีเผื่อโปรเจกต์ที่ยังไม่ได้เปิด realtime
 */
export function useLiveRefresh(
  table: LiveTable,
  onChange: () => void,
  options?: {
    filter?: string;
    intervalMs?: number;
    enabled?: boolean;
  },
) {
  const { filter, intervalMs = 5_000, enabled = true } = options ?? {};

  useEffect(() => {
    if (!enabled || !isSupabaseConfigured) return;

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
        onChange,
      )
      .subscribe();

    const timer = setInterval(() => {
      if (AppState.currentState === "active") onChange();
    }, intervalMs);

    return () => {
      clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [enabled, filter, intervalMs, onChange, table]);
}
