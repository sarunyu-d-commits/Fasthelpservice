import { revalidatePath } from "next/cache";

import { forbidden, getApiAuth, unauthorized } from "@/lib/api-auth";
import { encryptText } from "@/lib/crypto";
import {
  decryptVerificationRow,
  encryptVerificationFields,
} from "@/lib/secure-fields";
import type { Profile, ProviderVerification } from "@/lib/types";

export const dynamic = "force-dynamic";

const PHONE_PATTERN = /^[0-9+\-()\s]{8,20}$/;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type VerificationWithProvider = ProviderVerification & {
  provider: Pick<Profile, "full_name" | "phone" | "avatar_url"> | null;
};

export async function GET(request: Request) {
  const auth = await getApiAuth(request);
  if (!auth) return unauthorized();

  const scope = new URL(request.url).searchParams.get("scope") ?? "mine";

  if (scope === "pending") {
    if (auth.profile?.role !== "admin") return forbidden();

    const { data, error } = await auth.supabase
      .from("provider_verifications")
      .select(
        "*, provider:profiles!provider_verifications_provider_id_fkey(full_name,phone,avatar_url)",
      )
      .eq("status", "pending")
      .order("submitted_at", { ascending: true });

    if (error) {
      return Response.json({ error: error.message }, { status: 500 });
    }

    const items = await Promise.all(
      (data as VerificationWithProvider[]).map(async (row) => ({
        ...(await decryptVerificationRow(row)),
        documentUrl: `/api/verifications/document?id=${encodeURIComponent(row.id)}`,
      })),
    );

    return Response.json({ items }, { headers: { "Cache-Control": "no-store" } });
  }

  const { data, error } = await auth.supabase
    .from("provider_verifications")
    .select("*")
    .eq("provider_id", auth.userId)
    .order("submitted_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(
    {
      verification: data
        ? await decryptVerificationRow(data as ProviderVerification)
        : null,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const auth = await getApiAuth(request);
  if (!auth) return unauthorized();
  if (auth.profile?.role !== "provider") return forbidden();

  let input: {
    legalName?: string;
    phone?: string;
    idCardPath?: string;
  };
  try {
    input = (await request.json()) as typeof input;
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }

  const legalName = String(input.legalName ?? "").trim();
  const phone = String(input.phone ?? "").trim();
  const idCardPath = String(input.idCardPath ?? "").trim();

  if (legalName.length < 3) {
    return Response.json(
      { error: "กรุณากรอกชื่อ-นามสกุลจริง" },
      { status: 400 },
    );
  }
  if (!PHONE_PATTERN.test(phone)) {
    return Response.json(
      { error: "กรุณากรอกเบอร์โทรให้ถูกต้อง" },
      { status: 400 },
    );
  }
  if (!idCardPath.startsWith(`${auth.userId}/`) || idCardPath.includes("..")) {
    return Response.json(
      { error: "ไม่พบไฟล์เอกสาร กรุณาอัปโหลดใหม่" },
      { status: 400 },
    );
  }

  const { data: provider } = await auth.supabase
    .from("provider_profiles")
    .select("is_verified")
    .eq("id", auth.userId)
    .maybeSingle();

  if (provider?.is_verified) {
    return Response.json({ error: "คุณยืนยันตัวตนแล้ว" }, { status: 400 });
  }

  const { error } = await auth.supabase.from("provider_verifications").insert({
    provider_id: auth.userId,
    ...(await encryptVerificationFields({ legalName, phone })),
    id_card_path: idCardPath,
  });

  if (error) {
    if (error.code === "23505") {
      return Response.json(
        { error: "มีคำขอที่รอตรวจสอบอยู่แล้ว" },
        { status: 409 },
      );
    }
    return Response.json({ error: "ส่งคำขอไม่สำเร็จ กรุณาลองใหม่" }, { status: 500 });
  }

  revalidatePath("/provider/profile");
  revalidatePath("/admin");
  return Response.json({ ok: true });
}

export async function PATCH(request: Request) {
  const auth = await getApiAuth(request);
  if (!auth) return unauthorized();
  if (auth.profile?.role !== "admin") return forbidden();

  let input: {
    verificationId?: string;
    decision?: string;
    note?: string;
  };
  try {
    input = (await request.json()) as typeof input;
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }

  const verificationId = String(input.verificationId ?? "");
  const decision = String(input.decision ?? "");
  const note = String(input.note ?? "").trim().slice(0, 500);

  if (
    !UUID_PATTERN.test(verificationId) ||
    (decision !== "approve" && decision !== "reject")
  ) {
    return Response.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const { data: row } = await auth.supabase
    .from("provider_verifications")
    .select("id,provider_id,status")
    .eq("id", verificationId)
    .maybeSingle();

  if (!row || row.status !== "pending") {
    return Response.json(
      { error: "ไม่พบคำขอ หรือคำขอนี้ถูกตรวจสอบแล้ว" },
      { status: 404 },
    );
  }

  const approved = decision === "approve";
  const encryptedNote = note ? await encryptText(note, "verification") : null;

  const { error } = await auth.supabase
    .from("provider_verifications")
    .update({
      status: approved ? "approved" : "rejected",
      note: encryptedNote,
      reviewed_at: new Date().toISOString(),
      reviewed_by: auth.userId,
    })
    .eq("id", verificationId);

  if (error) {
    return Response.json({ error: "บันทึกผลการตรวจสอบไม่สำเร็จ" }, { status: 500 });
  }

  if (approved) {
    const { error: providerError } = await auth.supabase
      .from("provider_profiles")
      .upsert(
        { id: row.provider_id, is_verified: true },
        { onConflict: "id" },
      );
    if (providerError) {
      return Response.json(
        { error: "อัปเดตสถานะยืนยันของช่างไม่สำเร็จ" },
        { status: 500 },
      );
    }
  }

  revalidatePath("/admin");
  revalidatePath("/provider/profile");
  return Response.json({ ok: true });
}
