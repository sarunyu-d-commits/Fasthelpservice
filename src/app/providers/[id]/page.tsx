import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeftIcon,
  BadgeCheckIcon,
  MapPinIcon,
  StarIcon,
  WrenchIcon,
} from "@/components/icons";
import { ServiceIcon } from "@/components/service-icon";
import { getProviderPublicById, getReviewsForProviders } from "@/lib/data";
import { formatTHB } from "@/lib/format";

export const metadata: Metadata = { title: "โปรไฟล์ช่าง" };

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5" aria-label={`${rating} ดาว`}>
      {[1, 2, 3, 4, 5].map((value) => (
        <StarIcon
          key={value}
          className={`size-4 ${value <= rating ? "text-amber-400" : "text-slate-200"}`}
        />
      ))}
    </div>
  );
}

export default async function ProviderPublicProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const provider = await getProviderPublicById(id);
  if (!provider) notFound();

  const reviews = await getReviewsForProviders([provider.id]);
  const profile = provider.profile;
  const name = profile?.full_name?.trim() || "ช่างผู้ให้บริการ";
  const initial = name.charAt(0).toUpperCase() || "ช";
  const avatarUrl = profile?.avatar_url ?? null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Link
        href="/services"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-800"
      >
        <ArrowLeftIcon className="size-4" />
        กลับไปหน้าบริการ
      </Link>

      <div className="mt-4 overflow-hidden rounded-3xl border border-slate-200/70 bg-white shadow-card">
        <div className="bg-gradient-to-br from-blue-600 to-sky-700 px-5 py-6 text-white">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarUrl}
                alt={name}
                className="size-20 rounded-2xl object-cover ring-2 ring-white/30"
              />
            ) : (
              <span className="grid size-20 place-items-center rounded-2xl bg-white/15 text-3xl font-bold ring-1 ring-white/25">
                {initial}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-extrabold tracking-tight">
                  {name}
                </h1>
                {provider.is_verified ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold">
                    <BadgeCheckIcon className="size-3.5" />
                    ยืนยันตัวตนแล้ว
                  </span>
                ) : null}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-blue-50">
                <span className="inline-flex items-center gap-1">
                  <StarIcon className="size-4 text-amber-300" />
                  {provider.rating_count > 0
                    ? `${provider.rating_avg.toFixed(1)} (${provider.rating_count} รีวิว)`
                    : "ยังไม่มีรีวิว"}
                </span>
                {provider.service_area ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPinIcon className="size-4" />
                    {provider.service_area}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-1">
                  <WrenchIcon className="size-4" />
                  ประสบการณ์ {provider.years_experience} ปี
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-5 p-5 md:grid-cols-[1.2fr_1fr]">
          <div className="space-y-5">
            <section>
              <h2 className="font-display text-lg font-bold text-ink">เกี่ยวกับช่าง</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {provider.bio?.trim() || "ช่างยังไม่ได้เพิ่มคำแนะนำตัว"}
              </p>
            </section>

            <section>
              <h2 className="font-display text-lg font-bold text-ink">บริการที่รับ</h2>
              {provider.services.length > 0 ? (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {provider.services.map((service) => (
                    <Link
                      key={service.id}
                      href={`/services/${service.slug}`}
                      className="flex items-center justify-between rounded-2xl border border-slate-200/70 bg-slate-50/60 px-3.5 py-3 transition hover:border-blue-200 hover:bg-white"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <ServiceIcon
                          slug={service.slug}
                          className="size-7 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {service.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatTHB(service.base_price)} / {service.unit}
                          </p>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-sm text-slate-500">ยังไม่ได้ระบุบริการ</p>
              )}
            </section>
          </div>

          <section className="rounded-2xl border border-slate-200/70 bg-slate-50/40 p-4">
            <h2 className="font-display text-lg font-bold text-ink">รีวิวจากลูกค้า</h2>
            {reviews.length > 0 ? (
              <div className="mt-3 space-y-3">
                {reviews.slice(0, 10).map((review) => (
                  <article
                    key={review.id}
                    className="rounded-2xl border border-slate-200/70 bg-white p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Stars rating={review.rating} />
                      <span className="text-[11px] text-slate-400">
                        {new Date(review.created_at).toLocaleDateString("th-TH")}
                      </span>
                    </div>
                    {review.comment ? (
                      <p className="mt-2 text-sm text-slate-600">{review.comment}</p>
                    ) : null}
                    <p className="mt-2 text-[11px] text-slate-400">
                      {review.customer_name?.trim() ? `${review.customer_name.trim().slice(0, 1)}***` : "ลูกค้า"}
                    </p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-slate-500">ยังไม่มีรีวิว</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
