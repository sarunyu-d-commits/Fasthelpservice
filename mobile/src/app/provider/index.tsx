import { Link, Redirect, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import {
  AlertBox,
  Button,
  EmptyState,
  LoadingView,
  PaymentBadge,
  Screen,
  StatusBadge,
} from "@/components/ui";
import { ServiceIcon } from "@/components/service-icon";
import {
  acceptBooking,
  fetchOpenJobs,
  fetchMyProviderVerification,
  fetchProviderJobs,
  fetchProviderProfile,
  fetchProviderReviews,
  fetchProviderServiceIds,
  fetchUnreadCounts,
} from "@/lib/api";
import { formatDate, formatDateTime, formatTHB, formatTHB2, personName } from "@/lib/format";
import { vatBreakdown, vatRatePercent } from "@/lib/tax";
import { useAsyncData } from "@/lib/use-async-data";
import { useLiveRefresh } from "@/lib/use-live-refresh";
import { useAuth } from "@/providers/auth";
import { colors, font, radius, shadow, spacing } from "@/theme";

function monthKey(value: string | Date) {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export default function ProviderDashboardScreen() {
  const router = useRouter();
  const { user, profile, loading: authLoading } = useAuth();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const {
    data,
    loading,
    error,
    reload,
    refresh: refreshCore,
  } = useAsyncData(async () => {
    if (!user) return null;
    const [openJobs, myJobs, provider, serviceIds] = await Promise.all([
      fetchOpenJobs(user.id),
      fetchProviderJobs(user.id),
      fetchProviderProfile(user.id),
      fetchProviderServiceIds(user.id),
    ]);
    const unread = await fetchUnreadCounts(
      myJobs.map((job) => job.id),
      user.id,
    );
    return {
      openJobs,
      myJobs,
      provider,
      serviceIds,
      unread,
    };
  });

  const {
    data: extra,
    refresh: refreshExtra,
  } = useAsyncData(async () => {
    if (!user) return { reviews: [], verification: null as Awaited<ReturnType<typeof fetchMyProviderVerification>> };
    const [reviews, verification] = await Promise.all([
      fetchProviderReviews(user.id),
      fetchMyProviderVerification(),
    ]);
    return { reviews, verification };
  });

  const refresh = async () => {
    await Promise.all([refreshCore(), refreshExtra()]);
  };

  useLiveRefresh("bookings", refresh, {
    intervalMs: 15000,
    enabled: Boolean(user) && profile?.role === "provider",
  });

  if (authLoading) return <LoadingView />;
  if (!user) {
    return (
      <Redirect href={{ pathname: "/login", params: { next: "/provider" } }} />
    );
  }
  if (profile?.role !== "provider") return <Redirect href="/bookings" />;
  if (loading || !data) return <LoadingView />;

  const { openJobs, myJobs, provider, serviceIds, unread } = data;
  const reviews = extra?.reviews ?? [];
  const verification = extra?.verification ?? null;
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

  async function handleAccept(jobId: string) {
    if (!user) return;
    setBusyId(jobId);
    setActionError(null);
    const result = await acceptBooking(jobId, user.id);
    setBusyId(null);
    if (result.error) {
      setActionError(result.error);
      return;
    }
    await reload();
  }

  return (
    <Screen>
      {error ? (
        <AlertBox>
          {error}{" "}
          <Text style={styles.link} onPress={() => void reload()}>
            ลองใหม่
          </Text>
        </AlertBox>
      ) : null}
      {actionError ? <AlertBox>{actionError}</AlertBox> : null}

      <View style={styles.hero}>
        <View style={styles.heroHeader}>
          <View style={styles.heroText}>
            <Text style={styles.heroGreeting}>สวัสดี,</Text>
            <Text style={styles.heroName}>
              {profile.full_name || "ผู้ให้บริการ"}
            </Text>
            <View style={styles.heroMeta}>
              <Text style={styles.heroMetaText}>
                ⭐{" "}
                {provider?.rating_count
                  ? `${provider.rating_avg.toFixed(1)} (${provider.rating_count} รีวิว)`
                  : "ยังไม่มีรีวิว"}
              </Text>
              <Text style={styles.heroMetaText}>
                {provider?.is_available === false ? "ปิดรับงาน" : "เปิดรับงาน"}
              </Text>
            </View>
          </View>
          <Link href="/provider/profile" asChild>
            <Pressable style={styles.profileButton}>
              <Text style={styles.profileButtonText}>โปรไฟล์</Text>
            </Pressable>
          </Link>
        </View>

        <View style={styles.stats}>
          <View style={styles.stat}>
            <Text style={styles.statLabel}>งานรอรับ</Text>
            <Text style={styles.statValue}>{openJobs.length}</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statLabel}>กำลังทำ</Text>
            <Text style={styles.statValue}>{activeJobs.length}</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statLabel}>เสร็จแล้ว</Text>
            <Text style={styles.statValue}>{completedJobs.length}</Text>
          </View>
        </View>
      </View>

      <Pressable
        onPress={() => router.push("/provider/profile")}
        style={({ pressed }) => [
          styles.verificationCard,
          provider?.is_verified
            ? styles.verificationCardDone
            : styles.verificationCardPending,
          pressed && styles.pressed,
        ]}
      >
        <View style={styles.verificationLeft}>
          <Text style={styles.verificationIcon}>
            {provider?.is_verified
              ? "✅"
              : verification?.status === "pending"
                ? "⏳"
                : verification?.status === "rejected"
                  ? "⚠️"
                  : "🛡️"}
          </Text>
          <View style={styles.verificationBody}>
            <Text style={styles.verificationTitle}>การยืนยันตัวตน</Text>
            <Text style={styles.verificationText}>
              {provider?.is_verified
                ? "ยืนยันตัวตนแล้ว — ลูกค้าเห็นป้ายยืนยันบนโปรไฟล์ของคุณ"
                : verification?.status === "pending"
                  ? "ส่งคำขอแล้ว กำลังรอแอดมินตรวจสอบเอกสาร"
                  : verification?.status === "rejected"
                    ? "คำขอยังไม่ผ่าน กรุณาแก้ไขและส่งใหม่"
                    : "ยังไม่ได้ยืนยันตัวตน — แตะเพื่อยืนยันและเพิ่มความน่าเชื่อถือ"}
            </Text>
          </View>
        </View>
        <Text style={styles.verificationChevron}>›</Text>
      </Pressable>

      <View style={styles.earningsCard}>
        <View style={styles.earningsHeader}>
          <View style={styles.earningsHeading}>
            <Text style={styles.earningsTitle}>รายรับของฉัน</Text>
            <Text style={styles.earningsNote}>
              นับเฉพาะงานที่เสร็จสิ้นและลูกค้าชำระเงินแล้ว
            </Text>
          </View>
          <Text style={styles.earningsBadge}>รายรับรวม</Text>
        </View>
        <Text style={styles.earningsTotal}>{formatTHB(totalEarnings)}</Text>
        <Text style={styles.earningsTax}>
          รวม VAT {vatRatePercent()}% · ก่อน VAT{" "}
          {formatTHB2(vatBreakdown(totalEarnings).net)} · VAT{" "}
          {formatTHB2(vatBreakdown(totalEarnings).vat)}
        </Text>
        <View style={styles.earningsRow}>
          <View style={styles.earningsItem}>
            <Text style={styles.earningsLabel}>เดือนนี้</Text>
            <Text style={styles.earningsValue}>{formatTHB(monthEarnings)}</Text>
          </View>
          <View style={styles.earningsItem}>
            <Text style={styles.earningsLabel}>รอลูกค้าชำระเงิน</Text>
            <Text style={styles.earningsPending}>
              {formatTHB(awaitingPayment)}
            </Text>
          </View>
        </View>
      </View>

      {provider?.is_available === false ? (
        <AlertBox tone="info">
          คุณปิดรับงานอยู่ เปิดรับงานได้ที่หน้า{" "}
          <Text
            style={styles.link}
            onPress={() => router.push("/provider/profile")}
          >
            โปรไฟล์ช่าง
          </Text>
        </AlertBox>
      ) : serviceIds.length === 0 ? (
        <AlertBox tone="info">
          ยังไม่ได้เลือกบริการที่ให้ เลือกบริการได้ที่หน้า{" "}
          <Text
            style={styles.link}
            onPress={() => router.push("/provider/profile")}
          >
            โปรไฟล์ช่าง
          </Text>{" "}
          เพื่อเริ่มรับงาน
        </AlertBox>
      ) : null}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>งานที่รอรับ</Text>
        <Text style={styles.sectionCount}>{openJobs.length} งาน</Text>
      </View>

      {openJobs.length === 0 ? (
        <EmptyState
          title="ยังไม่มีงานใหม่"
          description="เมื่อมีลูกค้าจองบริการที่ตรงกับคุณ งานจะแสดงที่นี่"
        />
      ) : (
        <View style={styles.list}>
          {openJobs.map((job) => (
            <View key={job.id} style={styles.jobCard}>
              <View style={styles.jobHeader}>
                <View style={styles.iconWrap}>
                  <ServiceIcon slug={job.service?.slug} size={30} />
                </View>
                <View style={styles.jobBody}>
                  <Text style={styles.jobTitle}>
                    {job.service?.name ?? "บริการ"}
                  </Text>
                  <Text style={styles.meta}>
                    📅 {formatDateTime(job.scheduled_at)}
                  </Text>
                  <Text style={styles.meta}>📍 ที่อยู่จะแสดงหลังคุณรับงาน</Text>
                  <Text style={styles.price}>{formatTHB(job.price)}</Text>
                </View>
              </View>
              <Button
                title={busyId === job.id ? "กำลังรับงาน..." : "รับงานนี้"}
                onPress={() => handleAccept(job.id)}
                loading={busyId === job.id}
              />
            </View>
          ))}
        </View>
      )}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>งานของฉัน</Text>
      </View>

      {myJobs.length === 0 ? (
        <EmptyState
          title="ยังไม่มีงานที่รับไว้"
          description="กดรับงานจากรายการด้านบนเพื่อเริ่มให้บริการ"
        />
      ) : (
        <View style={styles.list}>
          {myJobs.map((job) => (
            <Pressable
              key={job.id}
              onPress={() => router.push(`/provider/jobs/${job.id}`)}
              style={({ pressed }) => [styles.myJobCard, pressed && styles.pressed]}
            >
              <View style={styles.iconWrapSmall}>
                <ServiceIcon slug={job.service?.slug} size={22} />
              </View>
              <View style={styles.jobBody}>
                <View style={styles.titleRow}>
                  <Text style={styles.jobTitle} numberOfLines={1}>
                    {job.service?.name ?? "บริการ"}
                  </Text>
                  {unread[job.id] ? (
                    <Text style={styles.unread}>
                      {unread[job.id]} ข้อความใหม่
                    </Text>
                  ) : null}
                  <StatusBadge status={job.status} />
                  <PaymentBadge status={job.payment_status} />
                </View>
                <Text style={styles.meta} numberOfLines={1}>
                  {formatDateTime(job.scheduled_at)} · {job.address}
                </Text>
                <Text style={styles.customer}>
                  ลูกค้า: {personName(job.customer, "ลูกค้า (ไม่ระบุชื่อ)")}
                  {job.review ? ` · ★ ${job.review.rating}` : ""}
                </Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          ))}
        </View>
      )}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>คะแนนและรีวิวของฉัน</Text>
      </View>

      <View style={styles.ratingCard}>
        <View style={styles.ratingSummary}>
          <Text style={styles.ratingAverage}>
            {ratingCount > 0 ? ratingAverage.toFixed(1) : "—"}
          </Text>
          <Text style={styles.ratingStars}>
            {[1, 2, 3, 4, 5].map((value) => (
              <Text
                key={value}
                style={
                  value <= Math.round(ratingAverage)
                    ? styles.starOn
                    : styles.starOff
                }
              >
                ★
              </Text>
            ))}
          </Text>
          <Text style={styles.ratingCount}>{ratingCount} รีวิว</Text>
        </View>
        <View style={styles.ratingBars}>
          {ratingBreakdown.map(({ star, count }) => {
            const percent = ratingCount
              ? Math.round((count / ratingCount) * 100)
              : 0;
            return (
              <View key={star} style={styles.ratingBarRow}>
                <Text style={styles.ratingBarLabel}>{star}★</Text>
                <View style={styles.ratingBarTrack}>
                  <View
                    style={[styles.ratingBarFill, { width: `${percent}%` }]}
                  />
                </View>
                <Text style={styles.ratingBarCount}>{count}</Text>
              </View>
            );
          })}
        </View>
      </View>

      {reviews.length === 0 ? (
        <EmptyState
          title="ยังไม่มีรีวิว"
          description="รีวิวจากลูกค้าจะแสดงที่นี่หลังงานเสร็จสิ้น"
        />
      ) : (
        <View style={styles.list}>
          {reviews.map((review) => {
            const customerName = review.customer_name?.trim() ?? "";
            return (
              <View key={review.id} style={styles.reviewCard}>
                <View style={styles.reviewHeader}>
                  <Text style={styles.reviewStars}>
                    {[1, 2, 3, 4, 5].map((value) => (
                      <Text
                        key={value}
                        style={
                          value <= review.rating
                            ? styles.starOn
                            : styles.starOff
                        }
                      >
                        ★
                      </Text>
                    ))}
                  </Text>
                  <Text style={styles.reviewDate}>
                    {formatDate(review.created_at)}
                  </Text>
                </View>
                <Text style={styles.reviewAuthor}>
                  รีวิวโดย {customerName ? `${customerName.charAt(0)}***` : "ลูกค้า"}
                </Text>
                {review.comment ? (
                  <Text style={styles.reviewText}>{review.comment}</Text>
                ) : (
                  <Text style={styles.reviewMuted}>
                    ไม่มีความคิดเห็นเพิ่มเติม
                  </Text>
                )}
              </View>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  link: {
    fontWeight: font.semibold,
    textDecorationLine: "underline",
    color: colors.blue700,
  },
  hero: {
    borderRadius: radius.xxl,
    borderWidth: 1,
    borderColor: colors.blue100,
    backgroundColor: colors.blue50,
    padding: spacing.lg,
    gap: spacing.lg,
    ...shadow.card,
  },
  heroHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  heroText: {
    flex: 1,
    gap: 2,
  },
  heroGreeting: {
    fontSize: 12,
    color: colors.slate500,
  },
  heroName: {
    fontSize: 22,
    fontWeight: font.extrabold,
    letterSpacing: -0.3,
    color: colors.ink,
  },
  heroMeta: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
    marginTop: 4,
  },
  heroMetaText: {
    fontSize: 11,
    color: colors.blue700,
  },
  profileButton: {
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.blue200,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  profileButtonText: {
    fontSize: 13,
    fontWeight: font.semibold,
    color: colors.blue700,
  },
  stats: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  stat: {
    flex: 1,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.blue100,
    backgroundColor: colors.white,
    paddingVertical: spacing.md,
    alignItems: "center",
  },
  statLabel: {
    fontSize: 11,
    color: colors.slate500,
  },
  statValue: {
    fontSize: 20,
    fontWeight: font.extrabold,
    color: colors.ink,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: font.extrabold,
    letterSpacing: -0.3,
    color: colors.ink,
  },
  sectionCount: {
    fontSize: 12,
    color: colors.slate500,
  },
  list: {
    gap: spacing.md,
  },
  jobCard: {
    borderRadius: radius.xxl,
    borderWidth: 1,
    borderColor: colors.slate200,
    backgroundColor: colors.white,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadow.card,
  },
  jobHeader: {
    flexDirection: "row",
    gap: spacing.md,
  },
  iconWrap: {
    width: 50,
    height: 50,
    borderRadius: radius.lg,
    backgroundColor: colors.blue50,
    borderWidth: 1,
    borderColor: colors.blue100,
    alignItems: "center",
    justifyContent: "center",
  },
  icon: {
    fontSize: 24,
  },
  iconWrapSmall: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.slate50,
    alignItems: "center",
    justifyContent: "center",
  },
  iconSmall: {
    fontSize: 21,
  },
  jobBody: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  jobTitle: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: font.extrabold,
    letterSpacing: -0.2,
    color: colors.ink,
  },
  unread: {
    borderRadius: radius.full,
    backgroundColor: colors.blue600,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    fontSize: 11,
    fontWeight: font.semibold,
    color: colors.white,
  },
  meta: {
    fontSize: 12,
    color: colors.slate500,
  },
  price: {
    marginTop: 2,
    fontSize: 16,
    fontWeight: font.extrabold,
    color: colors.blue700,
  },
  myJobCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.slate200,
    backgroundColor: colors.white,
    padding: spacing.lg,
    ...shadow.card,
  },
  pressed: {
    opacity: 0.85,
  },
  titleRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing.xs,
  },
  customer: {
    fontSize: 11,
    color: colors.slate400,
  },
  chevron: {
    fontSize: 22,
    fontWeight: font.bold,
    color: colors.blue600,
  },
  earningsCard: {
    marginTop: spacing.lg,
    borderRadius: radius.xxl,
    borderWidth: 1,
    borderColor: colors.emerald200,
    backgroundColor: colors.emerald50,
    padding: spacing.lg,
    ...shadow.card,
  },
  verificationCard: {
    marginTop: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    borderRadius: radius.xxl,
    borderWidth: 1,
    padding: spacing.md,
    ...shadow.card,
  },
  verificationCardDone: {
    borderColor: colors.emerald200,
    backgroundColor: colors.emerald50,
  },
  verificationCardPending: {
    borderColor: colors.blue100,
    backgroundColor: colors.blue50,
  },
  verificationLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  verificationIcon: {
    fontSize: 20,
  },
  verificationBody: {
    flex: 1,
    gap: 2,
  },
  verificationTitle: {
    fontSize: 13,
    fontWeight: font.semibold,
    color: colors.ink,
  },
  verificationText: {
    fontSize: 11,
    lineHeight: 16,
    color: colors.slate500,
  },
  verificationChevron: {
    fontSize: 22,
    color: colors.slate400,
  },
  earningsHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  earningsHeading: {
    flex: 1,
    gap: 2,
  },
  earningsTitle: {
    fontSize: 19,
    fontWeight: font.extrabold,
    letterSpacing: -0.2,
    color: colors.ink,
  },
  earningsNote: {
    fontSize: 11,
    color: colors.slate500,
  },
  earningsBadge: {
    borderRadius: radius.full,
    backgroundColor: colors.emerald100,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    fontSize: 11,
    fontWeight: font.semibold,
    color: colors.emerald700,
    overflow: "hidden",
  },
  earningsTotal: {
    marginTop: spacing.md,
    fontSize: 30,
    fontWeight: font.extrabold,
    color: colors.emerald700,
  },
  earningsTax: {
    marginTop: 2,
    fontSize: 11,
    color: colors.emerald700,
    opacity: 0.8,
  },
  earningsRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  earningsItem: {
    flex: 1,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.emerald100,
    backgroundColor: colors.white,
    padding: spacing.md,
    gap: 2,
  },
  earningsLabel: {
    fontSize: 11,
    color: colors.slate500,
  },
  earningsValue: {
    fontSize: 15,
    fontWeight: font.extrabold,
    color: colors.ink,
  },
  earningsPending: {
    fontSize: 15,
    fontWeight: font.extrabold,
    color: colors.amber700,
  },
  ratingCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    borderRadius: radius.xxl,
    borderWidth: 1,
    borderColor: colors.amber100,
    backgroundColor: colors.white,
    padding: spacing.lg,
    ...shadow.card,
  },
  ratingSummary: {
    alignItems: "center",
    gap: 2,
  },
  ratingAverage: {
    fontSize: 30,
    fontWeight: font.extrabold,
    color: colors.ink,
  },
  ratingStars: {
    flexDirection: "row",
    gap: 1,
  },
  ratingCount: {
    fontSize: 11,
    color: colors.slate500,
  },
  ratingBars: {
    flex: 1,
    gap: 4,
  },
  ratingBarRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  ratingBarLabel: {
    width: 24,
    textAlign: "right",
    fontSize: 11,
    color: colors.slate500,
  },
  ratingBarTrack: {
    flex: 1,
    height: 6,
    borderRadius: radius.full,
    backgroundColor: colors.slate100,
    overflow: "hidden",
  },
  ratingBarFill: {
    height: "100%",
    borderRadius: radius.full,
    backgroundColor: colors.amber300,
  },
  ratingBarCount: {
    width: 26,
    textAlign: "right",
    fontSize: 11,
    color: colors.slate400,
  },
  reviewCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.slate200,
    backgroundColor: colors.white,
    padding: spacing.lg,
    gap: 4,
    ...shadow.card,
  },
  reviewHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  reviewStars: {
    flexDirection: "row",
    gap: 1,
  },
  reviewDate: {
    fontSize: 11,
    color: colors.slate400,
  },
  reviewAuthor: {
    fontSize: 11,
    color: colors.slate500,
  },
  reviewText: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 19,
    color: colors.slate600,
  },
  reviewMuted: {
    marginTop: 2,
    fontSize: 13,
    color: colors.slate400,
  },
  starOn: {
    fontSize: 16,
    color: "#fbbf24",
  },
  starOff: {
    fontSize: 16,
    color: colors.slate200,
  },
});
