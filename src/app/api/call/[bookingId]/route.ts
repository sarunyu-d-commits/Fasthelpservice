import { forbidden, getApiAuth, unauthorized } from "@/lib/api-auth";

export const dynamic = "force-dynamic";

type DailyRoom = {
  name?: string;
  url?: string;
};

function roomNameForBooking(bookingId: string) {
  const clean = bookingId.toLowerCase().replace(/[^a-z0-9-]/g, "");
  return `fasthelp-${clean}`.slice(0, 64);
}

async function dailyFetch(path: string, init: RequestInit) {
  const apiKey = process.env.DAILY_API_KEY;
  if (!apiKey) return null;
  return fetch(`https://api.daily.co/v1${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      ...((init.headers as Record<string, string> | undefined) ?? {}),
    },
    cache: "no-store",
  });
}

async function mintToken(roomName: string, userName: string) {
  const res = await dailyFetch("/meeting-tokens", {
    method: "POST",
    body: JSON.stringify({
      properties: {
        room_name: roomName,
        is_owner: false,
        exp: Math.floor(Date.now() / 1000) + 60 * 60 * 2,
        user_name: userName.slice(0, 60) || "FastHelp User",
      },
    }),
  });
  const data = (await res?.json().catch(() => null)) as { token?: string } | null;
  return data?.token ?? null;
}

async function roomUrl(room: DailyRoom, roomName: string, userName: string) {
  if (!room.url) return null;
  const token = await mintToken(roomName, userName);
  return token ? `${room.url}?t=${encodeURIComponent(token)}` : room.url;
}

export async function POST(
  request: Request,
  ctx: { params: Promise<{ bookingId: string }> },
) {
  const { bookingId } = await ctx.params;
  const auth = await getApiAuth(request);
  if (!auth) return unauthorized();

  const { data: booking } = await auth.supabase
    .from("bookings")
    .select("id,customer_id,provider_id,status")
    .eq("id", bookingId)
    .maybeSingle();

  if (!booking) return Response.json({ error: "ไม่พบงานนี้" }, { status: 404 });

  const isParticipant =
    booking.customer_id === auth.userId || booking.provider_id === auth.userId;
  if (!isParticipant) return forbidden();

  if (!booking.provider_id) {
    return Response.json({ error: "งานนี้ยังไม่มีช่างรับงาน" }, { status: 400 });
  }
  if (booking.status === "cancelled") {
    return Response.json({ error: "งานนี้ถูกยกเลิกแล้ว" }, { status: 400 });
  }

  if (!process.env.DAILY_API_KEY) {
    return Response.json(
      { error: "ระบบโทรยังไม่พร้อมใช้งาน (ยังไม่ได้ตั้งค่า DAILY_API_KEY)" },
      { status: 503 },
    );
  }

  const name = roomNameForBooking(bookingId);
  const userName = auth.profile?.full_name?.trim() || "ผู้ใช้ FastHelp";

  // Reuse existing room
  const existing = await dailyFetch(`/rooms/${encodeURIComponent(name)}`, {
    method: "GET",
  });
  if (existing?.ok) {
    const room = (await existing.json().catch(() => null)) as DailyRoom | null;
    const url = room ? await roomUrl(room, name, userName) : null;
    if (url) return Response.json({ url, name });
  }

  // Create room
  const create = await dailyFetch("/rooms", {
    method: "POST",
    body: JSON.stringify({
      name,
      privacy: "private",
      properties: {
        enable_chat: true,
        enable_screenshare: false,
        start_video_off: true,
        start_audio_off: false,
        exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 30,
      },
    }),
  });

  if (!create) {
    return Response.json({ error: "ไม่สามารถเชื่อมต่อบริการโทรได้" }, { status: 503 });
  }

  const created = (await create.json().catch(() => null)) as
    | DailyRoom
    | { error?: string; info?: string }
    | null;

  if (create.ok && created && "url" in created && created.url) {
    const url = await roomUrl(created as DailyRoom, name, userName);
    if (url) return Response.json({ url, name });
  }

  // Race: room already exists
  if (create.status === 409) {
    const again = await dailyFetch(`/rooms/${encodeURIComponent(name)}`, {
      method: "GET",
    });
    const room = (await again?.json().catch(() => null)) as DailyRoom | null;
    const url = room ? await roomUrl(room, name, userName) : null;
    if (url) return Response.json({ url, name });
  }

  const message =
    (created &&
      typeof created === "object" &&
      "info" in created &&
      typeof created.info === "string" &&
      created.info) ||
    (created &&
      typeof created === "object" &&
      "error" in created &&
      typeof created.error === "string" &&
      created.error) ||
    "สร้างห้องโทรไม่สำเร็จ";
  return Response.json({ error: message }, { status: 502 });
}
