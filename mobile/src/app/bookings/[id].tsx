import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import {
  Alert,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { BookingLocationCard } from "@/components/booking-location-card";
import { ChatBox } from "@/components/chat-box";
import { PromptPayQR } from "@/components/promptpay-qr";
import { PriceBreakdown } from "@/components/price-breakdown";
import { ReviewForm } from "@/components/review-form";
import { ServiceIcon } from "@/components/service-icon";
import {
  AlertBox,
  Button,
  Card,
  EmptyState,
  LoadingView,
  PaymentBadge,
  Screen,
  StatusBadge,
} from "@/components/ui";
import {
  confirmPayment,
  createCallRoom,
  fetchBookingById,
  fetchBookingReads,
  fetchMessages,
  fetchProviderProfile,
  updateBookingStatus,
} from "@/lib/api";
import { formatDateTime, formatTHB, formatTHB2, personName } from "@/lib/format";
import { vatBreakdown, vatRatePercent } from "@/lib/tax";
import { isValidCoordinate } from "@/lib/location";
import type { BookingStatus } from "@/lib/types";
import { useAsyncData } from "@/lib/use-async-data";
import { useLiveRefresh } from "@/lib/use-live-refresh";
import { useAuth } from "@/providers/auth";
import { colors, font, radius, spacing } from "@/theme";

const TIMELINE: { status: BookingStatus; label: string }[] = [
  { status: "pending", label: "รอช่างรับงาน" },
  { status: "accepted", label: "ช่างรับงาน" },
  { status: "in_progress", label: "กำลังให้บริการ" },
  { status: "completed", label: "เสร็จสิ้น" },
];

export default function BookingDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === "string" ? params.id : "";
  const { user, profile, loading: authLoading } = useAuth();
  const [actionError, setActionError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const { data, loading, error, reload, refresh } = useAsyncData(async () => {
    if (!user) return null;
    const booking = await fetchBookingById(id);
    if (!booking) return null;
    const [messages, reads, providerProfile] = await Promise.all([
      fetchMessages(id),
      fetchBookingReads(id),
      booking.provider_id
        ? fetchProviderProfile(booking.provider_id)
        : Promise.resolve(null),
    ]);
    return { booking, messages, reads, providerProfile };
  });

  useLiveRefresh("bookings", refresh, {
    filter: id ? `id=eq.${id}` : undefined,
    intervalMs: 10000,
    enabled:
      Boolean(id) &&
      data?.booking.status !== "completed" &&
      data?.booking.status !== "cancelled",
  });

  async function handleInternetCall() {
    if (!data?.booking) return;
    setBusy(true);
    const result = await createCallRoom(data.booking.id);
    setBusy(false);
    if (result.error || !result.url) {
      Alert.alert("โทรไม่ได้", result.error ?? "ไม่พบลิงก์ห้องโทร");
      return;
    }
    await Linking.openURL(result.url);
  }

  if (authLoading || loading) return <LoadingView />;

  if (!user) {
    return (
      <Redirect
        href={{ pathname: "/login", params: { next: `/bookings/${id}` } }}
      />
    );
  }

  if (!data) {
    return (
      <Screen>
        <EmptyState
          icon="🔎"
          title={error ? "โหลดข้อมูลไม่สำเร็จ" : "ไม่พบงานจองนี้"}
          description={error ?? "งานจองนี้อาจถูกลบหรือคุณไม่มีสิทธิ์เข้าถึง"}
          action={
            <Button
              title={error ? "ลองใหม่" : "กลับไปหน้างานของฉัน"}
              onPress={() =>
                error ? void reload() : router.replace("/bookings")
              }
            />
          }
        />
      </Screen>
    );
  }

  const { booking, messages, reads, providerProfile } = data;
  const priceTax = vatBreakdown(booking.price);
  const bookingLocation =
    booking.latitude !== null &&
    booking.longitude !== null &&
    isValidCoordinate(booking.latitude, booking.longitude)
      ? { latitude: booking.latitude, longitude: booking.longitude }
      : null;
  const isCustomer = booking.customer_id === user.id;
  const isProvider = booking.provider_id === user.id;
  const isAdmin = profile?.role === "admin";

  if (!isCustomer && !isProvider && !isAdmin) {
    return (
      <Screen>
        <EmptyState
          icon="🚫"
          title="คุณไม่มีสิทธิ์เข้าถึงงานนี้"
          description="เฉพาะลูกค้า ผู้ให้บริการ และผู้ดูแลระบบเท่านั้น"
          action={
            <Button
              title="กลับไปหน้างานของฉัน"
              onPress={() => router.replace("/bookings")}
            />
          }
        />
      </Screen>
    );
  }

  if (isProvider && !isCustomer) {
    return <Redirect href={`/provider/jobs/${booking.id}`} />;
  }

  const currentStep = TIMELINE.findIndex((step) => step.status === booking.status);
  const canCancel =
    isCustomer &&
    (booking.status === "pending" || booking.status === "accepted");
  const canReview =
    isCustomer && booking.status === "completed" && !booking.review;
  const promptpayId = process.env.EXPO_PUBLIC_PROMPTPAY_ID ?? "";
  const receiverName = process.env.EXPO_PUBLIC_PROMPTPAY_NAME ?? "FastHelp";

  async function handleConfirmPayment() {
    if (!user) return;
    setBusy(true);
    setActionError(null);
    const result = await confirmPayment(booking.id, user.id);
    setBusy(false);
    if (result.error) {
      setActionError(result.error);
      return;
    }
    setMessage("ยืนยันการชำระเงินเรียบร้อยแล้ว");
    await reload();
  }

  function handleCancel() {
    Alert.alert(
      "ยกเลิกการจอง",
      "ต้องการยกเลิกการจองนี้ใช่หรือไม่?",
      [
        { text: "ไม่", style: "cancel" },
        {
          text: "ยกเลิกการจอง",
          style: "destructive",
          onPress: async () => {
            setBusy(true);
            setActionError(null);
            const result = await updateBookingStatus(booking.id, "cancelled");
            setBusy(false);
            if (result.error) {
              setActionError(result.error);
              return;
            }
            setMessage("ยกเลิกการจองเรียบร้อยแล้ว");
            await reload();
          },
        },
      ],
      { cancelable: true },
    );
  }

  return (
    <Screen>
      <Pressable onPress={() => router.back()} style={styles.backButton}>
        <Text style={styles.backText}>← กลับ</Text>
      </Pressable>

      {actionError ? <AlertBox>{actionError}</AlertBox> : null}
      {message ? <AlertBox tone="success">{message}</AlertBox> : null}

      <Card>
        <View style={styles.headRow}>
          <View style={styles.iconWrap}>
            <ServiceIcon slug={booking.service?.slug} size={34} />
          </View>
          <View style={styles.headBody}>
            <View style={styles.badgeRow}>
              <Text style={styles.title}>{booking.service?.name ?? "บริการ"}</Text>
              <StatusBadge status={booking.status} />
              <PaymentBadge status={booking.payment_status} />
            </View>
            <Text style={styles.code}>
              รหัสการจอง: {booking.id.slice(0, 8).toUpperCase()}
            </Text>
          </View>
        </View>

        <View style={styles.infoList}>
          <View style={styles.infoRow}>
            <Text style={styles.infoIcon}>📅</Text>
            <View style={styles.infoBody}>
              <Text style={styles.infoLabel}>วันและเวลานัดหมาย</Text>
              <Text style={styles.infoValue}>
                {formatDateTime(booking.scheduled_at)}
              </Text>
            </View>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoIcon}>📍</Text>
            <View style={styles.infoBody}>
              <Text style={styles.infoLabel}>ที่อยู่</Text>
              <Text style={styles.infoValue}>{booking.address}</Text>
            </View>
          </View>
          {booking.notes ? (
            <View style={styles.infoRow}>
              <Text style={styles.infoIcon}>📝</Text>
              <View style={styles.infoBody}>
                <Text style={styles.infoLabel}>รายละเอียดเพิ่มเติม</Text>
                <Text style={styles.infoValue}>{booking.notes}</Text>
              </View>
            </View>
          ) : null}
          <View style={styles.totalRow}>
            <Text style={styles.infoLabel}>ยอดชำระ</Text>
            <Text style={styles.totalValue}>{formatTHB(booking.price)}</Text>
          </View>
        </View>
      </Card>

      {booking.status === "completed" ? (
        <Card style={styles.gap}>
          <View style={styles.summaryHeader}>
            <View style={styles.summaryCheck}>
              <Text style={styles.summaryCheckText}>✓</Text>
            </View>
            <View style={styles.summaryHeading}>
              <Text style={styles.summaryTitle}>สรุปการใช้บริการ</Text>
              <Text style={styles.summaryNote}>
                งานเสร็จสิ้นแล้ว ขอบคุณที่ใช้บริการ FastHelp
              </Text>
            </View>
          </View>

          <View style={styles.summaryList}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>บริการ</Text>
              <Text style={styles.summaryValue} numberOfLines={2}>
                {booking.service?.name ?? "บริการ"}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>บริการ</Text>
              <Text style={styles.summaryValue} numberOfLines={2}>
                {personName(booking.provider, "ช่างผู้ให้บริการ")}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>วันนัดหมาย</Text>
              <Text style={styles.summaryValue}>
                {formatDateTime(booking.scheduled_at)}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>จำนวน</Text>
              <Text style={styles.summaryValue}>
                {booking.quantity} {booking.service?.unit ?? "รายการ"}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>เลขที่งาน</Text>
              <Text style={styles.summaryCode}>
                #{booking.id.slice(0, 8).toUpperCase()}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>บริการ</Text>
              <Text style={styles.summaryValue}>{formatTHB2(priceTax.net)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>
                ภาษีมูลค่าเพิ่ม {vatRatePercent()}%
              </Text>
              <Text style={styles.summaryValue}>{formatTHB2(priceTax.vat)}</Text>
            </View>
            <View style={[styles.summaryRow, styles.summaryTotalRow]}>
              <Text style={styles.summaryLabel}>ยอดชำระ</Text>
              <View style={styles.summaryAmount}>
                <Text style={styles.summaryPrice}>
                  {formatTHB(booking.price)}
                </Text>
                <PaymentBadge status={booking.payment_status} />
              </View>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>รีวิว</Text>
              <Text
                style={[
                  styles.summaryValue,
                  booking.review ? styles.summaryReviewed : styles.summaryMuted,
                ]}
              >
                {booking.review
                  ? `★ ให้คะแนนแล้ว ${booking.review.rating}/5`
                  : "ยังไม่ได้รีวิว"}
              </Text>
            </View>
          </View>

          {booking.service?.slug ? (
            <Button
              title="จองบริการนี้อีกครั้ง"
              variant="secondary"
              onPress={() => router.push(`/services/${booking.service!.slug}`)}
            />
          ) : null}
        </Card>
      ) : null}

      {bookingLocation ? (
        <View style={styles.gap}>
          <BookingLocationCard
            latitude={bookingLocation.latitude}
            longitude={bookingLocation.longitude}
            label={booking.location_label}
          />
        </View>
      ) : null}

      {isCustomer ? (
        <Card style={styles.gap}>
          <Text style={styles.sectionTitle}>สถานะงาน</Text>
          {booking.status === "cancelled" ? (
            <Text style={styles.mutedBox}>
              งานนี้ถูกยกเลิกแล้ว จึงไม่ต้องชำระเงิน
            </Text>
          ) : booking.payment_status === "paid" ? (
            <View style={styles.paidBox}>
              <Text style={styles.paidText}>
                ✓ ชำระเงินเรียบร้อยแล้ว เมื่อ{" "}
                {formatDateTime(booking.updated_at)}
              </Text>
            </View>
          ) : (
            <View style={styles.paymentBox}>
              <Text style={styles.muted}>
                สแกน QR ด้านล่างด้วยแอปธนาคารเพื่อชำระเงิน
                แล้วกดยืนยันการชำระเงิน
              </Text>
              <View style={styles.vatBox}>
                <Text style={styles.vatHeading}>รายละเอียดยอดชำระ</Text>
                <PriceBreakdown total={booking.price} />
              </View>
              <PromptPayQR
                amount={booking.price}
                promptpayId={promptpayId}
                receiverName={receiverName}
              />
              <Button
                title="ฉันชำระเงินแล้ว (ยืนยัน)"
                onPress={handleConfirmPayment}
                loading={busy}
              />
              <Text style={styles.note}>
                * เวอร์ชันเดโม: การชำระเงินเป็นการยืนยันด้วยตนเอง
                ยังไม่เชื่อมต่อเกตเวย์จริง
              </Text>
            </View>
          )}
        </Card>
      ) : null}

      {canReview ? (
        <Card style={styles.gap}>
          <Text style={styles.sectionTitle}>ผู้ให้บริการ</Text>
          <ReviewForm
            bookingId={booking.id}
            customerId={user.id}
            providerId={booking.provider_id ?? ""}
            onSubmitted={() => void reload()}
          />
        </Card>
      ) : null}

      {booking.review ? (
        <Card style={styles.gap}>
          <Text style={styles.sectionTitle}>รีวิวของคุณ</Text>
          <Text style={styles.stars}>
            {[1, 2, 3, 4, 5].map((value) => (
              <Text
                key={value}
                style={
                  value <= booking.review!.rating
                    ? styles.starOn
                    : styles.starOff
                }
              >
                ★
              </Text>
            ))}
          </Text>
          {booking.review.comment ? (
            <Text style={styles.reviewText}>{booking.review.comment}</Text>
          ) : null}
        </Card>
      ) : null}

      {isCustomer ? (
        <Card style={styles.gap}>
          <Text style={styles.sectionTitle}>แชทกับช่าง</Text>
          <ChatBox
            bookingId={booking.id}
            currentUserId={user.id}
            otherUserId={booking.provider_id}
            initialMessages={messages}
            reads={reads}
          />
        </Card>
      ) : null}

      <Card style={styles.gap}>
        <Text style={styles.sectionTitle}>ผู้ให้บริการ</Text>
        {booking.provider ? (
          <>
            <View style={styles.providerRow}>
              <View style={styles.avatar}>
                {booking.provider.avatar_url ? (
                  <Image source={{ uri: booking.provider.avatar_url }} style={styles.avatarImage} />
                ) : (
                  <Text style={styles.avatarText}>
                    {(booking.provider.full_name?.trim().charAt(0) || "ช").toUpperCase()}
                  </Text>
                )}
              </View>
              <View style={styles.providerBody}>
                <View style={styles.providerNameRow}>
                  <Text style={styles.providerName}>
                    {personName(booking.provider, "ช่างผู้ให้บริการ")}
                  </Text>
                  {providerProfile?.is_verified ? (
                    <Text style={styles.verifiedBadge}>✓ ยืนยันตัวตนแล้ว</Text>
                  ) : null}
                </View>
                <Text style={styles.providerRating}>
                  {providerProfile?.rating_count
                    ? `★ ${providerProfile.rating_avg.toFixed(1)} (${providerProfile.rating_count} รีวิว)`
                    : "★ ยังไม่มีรีวิว"}
                </Text>
              </View>
            </View>
            <View style={styles.callRow}>
              <Button
                title="โทรผ่านอินเทอร์เน็ต"
                onPress={() => void handleInternetCall()}
                loading={busy}
                style={styles.callBtn}
              />
              {booking.provider.phone ? (
                <Button
                  title={`โทร ${booking.provider.phone}`}
                  variant="secondary"
                  onPress={() =>
                    void Linking.openURL(`tel:${booking.provider?.phone ?? ""}`)
                  }
                  style={styles.callBtn}
                />
              ) : null}
            </View>
          </>
        ) : (
          <Text style={styles.muted}>กำลังรอมอบหมายช่าง กรุณารอสักครู่</Text>
        )}
      </Card>

      <Card style={styles.gap}>
        <Text style={styles.sectionTitle}>สถานะงาน</Text>
        {booking.status === "cancelled" ? (
          <Text style={styles.cancelledBox}>งานนี้ถูกยกเลิกแล้ว</Text>
        ) : (
          <View style={styles.timeline}>
            {TIMELINE.map((step, index) => {
              const done = currentStep >= index;
              const active = currentStep === index;
              return (
                <View key={step.status} style={styles.timelineRow}>
                  <View
                    style={[
                      styles.timelineDot,
                      done && styles.timelineDotDone,
                    ]}
                  >
                    <Text
                      style={[
                        styles.timelineDotText,
                        done && styles.timelineDotTextDone,
                      ]}
                    >
                      {done ? "✓" : index + 1}
                    </Text>
                  </View>
                  <View style={styles.timelineBody}>
                    <Text
                      style={[
                        styles.timelineLabel,
                        active && styles.timelineLabelActive,
                      ]}
                    >
                      {step.label}
                    </Text>
                    {active ? (
                      <Text style={styles.timelineHint}>สถานะปัจจุบัน</Text>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {canCancel ? (
          <Button
            title="ยกเลิกการจอง"
            variant="danger"
            onPress={handleCancel}
            loading={busy}
          />
        ) : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  backButton: {
    alignSelf: "flex-start",
    marginBottom: spacing.md,
  },
  backText: {
    fontSize: 13,
    fontWeight: font.medium,
    color: colors.slate500,
  },
  headRow: {
    flexDirection: "row",
    gap: spacing.md,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: radius.lg,
    backgroundColor: colors.blue50,
    borderWidth: 1,
    borderColor: colors.blue100,
    alignItems: "center",
    justifyContent: "center",
  },
  icon: {
    fontSize: 28,
  },
  headBody: {
    flex: 1,
    gap: 4,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing.xs,
  },
  title: {
    fontSize: 20,
    fontWeight: font.extrabold,
    letterSpacing: -0.3,
    color: colors.ink,
  },
  code: {
    fontSize: 12,
    color: colors.slate500,
  },
  infoList: {
    marginTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.slate100,
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  infoRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  infoIcon: {
    fontSize: 15,
    marginTop: 1,
  },
  infoBody: {
    flex: 1,
    gap: 1,
  },
  infoLabel: {
    fontSize: 12,
    color: colors.slate500,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: font.medium,
    color: colors.slate900,
  },
  totalRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: colors.slate100,
    paddingTop: spacing.md,
  },
  totalValue: {
    fontSize: 21,
    fontWeight: font.extrabold,
    color: colors.blue700,
  },
  gap: {
    marginTop: spacing.md,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: font.extrabold,
    letterSpacing: -0.2,
    color: colors.ink,
    marginBottom: spacing.sm,
  },
  muted: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.slate600,
  },
  mutedBox: {
    borderRadius: radius.lg,
    backgroundColor: colors.slate100,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: 13,
    color: colors.slate600,
    overflow: "hidden",
  },
  paidBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.sky100,
    backgroundColor: colors.sky50,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  paidText: {
    fontSize: 13,
    color: colors.sky700,
  },
  paymentBox: {
    gap: spacing.md,
  },
  vatBox: {
    gap: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.slate50,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  vatHeading: {
    fontSize: 11,
    fontWeight: font.semibold,
    color: colors.slate500,
  },
  note: {
    fontSize: 11,
    textAlign: "center",
    color: colors.slate400,
  },
  stars: {
    flexDirection: "row",
    gap: 2,
  },
  starOn: {
    fontSize: 20,
    color: "#fbbf24",
  },
  starOff: {
    fontSize: 20,
    color: colors.slate200,
  },
  reviewText: {
    marginTop: spacing.xs,
    fontSize: 13,
    lineHeight: 19,
    color: colors.slate600,
  },
  callRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  callBtn: {
    flexGrow: 1,
  },
  providerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.blue100,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 16,
    fontWeight: font.semibold,
    color: colors.blue700,
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  providerBody: {
    flex: 1,
    gap: 2,
  },
  providerNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    flexWrap: "wrap",
  },
  providerName: {
    fontSize: 16,
    fontWeight: font.extrabold,
    color: colors.ink,
  },
  verifiedBadge: {
    fontSize: 11,
    fontWeight: font.semibold,
    color: colors.emerald700,
    backgroundColor: colors.emerald50,
    borderWidth: 1,
    borderColor: colors.emerald200,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
    overflow: "hidden",
  },
  providerRating: {
    fontSize: 12,
    color: colors.slate500,
  },
  cancelledBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.rose200,
    backgroundColor: colors.rose50,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: 13,
    color: colors.rose700,
    overflow: "hidden",
    marginBottom: spacing.md,
  },
  timeline: {
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  timelineRow: {
    flexDirection: "row",
    gap: spacing.md,
  },
  timelineDot: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    backgroundColor: colors.slate100,
    alignItems: "center",
    justifyContent: "center",
  },
  timelineDotDone: {
    backgroundColor: colors.blue600,
  },
  timelineDotText: {
    fontSize: 11,
    fontWeight: font.bold,
    color: colors.slate400,
  },
  timelineDotTextDone: {
    color: colors.white,
  },
  timelineBody: {
    flex: 1,
    paddingTop: 2,
  },
  timelineLabel: {
    fontSize: 13,
    fontWeight: font.medium,
    color: colors.slate700,
  },
  timelineLabelActive: {
    color: colors.blue700,
  },
  timelineHint: {
    fontSize: 11,
    color: colors.slate400,
  },
  summaryHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  summaryCheck: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.emerald100,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryCheckText: {
    fontSize: 18,
    fontWeight: font.bold,
    color: colors.emerald700,
  },
  summaryHeading: {
    flex: 1,
    gap: 2,
  },
  summaryTitle: {
    fontSize: 17,
    fontWeight: font.extrabold,
    letterSpacing: -0.2,
    color: colors.ink,
  },
  summaryNote: {
    fontSize: 11,
    color: colors.slate500,
  },
  summaryList: {
    marginTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.emerald100,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  summaryLabel: {
    fontSize: 12,
    color: colors.slate500,
  },
  summaryValue: {
    flex: 1,
    textAlign: "right",
    fontSize: 14,
    fontWeight: font.medium,
    color: colors.slate900,
  },
  summaryCode: {
    fontSize: 12,
    fontWeight: font.medium,
    color: colors.slate600,
  },
  summaryTotalRow: {
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: colors.emerald100,
    paddingTop: spacing.sm,
  },
  summaryAmount: {
    alignItems: "flex-end",
    gap: 4,
  },
  summaryPrice: {
    fontSize: 20,
    fontWeight: font.extrabold,
    color: colors.emerald700,
  },
  summaryReviewed: {
    color: colors.amber700,
    fontWeight: font.semibold,
  },
  summaryMuted: {
    color: colors.slate400,
  },
});
