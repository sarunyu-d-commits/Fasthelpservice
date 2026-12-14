"use server";

import { getAuthContext, getMessages } from "@/lib/data";
import {
  insertChatMessage,
  type ChatBooking,
  type ChatMessageInput,
} from "@/lib/chat-core";
import { encryptFile } from "@/lib/crypto";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import type { Message } from "@/lib/types";

export type { ChatMessageInput };

const NOT_CONFIGURED = "ยังไม่ได้ตั้งค่า Supabase";

async function requireParticipant(bookingId: string) {
  if (!isSupabaseConfigured()) return { error: NOT_CONFIGURED } as const;

  const auth = await getAuthContext();
  if (!auth) return { error: "กรุณาเข้าสู่ระบบก่อนใช้งานแชท" } as const;

  const supabase = await createClient();
  const { data: booking } = await supabase
    .from("bookings")
    .select("id, customer_id, provider_id")
    .eq("id", bookingId)
    .maybeSingle();

  if (
    !booking ||
    (booking.customer_id !== auth.user.id && booking.provider_id !== auth.user.id)
  ) {
    return { error: "คุณไม่มีสิทธิ์เข้าถึงแชทนี้" } as const;
  }

  return {
    supabase,
    userId: auth.user.id,
    booking: booking as ChatBooking,
  } as const;
}

export async function sendMessage(
  input: ChatMessageInput,
): Promise<{ error?: string; message?: Message }> {
  const bookingId = String(input.bookingId ?? "");
  if (!bookingId) return { error: "ไม่พบรายการจอง" };

  const participant = await requireParticipant(bookingId);
  if ("error" in participant) return { error: participant.error };

  return insertChatMessage(
    participant.supabase,
    participant.userId,
    participant.booking,
    { ...input, bookingId },
  );
}

/**
 * Chat text is encrypted at rest, so the browser cannot read it straight from
 * Supabase. Realtime events are used as a signal and the client re-fetches the
 * decrypted messages through this server action instead.
 */
export async function loadMessages(
  bookingId: string,
): Promise<{ error?: string; messages?: Message[] }> {
  const participant = await requireParticipant(bookingId);
  if ("error" in participant) return { error: participant.error };

  return { messages: await getMessages(bookingId) };
}

const CHAT_IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const MAX_CHAT_IMAGE_BYTES = 3 * 1024 * 1024;

/** Encrypts a chat image before it is written to the private bucket. */
export async function uploadChatImage(
  formData: FormData,
): Promise<{ path?: string; error?: string }> {
  const bookingId = String(formData.get("booking_id") ?? "");
  if (!bookingId) return { error: "ไม่พบรายการจอง" };

  const participant = await requireParticipant(bookingId);
  if ("error" in participant) return { error: participant.error };

  const file = formData.get("file");
  if (!(file instanceof File)) return { error: "ไม่พบไฟล์รูปภาพ" };

  const extension = CHAT_IMAGE_TYPES[file.type];
  if (!extension) return { error: "รองรับเฉพาะรูปภาพ JPG, PNG และ WEBP" };
  if (file.size === 0) return { error: "ไฟล์รูปภาพว่างเปล่า" };
  if (file.size > MAX_CHAT_IMAGE_BYTES) {
    return { error: "ขนาดรูปต้องไม่เกิน 3 MB" };
  }

  const encrypted = await encryptFile(
    new Uint8Array(await file.arrayBuffer()),
    file.type,
  );
  const path = `${bookingId}/${participant.userId}/${crypto.randomUUID()}.${extension}.enc`;

  const { error } = await participant.supabase.storage
    .from("chat-images")
    .upload(path, encrypted, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false,
    });

  if (error) return { error: "อัปโหลดรูปไม่สำเร็จ กรุณาลองใหม่" };
  return { path };
}

export async function markChatRead(
  bookingId: string,
): Promise<{ error?: string }> {
  const participant = await requireParticipant(bookingId);
  if ("error" in participant) return { error: participant.error };
  const { supabase, userId } = participant;

  const { error } = await supabase.from("booking_reads").upsert(
    {
      booking_id: bookingId,
      user_id: userId,
      last_read_at: new Date().toISOString(),
    },
    { onConflict: "booking_id,user_id" },
  );

  if (error) return { error: error.message };

  return {};
}
