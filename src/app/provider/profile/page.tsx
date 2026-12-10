import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AvatarUpload } from "@/components/avatar-upload";
import { ArrowLeftIcon } from "@/components/icons";
import { ProviderProfileForm } from "@/components/provider-profile-form";
import { ProviderVerificationCard } from "@/components/provider-verification-card";
import {
  getMyProviderVerification,
  getProfile,
  getProviderProfile,
  getProviderServiceIds,
  getServices,
  getSessionUser,
} from "@/lib/data";

export const metadata: Metadata = { title: "โปรไฟล์ช่าง" };

export default async function ProviderProfilePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/provider/profile");

  const [profile, services, provider, selectedServiceIds, verification] =
    await Promise.all([
      getProfile(user.id),
      getServices(),
      getProviderProfile(user.id),
      getProviderServiceIds(user.id),
      getMyProviderVerification(user.id),
    ]);
  if (profile?.role !== "provider") redirect("/bookings");

  const initial = (profile?.full_name || user.email || "?")
    .charAt(0)
    .toUpperCase();

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Link
        href="/provider"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-800"
      >
        <ArrowLeftIcon className="size-4" />
        กลับไปแดชบอร์ด
      </Link>

      <div className="mt-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
          โปรไฟล์ช่าง
        </p>
        <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-ink">
          โปรไฟล์ผู้ให้บริการ
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          ข้อมูลนี้จะแสดงให้ลูกค้าเห็นเมื่อคุณรับงาน
        </p>
        <Link
          href={`/providers/${user.id}`}
          className="mt-2 inline-flex text-sm font-semibold text-blue-700 underline decoration-blue-300 underline-offset-2 hover:text-blue-900"
        >
          ดูหน้าโปรไฟล์สาธารณะของคุณ
        </Link>
      </div>

      <div className="mt-5 overflow-hidden rounded-3xl bg-gradient-to-br from-blue-600 to-sky-700 p-5 text-white shadow-lg shadow-blue-900/20">
        <AvatarUpload
          userId={user.id}
          currentUrl={profile?.avatar_url ?? null}
          initial={initial}
        />
      </div>

      <div className="mt-5">
        <ProviderVerificationCard
          userId={user.id}
          isVerified={provider?.is_verified ?? false}
          verification={verification}
        />
      </div>

      <div className="mt-5 rounded-3xl border border-slate-200/70 bg-white p-5 shadow-card">
        <ProviderProfileForm
          services={services}
          selectedServiceIds={selectedServiceIds}
          provider={provider}
        />
      </div>
    </div>
  );
}
