import { useEffect, useRef } from "react";
import { AppState } from "react-native";

import { isSupabaseConfigured, supabase } from "./supabase";

type LiveTable = "bookings" | "reviews";

/**
 * Refresh data when the underlying table changes.
 * - Uses Supabase Realtime when available.
 * - Falls back to polling (and refreshes on app foreground) so the UI still updates.
 * - Guards against overlapping refreshes to avoid request pile-ups on slow networks.
 */
export function useLiveRefresh(
  table: LiveTable,
  onChange: () => void | Promise<void>,
  options?: {
    filter?: string;
    intervalMs?: number;
    enabled?: boolean;
  },
) {
  const { filter, intervalMs = 15000, enabled = true } = options ?? {};
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (!enabled || !isSupabaseConfigured) return;

    const trigger = () => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      Promise.resolve(onChangeRef.current())
        .catch(() => undefined)
        .finally(() => {
          inFlightRef.current = false;
        });
    };

    const channel = supabase
      .channel(`live-${table}-${filter ?? "all"}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table,
          ...(filter ? { filter } : {}),
        },
        () => {
          trigger();
        },
      )
      .subscribe();

    const timer = setInterval(() => {
      if (AppState.currentState === "active") trigger();
    }, intervalMs);

    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") trigger();
    });

    return () => {
      clearInterval(timer);
      appState.remove();
      void supabase.removeChannel(channel);
    };
  }, [enabled, filter, intervalMs, table]);
}
