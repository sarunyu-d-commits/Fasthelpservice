import { NextResponse, type NextRequest } from "next/server";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

const KNOWN_ERRORS = new Set([
  "otp_expired",
  "access_denied",
  "invalid_request",
  "email_not_confirmed",
]);

function safeNext(value: string | null) {
  if (!value) return "/account";
  return value.startsWith("/") && !value.startsWith("//") ? value : "/account";
}

// ลิงก์รีเซ็ตรหัสผ่านต้องพากลับไปหน้าขอลิงก์ใหม่ ไม่ใช่หน้า login
function isRecovery(next: string) {
  return next.startsWith("/reset-password");
}

/**
 * ส่งผู้ใช้กลับหน้าเว็บพร้อมรหัส error ที่อ่านออก
 * - flow รีเซ็ตรหัสผ่าน -> /forgot-password (มีฟอร์มขอลิงก์ใหม่)
 * - flow อื่น ๆ -> /login
 * AuthErrorNotice ใน layout จะอ่าน error_code/error_description ไปแสดงเป็นภาษาไทย
 */
function fail(
  origin: string,
  next: string,
  code: string,
  description?: string | null,
) {
  const recovery = isRecovery(next);
  const url = new URL(recovery ? "/forgot-password" : "/login", origin);
  // ใน flow รีเซ็ตรหัสผ่าน access_denied แปลว่าลิงก์ใช้ไม่ได้ -> ให้ข้อความ "ลิงก์หมดอายุ" ที่พากลับไปขอลิงก์ใหม่
  const normalized = recovery && code === "access_denied" ? "otp_expired" : code;
  url.searchParams.set(
    "error_code",
    KNOWN_ERRORS.has(normalized) ? normalized : "access_denied",
  );
  if (description) url.searchParams.set("error_description", description);
  if (!recovery && next !== "/account") url.searchParams.set("next", next);
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const typeParam = searchParams.get("type");
  const nextParam = searchParams.get("next");
  // ลิงก์รีเซ็ตรหัสผ่านที่ไม่มี next (เช่น Redirect URL ถูกแทนด้วย Site URL)
  // ต้องลงหน้าตั้งรหัสผ่าน ไม่ใช่หน้า /account
  const next = nextParam
    ? safeNext(nextParam)
    : typeParam === "recovery"
      ? "/reset-password"
      : "/account";
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const otpType = typeParam ?? (isRecovery(next) ? "recovery" : "email");
  const errorCode = searchParams.get("error_code") ?? searchParams.get("error");
  const errorDescription = searchParams.get("error_description");

  // Supabase ส่ง error กลับมาใน query string เมื่อลิงก์หมดอายุ/ถูกใช้แล้ว
  if (errorCode) {
    return fail(origin, next, errorCode, errorDescription);
  }

  if (!isSupabaseConfigured()) {
    return fail(origin, next, "access_denied", "ยังไม่ได้ตั้งค่า Supabase");
  }

  const supabase = await createClient();

  // ลิงก์แบบ token_hash (อีเมลที่ตั้ง template เอง) ใช้ได้แม้เปิดคนละอุปกรณ์/เบราว์เซอร์
  if (tokenHash) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: otpType,
    });
    if (error) return fail(origin, next, "otp_expired", error.message);
    return NextResponse.redirect(new URL(next, origin));
  }

  if (!code) {
    return fail(origin, next, "invalid_request");
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return fail(origin, next, "otp_expired", error.message);

  return NextResponse.redirect(new URL(next, origin));
}
