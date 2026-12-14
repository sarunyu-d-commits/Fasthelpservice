import "server-only";

import {
  createClient as createSupabaseClient,
  type SupabaseClient,
} from "@supabase/supabase-js";

import { createClient as createServerClient } from "./supabase/server";
import type { Profile } from "./types";

export type ApiAuth = {
  supabase: SupabaseClient;
  userId: string;
  profile: Profile | null;
};

/**
 * Accepts either the browser session cookie (web) or a Supabase access token
 * sent as `Authorization: Bearer <token>` (mobile). Both paths rely on RLS —
 * the API never uses a service-role key.
 */
export async function getApiAuth(request: Request): Promise<ApiAuth | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;

  const header = request.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ")
    ? header.slice(7).trim()
    : "";

  let supabase: SupabaseClient;
  let userId: string;

  if (token) {
    supabase = createSupabaseClient(url, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) return null;
    userId = data.user.id;
  } else {
    supabase = await createServerClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    userId = data.user.id;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  return { supabase, userId, profile: (profile as Profile | null) ?? null };
}

export function unauthorized() {
  return Response.json({ error: "unauthorized" }, { status: 401 });
}

export function forbidden(reason = "forbidden") {
  return Response.json({ error: reason }, { status: 403 });
}
