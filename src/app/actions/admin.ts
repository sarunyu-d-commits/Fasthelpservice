"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/data";
import { encryptText } from "@/lib/crypto";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

async function requireAdmin() {
  const auth = await getAuthContext();
  if (!auth) redirect("/login?next=/admin");
  if (auth.profile?.role !== "admin") redirect("/account");

  const supabase = await createClient();
  return supabase;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function revalidateAdmin() {
  revalidatePath("/admin");
  revalidatePath("/provider");
  revalidatePath("/services");
  // หน้าแรกและหน้าบริการเป็น ISR → ต้อง invalidate ด้วยตอน admin เปลี่ยนข้อมูล
  revalidatePath("/");
}

export async function setProviderVerified(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/admin?error=supabase");

  const providerId = String(formData.get("provider_id") ?? "");
  const verified = String(formData.get("verified") ?? "") === "true";
  if (!UUID_PATTERN.test(providerId)) redirect("/admin?error=invalid");

  const supabase = await requireAdmin();
  const { error } = await supabase
    .from("provider_profiles")
    .update({ is_verified: verified })
    .eq("id", providerId);

  if (error) redirect("/admin?error=update");

  revalidateAdmin();
  redirect("/admin?message=provider-updated");
}

export async function reviewProviderVerification(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/admin?error=supabase");

  const verificationId = String(formData.get("verification_id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const note = String(formData.get("note") ?? "").trim().slice(0, 500);

  if (
    !UUID_PATTERN.test(verificationId) ||
    (decision !== "approve" && decision !== "reject")
  ) {
    redirect("/admin?error=invalid");
  }

  const supabase = await requireAdmin();
  const auth = await getAuthContext();

  const { data: request } = await supabase
    .from("provider_verifications")
    .select("id,provider_id,status")
    .eq("id", verificationId)
    .maybeSingle();

  if (!request || request.status !== "pending") {
    redirect("/admin?error=verification");
  }

  const approved = decision === "approve";
  const encryptedNote = note
    ? await encryptText(note, "verification")
    : null;
  const { error } = await supabase
    .from("provider_verifications")
    .update({
      status: approved ? "approved" : "rejected",
      note: encryptedNote,
      reviewed_at: new Date().toISOString(),
      reviewed_by: auth?.user.id ?? null,
    })
    .eq("id", verificationId);

  if (error) redirect("/admin?error=verification");

  if (approved) {
    const { error: providerError } = await supabase
      .from("provider_profiles")
      .upsert({ id: request.provider_id, is_verified: true }, {
        onConflict: "id",
      });
    if (providerError) redirect("/admin?error=verification");
  }

  revalidateAdmin();
  revalidatePath("/provider/profile");
  revalidatePath("/admin");
  redirect(
    `/admin?message=${approved ? "verification-approved" : "verification-rejected"}`,
  );
}

export async function setServiceActive(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/admin?error=supabase");

  const serviceId = String(formData.get("service_id") ?? "");
  const active = String(formData.get("active") ?? "") === "true";
  if (!UUID_PATTERN.test(serviceId)) redirect("/admin?error=invalid");

  const supabase = await requireAdmin();
  const { error } = await supabase
    .from("services")
    .update({ is_active: active })
    .eq("id", serviceId);

  if (error) redirect("/admin?error=update");

  revalidateAdmin();
  redirect("/admin?message=service-updated");
}
