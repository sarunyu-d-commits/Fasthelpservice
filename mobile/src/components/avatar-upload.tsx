import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import { uploadAvatar } from "@/lib/api";
import { colors, font, radius, spacing } from "@/theme";

type Props = {
  userId: string;
  currentUrl: string | null;
  initial: string;
  onUploaded: (url: string) => void;
};

export function AvatarUpload({ userId, currentUrl, initial, onUploaded }: Props) {
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const displayUrl = preview ?? currentUrl;

  async function handlePick() {
    if (uploading) return;
    setError(null);

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError("ต้องอนุญาตการเข้าถึงรูปภาพก่อน");
      return;
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    const asset = picked.assets?.[0];
    if (picked.canceled || !asset) return;

    setUploading(true);
    const result = await uploadAvatar({
      userId,
      uri: asset.uri,
      mimeType: asset.mimeType ?? "image/jpeg",
    });
    setUploading(false);

    if (result.error || !result.url) {
      setError(result.error ?? "อัปโหลดรูปไม่สำเร็จ");
      return;
    }

    setPreview(result.url);
    onUploaded(result.url);
  }

  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={() => void handlePick()}
        disabled={uploading}
        style={({ pressed }) => [styles.avatarButton, pressed && !uploading && styles.pressed]}
        accessibilityLabel="เปลี่ยนรูปโปรไฟล์"
      >
        {displayUrl ? (
          <Image source={{ uri: displayUrl }} style={styles.image} />
        ) : (
          <View style={styles.fallback}>
            <Text style={styles.initial}>{initial}</Text>
          </View>
        )}
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{uploading ? "..." : "เปลี่ยน"}</Text>
        </View>
      </Pressable>
      <Text style={styles.hint}>JPG, PNG หรือ WebP ไม่เกิน 2MB</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    gap: spacing.xs,
  },
  avatarButton: {
    width: 84,
    height: 84,
    borderRadius: radius.xl,
    overflow: "hidden",
    backgroundColor: colors.blue100,
    borderWidth: 2,
    borderColor: colors.white,
  },
  pressed: {
    opacity: 0.85,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  fallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.blue600,
  },
  initial: {
    fontSize: 30,
    fontWeight: font.extrabold,
    color: colors.white,
  },
  badge: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(15,23,42,0.55)",
    paddingVertical: 4,
    alignItems: "center",
  },
  badgeText: {
    fontSize: 10,
    fontWeight: font.semibold,
    color: colors.white,
  },
  hint: {
    fontSize: 11,
    color: colors.blue100,
    textAlign: "center",
  },
  error: {
    fontSize: 11,
    color: "#fecaca",
    textAlign: "center",
  },
});
