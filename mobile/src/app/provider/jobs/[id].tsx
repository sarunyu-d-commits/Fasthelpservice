import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Image, Linking, Pressable, StyleSheet, Text, View } from "react-native";

import { BookingLocationCard } from "@/components/booking-location-card";
import { ChatBox } from "@/components/chat-box";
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
import { ServiceIcon } from "@/components/service-icon";
import {
  createCallRoom,
  fetchBookingById,
  fetchBookingReads,
  fetchMessages,
  updateBookingStatus,
} from "@/lib/api";
import { formatDateTime, formatTHB, personName } from "@/lib/format";
import { isValidCoordinate } from "@/lib/location";
import { useAsyncData } from "@/lib/use-async-data";
import { useLiveRefresh } from "@/lib/use-live-refresh";
import { useAuth } from "@/providers/auth";
import { colors, font, radius, spacing } from "@/theme";

export default function ProviderJobScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === "string" ? params.id : "";
  const { user, profile, loading: authLoading } = useAuth();
  const [actionError, setActionError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [callBusy, setCallBusy] = useState(false);

  const { data, loading, error, reload, refresh } = useAsyncData(async () => {
    if (!user) return null;
    const booking = await fetchBookingById(id);
    if (!booking) return null;
    const [messages, reads] = await Promise.all([
      fetchMessages(id),
      fetchBookingReads(id),
    ]);
    return { booking, messages, reads };
  });

  useLiveRefresh("bookings", refresh, {
    filter: id ? `id=eq.${id}` : undefined,
    intervalMs: 10000,
    enabled:
      Boolean(id) &&
      data?.booking.status !== "completed" &&
      data?.booking.status !== "cancelled",
  });

  useLiveRefresh("reviews", refresh, {
    filter: id ? `booking_id=eq.${id}` : undefined,
    intervalMs: 20000,
    enabled: Boolean(id) && data?.booking.status === "completed",
  });

  async function handleInternetCall() {
    if (!data?.booking) return;
    setCallBusy(true);
    const result = await createCallRoom(data.booking.id);
    setCallBusy(false);
    if (result.error || !result.url) {
      setActionError(result.error ?? "ไม่สามารถเริ่มการโทรได้");
      return;
    }
    await Linking.openURL(result.url);
  }

  if (authLoading) return <LoadingView />;
  if (!user) {
    return (
      <Redirect
        href={{ pathname: "/login", params: { next: `/provider/jobs/${id}` } }}
      />
    );
  }
  if (profile?.role !== "provider") return <Redirect href="/bookings" />;
  if (loading || !data) return <LoadingView />;

  const { booking, messages, reads } = data;
  const bookingLocation =
    booking.latitude !== null &&
    booking.longitude !== null &&
    isValidCoordinate(booking.latitude, booking.longitude)
      ? { latitude: booking.latitude, longitude: booking.longitude }
      : null;

  if (booking.provider_id !== user.id) {
    return (
      <Screen>
        <EmptyState
          icon="🚫"
          title="ไม่พบงานนี้ในรายการของคุณ"
          description="คุณสามารถดูงานที่คุณรับไว้ได้จากแดชบอร์ดช่าง"
          action={
            <Button
              title="กลับไปแดชบอร์ด"
              onPress={() => router.replace("/provider")}
            />
          }
        />
      </Screen>
    );
  }

  async function handleStatus(status: "in_progress" | "completed") {
    setBusy(true);
    setActionError(null);
    const result = await updateBookingStatus(booking.id, status);
    setBusy(false);
    if (result.error) {
      setActionError(result.error);
      return;
    }
    setMessage(
      status === "in_progress" ? "เริ่มให้บริการแล้ว" : "ปิดงานเรียบร้อยแล้ว",
    );
    await reload();
  }

  return (
    <Screen>
      <Pressable onPress={() => router.back()} style={styles.backButton}>
        <Text style={styles.backText}>← กลับแดชบอร์ด</Text>
      </Pressable>

      {error ? <AlertBox>{error}</AlertBox> : null}
      {actionError ? <AlertBox>{actionError}</AlertBox> : null}
      {message ? <AlertBox tone="success">{message}</AlertBox> : null}

      <Card>
        <View style={styles.headRow}>
          <View style={styles.iconWrap}>
            <ServiceIcon slug={booking.service?.slug} size={34} />
          </View>
          <View style={styles.headBody}>
            <View style={styles.badgeRow}>
              <Text style={styles.title}>
                {booking.service?.name ?? "บริการ"}
              </Text>
              <StatusBadge status={booking.status} />
              <PaymentBadge status={booking.payment_status} />
            </View>
            <Text style={styles.code}>
              รหัสงาน: {booking.id.slice(0, 8).toUpperCase()}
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
            <Text style={styles.infoLabel}>ยอดที่ลูกค้าชำระ</Text>
            <Text style={styles.totalValue}>{formatTHB(booking.price)}</Text>
          </View>
        </View>
      </Card>

      {bookingLocation ? (
        <View style={styles.gap}>
          <BookingLocationCard
            latitude={bookingLocation.latitude}
            longitude={bookingLocation.longitude}
            label={booking.location_label}
          />
        </View>
      ) : null}

      <Card style={styles.gap}>
        <Text style={styles.sectionTitle}>แชทกับลูกค้า</Text>
        <ChatBox
          bookingId={booking.id}
          currentUserId={user.id}
          otherUserId={booking.customer_id}
          initialMessages={messages}
          reads={reads}
        />
      </Card>

      <Card style={styles.gap}>
        <Text style={styles.sectionTitle}>ข้อมูลลูกค้า</Text>
        <View style={styles.customerRow}>
          <View style={styles.avatar}>
            {booking.customer?.avatar_url ? (
              <Image source={{ uri: booking.customer.avatar_url }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarText}>
                {(booking.customer?.full_name?.trim().charAt(0) || "ล").toUpperCase()}
              </Text>
            )}
          </View>
          <View style={styles.infoBody}>
            <Text style={styles.customerName}>
              {personName(booking.customer, "ลูกค้า")}
            </Text>
            <Text style={styles.customerPhone}>
              {booking.customer?.phone || "ไม่มีเบอร์โทร"}
            </Text>
          </View>
        </View>
        <View style={styles.callRow}>
          <Button
            title="โทรผ่านอินเทอร์เน็ต"
            onPress={() => void handleInternetCall()}
            loading={callBusy}
            style={styles.callBtn}
          />
          {booking.customer?.phone ? (
            <Button
              title="โทรหาลูกค้า"
              variant="secondary"
              onPress={() =>
                void Linking.openURL(`tel:${booking.customer?.phone ?? ""}`)
              }
              style={styles.callBtn}
            />
          ) : null}
        </View>
      </Card>

      {booking.review ? (
        <Card style={styles.gap}>
          <Text style={styles.sectionTitle}>รีวิวจากลูกค้า</Text>
          <Text style={styles.stars}>
            {[1, 2, 3, 4, 5].map((value) => (
              <Text
                key={value}
                style={value <= booking.review!.rating ? styles.starOn : styles.starOff}
              >
                ★
              </Text>
            ))}
            <Text style={styles.ratingText}> {booking.review.rating}/5</Text>
          </Text>
          {booking.review.comment ? (
            <Text style={styles.reviewText}>{booking.review.comment}</Text>
          ) : (
            <Text style={styles.muted}>ลูกค้าไม่ได้เขียนความคิดเห็นเพิ่มเติม</Text>
          )}
        </Card>
      ) : booking.status === "completed" ? (
        <Card style={styles.gap}>
          <Text style={styles.sectionTitle}>รีวิวจากลูกค้า</Text>
          <Text style={styles.muted}>ยังไม่มีข้อมูล</Text>
        </Card>
      ) : null}

      <Card style={styles.gap}>
        <Text style={styles.sectionTitle}>อัปเดตสถานะงาน</Text>

        {booking.status === "accepted" ? (
          <Button
            title="เริ่มให้บริการ"
            onPress={() => handleStatus("in_progress")}
            loading={busy}
          />
        ) : booking.status === "in_progress" ? (
          <Button
            title="✓ งานเสร็จสิ้น"
            onPress={() => handleStatus("completed")}
            loading={busy}
          />
        ) : booking.status === "completed" ? (
          <Text style={styles.doneBox}>
            งานนี้เสร็จสิ้นแล้ว ขอบคุณสำหรับการให้บริการ
          </Text>
        ) : (
          <Text style={styles.muted}>ยังไม่มีข้อมูล</Text>
        )}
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
  callRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  callBtn: {
    flexGrow: 1,
  },
  customerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.slate100,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 16,
    fontWeight: font.semibold,
    color: colors.slate600,
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  customerName: {
    fontSize: 16,
    fontWeight: font.extrabold,
    color: colors.ink,
  },
  customerPhone: {
    fontSize: 12,
    color: colors.slate500,
  },
  doneBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.sky100,
    backgroundColor: colors.sky50,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: 13,
    color: colors.sky700,
    overflow: "hidden",
  },
  muted: {
    fontSize: 13,
    color: colors.slate500,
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
  ratingText: {
    fontSize: 13,
    fontWeight: font.semibold,
    color: colors.slate600,
  },
  reviewText: {
    marginTop: spacing.xs,
    fontSize: 13,
    lineHeight: 19,
    color: colors.slate600,
  },
});
