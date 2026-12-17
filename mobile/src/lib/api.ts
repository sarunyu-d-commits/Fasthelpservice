import { isValidCoordinate } from "./location";
import { isSupabaseConfigured, supabase } from "./supabase";
import { SEED_SERVICES } from "./seed-services";
import type {
  Booking,
  BookingRead,
  BookingStatus,
  BookingWithRelations,
  Message,
  MessageType,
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

/**
 * The Next.js server owns the encryption key, so chat and verification data
 * are read/written through the API (authenticated with the Supabase token).
 */
const API_BASE = (
  process.env.EXPO_PUBLIC_API_URL ?? "https://fasthelp-kappa.vercel.app"
).replace(/\/+$/, "");

async function apiFetch(
  path: string,
  init: RequestInit = {},
  timeoutMs = 12000,
): Promise<Response | null> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(`${API_BASE}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        ...((init.headers as Record<string, string> | undefined) ?? {}),
        Authorization: `Bearer ${token}`,
      },
    });
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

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

export function normalizeMessage(row: Record<string, unknown>): Message {
  return {
    ...(row as unknown as Message),
    message_type: (row.message_type as MessageType) ?? "text",
    body: typeof row.body === "string" ? row.body : "",
    latitude: (row.latitude as number | null) ?? null,
    longitude: (row.longitude as number | null) ?? null,
    location_label: (row.location_label as string | null) ?? null,
    image_path: (row.image_path as string | null) ?? null,
    expires_at: (row.expires_at as string | null) ?? null,
  };
}

export async function fetchServices(): Promise<Service[]> {
  if (!isSupabaseConfigured) return SEED_SERVICES;
  const { data, error } = await supabase
    .from("services")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });
  if (error || !data || data.length === 0) return SEED_SERVICES;
  return data as Service[];
}

export async function fetchServiceBySlug(slug: string): Promise<Service | null> {
  if (!isSupabaseConfigured) {
    return SEED_SERVICES.find((service) => service.slug === slug) ?? null;
  }
  const { data, error } = await supabase
    .from("services")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  if (error) return SEED_SERVICES.find((s) => s.slug === slug) ?? null;
  return (data as Service | null) ?? null;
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

export async function fetchPlatformStats(): Promise<PlatformStats> {
  if (!isSupabaseConfigured) return EMPTY_PLATFORM_STATS;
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
}

// ค่าเฉลี่ยรีวิวต่อบริการ คำนวณจากช่างที่ให้บริการนั้น
export async function fetchServiceRatings(): Promise<Record<string, number>> {
  if (!isSupabaseConfigured) return {};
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
}

export async function fetchCustomerBookings(
  customerId: string,
): Promise<BookingWithRelations[]> {
  const { data, error } = await supabase
    .from("bookings")
    .select(BOOKING_SELECT)
    .eq("customer_id", customerId)
    .order("scheduled_at", { ascending: false });
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(normalizeBooking);
}

export async function fetchProviderJobs(
  providerId: string,
): Promise<BookingWithRelations[]> {
  const { data, error } = await supabase
    .from("bookings")
    .select(BOOKING_SELECT)
    .eq("provider_id", providerId)
    .order("scheduled_at", { ascending: false });
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(normalizeBooking);
}

export type ReviewWithCustomer = Review & {
  customer_name: string | null;
};

export async function fetchProviderReviews(
  providerId: string,
): Promise<ReviewWithCustomer[]> {
  const { data, error } = await supabase
    .from("reviews")
    .select("*")
    .eq("provider_id", providerId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error || !data) return [];

  const reviews = data as Review[];
  const customerIds = Array.from(
    new Set(reviews.map((review) => review.customer_id)),
  );
  const names = new Map<string, string>();
  if (customerIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", customerIds);
    for (const profile of profiles ?? []) {
      names.set(profile.id as string, (profile.full_name as string) ?? "");
    }
  }

  return reviews.map((review) => ({
    ...review,
    customer_name: names.get(review.customer_id) ?? null,
  }));
}

export async function fetchOpenJobs(providerId: string): Promise<OpenJob[]> {
  const { data: provider } = await supabase
    .from("provider_profiles")
    .select("is_available")
    .eq("id", providerId)
    .maybeSingle();
  if (!provider || provider.is_available === false) return [];

  const { data: links } = await supabase
    .from("provider_services")
    .select("service_id")
    .eq("provider_id", providerId);
  const serviceIds = (links ?? []).map((row) => row.service_id as string);
  if (serviceIds.length === 0) return [];

  const { data, error } = await supabase
    .from("bookings")
    .select(
      "id, customer_id, service_id, status, scheduled_at, price, payment_status, created_at, service:services(*)",
    )
    .is("provider_id", null)
    .eq("status", "pending")
    .in("service_id", serviceIds)
    .order("scheduled_at", { ascending: true });
  if (error || !data) return [];
  return data as unknown as OpenJob[];
}

export async function fetchBookingById(
  id: string,
): Promise<BookingWithRelations | null> {
  const { data, error } = await supabase
    .from("bookings")
    .select(BOOKING_SELECT)
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  return normalizeBooking(data as Record<string, unknown>);
}

export async function fetchMessages(bookingId: string): Promise<Message[]> {
  const response = await apiFetch(
    `/api/chat/${encodeURIComponent(bookingId)}`,
    { cache: "no-store" },
  );
  if (!response?.ok) return [];

  const payload = (await response.json().catch(() => null)) as {
    messages?: Message[];
  } | null;
  if (!Array.isArray(payload?.messages)) return [];

  return payload.messages
    .map((row) => normalizeMessage(row as unknown as Record<string, unknown>))
    .sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime() ||
        a.id.localeCompare(b.id),
    );
}

export async function fetchBookingReads(
  bookingId: string,
): Promise<BookingRead[]> {
  const { data, error } = await supabase
    .from("booking_reads")
    .select("*")
    .eq("booking_id", bookingId);
  return error || !data ? [] : (data as BookingRead[]);
}

export async function fetchUnreadCounts(
  bookingIds: string[],
  userId: string,
): Promise<Record<string, number>> {
  if (bookingIds.length === 0) return {};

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
}

export async function fetchProviderProfile(
  id: string,
): Promise<ProviderProfile | null> {
  const { data, error } = await supabase
    .from("provider_profiles")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) return null;
  return (data as ProviderProfile | null) ?? null;
}

export async function fetchProviderServiceIds(
  providerId: string,
): Promise<string[]> {
  const { data, error } = await supabase
    .from("provider_services")
    .select("service_id")
    .eq("provider_id", providerId);
  if (error || !data) return [];
  return data.map((row) => row.service_id as string);
}

export async function fetchAllServices(): Promise<Service[]> {
  const { data, error } = await supabase
    .from("services")
    .select("*")
    .order("sort_order", { ascending: true });
  if (error || !data) return SEED_SERVICES;
  return data as Service[];
}

export async function fetchAllProviders(): Promise<ProviderWithProfile[]> {
  const { data, error } = await supabase
    .from("provider_profiles")
    .select("*, profile:profiles!provider_profiles_id_fkey(*)")
    .order("created_at", { ascending: false });
  if (error || !data) return [];
  return data as unknown as ProviderWithProfile[];
}

export async function fetchRecentBookings(
  limit = 20,
): Promise<BookingWithRelations[]> {
  const { data, error } = await supabase
    .from("bookings")
    .select(BOOKING_SELECT)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(normalizeBooking);
}

export async function createBooking(input: {
  customerId: string;
  serviceId: string;
  scheduledAt: string;
  address: string;
  notes: string;
  price: number;
  latitude?: number | null;
  longitude?: number | null;
  locationLabel?: string | null;
}): Promise<{ id?: string; error?: string }> {
  const latitude = input.latitude ?? null;
  const longitude = input.longitude ?? null;
  if ((latitude === null) !== (longitude === null)) {
    return { error: "พิกัดจุดนัดหมายไม่ครบถ้วน" };
  }
  if (latitude !== null && !isValidCoordinate(latitude, longitude)) {
    return { error: "พิกัดจุดนัดหมายไม่ถูกต้อง" };
  }

  const { data, error } = await supabase
    .from("bookings")
    .insert({
      customer_id: input.customerId,
      service_id: input.serviceId,
      scheduled_at: input.scheduledAt,
      address: input.address,
      notes: input.notes || null,
      latitude,
      longitude,
      location_label: latitude !== null ? input.locationLabel ?? null : null,
      price: input.price,
      status: "pending",
      payment_status: "unpaid",
      payment_method: "promptpay",
    })
    .select("id")
    .single();
  if (error || !data) return { error: error?.message ?? "สร้างการจองไม่สำเร็จ" };
  return { id: data.id as string };
}

export async function acceptBooking(
  bookingId: string,
  providerId: string,
): Promise<{ error?: string }> {
  const { data: provider } = await supabase
    .from("provider_profiles")
    .select("is_available")
    .eq("id", providerId)
    .maybeSingle();
  if (!provider || provider.is_available === false) {
    return { error: "คุณปิดรับงานอยู่ กรุณาเปิดรับงานก่อน" };
  }

  const { data: booking } = await supabase
    .from("bookings")
    .select("id, provider_id, status, service_id")
    .eq("id", bookingId)
    .maybeSingle();
  if (!booking || booking.provider_id || booking.status !== "pending") {
    return { error: "งานนี้ถูกรับไปแล้วหรือไม่พร้อมให้รับ" };
  }

  const { data: link } = await supabase
    .from("provider_services")
    .select("service_id")
    .eq("provider_id", providerId)
    .eq("service_id", booking.service_id)
    .maybeSingle();
  if (!link) return { error: "บริการนี้ไม่อยู่ในความเชี่ยวชาญของคุณ" };

  const { error } = await supabase
    .from("bookings")
    .update({ provider_id: providerId, status: "accepted" })
    .eq("id", bookingId)
    .is("provider_id", null);
  if (error) return { error: error.message };
  return {};
}

export async function updateBookingStatus(
  bookingId: string,
  status: BookingStatus,
): Promise<{ error?: string }> {
  const { error } = await supabase
    .from("bookings")
    .update({ status })
    .eq("id", bookingId);
  if (error) return { error: error.message };
  return {};
}

export async function confirmPayment(
  bookingId: string,
  customerId: string,
): Promise<{ error?: string }> {
  const { error } = await supabase
    .from("bookings")
    .update({ payment_status: "paid" })
    .eq("id", bookingId)
    .eq("customer_id", customerId);
  if (error) return { error: error.message };
  return {};
}

export interface ChatMessageInput {
  bookingId: string;
  senderId: string;
  body?: string;
  type?: MessageType;
  latitude?: number | null;
  longitude?: number | null;
  imagePath?: string | null;
}

export async function sendMessage(
  input: ChatMessageInput,
): Promise<{ error?: string }> {
  const bookingId = String(input.bookingId ?? "");
  if (!bookingId) return { error: "ไม่พบรายการจอง" };

  const response = await apiFetch(
    `/api/chat/${encodeURIComponent(bookingId)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        body: input.body ?? "",
        type: input.type ?? "text",
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        imagePath: input.imagePath ?? null,
      }),
    },
  );

  if (!response) {
    return { error: "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต" };
  }
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    return { error: payload?.error ?? "ส่งข้อความไม่สำเร็จ" };
  }
  return {};
}

export async function markChatRead(
  bookingId: string,
  userId: string,
): Promise<{ error?: string }> {
  const { error } = await supabase.from("booking_reads").upsert(
    {
      booking_id: bookingId,
      user_id: userId,
      last_read_at: new Date().toISOString(),
    },
    { onConflict: "booking_id,user_id" },
  );
  return error ? { error: error.message } : {};
}

const CHAT_IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function uploadChatImage(input: {
  bookingId: string;
  userId: string;
  uri: string;
  mimeType: string;
}): Promise<{ path?: string; error?: string }> {
  const extension = CHAT_IMAGE_EXTENSIONS[input.mimeType];
  if (!extension) return { error: "รองรับเฉพาะรูปภาพ JPG, PNG และ WEBP" };

  const blob = await fetch(input.uri).then((response) => response.blob());
  if (blob.size > 3 * 1024 * 1024) {
    return { error: "ขนาดรูปต้องไม่เกิน 3 MB" };
  }

  const form = new FormData();
  form.append("booking_id", input.bookingId);
  form.append("mimeType", input.mimeType);
  form.append("file", blob, `chat.${extension}`);

  // เซิร์ฟเวอร์เข้ารหัสรูปก่อนเก็บลง storage
  const response = await apiFetch("/api/chat-image", {
    method: "POST",
    body: form,
  });

  if (!response) {
    return { error: "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต" };
  }
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    return { error: payload?.error ?? "อัปโหลดรูปไม่สำเร็จ" };
  }

  const payload = (await response.json().catch(() => null)) as {
    path?: string;
  } | null;
  if (!payload?.path) return { error: "อัปโหลดรูปไม่สำเร็จ" };
  return { path: payload.path };
}

export async function fetchChatImageUrl(path: string): Promise<string | null> {
  return `${API_BASE}/api/chat-image?path=${encodeURIComponent(path)}`;
}

export async function fetchChatImageHeaders(): Promise<Record<
  string,
  string
> | null> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : null;
}

export async function fetchMyProviderVerification(): Promise<ProviderVerification | null> {
  const response = await apiFetch("/api/verifications?scope=mine", {
    cache: "no-store",
  });
  if (!response?.ok) return null;

  const payload = (await response.json().catch(() => null)) as {
    verification?: ProviderVerification | null;
  } | null;
  return payload?.verification ?? null;
}

export type ProviderVerificationWithProvider = ProviderVerification & {
  provider: Pick<Profile, "full_name" | "phone" | "avatar_url"> | null;
  documentUrl: string | null;
};

export async function fetchPendingProviderVerifications(): Promise<
  ProviderVerificationWithProvider[]
> {
  const response = await apiFetch("/api/verifications?scope=pending", {
    cache: "no-store",
  });
  if (!response?.ok) return [];

  const payload = (await response.json().catch(() => null)) as {
    items?: ProviderVerificationWithProvider[];
  } | null;
  if (!Array.isArray(payload?.items)) return [];

  return payload.items.map((row) => ({
    ...row,
    documentUrl: row.documentUrl
      ? `${API_BASE}${row.documentUrl}`
      : null,
  }));
}

export async function reviewProviderVerification(input: {
  verificationId: string;
  decision: "approve" | "reject";
  note: string;
  reviewerId: string;
}): Promise<{ error?: string }> {
  const response = await apiFetch("/api/verifications", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      verificationId: input.verificationId,
      decision: input.decision,
      note: input.note,
    }),
  });

  if (!response) {
    return { error: "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต" };
  }
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    return { error: payload?.error ?? "บันทึกผลการตรวจสอบไม่สำเร็จ" };
  }
  return {};
}

export async function uploadVerificationDocument(input: {
  userId: string;
  uri: string;
  mimeType: string;
}): Promise<{ path?: string; error?: string }> {
  const extension = CHAT_IMAGE_EXTENSIONS[input.mimeType];
  if (!extension) return { error: "รองรับเฉพาะรูปภาพ JPG, PNG และ WEBP" };

  const blob = await fetch(input.uri).then((response) => response.blob());
  if (blob.size > 3 * 1024 * 1024) {
    return { error: "ขนาดรูปต้องไม่เกิน 3 MB" };
  }

  const form = new FormData();
  form.append("file", blob, `id-card.${extension}`);
  form.append("mimeType", input.mimeType);

  // เซิร์ฟเวอร์เข้ารหัสไฟล์ก่อนเก็บลง storage
  const response = await apiFetch("/api/verifications/document", {
    method: "POST",
    body: form,
  });

  if (!response) {
    return { error: "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต" };
  }
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    return {
      error:
        payload?.error ??
        "อัปโหลดเอกสารไม่สำเร็จ — ตรวจสอบว่ารัน SQL ระบบยืนยันตัวตนแล้ว",
    };
  }

  const payload = (await response.json().catch(() => null)) as {
    path?: string;
  } | null;
  if (!payload?.path) return { error: "อัปโหลดเอกสารไม่สำเร็จ" };
  return { path: payload.path };
}

export async function submitProviderVerification(input: {
  userId: string;
  legalName: string;
  phone: string;
  idCardPath: string;
}): Promise<{ error?: string }> {
  const response = await apiFetch("/api/verifications", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      legalName: input.legalName,
      phone: input.phone,
      idCardPath: input.idCardPath,
    }),
  });

  if (!response) {
    return { error: "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต" };
  }
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    return { error: payload?.error ?? "ส่งคำขอไม่สำเร็จ กรุณาลองใหม่" };
  }
  return {};
}

export async function submitReview(input: {
  bookingId: string;
  customerId: string;
  providerId: string;
  rating: number;
  comment: string;
}): Promise<{ error?: string }> {
  if (input.rating < 1 || input.rating > 5) {
    return { error: "กรุณาให้คะแนน 1-5 ดาว" };
  }
  const { error } = await supabase.from("reviews").insert({
    booking_id: input.bookingId,
    customer_id: input.customerId,
    provider_id: input.providerId,
    rating: input.rating,
    comment: input.comment.trim() || null,
  });
  if (error) {
    if (error.code === "23505") return { error: "คุณรีวิวงานนี้ไปแล้ว" };
    return { error: error.message };
  }
  return {};
}

export async function uploadAvatar(input: {
  userId: string;
  uri: string;
  mimeType: string;
}): Promise<{ url?: string; error?: string }> {
  const extension = CHAT_IMAGE_EXTENSIONS[input.mimeType];
  if (!extension) return { error: "??????????????? JPG, PNG ???? WEBP" };

  const blob = await fetch(input.uri).then((response) => response.blob());
  if (blob.size > 2 * 1024 * 1024) {
    return { error: "?????????????????? 2 MB" };
  }

  const path = `${input.userId}/${Date.now()}.${extension}`;
  const { error: uploadError } = await supabase.storage
    .from("avatars")
    .upload(path, blob, {
      contentType: input.mimeType,
      cacheControl: "3600",
      upsert: false,
    });

  if (uploadError) {
    return { error: "??????????????????? ????????????" };
  }

  const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(path);
  const avatarUrl = urlData.publicUrl;
  const { error: updateError } = await supabase
    .from("profiles")
    .update({ avatar_url: avatarUrl })
    .eq("id", input.userId);

  if (updateError) {
    return { error: "????????????????????????? ????????????" };
  }

  return { url: avatarUrl };
}
export async function updateProfile(
  userId: string,
  fullName: string,
  phone: string,
): Promise<{ error?: string }> {
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: fullName.trim(), phone: phone.trim() || null })
    .eq("id", userId);
  if (error) return { error: error.message };
  return {};
}

export async function saveProviderProfile(input: {
  id: string;
  bio: string;
  serviceArea: string;
  yearsExperience: number;
  isAvailable: boolean;
  serviceIds: string[];
}): Promise<{ error?: string }> {
  const { error } = await supabase.from("provider_profiles").upsert(
    {
      id: input.id,
      bio: input.bio.trim() || null,
      service_area: input.serviceArea.trim() || null,
      years_experience: input.yearsExperience,
      is_available: input.isAvailable,
    },
    { onConflict: "id" },
  );
  if (error) return { error: error.message };

  const { error: deleteError } = await supabase
    .from("provider_services")
    .delete()
    .eq("provider_id", input.id);
  if (deleteError) return { error: deleteError.message };

  if (input.serviceIds.length > 0) {
    const { error: insertError } = await supabase
      .from("provider_services")
      .insert(
        input.serviceIds.map((serviceId) => ({
          provider_id: input.id,
          service_id: serviceId,
        })),
      );
    if (insertError) return { error: insertError.message };
  }
  return {};
}

export async function setProviderVerified(
  providerId: string,
  isVerified: boolean,
): Promise<{ error?: string }> {
  const { error } = await supabase
    .from("provider_profiles")
    .update({ is_verified: isVerified })
    .eq("id", providerId);
  if (error) return { error: error.message };
  return {};
}

export async function setServiceActive(
  serviceId: string,
  isActive: boolean,
): Promise<{ error?: string }> {
  const { error } = await supabase
    .from("services")
    .update({ is_active: isActive })
    .eq("id", serviceId);
  if (error) return { error: error.message };
  return {};
}


export async function createCallRoom(
  bookingId: string,
): Promise<{ url?: string; error?: string }> {
  const res = await apiFetch(`/api/call/${encodeURIComponent(bookingId)}`, {
    method: "POST",
  });
  if (!res) return { error: "กรุณาเข้าสู่ระบบก่อน" };
  const data = (await res.json().catch(() => null)) as
    | { url?: string; name?: string; error?: string }
    | null;
  if (!res.ok) {
    return { error: data?.error || "ไม่สามารถเริ่มการโทรได้" };
  }
  if (!data?.url) return { error: "ไม่พบลิงก์ห้องโทร" };
  return { url: data.url };
}
