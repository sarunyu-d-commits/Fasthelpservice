import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { isValidCoordinate, locationExpiresAt } from "./location";
import { normalizeMessage } from "./message-utils";
import { sendPushToUser } from "./push";
import { decryptMessageRow, encryptChatFields } from "./secure-fields";
import type { Message } from "./types";

export interface ChatMessageInput {
  bookingId: string;
  body?: string;
  type?: "text" | "location" | "image";
  latitude?: number | null;
  longitude?: number | null;
  imagePath?: string | null;
}

export interface ChatBooking {
  id: string;
  customer_id: string;
  provider_id: string | null;
}

/**
 * Shared by the web server action and the mobile API route so both paths
 * encrypt chat text with exactly the same rules.
 */
export async function insertChatMessage(
  supabase: SupabaseClient,
  userId: string,
  booking: ChatBooking,
  input: ChatMessageInput,
): Promise<{ error?: string; message?: Message }> {
  const bookingId = booking.id;
  const type = input.type ?? "text";
  if (!["text", "location", "image"].includes(type)) {
    return { error: "ประเภทข้อความไม่ถูกต้อง" };
  }
  const body = String(input.body ?? "").trim().slice(0, 2000);

  if (type === "text" && !body) {
    return { error: "กรุณาพิมพ์ข้อความ" };
  }

  let latitude: number | null = null;
  let longitude: number | null = null;
  let expiresAt: string | null = null;
  let imagePath: string | null = null;

  if (type === "location") {
    latitude = input.latitude ?? null;
    longitude = input.longitude ?? null;
    if (!isValidCoordinate(latitude, longitude)) {
      return { error: "พิกัดไม่ถูกต้อง" };
    }
    expiresAt = locationExpiresAt();
  }

  if (type === "image") {
    imagePath = input.imagePath ?? null;
    if (
      !imagePath ||
      !imagePath.startsWith(`${bookingId}/${userId}/`) ||
      imagePath.includes("..")
    ) {
      return { error: "ไฟล์รูปภาพไม่ถูกต้อง" };
    }
  }

  const encrypted = await encryptChatFields({
    body,
    locationLabel: type === "location" ? body || null : null,
  });

  const { data, error } = await supabase
    .from("messages")
    .insert({
      booking_id: bookingId,
      sender_id: userId,
      body: encrypted.body,
      message_type: type,
      latitude,
      longitude,
      location_label: encrypted.location_label,
      image_path: imagePath,
      expires_at: expiresAt,
    })
    .select("*")
    .single();

  if (error) return { error: error.message };

  const recipientId =
    booking.customer_id === userId ? booking.provider_id : booking.customer_id;
  const preview =
    type === "text"
      ? body.slice(0, 120)
      : type === "image"
        ? "ส่งรูปภาพในแชท"
        : "ส่งตำแหน่งในแชท";
  await sendPushToUser(
    recipientId,
    "ข้อความใหม่จาก FastHelp",
    preview,
    `/bookings/${bookingId}`,
  );

  // Row is returned decrypted so the client can show the message immediately.
  return {
    message: await decryptMessageRow(normalizeMessage(data as Record<string, unknown>)),
  };
}
