import { Image } from "expo-image";
import { Redirect, useRouter } from "expo-router";
import { useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  AlertBox,
  Button,
  Card,
  EmptyState,
  LoadingView,
  Screen,
  StatusBadge,
} from "@/components/ui";
import { ServiceIcon } from "@/components/service-icon";
import {
  fetchAllProviders,
  fetchAllServices,
  fetchPendingProviderVerifications,
  fetchRecentBookings,
  reviewProviderVerification,
  setProviderVerified,
  setServiceActive,
} from "@/lib/api";
import { formatDateTime, formatTHB } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { useAsyncData } from "@/lib/use-async-data";
import { useAuth } from "@/providers/auth";
import { colors, font, radius, shadow, spacing } from "@/theme";

export default function AdminScreen() {
  const router = useRouter();
  const { user, profile, loading: authLoading } = useAuth();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [viewer, setViewer] = useState<{ uri: string; token: string } | null>(
    null,
  );

  const { data, loading, error: loadError, reload } = useAsyncData(async () => {
    if (!user) return null;
    const [providers, services, bookings, pendingVerifications] =
      await Promise.all([
        fetchAllProviders(),
        fetchAllServices(),
        fetchRecentBookings(10),
        fetchPendingProviderVerifications(),
      ]);
    return { providers, services, bookings, pendingVerifications };
  });

  if (authLoading) return <LoadingView />;
  if (!user) {
    return (
      <Redirect href={{ pathname: "/login", params: { next: "/admin" } }} />
    );
  }
  if (profile?.role !== "admin") return <Redirect href="/account" />;
  if (loading || !data) return <LoadingView />;

  const { providers, services, bookings, pendingVerifications } = data;
  const verifiedCount = providers.filter((provider) => provider.is_verified).length;
  const activeServiceCount = services.filter((service) => service.is_active).length;

  async function handleReview(
    verificationId: string,
    decision: "approve" | "reject",
  ) {
    if (!user) return;
    setBusyKey(`verification-${verificationId}`);
    setError(null);
    setMessage(null);
    const result = await reviewProviderVerification({
      verificationId,
      decision,
      note: notes[verificationId] ?? "",
      reviewerId: user.id,
    });
    setBusyKey(null);
    if (result.error) {
      setError(result.error);
      return;
    }
    setMessage(
      decision === "approve"
        ? "อนุมัติการยืนยันตัวตนแล้ว"
        : "บันทึกผลว่าไม่อนุมัติแล้ว",
    );
    await reload();
  }

  async function openDocument(uri: string) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) {
      setError("เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่");
      return;
    }
    setViewer({ uri, token });
  }

  async function handleVerify(providerId: string, next: boolean) {
    setBusyKey(`provider-${providerId}`);
    setError(null);
    setMessage(null);
    const result = await setProviderVerified(providerId, next);
    setBusyKey(null);
    if (result.error) {
      setError(result.error);
      return;
    }
    setMessage("อัปเดตสถานะผู้ให้บริการแล้ว");
    await reload();
  }

  async function handleToggleService(serviceId: string, next: boolean) {
    setBusyKey(`service-${serviceId}`);
    setError(null);
    setMessage(null);
    const result = await setServiceActive(serviceId, next);
    setBusyKey(null);
    if (result.error) {
      setError(result.error);
      return;
    }
    setMessage("อัปเดตสถานะบริการแล้ว");
    await reload();
  }

  return (
    <Screen>
      <Text style={styles.title}>🛡️ ผู้ดูแลระบบ</Text>
      <Text style={styles.subtitle}>
        ตรวจสอบช่าง ยืนยันตัวตน และจัดการบริการในระบบ
      </Text>

      {error || loadError ? <AlertBox>{error ?? loadError}</AlertBox> : null}
      {message ? <AlertBox tone="success">{message}</AlertBox> : null}

      <View style={styles.statsGrid}>
        {[
          { label: "ช่างทั้งหมด", value: providers.length },
          { label: "ยืนยันแล้ว", value: verifiedCount },
          { label: "บริการทั้งหมด", value: services.length },
          { label: "บริการเปิดใช้", value: activeServiceCount },
        ].map((stat) => (
          <View key={stat.label} style={styles.statCard}>
            <Text style={styles.statLabel}>{stat.label}</Text>
            <Text style={styles.statValue}>{stat.value}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.sectionTitle}>คำขอยืนยันตัวตน</Text>
      <Text style={styles.stepHint}>
        ขั้นตอนตรวจสอบ: 1) เปิดดูเอกสาร 2) เทียบชื่อ-นามสกุลกับบัตร
        3) กดอนุมัติหรือไม่อนุมัติ
      </Text>
      {pendingVerifications.length === 0 ? (
        <Card>
          <Text style={styles.meta}>ไม่มีคำขอรอตรวจสอบ</Text>
        </Card>
      ) : (
        <View style={styles.list}>
          {pendingVerifications.map((request) => {
            const busy = busyKey === `verification-${request.id}`;
            return (
              <Card key={request.id}>
                <View style={styles.providerHeader}>
                  <View style={styles.providerBody}>
                    <Text style={styles.providerName}>
                      {request.provider?.full_name || request.legal_name}
                    </Text>
                    <Text style={styles.meta}>
                      ชื่อในบัตร: {request.legal_name} · {request.phone}
                    </Text>
                    <Text style={styles.metaSmall}>
                      ส่งเมื่อ {formatDateTime(request.submitted_at)}
                    </Text>
                  </View>
                  {request.documentUrl ? (
                    <Pressable
                      onPress={() => void openDocument(request.documentUrl as string)}
                      style={({ pressed }) => [
                        styles.docButton,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.docButtonText}>ดูเอกสาร</Text>
                    </Pressable>
                  ) : (
                    <Text style={styles.docMissing}>เปิดเอกสารไม่ได้</Text>
                  )}
                </View>

                <TextInput
                  value={notes[request.id] ?? ""}
                  onChangeText={(text) =>
                    setNotes((current) => ({
                      ...current,
                      [request.id]: text,
                    }))
                  }
                  placeholder="หมายเหตุ (ถ้าไม่อนุมัติ)"
                  placeholderTextColor={colors.slate400}
                  maxLength={500}
                  style={styles.noteInput}
                />

                <View style={styles.actionRow}>
                  <Pressable
                    onPress={() => void handleReview(request.id, "approve")}
                    disabled={busy}
                    style={({ pressed }) => [
                      styles.approveButton,
                      (pressed || busy) && styles.pressed,
                    ]}
                  >
                    <Text style={styles.approveText}>
                      {busy ? "กำลังบันทึก..." : "อนุมัติ"}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => void handleReview(request.id, "reject")}
                    disabled={busy}
                    style={({ pressed }) => [
                      styles.rejectButton,
                      (pressed || busy) && styles.pressed,
                    ]}
                  >
                    <Text style={styles.rejectText}>ไม่อนุมัติ</Text>
                  </Pressable>
                </View>
              </Card>
            );
          })}
        </View>
      )}

      <Text style={styles.sectionTitle}>ผู้ให้บริการ</Text>
      {providers.length === 0 ? (
        <EmptyState title="ยังไม่มีผู้ให้บริการในระบบ" />
      ) : (
        <View style={styles.list}>
          {providers.map((provider) => (
            <Card key={provider.id}>
              <View style={styles.providerHeader}>
                <View style={styles.providerBody}>
                  <Text style={styles.providerName}>
                    {provider.profile?.full_name || "ไม่ระบุชื่อ"}
                  </Text>
                  <Text style={styles.meta} numberOfLines={1}>
                    {provider.profile?.phone || "ไม่มีเบอร์โทร"} ·{" "}
                    {provider.service_area || "ไม่ระบุพื้นที่"}
                  </Text>
                  <Text style={styles.metaSmall}>
                    ⭐ {provider.rating_avg.toFixed(1)} ({provider.rating_count}) ·{" "}
                    {provider.is_available ? "เปิดรับงาน" : "ปิดรับงาน"}
                  </Text>
                </View>
                <View
                  style={[
                    styles.verifyBadge,
                    provider.is_verified
                      ? styles.verifyBadgeOn
                      : styles.verifyBadgeOff,
                  ]}
                >
                  <Text
                    style={[
                      styles.verifyBadgeText,
                      provider.is_verified
                        ? styles.verifyBadgeTextOn
                        : styles.verifyBadgeTextOff,
                    ]}
                  >
                    {provider.is_verified ? "ยืนยันแล้ว" : "รอยืนยัน"}
                  </Text>
                </View>
              </View>
              <Button
                title={
                  provider.is_verified ? "ยกเลิกการยืนยัน" : "ยืนยันช่าง"
                }
                variant={provider.is_verified ? "secondary" : "primary"}
                onPress={() =>
                  handleVerify(provider.id, !provider.is_verified)
                }
                loading={busyKey === `provider-${provider.id}`}
              />
            </Card>
          ))}
        </View>
      )}

      <Text style={styles.sectionTitle}>บริการ</Text>
      <Card>
        {services.map((service) => (
          <View key={service.id} style={styles.serviceRow}>
            <ServiceIcon slug={service.slug} size={22} />
            <View style={styles.serviceBody}>
              <Text style={styles.serviceName} numberOfLines={1}>
                {service.name}
              </Text>
              <Text style={styles.metaSmall} numberOfLines={1}>
                {service.category} · {formatTHB(service.base_price)} /{" "}
                {service.unit}
              </Text>
            </View>
            <Pressable
              onPress={() =>
                handleToggleService(service.id, !service.is_active)
              }
              disabled={busyKey === `service-${service.id}`}
              style={[
                styles.toggleButton,
                service.is_active
                  ? styles.toggleButtonOff
                  : styles.toggleButtonOn,
              ]}
            >
              <Text
                style={[
                  styles.toggleText,
                  service.is_active
                    ? styles.toggleTextOff
                    : styles.toggleTextOn,
                ]}
              >
                {busyKey === `service-${service.id}`
                  ? "..."
                  : service.is_active
                    ? "ปิดใช้งาน"
                    : "เปิดใช้งาน"}
              </Text>
            </Pressable>
          </View>
        ))}
      </Card>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>การจองล่าสุด</Text>
        <Pressable onPress={() => router.push("/bookings")}>
          <Text style={styles.link}>ดูทั้งหมด</Text>
        </Pressable>
      </View>
      {bookings.length === 0 ? (
        <EmptyState title="ยังไม่มีการจอง" />
      ) : (
        <View style={styles.list}>
          {bookings.map((booking) => (
            <Pressable
              key={booking.id}
              onPress={() => router.push(`/bookings/${booking.id}`)}
              style={({ pressed }) => [
                styles.bookingRow,
                pressed && styles.pressed,
              ]}
            >
              <ServiceIcon slug={booking.service?.slug} size={22} />
              <View style={styles.bookingBody}>
                <Text style={styles.bookingTitle} numberOfLines={1}>
                  {booking.service?.name ?? "บริการ"}
                </Text>
                <Text style={styles.metaSmall} numberOfLines={1}>
                  {booking.customer?.full_name || "ลูกค้า"} ·{" "}
                  {formatDateTime(booking.scheduled_at)} ·{" "}
                  {formatTHB(booking.price)}
                </Text>
              </View>
              <StatusBadge status={booking.status} />
            </Pressable>
          ))}
        </View>
      )}
      <Modal
        visible={Boolean(viewer)}
        transparent
        animationType="fade"
        onRequestClose={() => setViewer(null)}
      >
        <View style={styles.viewerBackdrop}>
          <View style={styles.viewerCard}>
            <Text style={styles.viewerTitle}>เอกสารยืนยันตัวตน</Text>
            {viewer ? (
              <Image
                source={{
                  uri: viewer.uri,
                  headers: { Authorization: `Bearer ${viewer.token}` },
                }}
                style={styles.viewerImage}
                contentFit="contain"
              />
            ) : null}
            <Pressable
              onPress={() => setViewer(null)}
              style={({ pressed }) => [
                styles.viewerClose,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.viewerCloseText}>ปิด</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  viewerBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.72)",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
  },
  viewerCard: {
    width: "100%",
    maxWidth: 520,
    borderRadius: radius.xl,
    backgroundColor: colors.white,
    padding: spacing.md,
    gap: spacing.sm,
  },
  viewerTitle: {
    fontSize: 16,
    fontWeight: font.bold,
    color: colors.ink,
  },
  viewerImage: {
    width: "100%",
    height: 420,
    borderRadius: radius.lg,
    backgroundColor: colors.slate100,
  },
  viewerClose: {
    alignSelf: "flex-end",
    borderRadius: radius.full,
    backgroundColor: colors.slate100,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  viewerCloseText: {
    fontSize: 14,
    fontWeight: font.semibold,
    color: colors.ink,
  },
  title: {
    fontSize: 26,
    fontWeight: font.extrabold,
    letterSpacing: -0.6,
    color: colors.ink,
  },
  subtitle: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 19,
    color: colors.slate500,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  statCard: {
    width: "48%",
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.blue100,
    backgroundColor: colors.blue50,
    padding: spacing.md,
  },
  statLabel: {
    fontSize: 12,
    color: colors.slate500,
  },
  statValue: {
    marginTop: 2,
    fontSize: 25,
    fontWeight: font.extrabold,
    color: colors.ink,
  },
  sectionTitle: {
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
    fontSize: 19,
    fontWeight: font.extrabold,
    letterSpacing: -0.3,
    color: colors.ink,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  stepHint: {
    marginTop: -spacing.xs,
    marginBottom: spacing.sm,
    fontSize: 11,
    lineHeight: 17,
    color: colors.slate500,
  },
  docButton: {
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.blue200,
    backgroundColor: colors.blue50,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  docButtonText: {
    fontSize: 12,
    fontWeight: font.semibold,
    color: colors.blue700,
  },
  docMissing: {
    fontSize: 11,
    color: colors.rose600,
  },
  noteInput: {
    marginTop: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.slate200,
    backgroundColor: colors.slate50,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 13,
    color: colors.slate900,
  },
  actionRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  approveButton: {
    flex: 1,
    borderRadius: radius.full,
    backgroundColor: colors.blue600,
    alignItems: "center",
    paddingVertical: spacing.sm,
  },
  approveText: {
    fontSize: 13,
    fontWeight: font.semibold,
    color: colors.white,
  },
  rejectButton: {
    flex: 1,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.rose200,
    backgroundColor: colors.white,
    alignItems: "center",
    paddingVertical: spacing.sm,
  },
  rejectText: {
    fontSize: 13,
    fontWeight: font.semibold,
    color: colors.rose600,
  },
  link: {
    fontSize: 13,
    fontWeight: font.semibold,
    color: colors.blue700,
  },
  list: {
    gap: spacing.md,
  },
  providerHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  providerBody: {
    flex: 1,
    gap: 2,
  },
  providerName: {
    fontSize: 16,
    fontWeight: font.extrabold,
    color: colors.ink,
  },
  meta: {
    fontSize: 12,
    color: colors.slate500,
  },
  metaSmall: {
    fontSize: 11,
    color: colors.slate500,
  },
  verifyBadge: {
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  verifyBadgeOn: {
    backgroundColor: colors.sky50,
  },
  verifyBadgeOff: {
    backgroundColor: colors.amber50,
  },
  verifyBadgeText: {
    fontSize: 11,
    fontWeight: font.semibold,
  },
  verifyBadgeTextOn: {
    color: colors.sky700,
  },
  verifyBadgeTextOff: {
    color: colors.amber700,
  },
  serviceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.slate100,
  },
  serviceBody: {
    flex: 1,
    gap: 2,
  },
  serviceName: {
    fontSize: 14,
    fontWeight: font.semibold,
    color: colors.ink,
  },
  toggleButton: {
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
  },
  toggleButtonOn: {
    backgroundColor: colors.blue600,
    borderColor: colors.blue600,
  },
  toggleButtonOff: {
    backgroundColor: colors.white,
    borderColor: colors.slate200,
  },
  toggleText: {
    fontSize: 12,
    fontWeight: font.semibold,
  },
  toggleTextOn: {
    color: colors.white,
  },
  toggleTextOff: {
    color: colors.slate600,
  },
  bookingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.slate200,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    ...shadow.card,
  },
  pressed: {
    opacity: 0.9,
  },
  bookingBody: {
    flex: 1,
    gap: 2,
  },
  bookingTitle: {
    fontSize: 15,
    fontWeight: font.extrabold,
    color: colors.ink,
  },
});
