import type { SupabaseClient } from "@supabase/supabase-js";

import { forbidden, getApiAuth, unauthorized } from "@/lib/api-auth";
import {
  insertChatMessage,
  type ChatBooking,
  type ChatMessageInput,
} from "@/lib/chat-core";
import { normalizeMessage } from "@/lib/message-utils";
import { decryptMessageRow } from "@/lib/secure-fields";
import type { Message } from "@/lib/types";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ bookingId: string }> };

async function participant(
  supabase: SupabaseClient,
  bookingId: string,
  userId: string,
) {
  const { data: booking } = await supabase
    .from("bookings")
    .select("id, customer_id, provider_id")
    .eq("id", bookingId)
    .maybeSingle();

  if (
    !booking ||
    (booking.customer_id !== userId && booking.provider_id !== userId)
  ) {
    return null;
  }
  return booking as ChatBooking;
}

export async function GET(request: Request, { params }: Params) {
  const auth = await getApiAuth(request);
  if (!auth) return unauthorized();

  const { bookingId } = await params;
  const booking = await participant(
    auth.supabase,
    bookingId,
    auth.userId,
  );
  if (!booking) return forbidden();

  const { data, error } = await auth.supabase
    .from("messages")
    .select("*")
    .eq("booking_id", bookingId)
    .order("created_at", { ascending: true });

  if (error) return Response.json({ error: error.message }, { status: 500 });

  const messages: Message[] = await Promise.all(
    (data ?? [])
      .map((row) => normalizeMessage(row as Record<string, unknown>))
      .map(decryptMessageRow),
  );

  return Response.json(
    { messages },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: Request, { params }: Params) {
  const auth = await getApiAuth(request);
  if (!auth) return unauthorized();

  const { bookingId } = await params;
  const booking = await participant(
    auth.supabase,
    bookingId,
    auth.userId,
  );
  if (!booking) return forbidden();

  let input: ChatMessageInput;
  try {
    input = (await request.json()) as ChatMessageInput;
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }

  const result = await insertChatMessage(auth.supabase, auth.userId, booking, {
    ...input,
    bookingId,
  });

  if (result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  return Response.json({ message: result.message });
}
