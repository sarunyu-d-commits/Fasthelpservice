"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

export function AvatarUpload({
  userId,
  currentUrl,
  initial,
}: {
  userId: string;
  currentUrl: string | null;
  initial: string;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [overrideUrl, setOverrideUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const displayUrl =
    overrideUrl && overrideUrl !== currentUrl ? overrideUrl : currentUrl;

  function pick() {
    if (!pending) inputRef.current?.click();
  }

  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!ALLOWED.includes(file.type)) {
      setError("รองรับเฉพาะไฟล์ JPG, PNG หรือ WebP");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("รูปโปรไฟล์ต้องมีขนาดไม่เกิน 2MB");
      return;
    }
    if (!isSupabaseConfigured()) {
      setError("ยังไม่ได้ตั้งค่า Supabase");
      return;
    }

    setError(null);
    const localPreview = URL.createObjectURL(file);
    setOverrideUrl(localPreview);

    startTransition(async () => {
      try {
        const supabase = createClient();
        const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = `${userId}/${crypto.randomUUID()}.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from("avatars")
          .upload(path, file, { cacheControl: "3600", upsert: false });

        if (uploadError) {
          setOverrideUrl(null);
          setError("อัปโหลดรูปไม่สำเร็จ กรุณาลองใหม่");
          return;
        }

        const { data: urlData } = supabase.storage
          .from("avatars")
          .getPublicUrl(path);

        const avatarUrl = urlData.publicUrl;
        const { error: updateError } = await supabase
          .from("profiles")
          .update({ avatar_url: avatarUrl })
          .eq("id", userId);

        if (updateError) {
          setOverrideUrl(null);
          setError("บันทึกรูปโปรไฟล์ไม่สำเร็จ กรุณาลองใหม่");
          return;
        }

        setOverrideUrl(avatarUrl);
        router.refresh();
        window.dispatchEvent(new Event("fasthelp:profile-updated"));
      } catch {
        setOverrideUrl(null);
        setError("เกิดข้อผิดพลาด กรุณาลองใหม่");
      } finally {
        URL.revokeObjectURL(localPreview);
      }
    });
  }

  return (
    <div className="flex items-center gap-4">
      <button
        type="button"
        onClick={pick}
        disabled={pending}
        className="group relative size-20 shrink-0 overflow-hidden rounded-2xl ring-1 ring-white/25 transition hover:opacity-95 disabled:opacity-60"
        aria-label="เปลี่ยนรูปโปรไฟล์"
      >
        {displayUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={displayUrl}
            alt="รูปโปรไฟล์"
            className="size-full object-cover"
          />
        ) : (
          <span className="grid size-full place-items-center bg-white/15 text-2xl font-bold text-white backdrop-blur">
            {initial}
          </span>
        )}
        <span className="absolute inset-x-0 bottom-0 bg-black/45 px-1 py-1 text-center text-[10px] font-medium text-white opacity-100 sm:opacity-0 sm:transition sm:group-hover:opacity-100">
          {pending ? "กำลังอัปโหลด..." : "เปลี่ยนรูป"}
        </span>
      </button>

      <div className="min-w-0">
        <p className="text-sm font-medium text-white/95">รูปโปรไฟล์</p>
        <p className="mt-0.5 text-xs text-blue-100/80">
          JPG, PNG หรือ WebP ไม่เกิน 2MB
        </p>
        {error ? <p className="mt-1 text-xs text-rose-200">{error}</p> : null}
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={onFileChange}
        />
      </div>
    </div>
  );
}
