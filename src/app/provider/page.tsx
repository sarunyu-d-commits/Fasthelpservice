import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { acceptBooking } from "@/app/actions/bookings";
import {
  BadgeCheckIcon,
  CalendarIcon,
  CheckIcon,
  ChevronRightIcon,
  ClockIcon,
  MapPinIcon,
  ShieldIcon,
  StarIcon,
  UserIcon,
} from "@/components/icons";
import { Alert } from "@/components/form";
import { LiveRefresh } from "@/components/live-refresh";
import { ReviewList } from "@/components/review-list";
import { ServiceIcon } from "@/components/service-icon";
import { EmptyState, PaymentBadge, StatusBadge } from "@/components/ui";
import {
  getOpenBookings,
  getMyProviderVerification,
  getProfile,
  getProviderJobs,
  getProviderProfile,
  getProviderServiceIds,
  getReviewsForProviders,
  getSessionUser,
  getUnreadCountsForUser,
} from "@/lib/data";
import { formatDateTime, formatTHB, formatTHB2, personName } from "@/lib/format";
import { vatBreakdown, vatRatePercent } from "@/lib/tax";

export const metadata: Metadata = { title: "แดชบอร์ดช่าง" };

// ใช้เทียบเดือนตามเวลาไทย เพื่อให้ "รายรับเดือนนี้" ตรงกับที่ผู้ใช้เห็น
function monthKey(value: string | Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
  }).format(new Date(value));
}

const ERROR_MESSAGES: Record<string, string> = {
  supabase: "ยังไม่ได้ตั้งค่า Supabase",
  "job-unavailable": "งานนี้ถูกช่างท่านอื่นรับไปแล้ว",
  forbidden: "คุณไม่มีสิทธิ์ดำเนินการนี้",
  unavailable: "คุณปิดรับงานอยู่ กรุณาเปิดรับงานก่อน",
  "service-mismatch": "งานนี้ไม่ตรงกับบริการที่คุณให้บริการ",
};

export default async function ProviderDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/provider");

  // ทุก query รันพร้อมกัน รวม profile ที่ใช้เช็ค role ด้วย
  const [profile, openJobs, myJobs, provider, serviceIds, unread, reviews, verification] =
    await Promise.all([
      getProfile(user.id),
      getOpenBookings(user.id),
      getProviderJobs(user.id),
      getProviderProfile(user.id),
      getProviderServiceIds(user.id),
      getUnreadCountsForUser(user.id),
      getReviewsForProviders([user.id]),
      getMyProviderVerification(user.id),
    ]);
  if (profile?.role !== "provider") redirect("/bookings");

  const { error } = await searchParams;
  const errorMessage = error
    ? (ERROR_MESSAGES[error] ?? decodeURIComponent(error))
    : null;

  const activeJobs = myJobs.filter(
    (job) => job.status === "accepted" || job.status === "in_progress",
  );
  const completedJobs = myJobs.filter((job) => job.status === "completed");

  const paidCompletedJobs = completedJobs.filter(
    (job) => job.payment_status === "paid",
  );
  const totalEarnings = paidCompletedJobs.reduce(
    (sum, job) => sum + job.price,
    0,
  );
  const currentMonth = monthKey(new Date());
  const monthEarnings = paidCompletedJobs
    .filter((job) => monthKey(job.scheduled_at) === currentMonth)
    .reduce((sum, job) => sum + job.price, 0);
  const awaitingPayment = completedJobs
    .filter((job) => job.payment_status !== "paid")
    .reduce((sum, job) => sum + job.price, 0);

  const ratingCount = provider?.rating_count ?? 0;
  const ratingAverage = provider?.rating_avg ?? 0;
  const ratingBreakdown = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: reviews.filter((review) => review.rating === star).length,
  }));

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <LiveRefresh table="bookings" intervalMs={5_000} />
      {errorMessage ? (
        <div className="mb-4">
          <Alert>{errorMessage}</Alert>
        </div>
      ) : null}

      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-600 to-sky-700 p-5 text-white shadow-lg shadow-blue-900/20">
        <div className="pointer-events-none absolute -right-10 -top-12 size-40 rounded-full bg-white/10 blur-2xl" />
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm text-blue-50">สวัสดี,</p>
            <h1 className="font-display text-xl font-bold">
              {profile?.full_name || "ผู้ให้บริการ"}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-blue-50">
              <span className="inline-flex items-center gap-1">
                <StarIcon className="size-3.5 text-amber-300" />
                {provider?.rating_count
                  ? `${provider.rating_avg.toFixed(1)} (${provider.rating_count} รีวิว)`
                  : "ยังไม่มีรีวิว"}
              </span>
              <span className="inline-flex items-center gap-1">
                <CheckIcon className="size-3.5" />
                {provider?.is_available === false
                  ? "ปิดรับงาน"
                  : "เปิดรับงาน"}
              </span>
            </div>
          </div>
          <Link
            href="/provider/profile"
            className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-2 text-sm font-medium backdrop-blur transition hover:bg-white/25"
          >
            <UserIcon className="size-4" />
            โปรไฟล์
          </Link>
        </div>

        <dl className="mt-5 grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-white/10 p-3 text-center backdrop-blur">
            <dt className="text-xs text-blue-50">งานรอรับ</dt>
            <dd className="font-display text-xl font-bold">{openJobs.length}</dd>
          </div>
          <div className="rounded-2xl bg-white/10 p-3 text-center backdrop-blur">
            <dt className="text-xs text-blue-50">กำลังทำ</dt>
            <dd className="font-display text-xl font-bold">{activeJobs.length}</dd>
          </div>
          <div className="rounded-2xl bg-white/10 p-3 text-center backdrop-blur">
            <dt className="text-xs text-blue-50">เสร็จแล้ว</dt>
            <dd className="font-display text-xl font-bold">{completedJobs.length}</dd>
          </div>
        </dl>
      </div>

      {provider?.is_available === false ? (
        <div className="mt-4">
          <Alert tone="info">
            คุณปิดรับงานอยู่ เปิดรับงานได้ที่หน้า{" "}
            <Link href="/provider/profile" className="font-semibold underline">
              โปรไฟล์ช่าง
            </Link>
          </Alert>
        </div>
      ) : serviceIds.length === 0 ? (
        <div className="mt-4">
          <Alert tone="info">
            ยังไม่ได้เลือกบริการที่ให้ เลือกบริการได้ที่หน้า{" "}
            <Link href="/provider/profile" className="font-semibold underline">
              โปรไฟล์ช่าง
            </Link>{" "}
            เพื่อเริ่มรับงาน
          </Alert>
        </div>
      ) : null}

      <section className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200/70 bg-white p-4 shadow-card">
        <div className="flex items-center gap-3">
          <span
            className={`grid size-11 shrink-0 place-items-center rounded-2xl ${
              provider?.is_verified
                ? "bg-emerald-50 text-emerald-600"
                : verification?.status === "pending"
                  ? "bg-amber-50 text-amber-600"
                  : verification?.status === "rejected"
                    ? "bg-rose-50 text-rose-600"
                    : "bg-blue-50 text-blue-600"
            }`}
          >
            {provider?.is_verified ? (
              <BadgeCheckIcon className="size-5" />
            ) : verification?.status === "pending" ? (
              <ClockIcon className="size-5" />
            ) : (
              <ShieldIcon className="size-5" />
            )}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">การยืนยันตัวตน</p>
            <p className="mt-0.5 text-xs text-slate-500">
              {provider?.is_verified
                ? "ยืนยันตัวตนแล้ว — ลูกค้าเห็นป้ายยืนยันบนโปรไฟล์ของคุณ"
                : verification?.status === "pending"
                  ? "ส่งคำขอแล้ว กำลังรอแอดมินตรวจสอบเอกสาร"
                  : verification?.status === "rejected"
                    ? "คำขอยังไม่ผ่าน กรุณาแก้ไขและส่งใหม่"
                    : "ยังไม่ได้ยืนยันตัวตน — ยืนยันเพื่อเพิ่มความน่าเชื่อถือ"}
            </p>
          </div>
        </div>
        <Link
          href="/provider/profile#verification"
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
            provider?.is_verified
              ? "border border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50"
              : "bg-blue-600 text-white hover:bg-blue-700"
          }`}
        >
          {provider?.is_verified ? "ดูรายละเอียด" : "ไปยืนยันตัวตน"}
          <ChevronRightIcon className="size-4" />
        </Link>
      </section>

      <section className="mt-6 rounded-3xl border border-emerald-200/70 bg-gradient-to-br from-emerald-50 via-white to-white p-5 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-ink">รายรับของฉัน</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              นับเฉพาะงานที่เสร็จสิ้นและลูกค้าชำระเงินแล้ว
            </p>
          </div>
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
            รายรับรวม
          </span>
        </div>

        <p className="mt-3 font-display text-3xl font-bold text-emerald-700">
          {formatTHB(totalEarnings)}
        </p>
        <p className="mt-1 text-xs text-emerald-700/80">
          รวม VAT {vatRatePercent()}% · ก่อน VAT{" "}
          {formatTHB2(vatBreakdown(totalEarnings).net)} · VAT{" "}
          {formatTHB2(vatBreakdown(totalEarnings).vat)}
        </p>

        <dl className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-white/80 p-3 ring-1 ring-emerald-100">
            <dt className="text-xs text-slate-500">เดือนนี้</dt>
            <dd className="mt-0.5 font-semibold text-slate-800">
              {formatTHB(monthEarnings)}
            </dd>
          </div>
          <div className="rounded-2xl bg-white/80 p-3 ring-1 ring-amber-100">
            <dt className="text-xs text-slate-500">รอลูกค้าชำระเงิน</dt>
            <dd className="mt-0.5 font-semibold text-amber-700">
              {formatTHB(awaitingPayment)}
            </dd>
          </div>
        </dl>
      </section>

      <section className="mt-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-ink">งานที่รอรับ</h2>
          <span className="text-sm text-slate-500">{openJobs.length} งาน</span>
        </div>

        {openJobs.length === 0 ? (
          <div className="mt-3">
            <EmptyState
              title="ยังไม่มีงานใหม่"
              description="เมื่อมีลูกค้าจองบริการที่ตรงกับคุณ งานจะแสดงที่นี่"
            />
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            {openJobs.map((job) => (
              <div
                key={job.id}
                className="rounded-3xl border border-slate-200/70 bg-white p-4 shadow-card"
              >
                <div className="flex items-start gap-3">
                  <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-blue-50 to-sky-50 p-1.5 ring-1 ring-blue-100/70">
                    <ServiceIcon slug={job.service?.slug} className="size-9" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-slate-900">
                      {job.service?.name ?? "บริการ"}
                    </h3>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                      <CalendarIcon className="size-4" />
                      {formatDateTime(job.scheduled_at)}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                      <MapPinIcon className="size-4 shrink-0" />
                      <span>ที่อยู่จะแสดงหลังคุณรับงาน</span>
                    </p>
                    <p className="mt-2 text-sm font-bold text-blue-700">
                      {formatTHB(job.price)}
                    </p>
                    <p className="text-xs text-slate-500">
                      จำนวน {job.quantity} {job.service?.unit ?? "รายการ"}
                    </p>
                  </div>
                </div>
                <form action={acceptBooking} className="mt-3">
                  <input type="hidden" name="booking_id" value={job.id} />
                  <button
                    type="submit"
                    className="w-full rounded-full bg-gradient-to-r from-blue-600 to-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:from-blue-700 hover:to-sky-700"
                  >
                    รับงานนี้
                  </button>
                </form>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-bold text-ink">งานของฉัน</h2>

        {myJobs.length === 0 ? (
          <div className="mt-3">
            <EmptyState
              title="ยังไม่มีงานที่รับไว้"
              description="กดรับงานจากรายการด้านบนเพื่อเริ่มให้บริการ"
            />
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            {myJobs.map((job) => (
              <Link
                key={job.id}
                href={`/provider/jobs/${job.id}`}
                className="group flex items-center gap-3 rounded-3xl border border-slate-200/70 bg-white p-4 shadow-card transition duration-300 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_24px_50px_-24px_rgba(37,99,235,0.45)]"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-blue-50 to-sky-50 p-1.5 ring-1 ring-blue-100/70">
                  <ServiceIcon slug={job.service?.slug} className="size-8" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-slate-900">
                      {job.service?.name ?? "บริการ"}
                    </h3>
                    <StatusBadge status={job.status} />
                    <PaymentBadge status={job.payment_status} />
                    {job.review ? (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-amber-200">
                        ★ {job.review.rating}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 truncate text-sm text-slate-500">
                    {formatDateTime(job.scheduled_at)} · {job.address}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <p className="text-xs text-slate-400">
                      ลูกค้า:{" "}
                      {personName(job.customer, "ลูกค้า (ไม่ระบุชื่อ)")}
                    </p>
                    {unread[job.id] ? (
                      <span className="rounded-full bg-blue-600 px-2 py-0.5 text-xs font-semibold text-white">
                        {unread[job.id]} ข้อความใหม่
                      </span>
                    ) : null}
                  </div>
                </div>
                <ChevronRightIcon className="size-5 shrink-0 text-slate-300" />
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-bold text-ink">คะแนนและรีวิวของฉัน</h2>
        <p className="mt-1 text-xs text-slate-500">
          คะแนนจากลูกค้าที่คุณให้บริการเสร็จแล้ว
        </p>

        <div className="mt-3 rounded-3xl border border-amber-200/70 bg-white p-5 shadow-card">
          <div className="flex items-center gap-5">
            <div className="text-center">
              <p className="font-display text-3xl font-bold text-ink">
                {ratingCount > 0 ? ratingAverage.toFixed(1) : "—"}
              </p>
              <div className="mt-1 flex justify-center gap-0.5">
                {[1, 2, 3, 4, 5].map((value) => (
                  <StarIcon
                    key={value}
                    className={`size-4 ${
                      value <= Math.round(ratingAverage)
                        ? "text-amber-400"
                        : "text-slate-200"
                    }`}
                  />
                ))}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {ratingCount} รีวิว
              </p>
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              {ratingBreakdown.map(({ star, count }) => {
                const percent = ratingCount
                  ? Math.round((count / ratingCount) * 100)
                  : 0;
                return (
                  <div key={star} className="flex items-center gap-2">
                    <span className="w-6 text-right text-xs font-medium text-slate-500">
                      {star}★
                    </span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-amber-400"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <span className="w-8 text-right text-xs text-slate-400">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-3">
          <ReviewList reviews={reviews} showSummary={false} />
        </div>
      </section>
    </div>
  );
}
