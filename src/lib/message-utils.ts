import type { Message } from "./types";

export function normalizeMessage(row: Record<string, unknown>): Message {
  return {
    ...(row as unknown as Message),
    message_type: (row.message_type as Message["message_type"]) ?? "text",
    body: typeof row.body === "string" ? row.body : "",
    latitude: (row.latitude as number | null) ?? null,
    longitude: (row.longitude as number | null) ?? null,
    location_label: (row.location_label as string | null) ?? null,
    image_path: (row.image_path as string | null) ?? null,
    expires_at: (row.expires_at as string | null) ?? null,
  };
}
