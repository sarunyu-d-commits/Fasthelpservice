"use client";

import type { Session } from "@supabase/supabase-js";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  createClient,
  createResyncClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import type { AuthContext, Profile, Role } from "@/lib/types";

const AuthStateContext = createContext<AuthContext | null>(null);

export function useAuth() {
  return useContext(AuthStateContext);
}

function profileFromSession(session: Session | null): Profile {
  const user = session!.user;
  const meta = user.user_metadata ?? {};
  const role: Role =
    meta.role === "provider" || meta.role === "admin" ? meta.role : "customer";

  // ใช้ข้อมูลใน cookie ก่อน ไม่ต้องรอ query profile → header ไม่กระพริบ
  return {
    id: user.id,
    full_name: typeof meta.full_name === "string" ? meta.full_name : "",
    phone: typeof meta.phone === "string" ? meta.phone : null,
    role,
    avatar_url: null,
    created_at: user.created_at ?? "",
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [auth, setAuth] = useState<AuthContext | null>(null);
  const requestId = useRef(0);
  const authIdRef = useRef<string | null>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    const supabase = createClient();
    let active = true;
    const IDLE_MS = 30 * 60 * 1000;
    let idleTimer: number | null = null;

    async function signOutForIdle() {
      if (!authIdRef.current) return;
      try {
        await supabase.auth.signOut();
      } finally {
        authIdRef.current = null;
        setAuth(null);
        router.push("/login?next=" + encodeURIComponent(window.location.pathname || "/"));
        router.refresh();
      }
    }

    function resetIdle() {
      if (!authIdRef.current) return;
      if (idleTimer) window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => { void signOutForIdle(); }, IDLE_MS);
    }

    const idleEvents: Array<keyof WindowEventMap> = ["mousemove", "keydown", "click", "scroll", "touchstart"];
    for (const ev of idleEvents) window.addEventListener(ev, resetIdle, { passive: true });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) resetIdle();
    });

    function applySession(session: Session | null) {
      const user = session?.user;
      const id = ++requestId.current;

      if (!user) {
        authIdRef.current = null;
        setAuth(null);
        if (idleTimer) window.clearTimeout(idleTimer);
        return;
      }

      authIdRef.current = user.id;
      setAuth({
        user: { id: user.id, email: user.email },
        profile: profileFromSession(session),
      });
      resetIdle();

      // เติมข้อมูลจริงจาก profiles ในพื้นหลัง
      void supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle()
        .then(({ data }) => {
          if (!active || requestId.current !== id || !data) return;
          setAuth({
            user: { id: user.id, email: user.email },
            profile: data as Profile,
          });
        });
    }

    void supabase.auth.getSession().then(({ data }) => {
      if (active) applySession(data.session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) applySession(session);
    });

    return () => {
      active = false;
      if (idleTimer) window.clearTimeout(idleTimer);
      for (const ev of idleEvents) window.removeEventListener(ev, resetIdle);
      subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // หลัง login/logout server action จะ redirect แต่ layout ไม่ remount
  // → ตรวจ session ใหม่ทุกครั้งที่เปลี่ยนหน้า เพื่อให้ header/nav อัปเดตทันที
  // ต้องใช้ client ใหม่ (ไม่ใช่ singleton) เพราะ singleton จำ session เดิมใน memory
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createResyncClient();
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const user = data.session?.user;
      const nextId = user?.id ?? null;
      if (authIdRef.current === nextId) return;

      if (!user) {
        authIdRef.current = null;
        setAuth(null);
        router.refresh();
        return;
      }

      authIdRef.current = user.id;
      setAuth({
        user: { id: user.id, email: user.email },
        profile: profileFromSession(data.session),
      });
      router.refresh();

      // เติม profile จริงในพื้นหลัง
      const id = ++requestId.current;
      void supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle()
        .then(({ data: profile }) => {
          if (!active || requestId.current !== id || !profile) return;
          setAuth({
            user: { id: user.id, email: user.email },
            profile: profile as Profile,
          });
        });
    });
    return () => {
      active = false;
    };
  }, [pathname, router]);

  // อัปเดต avatar/profile ทันทีหลังอัปโหลดรูป (same-page, no pathname change)
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    let active = true;
    function onProfileUpdated() {
      void supabase.auth.getSession().then(async ({ data }) => {
        if (!active || !data.session?.user) return;
        const user = data.session.user;
        const id = ++requestId.current;
        const { data: profile } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .maybeSingle();
        if (!active || requestId.current !== id || !profile) return;
        authIdRef.current = user.id;
        setAuth({ user: { id: user.id, email: user.email }, profile: profile as Profile });
      });
    }
    window.addEventListener("fasthelp:profile-updated", onProfileUpdated);
    return () => {
      active = false;
      window.removeEventListener("fasthelp:profile-updated", onProfileUpdated);
    };
  }, []);

  return (
    <AuthStateContext.Provider value={auth}>{children}</AuthStateContext.Provider>
  );
}
