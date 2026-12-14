"use server";

import { revalidatePath } from "next/cache";
import { getAuthContext } from "@/lib/data";
import { encryptFile } from "@/lib/crypto";
import { encryptVerificationFields } from "@/lib/secure-fields";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export interface VerificationFormState {
  error?: string;
  message?: string;
}

const PHONE_PATTERN = /^[0-9+\-()\s]{8,20}$/;

export async function submitProviderVerification(
  _prev: VerificationFormState,
  formData: FormData,
): Promise<VerificationFormState> {
  if (!isSupabaseConfigured()) {
    return { error: "ยังไม่ได้ตั้งค่า Supabase" };
  }

  const auth = await getAuthContext();
  if (!auth || auth.profile?.role !== "provider") {
    return { error: "เฉพาะผู้ให้บริการเท่านั้น" };
  }

  const legalName = String(formData.get("legal_name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const idCardPath = String(formData.get("id_card_path") ?? "").trim();

  if (legalName.length < 3) {
    return { error: "กรุณากรอกชื่อ-นามสกุลจริง" };
  }
  if (!PHONE_PATTERN.test(phone)) {
    return { error: "กรุณากรอกเบอร์โทรให้ถูกต้อง" };
  }
  if (!idCardPath.startsWith(`${auth.user.id}/`) || idCardPath.includes("..")) {
    return { error: "ไม่พบไฟล์เอกสาร กรุณาอัปโหลดใหม่" };
  }

  const supabase = await createClient();

  const { data: provider } = await supabase
    .from("provider_profiles")
    .select("is_verified")
    .eq("id", auth.user.id)
    .maybeSingle();

  if (provider?.is_verified) {
    return { error: "คุณยืนยันตัวตนแล้ว" };
  }

  const { error } = await supabase.from("provider_verifications").insert({
    provider_id: auth.user.id,
    ...(await encryptVerificationFields({ legalName, phone })),
    id_card_path: idCardPath,
  });

  if (error) {
    if (error.code === "23505") {
      return { error: "มีคำขอที่รอตรวจสอบอยู่แล้ว" };
    }
    return { error: "ส่งคำขอไม่สำเร็จ กรุณาลองใหม่" };
  }

  revalidatePath("/provider/profile");
  revalidatePath("/admin");
  return { message: "ส่งคำขอยืนยันตัวตนแล้ว รอแอดมินตรวจสอบ" };
}

const MAX_DOCUMENT_BYTES = 3 * 1024 * 1024;
const DOCUMENT_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/**
 * Encrypts the ID-card image on the server before it reaches storage, so the
 * bucket only ever contains ciphertext. Admins read it back through
 * /api/verifications/document which decrypts it after checking their role.
 */
export async function uploadVerificationDocument(
  formData: FormData,
): Promise<{ path?: string; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { error: "ยังไม่ได้ตั้งค่า Supabase" };
  }

  const auth = await getAuthContext();
  if (!auth || auth.profile?.role !== "provider") {
    return { error: "เฉพาะผู้ให้บริการเท่านั้น" };
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return { error: "ไม่พบไฟล์เอกสาร" };
  }

  const extension = DOCUMENT_TYPES[file.type];
  if (!extension) {
    return { error: "รองรับเฉพาะไฟล์ JPG, PNG หรือ WebP" };
  }
  if (file.size === 0) {
    return { error: "ไฟล์เอกสารว่างเปล่า" };
  }
  if (file.size > MAX_DOCUMENT_BYTES) {
    return { error: "รูปบัตรประชาชนต้องมีขนาดไม่เกิน 3MB" };
  }

  const encrypted = await encryptFile(
    new Uint8Array(await file.arrayBuffer()),
    file.type,
  );
  const path = `${auth.user.id}/${crypto.randomUUID()}.${extension}.enc`;

  const supabase = await createClient();
  const { error } = await supabase.storage
    .from("verification-docs")
    .upload(path, encrypted, {
      cacheControl: "3600",
      // Bucket policy restricts mime types to images; the payload itself is
      // an encrypted envelope and is never served directly.
      contentType: file.type,
      upsert: false,
    });

  if (error) {
    return {
      error:
        "อัปโหลดเอกสารไม่สำเร็จ — ตรวจสอบว่ารัน SQL ระบบยืนยันตัวตนแล้ว",
    };
  }

  return { path };
}
