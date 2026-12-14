import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { setProviderVerified, setServiceActive, reviewProviderVerification } from "@/app/actions/admin";
import { Alert } from "@/components/form";
import { BadgeCheckIcon, CheckIcon, ShieldIcon, StarIcon } from "@/components/icons";
import { ServiceIcon } from "@/components/service-icon";
import { StatusBadge } from "@/components/ui";
import {
  getAllProviders,
  getAllServices,
  getPendingProviderVerifications,
  getProfile,
  getRecentBookings,
  getSessionUser,
} from "@/lib/data";
import { encryptionKeyId, isEncryptionConfigured } from "@/lib/crypto";
import { formatDateTime, formatTHB } from "@/lib/format";

export const metadata: Metadata = { title: "ผู้ดูแลระบบ" };

const MESSAGES: Record<string, string> = {
  "provider-updated": "อัปเดตสถานะผู้ให้บริการแล้ว",
  "service-updated": "อัปเดตสถานะบริการแล้ว",
  "verification-approved": "อนุมัติการยืนยันตัวตนแล้ว",
  "verification-rejected": "บันทึกผลว่าไม่อนุมัติแล้ว",
};

const ERRORS: Record<string, string> = {
  supabase: "ยังไม่ได้ตั้งค่า Supabase",
  invalid: "ข้อมูลไม่ถูกต้อง",
  update: "บันทึกไม่สำเร็จ กรุณาลองใหม่",
  verification: "ไม่พบคำขอหรือบันทึกผลไม่สำเร็จ กรุณาลองใหม่",
};

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string; error?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/admin");

  const [profile, providers, services, bookings, pendingVerifications] =
    await Promise.all([
      getProfile(user.id),
      getAllProviders(),
      getAllServices(),
      getRecentBookings(10),
      getPendingProviderVerifications(),
    ]);
  if (profile?.role !== "admin") redirect("/account");

  const { message, error } = await searchParams;
  const verifiedCount = providers.filter((provider) => provider.is_verified).length;
  const activeServiceCount = services.filter((service) => service.is_active).length;
  const encryptionEnabled = isEncryptionConfigured();
  const keyId = encryptionEnabled ? await encryptionKeyId() : null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex items-center gap-2">
        <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-blue-50 to-sky-50 text-blue-600 ring-1 ring-blue-100/70">
          <ShieldIcon className="size-5" />
        </span>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
          ผู้ดูแลระบบ
        </h1>
      </div>
      <p className="mt-1 text-sm text-slate-500">
        ตรวจสอบช่าง ยืนยันตัวตน และจัดการบริการในระบบ
      </p>

      {error ? (
        <div className="mt-4">
          <Alert>{ERRORS[error] ?? "เกิดข้อผิดพลาด"}</Alert>
        </div>
      ) : null}
      {message ? (
        <div className="mt-4">
          <Alert tone="success">{MESSAGES[message] ?? "บันทึกเรียบร้อยแล้ว"}</Alert>
        </div>
      ) : null}

      <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "ช่างทั้งหมด", value: providers.length },
          { label: "ยืนยันแล้ว", value: verifiedCount },
          { label: "บริการทั้งหมด", value: services.length },
          { label: "บริการเปิดใช้", value: activeServiceCount },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-3xl border border-slate-200/70 bg-white p-4 shadow-card"
          >
            <dt className="text-sm text-slate-500">{stat.label}</dt>
            <dd className="mt-1 font-display text-2xl font-extrabold text-ink">{stat.value}</dd>
          </div>
        ))}
      </dl>

      <section className="mt-6 rounded-3xl border border-slate-200/70 bg-white p-4 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-bold text-ink">
              การเข้ารหัสข้อมูล (AES-256-GCM)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              ข้อความแชท ข้อมูลบัตรประชาชน และไฟล์เอกสารยืนยันตัวตน
            </p>
          </div>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
              encryptionEnabled
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-700"
            }`}
          >
            {encryptionEnabled ? "เปิดใช้งาน" : "ยังไม่ตั้งค่าคีย์"}
          </span>
        </div>
        <p className="mt-2 text-xs leading-5 text-slate-500">
          {encryptionEnabled
            ? `คีย์ปัจจุบัน: ${keyId}. หากต้องการหมุนคีย์ ให้ย้ายคีย์เดิมไปที่ DATA_ENCRYPTION_KEY_PREVIOUS แล้วใส่คีย์ใหม่ใน DATA_ENCRYPTION_KEY`
            : "ยังไม่ได้ตั้งค่า DATA_ENCRYPTION_KEY — ข้อมูลใหม่จะถูกบันทึกเป็นข้อความธรรมดา ตั้งค่าใน Vercel Environment Variables แล้ว redeploy"}
        </p>
      </section>

      <section className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-ink">
            คำขอยืนยันตัวตน
          </h2>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
              pendingVerifications.length
                ? "bg-amber-50 text-amber-700"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            {pendingVerifications.length
              ? `${pendingVerifications.length} รอตรวจสอบ`
              : "ไม่มีคำขอรอตรวจสอบ"}
          </span>
        </div>

        <p className="mt-1.5 text-xs text-slate-500">
          ขั้นตอนตรวจสอบ: 1) เปิดดูเอกสาร 2) เทียบชื่อ-นามสกุลกับบัตร
          3) กดอนุมัติหรือไม่อนุมัติ
        </p>

        {pendingVerifications.length > 0 ? (
          <div className="mt-3 space-y-3">
            {pendingVerifications.map((request) => (
              <div
                key={request.id}
                className="rounded-3xl border border-slate-200/70 bg-white p-4 shadow-card"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 font-semibold text-slate-900">
                      {request.provider?.full_name || request.legal_name}
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
                        รอตรวจสอบ
                      </span>
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      ชื่อในบัตร: {request.legal_name} · {request.phone}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      ส่งเมื่อ {formatDateTime(request.submitted_at)}
                    </p>
                  </div>

                  {request.documentUrl ? (
                    <a
                      href={request.documentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-2 text-sm font-semibold text-blue-700 transition hover:bg-blue-100"
                    >
                      <BadgeCheckIcon className="size-4" />
                      ดูเอกสาร
                    </a>
                  ) : (
                    <span className="text-xs text-rose-600">
                      เปิดเอกสารไม่ได้
                    </span>
                  )}
                </div>

                <form
                  action={reviewProviderVerification}
                  className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center"
                >
                  <input
                    type="hidden"
                    name="verification_id"
                    value={request.id}
                  />
                  <input
                    name="note"
                    placeholder="หมายเหตุ (ถ้าไม่อนุมัติ)"
                    maxLength={500}
                    className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-slate-50/60 px-4 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      name="decision"
                      value="approve"
                      className="rounded-full bg-gradient-to-r from-blue-600 to-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:from-blue-700 hover:to-sky-700"
                    >
                      อนุมัติ
                    </button>
                    <button
                      type="submit"
                      name="decision"
                      value="reject"
                      className="rounded-full border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-50"
                    >
                      ไม่อนุมัติ
                    </button>
                  </div>
                </form>
              </div>
            ))}
          </div>
        ) : null}
      </section>

      <section className="mt-8">
        <h2 className="font-display text-lg font-bold text-ink">ผู้ให้บริการ</h2>
        {providers.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">ยังไม่มีผู้ให้บริการในระบบ</p>
        ) : (
          <div className="mt-3 space-y-3">
            {providers.map((provider) => (
              <div
                key={provider.id}
                className="rounded-3xl border border-slate-200/70 bg-white p-4 shadow-card"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 font-semibold text-slate-900">
                      {provider.profile?.full_name || "ไม่ระบุชื่อ"}
                      {provider.is_verified ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                          <CheckIcon className="size-3.5" />
                          ยืนยันแล้ว
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
                          รอยืนยัน
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 truncate text-sm text-slate-500">
                      {provider.profile?.phone || "ไม่มีเบอร์โทร"} ·{" "}
                      {provider.service_area || "ไม่ระบุพื้นที่"}
                    </p>
                    <p className="mt-1 flex items-center gap-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <StarIcon className="size-3.5 text-amber-400" />
                        {provider.rating_avg.toFixed(1)} ({provider.rating_count})
                      </span>
                      <span>
                        {provider.is_available ? "เปิดรับงาน" : "ปิดรับงาน"}
                      </span>
                    </p>
                  </div>

                  <form action={setProviderVerified}>
                    <input type="hidden" name="provider_id" value={provider.id} />
                    <input
                      type="hidden"
                      name="verified"
                      value={provider.is_verified ? "false" : "true"}
                    />
                    <button
                      type="submit"
                      className={`rounded-full px-3.5 py-2 text-sm font-semibold transition ${
                        provider.is_verified
                          ? "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          : "bg-gradient-to-r from-blue-600 to-sky-600 text-white shadow-lg shadow-blue-600/25 hover:from-blue-700 hover:to-sky-700"
                      }`}
                    >
                      {provider.is_verified ? "ยกเลิกการยืนยัน" : "ยืนยันช่าง"}
                    </button>
                  </form>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-8">
        <h2 className="font-display text-lg font-bold text-ink">บริการ</h2>
        <div className="mt-3 overflow-hidden rounded-3xl border border-slate-200/70 bg-white shadow-card">
          {services.map((service) => (
            <div
              key={service.id}
              className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 last:border-b-0"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <ServiceIcon slug={service.slug} className="size-7 shrink-0" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {service.name}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {service.category} · {formatTHB(service.base_price)} / {service.unit}
                  </p>
                </div>
              </div>
              <form action={setServiceActive} className="shrink-0">
                <input type="hidden" name="service_id" value={service.id} />
                <input
                  type="hidden"
                  name="active"
                  value={service.is_active ? "false" : "true"}
                />
                <button
                  type="submit"
                  className={`rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                    service.is_active
                      ? "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      : "bg-gradient-to-r from-blue-600 to-sky-600 text-white shadow-lg shadow-blue-600/25 hover:from-blue-700 hover:to-sky-700"
                  }`}
                >
                  {service.is_active ? "ปิดใช้งาน" : "เปิดใช้งาน"}
                </button>
              </form>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-ink">การจองล่าสุด</h2>
          <Link href="/bookings" className="text-sm font-medium text-blue-600 hover:text-blue-700">
            ดูทั้งหมด
          </Link>
        </div>
        {bookings.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">ยังไม่มีการจอง</p>
        ) : (
          <div className="mt-3 space-y-2">
            {bookings.map((booking) => (
              <Link
                key={booking.id}
                href={`/bookings/${booking.id}`}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/70 bg-white px-4 py-3 text-sm shadow-card transition hover:border-blue-200"
              >
                <div className="min-w-0">
                  <p className="flex min-w-0 items-center gap-2 font-medium text-slate-900">
                    <ServiceIcon
                      slug={booking.service?.slug}
                      className="size-5 shrink-0"
                    />
                    <span className="truncate">
                      {booking.service?.name ?? "บริการ"}
                    </span>
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {booking.customer?.full_name || "ลูกค้า"} ·{" "}
                    {formatDateTime(booking.scheduled_at)} · {booking.quantity}{" "}
                    {booking.service?.unit ?? "รายการ"} · {formatTHB(booking.price)}
                  </p>
                </div>
                <StatusBadge status={booking.status} />
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
