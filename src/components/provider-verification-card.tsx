"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import {
  submitProviderVerification,
  uploadVerificationDocument,
  type VerificationFormState,
} from "@/app/actions/verification";
import { BadgeCheckIcon, ClockIcon, ShieldIcon } from "@/components/icons";
import { compressImageFile } from "@/lib/image-compress";
import type { ProviderVerification } from "@/lib/types";
import { formatDateTime } from "@/lib/format";
import { Alert, SubmitButton, inputClass, labelClass } from "./form";

const initialState: VerificationFormState = {};
const MAX_BYTES = 3 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];
const MAX_EDGE = 1600;

const STEPS = [
  { title: "กรอกข้อมูล", detail: "ชื่อ-นามสกุลจริงและเบอร์โทรที่ติดต่อได้" },
  { title: "แนบรูปบัตร", detail: "ถ่ายบัตรประชาชนด้านหน้าให้เห็นชัด" },
  { title: "รอตรวจสอบ", detail: "แอดมินตรวจเอกสารและอนุมัติภายใน 1–2 วันทำการ" },
];

function StatusRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-medium text-slate-900">{value}</span>
    </div>
  );
}

export function ProviderVerificationCard({
  isVerified,
  verification,
}: {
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

  function stepState(index: number): "done" | "active" | "todo" {
    if (isVerified) return "done";
    if (pending) return index < 2 ? "done" : "active";
    return index === 0 ? "active" : "todo";
  }

  function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!ALLOWED.includes(file.type)) {
      setUploadError("รองรับเฉพาะไฟล์ JPG, PNG หรือ WebP");
      return;
    }
    if (file.size > MAX_BYTES) {
      setUploadError("รูปบัตรประชาชนต้องมีขนาดไม่เกิน 3MB");
      return;
    }

    setUploadError(null);
    const localPreview = URL.createObjectURL(file);

    startUpload(async () => {
      try {
        const payload = await compressImageFile(file, {
          maxBytes: 900 * 1024,
          maxEdge: MAX_EDGE,
        });
        if (payload.size > MAX_BYTES) {
          setUploadError("รูปมีขนาดใหญ่เกินไป กรุณาถ่ายใหม่หรือเลือกไฟล์ที่เล็กลง");
          URL.revokeObjectURL(localPreview);
          return;
        }

        const form = new FormData();
        form.append(
          "file",
          payload,
          payload.type === "image/png" ? "id-card.png" : "id-card.jpg",
        );

        // เซิร์ฟเวอร์เข้ารหัสไฟล์ก่อนอัปโหลดขึ้น storage
        const result = await uploadVerificationDocument(form);
        if (result.error || !result.path) {
          setUploadError(result.error ?? "อัปโหลดเอกสารไม่สำเร็จ");
          URL.revokeObjectURL(localPreview);
          return;
        }

        setDocumentPath(result.path);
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
    <div
      id="verification"
      className="scroll-mt-24 rounded-3xl border border-slate-200/70 bg-white p-5 shadow-card"
    >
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

      <div className="mt-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          ขั้นตอนการยืนยันตัวตน
        </p>
        <ol className="mt-2.5 grid gap-2 sm:grid-cols-3">
          {STEPS.map((step, index) => {
            const status = stepState(index);
            return (
              <li
                key={step.title}
                className={`flex items-start gap-2.5 rounded-xl px-3 py-2.5 ${
                  status === "active"
                    ? "bg-white ring-1 ring-blue-200"
                    : status === "done"
                      ? "bg-emerald-50/80"
                      : "bg-white/60"
                }`}
              >
                <span
                  className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold ${
                    status === "done"
                      ? "bg-emerald-500 text-white"
                      : status === "active"
                        ? "bg-blue-600 text-white"
                        : "bg-slate-200 text-slate-500"
                  }`}
                >
                  {status === "done" ? "✓" : index + 1}
                </span>
                <span className="min-w-0">
                  <span
                    className={`block text-xs font-semibold ${
                      status === "todo" ? "text-slate-500" : "text-slate-900"
                    }`}
                  >
                    {step.title}
                    {status === "active" && !isVerified ? " · ตอนนี้" : ""}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-slate-500">
                    {step.detail}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
        {!isVerified ? (
          <p className="mt-2.5 text-[11px] text-slate-500">
            เตรียมบัตรประชาชนตัวจริง (ด้านหน้า) และใช้ชื่อ-นามสกุลให้ตรงกับบัตร
          </p>
        ) : null}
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
                  JPG, PNG หรือ WebP ไม่เกิน 3MB · เก็บเป็นเอกสารส่วนตัว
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
