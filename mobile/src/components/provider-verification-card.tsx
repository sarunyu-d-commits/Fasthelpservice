import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { AlertBox, Button, TextField } from "@/components/ui";
import {
  submitProviderVerification,
  uploadVerificationDocument,
} from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { ProviderVerification } from "@/lib/types";
import { colors, font, radius, spacing } from "@/theme";

const STEPS = [
  { title: "กรอกข้อมูล", detail: "ชื่อ-นามสกุลจริงและเบอร์โทรที่ติดต่อได้" },
  { title: "แนบรูปบัตร", detail: "ถ่ายบัตรประชาชนด้านหน้าให้เห็นชัด" },
  { title: "รอตรวจสอบ", detail: "แอดมินอนุมัติภายใน 1–2 วันทำการ" },
];

export function ProviderVerificationCard({
  userId,
  isVerified,
  verification,
  onSubmitted,
}: {
  userId: string;
  isVerified: boolean;
  verification: ProviderVerification | null;
  onSubmitted: () => void;
}) {
  const [legalName, setLegalName] = useState(verification?.legal_name ?? "");
  const [phone, setPhone] = useState(verification?.phone ?? "");
  const [documentPath, setDocumentPath] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const pending = verification?.status === "pending";
  const rejected = verification?.status === "rejected";
  const canSubmit = !isVerified && !pending;

  function stepState(index: number): "done" | "active" | "todo" {
    if (isVerified) return "done";
    if (pending) return index < 2 ? "done" : "active";
    return index === 0 ? "active" : "todo";
  }

  async function pickDocument() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError("กรุณาอนุญาตแอปเข้าถึงคลังรูปภาพก่อนแนบเอกสาร");
      return;
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });
    const asset = picked.assets?.[0];
    if (picked.canceled || !asset) return;

    setUploading(true);
    setError(null);
    const uploaded = await uploadVerificationDocument({
      userId,
      uri: asset.uri,
      mimeType: asset.mimeType ?? "image/jpeg",
    });
    setUploading(false);
    if (uploaded.error || !uploaded.path) {
      setError(uploaded.error ?? "อัปโหลดเอกสารไม่สำเร็จ");
      return;
    }
    setDocumentPath(uploaded.path);
    setMessage("แนบเอกสารแล้ว กดส่งคำขอเพื่อให้แอดมินตรวจสอบ");
  }

  async function handleSubmit() {
    if (!documentPath) {
      setError("กรุณาแนบรูปบัตรประชาชนก่อนส่ง");
      return;
    }
    setSaving(true);
    setError(null);
    setMessage(null);
    const result = await submitProviderVerification({
      userId,
      legalName,
      phone,
      idCardPath: documentPath,
    });
    setSaving(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setMessage("ส่งคำขอยืนยันตัวตนแล้ว รอแอดมินตรวจสอบ");
    onSubmitted();
  }

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View
          style={[
            styles.iconWrap,
            isVerified
              ? styles.iconVerified
              : pending
                ? styles.iconPending
                : rejected
                  ? styles.iconRejected
                  : styles.iconDefault,
          ]}
        >
          <Text style={styles.icon}>
            {isVerified ? "✓" : pending ? "⏳" : "🛡️"}
          </Text>
        </View>
        <View style={styles.headerBody}>
          <Text style={styles.title}>การยืนยันตัวตน</Text>
          <Text style={styles.subtitle}>
            {isVerified
              ? "ยืนยันตัวตนแล้ว ลูกค้าจะเห็นป้ายบนโปรไฟล์ของคุณ"
              : pending
                ? "ส่งคำขอแล้ว รอแอดมินตรวจสอบเอกสาร"
                : rejected
                  ? "คำขอยังไม่ผ่าน กรุณาส่งใหม่"
                  : "ยืนยันตัวตนเพื่อเพิ่มความน่าเชื่อถือ"}
          </Text>
        </View>
      </View>

      <View style={styles.stepsBox}>
        <Text style={styles.stepsLabel}>ขั้นตอนการยืนยันตัวตน</Text>
        {STEPS.map((step, index) => {
          const status = stepState(index);
          return (
            <View
              key={step.title}
              style={[
                styles.stepRow,
                status === "active" && styles.stepRowActive,
                status === "done" && styles.stepRowDone,
              ]}
            >
              <View
                style={[
                  styles.stepDot,
                  status === "done"
                    ? styles.stepDotDone
                    : status === "active"
                      ? styles.stepDotActive
                      : styles.stepDotTodo,
                ]}
              >
                <Text style={styles.stepDotText}>
                  {status === "done" ? "✓" : index + 1}
                </Text>
              </View>
              <View style={styles.stepBody}>
                <Text
                  style={[
                    styles.stepTitle,
                    status === "todo" && styles.stepTitleTodo,
                  ]}
                >
                  {step.title}
                  {status === "active" && !isVerified ? " · ตอนนี้" : ""}
                </Text>
                <Text style={styles.stepDetail}>{step.detail}</Text>
              </View>
            </View>
          );
        })}
        {!isVerified ? (
          <Text style={styles.stepHint}>
            เตรียมบัตรประชาชนตัวจริง (ด้านหน้า) และใช้ชื่อ-นามสกุลให้ตรงกับบัตร
          </Text>
        ) : null}
      </View>

      {isVerified ? (
        <View style={styles.successBox}>
          <Text style={styles.successText}>
            ✓ บัญชีผู้ให้บริการของคุณผ่านการยืนยันแล้ว
          </Text>
        </View>
      ) : null}

      {pending && verification ? (
        <View style={styles.pendingBox}>
          <Text style={styles.row}>ชื่อ: {verification.legal_name}</Text>
          <Text style={styles.row}>เบอร์โทร: {verification.phone}</Text>
          <Text style={styles.row}>
            ส่งเมื่อ: {formatDateTime(verification.submitted_at)}
          </Text>
          <Text style={styles.pendingHint}>
            ใช้เวลาตรวจสอบโดยทั่วไป 1–2 วันทำการ
          </Text>
        </View>
      ) : null}

      {rejected && verification?.note ? (
        <AlertBox>เหตุผลที่ไม่อนุมัติ: {verification.note}</AlertBox>
      ) : null}

      {canSubmit ? (
        <View style={styles.form}>
          {error ? <AlertBox>{error}</AlertBox> : null}
          {message ? <AlertBox tone="success">{message}</AlertBox> : null}

          <TextField
            label="ชื่อ-นามสกุลจริง"
            value={legalName}
            onChangeText={setLegalName}
            placeholder="เช่น สมชาย ใจดี"
          />
          <TextField
            label="เบอร์โทรที่ติดต่อได้"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="08X-XXX-XXXX"
          />

          <Pressable
            onPress={pickDocument}
            disabled={uploading}
            style={({ pressed }) => [
              styles.uploadBox,
              documentPath && styles.uploadBoxDone,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.uploadTitle}>
              {uploading
                ? "กำลังอัปโหลด..."
                : documentPath
                  ? "✓ แนบรูปบัตรประชาชนแล้ว"
                  : "＋ แนบรูปบัตรประชาชน"}
            </Text>
            <Text style={styles.uploadHint}>
              JPG, PNG หรือ WebP ไม่เกิน 5MB · เก็บเป็นเอกสารส่วนตัว
            </Text>
          </Pressable>

          <Button
            title={
              uploading
                ? "กำลังอัปโหลด..."
                : documentPath
                  ? "ส่งคำขอยืนยันตัวตน"
                  : "แนบรูปบัตรประชาชนก่อนส่ง"
            }
            onPress={handleSubmit}
            loading={saving || uploading}
            disabled={uploading || !documentPath}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.slate200,
    padding: spacing.lg,
    gap: spacing.md,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  iconDefault: { backgroundColor: colors.blue50 },
  iconVerified: { backgroundColor: colors.emerald100 },
  iconPending: { backgroundColor: colors.amber50 },
  iconRejected: { backgroundColor: colors.rose50 },
  icon: {
    fontSize: 18,
    fontWeight: font.bold,
    color: colors.slate700,
  },
  headerBody: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 16,
    fontWeight: font.extrabold,
    color: colors.ink,
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 18,
    color: colors.slate500,
  },
  stepsBox: {
    marginTop: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.slate50,
    padding: spacing.md,
    gap: spacing.sm,
  },
  stepsLabel: {
    fontSize: 10,
    fontWeight: font.bold,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.slate500,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  stepRowActive: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.blue100,
  },
  stepRowDone: {
    backgroundColor: colors.emerald50,
  },
  stepDot: {
    marginTop: 1,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  stepDotDone: { backgroundColor: colors.emerald600 },
  stepDotActive: { backgroundColor: colors.blue500 },
  stepDotTodo: { backgroundColor: colors.slate200 },
  stepDotText: {
    fontSize: 11,
    fontWeight: font.bold,
    color: colors.white,
  },
  stepBody: {
    flex: 1,
    gap: 1,
  },
  stepTitle: {
    fontSize: 12,
    fontWeight: font.semibold,
    color: colors.slate900,
  },
  stepTitleTodo: {
    color: colors.slate500,
  },
  stepDetail: {
    fontSize: 11,
    lineHeight: 16,
    color: colors.slate500,
  },
  stepHint: {
    marginTop: 2,
    fontSize: 11,
    lineHeight: 16,
    color: colors.slate500,
  },
  successBox: {
    backgroundColor: colors.emerald50,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  successText: {
    fontSize: 13,
    fontWeight: font.semibold,
    color: colors.emerald700,
  },
  pendingBox: {
    backgroundColor: colors.amber50,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: 4,
  },
  row: {
    fontSize: 13,
    color: colors.slate700,
  },
  pendingHint: {
    marginTop: 4,
    fontSize: 11,
    color: colors.amber700,
  },
  form: {
    gap: spacing.md,
  },
  uploadBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.slate300,
    backgroundColor: colors.slate50,
    padding: spacing.md,
    gap: 2,
  },
  uploadBoxDone: {
    borderColor: colors.emerald600,
    backgroundColor: colors.emerald50,
  },
  pressed: {
    opacity: 0.85,
  },
  uploadTitle: {
    fontSize: 13,
    fontWeight: font.semibold,
    color: colors.slate700,
  },
  uploadHint: {
    fontSize: 11,
    color: colors.slate500,
  },
});
