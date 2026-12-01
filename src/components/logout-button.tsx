"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { LogOutIcon } from "./icons";

export function LogoutButton({
  compact = false,
  className = "",
}: {
  compact?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleSignOut() {
    if (pending) return;
    setPending(true);

    try {
      if (isSupabaseConfigured()) {
        const supabase = createClient();
        // signOut ฝั่ง browser จะล้าง cookie + ยิง onAuthStateChange
        // ทำให้ header/nav อัปเดตทันทีโดยไม่ต้องรีเฟรช
        await supabase.auth.signOut();
      }
    } finally {
      router.push("/");
      router.refresh();
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={pending}
      className={className}
      aria-label="ออกจากระบบ"
    >
      <LogOutIcon className="size-4" />
      {compact ? null : <span>{pending ? "กำลังออกจากระบบ..." : "ออกจากระบบ"}</span>}
    </button>
  );
}
