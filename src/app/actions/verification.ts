"use server";

import { revalidatePath } from "next/cache";
import { getAuthContext } from "@/lib/data";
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
  if (!idCardPath.startsWith(`${auth.user.id}/`)) {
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
    legal_name: legalName,
    phone,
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
