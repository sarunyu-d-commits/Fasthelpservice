"use server";

import { revalidatePath } from "next/cache";
import { getAuthContext } from "@/lib/data";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export interface AppReviewFormState {
  error?: string;
  success?: string;
}

// ปิดชื่อก่อนเก็บลง DB เพื่อไม่ให้ข้อมูลส่วนตัวโผล่บนหน้าสาธารณะ
function maskName(name: string | null | undefined): string {
  const first = Array.from(name?.trim() ?? "")[0] ?? "ผ";
  return `${first}***`;
}

export async function submitAppReview(
  _prev: AppReviewFormState,
  formData: FormData,
): Promise<AppReviewFormState> {
  if (!isSupabaseConfigured()) {
    return { error: "ยังไม่ได้ตั้งค่า Supabase" };
  }

  const auth = await getAuthContext();
  if (!auth) {
    return { error: "กรุณาเข้าสู่ระบบก่อนให้รีวิวแอป" };
  }

  const rating = Number(formData.get("rating") ?? 0);
  const comment = String(formData.get("comment") ?? "").trim();

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { error: "กรุณาให้คะแนน 1-5 ดาว" };
  }
  if (comment.length < 3) {
    return { error: "กรุณาเขียนความคิดเห็นอย่างน้อย 3 ตัวอักษร" };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("app_reviews").upsert(
    {
      user_id: auth.user.id,
      rating,
      comment,
      reviewer_label: maskName(auth.profile?.full_name),
    },
    { onConflict: "user_id" },
  );

  if (error) {
    return { error: "ไม่สามารถบันทึกรีวิวได้ กรุณาลองอีกครั้ง" };
  }

  revalidatePath("/");
  return { success: "ขอบคุณสำหรับรีวิวแอปของคุณ" };
}
