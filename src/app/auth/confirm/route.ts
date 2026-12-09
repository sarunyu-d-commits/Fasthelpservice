import { NextResponse, type NextRequest } from "next/server";

/**
 * Backward-compatible alias สำหรับเทมเพลตอีเมลรุ่นเก่าที่ชี้ไปที่ /auth/confirm
 * (Supabase docs บางเวอร์ชันใช้ path นี้) — ส่งต่อไป handler เดียวกับ /auth/callback
 * โดยคง query string เดิมไว้ทั้งหมด เช่น token_hash, type, code, next
 */
export async function GET(request: NextRequest) {
  const url = new URL("/auth/callback", request.nextUrl.origin);
  url.search = request.nextUrl.search;
  return NextResponse.redirect(url);
}
