import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { SEED_SERVICES } from "@/lib/seed-services";

const SEED_SERVICE_SLUGS = new Set(SEED_SERVICES.map((service) => service.slug));

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * ดึง path segment เดียวหลัง prefix ที่กำหนด เช่น /services/plumbing -> "plumbing"
 * คืนค่า null ถ้าไม่มี segment หรือมี slash ต่อท้าย (ไม่ใช่หน้าที่ตรวจสอบ)
 */
function getSingleSegment(pathname: string, prefix: string): string | null {
  if (!pathname.startsWith(prefix)) return null;
  const rest = pathname.slice(prefix.length);
  if (!rest || rest.includes("/")) return null;
  try {
    return decodeURIComponent(rest);
  } catch {
    return rest;
  }
}

function supabaseRestConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return { url, key };
}

async function serviceExists(slug: string): Promise<boolean | null> {
  if (SEED_SERVICE_SLUGS.has(slug)) return true;

  const config = supabaseRestConfig();
  if (!config) return null;

  try {
    const requestUrl = new URL(`${config.url}/rest/v1/services`);
    requestUrl.searchParams.set("select", "slug");
    requestUrl.searchParams.set("slug", `eq.${slug}`);
    requestUrl.searchParams.set("is_active", "eq.true");
    requestUrl.searchParams.set("limit", "1");

    const response = await fetch(requestUrl, {
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
      },
      cache: "no-store",
    });

    if (!response.ok) return null;
    const data = (await response.json()) as Array<{ slug?: string }>;
    return Array.isArray(data) && data.length > 0;
  } catch {
    return null;
  }
}

/**
 * ตรวจว่ามีโปรไฟล์ช่างนี้จริงไหม ก่อนเรนเดอร์หน้า
 * จำเป็นเพราะ app/loading.tsx ทำให้หน้า /providers/[id] ถูก stream
 * ถ้าปล่อยให้ page เรียก notFound() เอง เบราว์เซอร์จะได้ HTTP 200 + หน้าเปล่า
 * (และบอท/search engine จะเข้าใจผิดว่าเป็นหน้าปกติ)
 */
async function providerExists(id: string): Promise<boolean | null> {
  if (!UUID_RE.test(id)) return false;

  const config = supabaseRestConfig();
  if (!config) return null;

  try {
    const requestUrl = new URL(`${config.url}/rest/v1/provider_profiles`);
    requestUrl.searchParams.set("select", "id");
    requestUrl.searchParams.set("id", `eq.${id}`);
    requestUrl.searchParams.set("limit", "1");

    const response = await fetch(requestUrl, {
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
      },
      cache: "no-store",
    });

    if (!response.ok) return null;
    const data = (await response.json()) as Array<{ id?: string }>;
    return Array.isArray(data) && data.length > 0;
  } catch {
    return null;
  }
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  const slug = getSingleSegment(pathname, "/services/");
  if (slug) {
    const exists = await serviceExists(slug);
    if (exists === false) {
      return NextResponse.rewrite(
        new URL("/service-not-found", request.url),
        { status: 404 },
      );
    }
  }

  const providerId = getSingleSegment(pathname, "/providers/");
  if (providerId) {
    const exists = await providerExists(providerId);
    if (exists === false) {
      return NextResponse.rewrite(
        new URL("/provider-not-found", request.url),
        { status: 404 },
      );
    }
  }

  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icons/|manifest.webmanifest|sw.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
