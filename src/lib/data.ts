import { cache } from "react";
import { createClient, isSupabaseConfigured } from "./supabase/server";
import { createPublicClient } from "./supabase/public";
import { SEED_SERVICES } from "./seed-services";
import type {
  AppReview,
  AuthContext,
  Booking,
  BookingRead,
  BookingWithRelations,
  Message,
  OpenJob,
  Profile,
  ProviderProfile,
  ProviderVerification,
  ProviderWithProfile,
  Review,
  Service,
} from "./types";

const BOOKING_SELECT = `
  *,
  service:services(*),
  customer:profiles!bookings_customer_id_fkey(*),
  provider:profiles!bookings_provider_id_fkey(*),
  review:reviews(*)
`;

function normalizeBooking(row: Record<string, unknown>): BookingWithRelations {
  const rawReview = row.review as Review | Review[] | null;
  return {
    ...(row as unknown as Booking),
    service: (row.service as Service | null) ?? null,
    customer: (row.customer as Profile | null) ?? null,
    provider: (row.provider as Profile | null) ?? null,
    review: Array.isArray(rawReview) ? (rawReview[0] ?? null) : rawReview,
  };
}

// session จาก cookie ไม่ยิง network → ใช้เป็นจุดเริ่มต้นของทุก page ได้ทันที
export const getSessionUser = cache(
  async (): Promise<AuthContext["user"] | null> => {
    if (!isSupabaseConfigured()) return null;
    try {
      const supabase = await createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      return session?.user
        ? { id: session.user.id, email: session.user.email }
        : null;
    } catch {
      return null;
    }
  },
);

// profile แยกออกมาเพื่อให้รันคู่กับ query อื่นของ page ได้
export const getProfile = cache(
  async (id: string): Promise<Profile | null> => {
    if (!isSupabaseConfigured()) return null;
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      return (data as Profile | null) ?? null;
    } catch {
      return null;
    }
  },
);

// memoize ต่อ request → ทุก action ที่เรียกซ้ำได้ผลเดิมโดยไม่ยิง network ซ้ำ
export const getAuthContext = cache(
  async (): Promise<AuthContext | null> => {
    const user = await getSessionUser();
    if (!user) return null;
    return { user, profile: await getProfile(user.id) };
  },
);

export async function getServices(): Promise<Service[]> {
  const supabase = createPublicClient();
  if (!supabase) return SEED_SERVICES;

  try {
    const { data, error } = await supabase
      .from("services")
      .select("*")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });

    if (error || !data || data.length === 0) return SEED_SERVICES;
    return data as Service[];
  } catch {
    return SEED_SERVICES;
  }
}

// generateMetadata + page เรียก slug เดียวกัน → แชร์ผลใน request เดียวกัน
export const getServiceBySlug = cache(
  async (slug: string): Promise<Service | null> => {
    if (!isSupabaseConfigured()) {
      return SEED_SERVICES.find((service) => service.slug === slug) ?? null;
    }

    try {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from("services")
        .select("*")
        .eq("slug", slug)
        .maybeSingle();

      if (error) return SEED_SERVICES.find((s) => s.slug === slug) ?? null;
      return (data as Service | null) ?? null;
    } catch {
      return SEED_SERVICES.find((s) => s.slug === slug) ?? null;
    }
  },
);

export async function getCustomerBookings(
  customerId: string,
): Promise<BookingWithRelations[]> {
  if (!isSupabaseConfigured()) return [];

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("bookings")
      .select(BOOKING_SELECT)
      .eq("customer_id", customerId)
      .order("scheduled_at", { ascending: false });

    if (error || !data) return [];
    return (data as Record<string, unknown>[]).map(normalizeBooking);
  } catch {
    return [];
  }
}

export async function getProviderJobs(
  providerId: string,
): Promise<BookingWithRelations[]> {
  if (!isSupabaseConfigured()) return [];

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("bookings")
      .select(BOOKING_SELECT)
      .eq("provider_id", providerId)
      .order("scheduled_at", { ascending: false });

    if (error || !data) return [];
    return (data as Record<string, unknown>[]).map(normalizeBooking);
  } catch {
    return [];
  }
}

export async function getOpenBookings(
  providerId: string,
): Promise<OpenJob[]> {
  if (!isSupabaseConfigured()) return [];

  try {
    const supabase = await createClient();

    const [providerResult, linksResult] = await Promise.all([
      supabase
        .from("provider_profiles")
        .select("is_available")
        .eq("id", providerId)
        .maybeSingle(),
      supabase
        .from("provider_services")
        .select("service_id")
        .eq("provider_id", providerId),
    ]);

    const provider = providerResult.data;
    if (!provider || provider.is_available === false) return [];

    const serviceIds = (linksResult.data ?? []).map(
      (row) => row.service_id as string,
    );
    if (serviceIds.length === 0) return [];

    const { data, error } = await supabase
      .from("bookings")
      .select(
        "id, customer_id, service_id, status, scheduled_at, quantity, price, payment_status, created_at, service:services(*)",
      )
      .is("provider_id", null)
      .eq("status", "pending")
      .in("service_id", serviceIds)
      .order("scheduled_at", { ascending: true });

    if (error || !data) return [];
    return data as unknown as OpenJob[];
  } catch {
    return [];
  }
}

export async function getAllServices(): Promise<Service[]> {
  if (!isSupabaseConfigured()) return SEED_SERVICES;

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("services")
      .select("*")
      .order("sort_order", { ascending: true });

    if (error || !data) return SEED_SERVICES;
    return data as Service[];
  } catch {
    return SEED_SERVICES;
  }
}

export async function getAllProviders(): Promise<ProviderWithProfile[]> {
  if (!isSupabaseConfigured()) return [];

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("provider_profiles")
      .select("*, profile:profiles!provider_profiles_id_fkey(*)")
      .order("created_at", { ascending: false });

    if (error || !data) return [];
    return data as unknown as ProviderWithProfile[];
  } catch {
    return [];
  }
}

export async function getRecentBookings(
  limit = 20,
): Promise<BookingWithRelations[]> {
  if (!isSupabaseConfigured()) return [];

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("bookings")
      .select(BOOKING_SELECT)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error || !data) return [];
    return (data as Record<string, unknown>[]).map(normalizeBooking);
  } catch {
    return [];
  }
}

export async function getBookingById(
  id: string,
): Promise<BookingWithRelations | null> {
  if (!isSupabaseConfigured()) return null;

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("bookings")
      .select(BOOKING_SELECT)
      .eq("id", id)
      .maybeSingle();

    if (error || !data) return null;
    return normalizeBooking(data as Record<string, unknown>);
  } catch {
    return null;
  }
}

export function normalizeMessage(row: Record<string, unknown>): Message {
  return {
    ...(row as unknown as Message),
    message_type: (row.message_type as Message["message_type"]) ?? "text",
    body: typeof row.body === "string" ? row.body : "",
    latitude: (row.latitude as number | null) ?? null,
    longitude: (row.longitude as number | null) ?? null,
    location_label: (row.location_label as string | null) ?? null,
    image_path: (row.image_path as string | null) ?? null,
    expires_at: (row.expires_at as string | null) ?? null,
  };
}

export async function getMessages(bookingId: string): Promise<Message[]> {
  if (!isSupabaseConfigured()) return [];

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("messages")
      .select("*")
      .eq("booking_id", bookingId)
      .order("created_at", { ascending: true });

    if (error || !data) return [];
    return (data as Record<string, unknown>[])
      .map(normalizeMessage)
      .sort(
        (a, b) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime() ||
          a.id.localeCompare(b.id),
      );
  } catch {
    return [];
  }
}

export async function getBookingReads(
  bookingId: string,
): Promise<BookingRead[]> {
  if (!isSupabaseConfigured()) return [];

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("booking_reads")
      .select("*")
      .eq("booking_id", bookingId);
    return error || !data ? [] : (data as BookingRead[]);
  } catch {
    return [];
  }
}

export async function getUnreadCounts(
  bookingIds: string[],
  userId: string,
): Promise<Record<string, number>> {
  if (!isSupabaseConfigured() || bookingIds.length === 0) return {};

  try {
    const supabase = await createClient();
    const [messagesResult, readsResult] = await Promise.all([
      supabase
        .from("messages")
        .select("booking_id, sender_id, created_at")
        .in("booking_id", bookingIds),
      supabase
        .from("booking_reads")
        .select("booking_id, last_read_at")
        .eq("user_id", userId)
        .in("booking_id", bookingIds),
    ]);

    const reads = new Map(
      (readsResult.data ?? []).map((row) => [
        row.booking_id as string,
        new Date(row.last_read_at as string).getTime(),
      ]),
    );
    const counts: Record<string, number> = {};
    for (const row of messagesResult.data ?? []) {
      const bookingId = row.booking_id as string;
      if (row.sender_id === userId) continue;
      const sentAt = new Date(row.created_at as string).getTime();
      if (sentAt > (reads.get(bookingId) ?? 0)) {
        counts[bookingId] = (counts[bookingId] ?? 0) + 1;
      }
    }
    return counts;
  } catch {
    return {};
  }
}

/**
 * นับ unread ทุก booking ที่ user เป็น participant
 * RLS กรอง booking ให้แล้ว → ไม่ต้องรอ booking IDs จึงรันคู่กับ query หลักได้
 */
export async function getUnreadCountsForUser(
  userId: string,
): Promise<Record<string, number>> {
  if (!isSupabaseConfigured()) return {};

  try {
    const supabase = await createClient();
    const [messagesResult, readsResult] = await Promise.all([
      supabase
        .from("messages")
        .select("booking_id, sender_id, created_at"),
      supabase
        .from("booking_reads")
        .select("booking_id, user_id, last_read_at")
        .eq("user_id", userId),
    ]);

    const reads = new Map(
      (readsResult.data ?? []).map((row) => [
        row.booking_id as string,
        new Date(row.last_read_at as string).getTime(),
      ]),
    );

    const counts: Record<string, number> = {};
    for (const row of messagesResult.data ?? []) {
      const bookingId = row.booking_id as string;
      if (row.sender_id === userId) continue;
      const sentAt = new Date(row.created_at as string).getTime();
      if (sentAt > (reads.get(bookingId) ?? 0)) {
        counts[bookingId] = (counts[bookingId] ?? 0) + 1;
      }
    }
    return counts;
  } catch {
    return {};
  }
}

export async function getProviderProfile(
  id: string,
): Promise<ProviderProfile | null> {
  if (!isSupabaseConfigured()) return null;

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("provider_profiles")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) return null;
    return (data as ProviderProfile | null) ?? null;
  } catch {
    return null;
  }
}

export async function getProviderServiceIds(
  providerId: string,
): Promise<string[]> {
  if (!isSupabaseConfigured()) return [];

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("provider_services")
      .select("service_id")
      .eq("provider_id", providerId);

    if (error || !data) return [];
    return data.map((row) => row.service_id as string);
  } catch {
    return [];
  }
}

export async function getProviderPublicById(
  id: string,
): Promise<(ProviderWithProfile & { services: Service[] }) | null> {
  if (!isSupabaseConfigured()) return null;

  try {
    const supabase = await createClient();
    const [{ data: provider, error }, serviceIds, services] = await Promise.all([
      supabase
        .from("provider_profiles")
        .select("*, profile:profiles!provider_profiles_id_fkey(*)")
        .eq("id", id)
        .maybeSingle(),
      getProviderServiceIds(id),
      getServices(),
    ]);

    if (error || !provider) return null;
    const serviceSet = new Set(serviceIds);
    return {
      ...(provider as unknown as ProviderWithProfile),
      services: services.filter((service) => serviceSet.has(service.id)),
    };
  } catch {
    return null;
  }
}

export type ReviewWithNames = Review & {
  customer_name: string | null;
  provider_name: string | null;
};

// หาช่างที่ให้บริการนี้ เพื่อใช้กรองรีวิวในหน้าบริการ
export async function getProviderIdsForService(
  serviceId: string,
): Promise<string[]> {
  if (!isSupabaseConfigured()) return [];

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("provider_services")
      .select("provider_id")
      .eq("service_id", serviceId);

    if (error || !data) return [];
    return data.map((row) => row.provider_id as string);
  } catch {
    return [];
  }
}

// reviews เปิดอ่านได้ทุกคนตาม RLS → ใช้แสดงรีวิวสาธารณะได้เลย
export async function getReviewsForProviders(
  providerIds: string[],
): Promise<ReviewWithNames[]> {
  if (!isSupabaseConfigured() || providerIds.length === 0) return [];

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("reviews")
      .select("*")
      .in("provider_id", providerIds)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error || !data) return [];
    const reviews = data as Review[];
    const userIds = Array.from(
      new Set(reviews.flatMap((review) => [review.customer_id, review.provider_id])),
    );

    const names = new Map<string, string>();
    if (userIds.length > 0) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", userIds);
      for (const profile of profiles ?? []) {
        names.set(profile.id as string, (profile.full_name as string) ?? "");
      }
    }

    return reviews.map((review) => ({
      ...review,
      customer_name: names.get(review.customer_id) ?? null,
      provider_name: names.get(review.provider_id) ?? null,
    }));
  } catch {
    return [];
  }
}

export type AppReviewSummary = {
  reviews: AppReview[];
  average: number | null;
  count: number;
};

const EMPTY_APP_REVIEWS: AppReviewSummary = {
  reviews: [],
  average: null,
  count: 0,
};

// รีวิวตัวแอปอ่านได้สาธารณะ → ใช้ public client ได้เลย (ไม่แตะ cookie)
export async function getAppReviews(): Promise<AppReviewSummary> {
  const supabase = createPublicClient();
  if (!supabase) return EMPTY_APP_REVIEWS;

  try {
    const { data, error } = await supabase
      .from("app_reviews")
      .select("id,user_id,rating,comment,reviewer_label,created_at")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error || !data) return EMPTY_APP_REVIEWS;
    const reviews = data as AppReview[];
    const count = reviews.length;
    return {
      reviews,
      average: count
        ? reviews.reduce((total, review) => total + review.rating, 0) / count
        : null,
      count,
    };
  } catch {
    return EMPTY_APP_REVIEWS;
  }
}

export async function getMyAppReview(
  userId: string,
): Promise<AppReview | null> {
  if (!isSupabaseConfigured()) return null;

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("app_reviews")
      .select("id,user_id,rating,comment,reviewer_label,created_at")
      .eq("user_id", userId)
      .maybeSingle();
    return (data as AppReview | null) ?? null;
  } catch {
    return null;
  }
}

// เฉลี่ยคะแนนต่อบริการจากช่างที่ให้บริการนั้น (ข้อมูลที่เปิดอ่านได้สาธารณะ)
export async function getServiceRatings(): Promise<Record<string, number>> {
  const supabase = createPublicClient();
  if (!supabase) return {};

  try {
    const [linksResult, reviewsResult] = await Promise.all([
      supabase.from("provider_services").select("provider_id,service_id"),
      supabase.from("reviews").select("provider_id,rating"),
    ]);

    if (
      linksResult.error ||
      reviewsResult.error ||
      !linksResult.data ||
      !reviewsResult.data
    ) {
      return {};
    }

    const links = linksResult.data as {
      provider_id: string;
      service_id: string;
    }[];
    const reviews = reviewsResult.data as {
      provider_id: string;
      rating: number;
    }[];

    const servicesByProvider = new Map<string, string[]>();
    for (const link of links) {
      const current = servicesByProvider.get(link.provider_id) ?? [];
      current.push(link.service_id);
      servicesByProvider.set(link.provider_id, current);
    }

    const totals = new Map<string, { sum: number; count: number }>();
    for (const review of reviews) {
      for (const serviceId of servicesByProvider.get(review.provider_id) ?? []) {
        const current = totals.get(serviceId) ?? { sum: 0, count: 0 };
        current.sum += review.rating;
        current.count += 1;
        totals.set(serviceId, current);
      }
    }

    return Object.fromEntries(
      Array.from(totals, ([serviceId, value]) => [
        serviceId,
        value.sum / value.count,
      ]),
    );
  } catch {
    return {};
  }
}

export type PlatformStats = {
  ratingAvg: number | null;
  reviewCount: number;
  verifiedProviders: number;
  totalProviders: number;
};

const EMPTY_PLATFORM_STATS: PlatformStats = {
  ratingAvg: null,
  reviewCount: 0,
  verifiedProviders: 0,
  totalProviders: 0,
};

// สถิติจริงสำหรับหน้าแรก: ใช้ค่าเฉลี่ย/จำนวนรีวิวที่ trigger อัปเดตไว้ใน
// provider_profiles จึงไม่ต้องดึงรีวิวทั้งหมด และได้ตัวเลขตรงกับโปรไฟล์ช่าง
export async function getPlatformStats(): Promise<PlatformStats> {
  const supabase = createPublicClient();
  if (!supabase) return EMPTY_PLATFORM_STATS;

  try {
    const { data, error } = await supabase
      .from("provider_profiles")
      .select("is_verified,rating_avg,rating_count");

    if (error || !data) return EMPTY_PLATFORM_STATS;

    let sum = 0;
    let reviewCount = 0;
    let verifiedProviders = 0;

    for (const row of data as {
      is_verified: boolean;
      rating_avg: number | string;
      rating_count: number;
    }[]) {
      if (row.is_verified) verifiedProviders += 1;
      const count = Number(row.rating_count) || 0;
      if (count > 0) {
        sum += (Number(row.rating_avg) || 0) * count;
        reviewCount += count;
      }
    }

    return {
      ratingAvg: reviewCount > 0 ? sum / reviewCount : null,
      reviewCount,
      verifiedProviders,
      totalProviders: data.length,
    };
  } catch {
    return EMPTY_PLATFORM_STATS;
  }
}

export type ProviderVerificationWithProvider = ProviderVerification & {
  provider: Pick<Profile, "full_name" | "phone" | "avatar_url"> | null;
  documentUrl: string | null;
};

export async function getMyProviderVerification(
  providerId: string,
): Promise<ProviderVerification | null> {
  if (!isSupabaseConfigured()) return null;

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("provider_verifications")
      .select("*")
      .eq("provider_id", providerId)
      .order("submitted_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) return null;
    return (data as ProviderVerification | null) ?? null;
  } catch {
    return null;
  }
}

export async function getPendingProviderVerifications(): Promise<
  ProviderVerificationWithProvider[]
> {
  if (!isSupabaseConfigured()) return [];

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("provider_verifications")
      .select(
        "*, provider:profiles!provider_verifications_provider_id_fkey(full_name,phone,avatar_url)",
      )
      .eq("status", "pending")
      .order("submitted_at", { ascending: true });

    if (error || !data) return [];

    return await Promise.all(
      (data as (ProviderVerification & {
        provider: Pick<Profile, "full_name" | "phone" | "avatar_url"> | null;
      })[]).map(async (row) => {
        const { data: signed } = await supabase.storage
          .from("verification-docs")
          .createSignedUrl(row.id_card_path, 60 * 30);
        return { ...row, documentUrl: signed?.signedUrl ?? null };
      }),
    );
  } catch {
    return [];
  }
}
