import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { SEED_SERVICES } from "@/lib/seed-services";

const SEED_SERVICE_SLUGS = new Set(SEED_SERVICES.map((service) => service.slug));

function getServiceSlug(pathname: string): string | null {
  if (!pathname.startsWith("/services/")) return null;
  const rest = pathname.slice("/services/".length);
  if (!rest || rest.includes("/")) return null;
  try {
    return decodeURIComponent(rest);
  } catch {
    return rest;
  }
}

async function serviceExists(slug: string): Promise<boolean | null> {
  if (SEED_SERVICE_SLUGS.has(slug)) return true;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;

  try {
    const requestUrl = new URL(`${url}/rest/v1/services`);
    requestUrl.searchParams.set("select", "slug");
    requestUrl.searchParams.set("slug", `eq.${slug}`);
    requestUrl.searchParams.set("is_active", "eq.true");
    requestUrl.searchParams.set("limit", "1");

    const response = await fetch(requestUrl, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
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

export async function proxy(request: NextRequest) {
  const slug = getServiceSlug(request.nextUrl.pathname);
  if (slug) {
    const exists = await serviceExists(slug);
    if (exists === false) {
      const notFoundUrl = new URL("/__service_not_found__", request.url);
      return NextResponse.rewrite(notFoundUrl, { status: 404 });
    }
  }

  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icons/|manifest.webmanifest|sw.js|.*\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
