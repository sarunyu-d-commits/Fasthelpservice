import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  fetchChatImageHeaders,
  fetchChatImageUrl,
  fetchMessages,
  markChatRead,
  sendMessage,
  uploadChatImage,
  type ChatMessageInput,
} from "@/lib/api";
import { formatTime } from "@/lib/format";
import { isLocationExpired, isValidCoordinate, osmLink } from "@/lib/location";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import type { BookingRead, Message } from "@/lib/types";
import { colors, font, radius, spacing } from "@/theme";

type TypingChannel = {
  send: (message: {
    type: "broadcast";
    event: string;
    payload: Record<string, unknown>;
  }) => Promise<string>;
};

function mergeMessages(current: Message[], incoming: Message[]) {
  const byId = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) {
    if (!byId.has(message.id)) byId.set(message.id, message);
  }
  return [...byId.values()].sort(
    (a, b) =>
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime() ||
      a.id.localeCompare(b.id),
  );
}

export function ChatBox({
  bookingId,
  currentUserId,
  otherUserId,
  initialMessages,
  reads = [],
}: {
  bookingId: string;
  currentUserId: string;
  otherUserId?: string | null;
  initialMessages: Message[];
  reads?: BookingRead[];
}) {
  const [liveMessages, setLiveMessages] = useState<Message[]>([]);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});
  const [imageHeaders, setImageHeaders] = useState<Record<
    string,
    string
  > | null>(null);
  const scrollRef = useRef<any>(null);
  const typingChannel = useRef<TypingChannel | null>(null);
  const typingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSent = useRef(0);
  const lastMarked = useRef<string | null>(null);

  const messages = useMemo(
    () => mergeMessages(initialMessages, liveMessages),
    [initialMessages, liveMessages],
  );

  const otherReadAt = useMemo(() => {
    if (!otherUserId) return 0;
    const read = reads.find((item) => item.user_id === otherUserId);
    return read ? new Date(read.last_read_at).getTime() : 0;
  }, [reads, otherUserId]);

  const imagePaths = useMemo(
    () =>
      Array.from(
        new Set(
          messages
            .map((message) => message.image_path)
            .filter((path): path is string => Boolean(path)),
        ),
      ),
    [messages],
  );

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    const channel = supabase
      .channel(`messages-${bookingId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `booking_id=eq.${bookingId}`,
        },
        (payload) => {
          // payload α╣Çα╕¢α╣çα╕Ö ciphertext ΓåÆ α╕öα╕╢α╕çα╕éα╣ëα╕¡α╕äα╕ºα╕▓α╕íα╕ùα╕╡α╣êα╕ûα╕¡α╕öα╕úα╕½α╕▒α╕¬α╣üα╕Ñα╣ëα╕ºα╕êα╕▓α╕ü API
          void payload;
          void fetchMessages(bookingId).then((latest) =>
            setLiveMessages((current) => mergeMessages(current, latest)),
          );
        },
      )
      .subscribe();

    const broadcast = supabase
      .channel(`chat-typing-${bookingId}`, {
        config: { broadcast: { self: false } },
      })
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        if (payload.user_id === otherUserId) {
          setTyping(Boolean(payload.is_typing));
          if (typingTimeout.current) clearTimeout(typingTimeout.current);
          typingTimeout.current = setTimeout(() => setTyping(false), 2500);
        }
      })
      .subscribe();

    typingChannel.current = broadcast;

    return () => {
      void supabase.removeChannel(channel);
      void supabase.removeChannel(broadcast);
      typingChannel.current = null;
      if (typingTimeout.current) clearTimeout(typingTimeout.current);
    };
  }, [bookingId, otherUserId]);

  useEffect(() => {
    const latest = messages[messages.length - 1]?.id;
    if (!latest || latest === lastMarked.current) return;
    lastMarked.current = latest;
    void markChatRead(bookingId, currentUserId);
  }, [messages, bookingId, currentUserId]);

  useEffect(() => {
    if (!isSupabaseConfigured || imagePaths.length === 0) return;

    void fetchChatImageHeaders().then(setImageHeaders);
    void Promise.all(
      imagePaths.map(async (path) => {
        const url = await fetchChatImageUrl(path);
        return [path, url ?? ""] as const;
      }),
    ).then((entries) => {
      setImageUrls((current) => {
        const next = { ...current };
        let changed = false;
        for (const [path, url] of entries) {
          if (url && next[path] !== url) {
            next[path] = url;
            changed = true;
          }
        }
        return changed ? next : current;
      });
    });
  }, [imagePaths]);

  function notifyTyping() {
    const now = Date.now();
    if (now - lastTypingSent.current < 1000) return;
    lastTypingSent.current = now;
    void typingChannel.current
      ?.send({
        type: "broadcast",
        event: "typing",
        payload: { user_id: currentUserId, is_typing: true },
      })
      .catch(() => {});
  }

  async function submit(
    value: string,
    type: Message["message_type"] = "text",
    extra: Partial<ChatMessageInput> = {},
  ) {
    if (sending) return;
    setSending(true);
    setError(null);
    const result = await sendMessage({
      ...extra,
      bookingId,
      senderId: currentUserId,
      body: value,
      type,
    });
    if (result.error) {
      setError(result.error);
      setSending(false);
      return;
    }
    setBody("");
    const latest = await fetchMessages(bookingId);
    setLiveMessages((current) => mergeMessages(current, latest));
    setSending(false);
  }

  async function handleImage() {
    if (sending) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError("α╕üα╕úα╕╕α╕ôα╕▓α╕¡α╕Öα╕╕α╕ìα╕▓α╕òα╣üα╕¡α╕¢α╣Çα╕éα╣ëα╕▓α╕ûα╕╢α╕çα╕äα╕Ñα╕▒α╕çα╕úα╕╣α╕¢α╕áα╕▓α╕₧α╕üα╣êα╕¡α╕Öα╣üα╕Öα╕Üα╕úα╕╣α╕¢");
      return;
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });
    const asset = picked.assets?.[0];
    if (picked.canceled || !asset) return;

    setSending(true);
    setError(null);
    const uploaded = await uploadChatImage({
      bookingId,
      userId: currentUserId,
      uri: asset.uri,
      mimeType: asset.mimeType ?? "image/jpeg",
    });
    if (uploaded.error || !uploaded.path) {
      setError(uploaded.error ?? "α╕¡α╕▒α╕¢α╣éα╕½α╕Ñα╕öα╕úα╕╣α╕¢α╣äα╕íα╣êα╕¬α╕│α╣Çα╕úα╣çα╕ê");
      setSending(false);
      return;
    }

    const result = await sendMessage({
      bookingId,
      senderId: currentUserId,
      body: "",
      type: "image",
      imagePath: uploaded.path,
    });
    if (result.error) {
      setError(result.error);
      setSending(false);
      return;
    }
    const latest = await fetchMessages(bookingId);
    setLiveMessages((current) => mergeMessages(current, latest));
    setSending(false);
  }

  async function handleLocation() {
    if (sending) return;
    setError(null);
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) {
      setError("α╕üα╕úα╕╕α╕ôα╕▓α╕¡α╕Öα╕╕α╕ìα╕▓α╕òα╣üα╕¡α╕¢α╣Çα╕éα╣ëα╕▓α╕ûα╕╢α╕çα╕òα╕│α╣üα╕½α╕Öα╣êα╕çα╕üα╣êα╕¡α╕Öα╣üα╕èα╕úα╣îα╕₧α╕┤α╕üα╕▒α╕ö");
      return;
    }
    try {
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      await submit("α╕òα╕│α╣üα╕½α╕Öα╣êα╕çα╕¢α╕▒α╕êα╕êα╕╕α╕Üα╕▒α╕Öα╕éα╕¡α╕çα╕ëα╕▒α╕Ö", "location", {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });
    } catch {
      setError("α╕¡α╣êα╕▓α╕Öα╕òα╕│α╣üα╕½α╕Öα╣êα╕çα╣äα╕íα╣êα╕¬α╕│α╣Çα╕úα╣çα╕ê α╕üα╕úα╕╕α╕ôα╕▓α╕Ñα╕¡α╕çα╣âα╕½α╕íα╣ê");
    }
  }

  function openLocation(message: Message) {
    if (message.latitude === null || message.longitude === null) return;
    const label =
      message.location_label || message.body || "α╕òα╕│α╣üα╕½α╕Öα╣êα╕çα╕ùα╕╡α╣êα╣üα╕èα╕úα╣î";
    void Linking.openURL(osmLink(message.latitude, message.longitude, label)).catch(
      () => {},
    );
  }

  return (
    <View style={styles.wrap}>
      <ScrollView
        ref={scrollRef}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() =>
          scrollRef.current?.scrollToEnd({ animated: true })
        }
      >
        {messages.length === 0 ? (
          <Text style={styles.empty}>α╕óα╕▒α╕çα╣äα╕íα╣êα╕íα╕╡α╕éα╣ëα╕¡α╕äα╕ºα╕▓α╕í α╣Çα╕úα╕┤α╣êα╕íα╕äα╕╕α╕óα╕üα╕▒α╕Üα╕äα╕╣α╣êα╕¬α╕Öα╕ùα╕Öα╕▓α╣äα╕öα╣ëα╣Çα╕Ñα╕ó</Text>
        ) : (
          messages.map((message) => {
            const mine = message.sender_id === currentUserId;
            const read =
              mine && otherReadAt >= new Date(message.created_at).getTime();
            const hasLocation = isValidCoordinate(
              message.latitude,
              message.longitude,
            );
            const locationLabel =
              message.location_label || message.body || "α╕òα╕│α╣üα╕½α╕Öα╣êα╕çα╕ùα╕╡α╣êα╣üα╕èα╕úα╣î";

            return (
              <View
                key={message.id}
                style={[styles.messageRow, mine && styles.messageRowMine]}
              >
                <View
                  style={[
                    styles.bubble,
                    mine ? styles.bubbleMine : styles.bubbleOther,
                  ]}
                >
                  {message.message_type === "image" && message.image_path ? (
                    imageUrls[message.image_path] ? (
                      <Image
                        source={{
                          uri: imageUrls[message.image_path],
                          headers: imageHeaders ?? undefined,
                        }}
                        style={styles.image}
                      />
                    ) : (
                      <Text
                        style={
                          mine ? styles.bubbleTextMine : styles.bubbleTextOther
                        }
                      >
                        α╕üα╕│α╕Ñα╕▒α╕çα╣éα╕½α╕Ñα╕öα╕úα╕╣α╕¢α╕áα╕▓α╕₧...
                      </Text>
                    )
                  ) : null}

                  {message.message_type === "location" && hasLocation ? (
                    <View style={styles.locationBlock}>
                      <Text
                        style={
                          mine ? styles.bubbleTextMine : styles.bubbleTextOther
                        }
                      >
                        ≡ƒôì {locationLabel}
                      </Text>
                      {isLocationExpired(message.expires_at) ? (
                        <Text style={styles.expired}>α╕Ñα╕┤α╕çα╕üα╣îα╕òα╕│α╣üα╕½α╕Öα╣êα╕çα╕½α╕íα╕öα╕¡α╕▓α╕óα╕╕α╣üα╕Ñα╣ëα╕º</Text>
                      ) : (
                        <Pressable onPress={() => openLocation(message)}>
                          <Text style={styles.mapLink}>α╣Çα╕¢α╕┤α╕öα╣âα╕Öα╣üα╕£α╕Öα╕ùα╕╡α╣ê Γåù</Text>
                        </Pressable>
                      )}
                    </View>
                  ) : null}

                  {message.message_type === "text" ? (
                    <Text
                      style={
                        mine ? styles.bubbleTextMine : styles.bubbleTextOther
                      }
                    >
                      {message.body}
                    </Text>
                  ) : null}
                </View>
                <Text style={styles.time}>
                  {formatTime(message.created_at)}
                  {read ? " ┬╖ α╕¡α╣êα╕▓α╕Öα╣üα╕Ñα╣ëα╕º" : mine ? " ┬╖ α╕¬α╣êα╕çα╣üα╕Ñα╣ëα╕º" : ""}
                </Text>
              </View>
            );
          })
        )}
        {typing ? <Text style={styles.typing}>α╕üα╕│α╕Ñα╕▒α╕çα╕₧α╕┤α╕íα╕₧α╣î...</Text> : null}
      </ScrollView>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.inputRow}>
        <Pressable
          onPress={() => void handleImage()}
          disabled={sending}
          style={({ pressed }) => [
            styles.iconButton,
            sending && styles.iconButtonDisabled,
            pressed && styles.pressed,
          ]}
          accessibilityLabel="α╣üα╕Öα╕Üα╕úα╕╣α╕¢α╕áα╕▓α╕₧"
        >
          <Text style={styles.iconText}>≡ƒû╝∩╕Å</Text>
        </Pressable>
        <Pressable
          onPress={() => void handleLocation()}
          disabled={sending}
          style={({ pressed }) => [
            styles.iconButton,
            sending && styles.iconButtonDisabled,
            pressed && styles.pressed,
          ]}
          accessibilityLabel="α╣üα╕èα╕úα╣îα╕òα╕│α╣üα╕½α╕Öα╣êα╕çα╕¢α╕▒α╕êα╕êα╕╕α╕Üα╕▒α╕Ö"
        >
          <Text style={styles.iconText}>≡ƒôì</Text>
        </Pressable>
        <TextInput
          value={body}
          onChangeText={(value) => {
            setBody(value);
            notifyTyping();
          }}
          placeholder="α╕₧α╕┤α╕íα╕₧α╣îα╕éα╣ëα╕¡α╕äα╕ºα╕▓α╕í..."
          placeholderTextColor={colors.slate400}
          maxLength={2000}
          style={styles.input}
          onSubmitEditing={() => void submit(body)}
          returnKeyType="send"
        />
        <Pressable
          onPress={() => void submit(body)}
          disabled={sending || !body.trim()}
          style={({ pressed }) => [
            styles.sendButton,
            (sending || !body.trim()) && styles.sendButtonDisabled,
            pressed && styles.pressed,
          ]}
          accessibilityLabel="α╕¬α╣êα╕çα╕éα╣ëα╕¡α╕äα╕ºα╕▓α╕í"
        >
          <Text style={styles.sendIcon}>Γ₧ñ</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.slate200,
    backgroundColor: colors.white,
    overflow: "hidden",
  },
  list: {
    height: 280,
    backgroundColor: colors.slate50,
  },
  listContent: {
    padding: spacing.md,
    gap: spacing.sm,
    flexGrow: 1,
  },
  empty: {
    marginVertical: "auto",
    textAlign: "center",
    fontSize: 13,
    color: colors.slate400,
  },
  messageRow: {
    alignItems: "flex-start",
  },
  messageRowMine: {
    alignItems: "flex-end",
  },
  bubble: {
    maxWidth: "82%",
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  bubbleMine: {
    backgroundColor: colors.blue600,
    borderBottomRightRadius: radius.sm,
  },
  bubbleOther: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.slate200,
    borderBottomLeftRadius: radius.sm,
  },
  bubbleTextMine: {
    color: colors.white,
    fontSize: 14,
  },
  bubbleTextOther: {
    color: colors.slate900,
    fontSize: 14,
  },
  image: {
    width: 220,
    height: 180,
    borderRadius: radius.md,
    backgroundColor: colors.slate100,
  },
  locationBlock: {
    gap: 4,
  },
  mapLink: {
    fontSize: 12,
    fontWeight: font.semibold,
    color: colors.blue700,
    textDecorationLine: "underline",
  },
  expired: {
    fontSize: 11,
    color: colors.slate400,
  },
  typing: {
    alignSelf: "flex-start",
    borderRadius: radius.full,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    fontSize: 12,
    color: colors.slate500,
  },
  time: {
    marginTop: 2,
    fontSize: 10,
    color: colors.slate400,
  },
  error: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    fontSize: 12,
    color: colors.rose700,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.slate200,
    padding: spacing.sm,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.slate100,
    alignItems: "center",
    justifyContent: "center",
  },
  iconButtonDisabled: {
    opacity: 0.4,
  },
  iconText: {
    fontSize: 16,
  },
  input: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.slate200,
    backgroundColor: colors.slate50,
    paddingHorizontal: spacing.md,
    fontSize: 14,
    color: colors.slate900,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.blue600,
    alignItems: "center",
    justifyContent: "center",
  },
  sendButtonDisabled: {
    opacity: 0.4,
  },
  sendIcon: {
    color: colors.white,
    fontSize: 16,
    fontWeight: font.bold,
  },
  pressed: {
    opacity: 0.85,
  },
});
