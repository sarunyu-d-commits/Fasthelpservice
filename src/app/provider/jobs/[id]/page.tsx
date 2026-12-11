import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { updateBookingStatus } from "@/app/actions/bookings";
import { BookingMap } from "@/components/booking-map";
import { Alert } from "@/components/form";
import { ChatBox } from "@/components/chat-box";
import { LiveRefresh } from "@/components/live-refresh";
import {
  ArrowLeftIcon,
  CalendarIcon,
  CheckIcon,
  MapPinIcon,
  StarIcon,
  UserIcon,
} from "@/components/icons";
import { PaymentBadge, StatusBadge } from "@/components/ui";
import { ProviderLocationShare } from "@/components/provider-location-share";
import { ServiceIcon } from "@/components/service-icon";
import {
  getBookingById,
  getBookingReads,
  getMessages,
  getProfile,
  getSessionUser,
} from "@/lib/data";
import { formatDateTime, formatTHB, personName } from "@/lib/format";
import { isValidCoordinate } from "@/lib/location";

export const metadata: Metadata = { title: "รายละเอียดงาน" };

const ERROR_MESSAGES: Record<string, string> = {
  forbidden: "คุณไม่มีสิทธิ์ดำเนินการนี้",
  "invalid-status": "สถานะไม่ถูกต้อง",
  supabase: "ยังไม่ได้ตั้งค่า Supabase",
};

export default async function ProviderJobPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const { error } = query;

  const user = await getSessionUser();
  if (!user) redirect(`/login?next=/provider/jobs/${id}`);

  // ทุก query รันพร้อมกัน (RLS กรอง booking ให้แล้ว)
  const [profile, booking, messages, reads] = await Promise.all([
    getProfile(user.id),
    getBookingById(id),
    getMessages(id),
    getBookingReads(id),
  ]);
  if (profile?.role !== "provider") redirect("/bookings");
  if (!booking) notFound();
  if (booking.provider_id !== user.id) redirect("/provider");
  const bookingLocation =
    booking.latitude !== null &&
    booking.longitude !== null &&
    isValidCoordinate(booking.latitude, booking.longitude)
      ? { latitude: booking.latitude, longitude: booking.longitude }
      : null;
  const errorMessage = error
    ? (ERROR_MESSAGES[error] ?? decodeURIComponent(error))
    : null;
  const returnTo = `/provider/jobs/${id}`;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <LiveRefresh
        table="bookings"
        filter={`id=eq.${booking.id}`}
        intervalMs={5_000}
        enabled={
          booking.status !== "completed" && booking.status !== "cancelled"
        }
      />
      <LiveRefresh
        table="reviews"
        filter={`booking_id=eq.${booking.id}`}
        intervalMs={10_000}
        enabled={booking.status === "completed"}
      />
      <Link
        href="/provider"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-800"
      >
        <ArrowLeftIcon className="size-4" />
        กลับไปแดชบอร์ด
      </Link>

      {errorMessage ? (
        <div className="mt-4">
          <Alert>{errorMessage}</Alert>
        </div>
      ) : null}

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-4">
          <div className="rounded-3xl border border-slate-200/70 bg-white p-5 shadow-card">
            <div className="flex items-start gap-4">
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-blue-50 to-sky-50 p-2 ring-1 ring-blue-100/70">
                <ServiceIcon slug={booking.service?.slug} className="size-10" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-xl font-bold tracking-tight text-ink">
                    {booking.service?.name ?? "บริการ"}
                  </h1>
                  <StatusBadge status={booking.status} />
                  <PaymentBadge status={booking.payment_status} />
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  รหัสงาน: {booking.id.slice(0, 8).toUpperCase()}
                </p>
              </div>
            </div>

            <dl className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-sm">
              <div className="flex items-start gap-2.5">
                <CalendarIcon className="mt-0.5 size-4 shrink-0 text-slate-400" />
                <div>
                  <dt className="text-slate-500">วันและเวลานัดหมาย</dt>
                  <dd className="font-medium text-slate-900">
                    {formatDateTime(booking.scheduled_at)}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPinIcon className="mt-0.5 size-4 shrink-0 text-slate-400" />
                <div>
                  <dt className="text-slate-500">ที่อยู่</dt>
                  <dd className="font-medium text-slate-900">
                    {booking.address}
                  </dd>
                </div>
              </div>
              {booking.notes ? (
                <div className="flex items-start gap-2.5">
                  <UserIcon className="mt-0.5 size-4 shrink-0 text-slate-400" />
                  <div>
                    <dt className="text-slate-500">รายละเอียดเพิ่มเติม</dt>
                    <dd className="font-medium text-slate-900">
                      {booking.notes}
                    </dd>
                  </div>
                </div>
              ) : null}
              <div className="flex items-center justify-between">
                <span className="text-slate-500">จำนวน</span>
                <span className="font-medium text-slate-900">
                  {booking.quantity} {booking.service?.unit ?? "รายการ"}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-slate-500">ยอดที่ลูกค้าชำระ</span>
                <span className="font-display text-lg font-bold text-blue-700">
                  {formatTHB(booking.price)}
                </span>
              </div>
            </dl>
          </div>

          {bookingLocation ? (
            <div className="rounded-3xl border border-slate-200/70 bg-white p-5 shadow-card">
              <h2 className="font-display text-lg font-bold text-ink">
                แผนที่จุดนัดหมาย
              </h2>
              <div className="mt-3">
                <BookingMap
                  latitude={bookingLocation.latitude}
                  longitude={bookingLocation.longitude}
                  label={booking.location_label}
                />
              </div>
            </div>
          ) : null}

          {booking.status === "accepted" || booking.status === "in_progress" ? (
            <div className="rounded-3xl border border-slate-200/70 bg-white p-5 shadow-card">
              <h2 className="font-display text-lg font-bold text-ink">
                แชร์ตำแหน่งระหว่างเดินทาง
              </h2>
              <div className="mt-3">
                <ProviderLocationShare
                  bookingId={booking.id}
                  providerId={user.id}
                />
              </div>
            </div>
          ) : null}

          <div className="rounded-3xl border border-slate-200/70 bg-white p-5 shadow-card">
            <h2 className="mb-3 font-display text-lg font-bold text-ink">
              แชทกับลูกค้า
            </h2>
            <ChatBox
              bookingId={booking.id}
              currentUserId={user.id}
              otherUserId={booking.customer_id}
              initialMessages={messages}
              reads={reads}
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-3xl border border-slate-200/70 bg-white p-5 shadow-card">
            <h2 className="font-display text-lg font-bold text-ink">ข้อมูลลูกค้า</h2>
            <div className="mt-3 flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-2xl bg-slate-50 font-semibold text-slate-600 ring-1 ring-slate-100">
                {booking.customer?.full_name.charAt(0) || "ล"}
              </span>
              <div>
                <p className="font-medium text-slate-900">
                  {personName(booking.customer, "ลูกค้า (ไม่ระบุชื่อ)")}
                </p>
                <p className="text-xs text-slate-500">
                  {booking.customer?.phone || "ไม่ระบุเบอร์โทร"}
                </p>
              </div>
            </div>
            {booking.customer?.phone ? (
              <a
                href={`tel:${booking.customer.phone}`}
                className="mt-4 flex items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
              >
                โทรหาลูกค้า
              </a>
            ) : null}
          </div>

          {booking.review ? (
            <div className="rounded-3xl border border-amber-200/80 bg-amber-50/40 p-5 shadow-card">
              <h2 className="font-display text-lg font-bold text-ink">
                รีวิวจากลูกค้า
              </h2>
              <div className="mt-2 flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((value) => (
                  <StarIcon
                    key={value}
                    className={`size-5 ${
                      value <= booking.review!.rating
                        ? "text-amber-400"
                        : "text-slate-200"
                    }`}
                  />
                ))}
                <span className="ml-1 text-sm font-semibold text-slate-700">
                  {booking.review.rating}/5
                </span>
              </div>
              {booking.review.comment ? (
                <p className="mt-2 text-sm text-slate-600">
                  {booking.review.comment}
                </p>
              ) : (
                <p className="mt-2 text-sm text-slate-400">ไม่ได้ระบุความคิดเห็น</p>
              )}
            </div>
          ) : booking.status === "completed" ? (
            <div className="rounded-3xl border border-slate-200/70 bg-white p-5 shadow-card">
              <h2 className="font-display text-lg font-bold text-ink">
                รีวิวจากลูกค้า
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                งานนี้เสร็จสิ้นแล้ว — รอลูกค้าให้คะแนน
              </p>
            </div>
          ) : null}

          <div className="rounded-3xl border border-slate-200/70 bg-white p-5 shadow-card">
            <h2 className="font-display text-lg font-bold text-ink">อัปเดตสถานะงาน</h2>

            {booking.status === "accepted" ? (
              <form action={updateBookingStatus} className="mt-3">
                <input type="hidden" name="booking_id" value={booking.id} />
                <input type="hidden" name="status" value="in_progress" />
                <input type="hidden" name="return_to" value={returnTo} />
                <button
                  type="submit"
                  className="w-full rounded-full bg-gradient-to-r from-blue-600 to-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:from-blue-700 hover:to-sky-700"
                >
                  เริ่มให้บริการ
                </button>
              </form>
            ) : booking.status === "in_progress" ? (
              <form action={updateBookingStatus} className="mt-3">
                <input type="hidden" name="booking_id" value={booking.id} />
                <input type="hidden" name="status" value="completed" />
                <input type="hidden" name="return_to" value={returnTo} />
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-600/25 transition hover:bg-emerald-700"
                >
                  <CheckIcon className="size-4" />
                  งานเสร็จสิ้น
                </button>
              </form>
            ) : booking.status === "completed" ? (
              <p className="mt-2 rounded-xl bg-emerald-50 px-3.5 py-3 text-sm text-emerald-700">
                งานนี้เสร็จสิ้นแล้ว ขอบคุณสำหรับการให้บริการ
              </p>
            ) : (
              <p className="mt-2 text-sm text-slate-500">
                สถานะปัจจุบัน: {booking.status === "cancelled" ? "ยกเลิก" : "รอดำเนินการ"}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
