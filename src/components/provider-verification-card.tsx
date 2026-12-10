"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import {
  submitProviderVerification,
  type VerificationFormState,
} from "@/app/actions/verification";
import { BadgeCheckIcon, ClockIcon, ShieldIcon } from "@/components/icons";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { ProviderVerification } from "@/lib/types";
import { formatDateTime } from "@/lib/format";
import { Alert, SubmitButton, inputClass, labelClass } from "./form";

const initialState: VerificationFormState = {};
const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

function StatusRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-medium text-slate-900">{value}</span>
    </div>
  );
}

export function ProviderVerificationCard({
  userId,
  isVerified,
  verification,
}: {
  userId: string;
  isVerified: boolean;
  verification: ProviderVerification | null;
}) {
  const [state, action] = useActionState(
    submitProviderVerification,
    initialState,
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const [documentPath, setDocumentPath] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, startUpload] = useTransition();

  const pending = verification?.status === "pending";
  const rejected = verification?.status === "rejected";
  const canSubmit = !isVerified && !pending;

  function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!ALLOWED.includes(file.type)) {
      setUploadError("รองรับเฉพาะไฟล์ JPG, PNG หรือ WebP");
      return;
    }
    if (file.size > MAX_BYTES) {
      setUploadError("รูปบัตรประชาชนต้องมีขนาดไม่เกิน 5MB");
      return;
    }
    if (!isSupabaseConfigured()) {
      setUploadError("ยังไม่ได้ตั้งค่า Supabase");
      return;
    }

    setUploadError(null);
    const localPreview = URL.createObjectURL(file);

    startUpload(async () => {
      try {
        const supabase = createClient();
        const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = `${userId}/${crypto.randomUUID()}.${ext}`;

        const { error } = await supabase.storage
          .from("verification-docs")
          .upload(path, file, { cacheControl: "3600", upsert: false });

        if (error) {
          setUploadError(
            "อัปโหลดเอกสารไม่สำเร็จ — ตรวจสอบว่ารัน SQL ระบบยืนยันตัวตนแล้ว",
          );
          URL.revokeObjectURL(localPreview);
          return;
        }

        setDocumentPath(path);
        setPreviewUrl((current) => {
          if (current) URL.revokeObjectURL(current);
          return localPreview;
        });
      } catch {
        setUploadError("เกิดข้อผิดพลาด กรุณาลองใหม่");
        URL.revokeObjectURL(localPreview);
      }
    });
  }

  return (
    <div className="rounded-3xl border border-slate-200/70 bg-white p-5 shadow-card">
      <div className="flex items-start gap-3">
        <span
          className={`grid size-11 shrink-0 place-items-center rounded-2xl ${
            isVerified
              ? "bg-emerald-50 text-emerald-600"
              : pending
                ? "bg-amber-50 text-amber-600"
                : rejected
                  ? "bg-rose-50 text-rose-600"
                  : "bg-blue-50 text-blue-600"
          }`}
        >
          {isVerified ? (
            <BadgeCheckIcon className="size-5" />
          ) : pending ? (
            <ClockIcon className="size-5" />
          ) : (
            <ShieldIcon className="size-5" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg font-bold text-ink">
            การยืนยันตัวตน
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {isVerified
              ? "ยืนยันตัวตนแล้ว — ลูกค้าจะเห็นป้าย “ยืนยันตัวตนแล้ว” บนโปรไฟล์ของคุณ"
              : pending
                ? "ส่งคำขอแล้ว รอแอดมินตรวจสอบเอกสาร"
                : rejected
                  ? "คำขอยังไม่ผ่านการตรวจสอบ กรุณาส่งใหม่"
                  : "ยืนยันตัวตนเพื่อเพิ่มความน่าเชื่อถือและรับงานมากขึ้น"}
          </p>
        </div>
      </div>

      {isVerified ? (
        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          <BadgeCheckIcon className="size-4 shrink-0" />
          บัญชีผู้ให้บริการของคุณผ่านการยืนยันแล้ว
        </div>
      ) : pending && verification ? (
        <div className="mt-4 space-y-2 rounded-2xl bg-amber-50/70 p-4">
          <StatusRow label="ชื่อ-นามสกุล" value={verification.legal_name} />
          <StatusRow label="เบอร์โทร" value={verification.phone} />
          <StatusRow
            label="ส่งเมื่อ"
            value={formatDateTime(verification.submitted_at)}
          />
          <p className="pt-1 text-xs text-amber-700">
            ใช้เวลาตรวจสอบโดยทั่วไป 1–2 วันทำการ
          </p>
        </div>
      ) : null}

      {rejected && verification?.note ? (
        <div className="mt-4">
          <Alert>
            เหตุผลที่ไม่อนุมัติ: {verification.note}
          </Alert>
        </div>
      ) : null}

      {canSubmit ? (
        <form action={action} className="mt-4 space-y-4">
          {state?.error ? <Alert>{state.error}</Alert> : null}
          {state?.message ? <Alert tone="success">{state.message}</Alert> : null}

          <input
            type="hidden"
            name="id_card_path"
            value={documentPath ?? ""}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="legal_name" className={labelClass}>
                ชื่อ-นามสกุลจริง
              </label>
              <input
                id="legal_name"
                name="legal_name"
                defaultValue={verification?.legal_name ?? ""}
                placeholder="เช่น สมชาย ใจดี"
                className={inputClass}
                required
              />
            </div>
            <div>
              <label htmlFor="verification_phone" className={labelClass}>
                เบอร์โทรที่ติดต่อได้
              </label>
              <input
                id="verification_phone"
                name="phone"
                inputMode="tel"
                defaultValue={verification?.phone ?? ""}
                placeholder="08X-XXX-XXXX"
                className={inputClass}
                required
              />
            </div>
          </div>

          <div>
            <span className={labelClass}>รูปบัตรประชาชน</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={uploading}
                className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-slate-50 text-2xl text-slate-400 transition hover:border-blue-300 hover:text-blue-500 disabled:opacity-60"
                aria-label="แนบรูปบัตรประชาชน"
              >
                {previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewUrl}
                    alt="รูปบัตรประชาชน"
                    className="size-full object-cover"
                  />
                ) : (
                  "＋"
                )}
              </button>
              <div className="min-w-0 text-xs text-slate-500">
                <p>
                  {uploading
                    ? "กำลังอัปโหลด..."
                    : documentPath
                      ? "แนบเอกสารแล้ว"
                      : "แนบรูปถ่ายบัตรประชาชน (ด้านหน้า)"}
                </p>
                <p className="mt-0.5">
                  JPG, PNG หรือ WebP ไม่เกิน 5MB · เก็บเป็นเอกสารส่วนตัว
                </p>
                {uploadError ? (
                  <p className="mt-1 text-rose-600">{uploadError}</p>
                ) : null}
              </div>
            </div>
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              className="hidden"
              onChange={onFileChange}
            />
          </div>

          <SubmitButton
            pending={uploading || !documentPath}
            pendingText={
              uploading ? "กำลังอัปโหลด..." : "แนบรูปบัตรประชาชนก่อนส่ง"
            }
          >
            ส่งคำขอยืนยันตัวตน
          </SubmitButton>
        </form>
      ) : null}
    </div>
  );
}
