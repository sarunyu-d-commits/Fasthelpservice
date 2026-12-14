import { forbidden, getApiAuth, unauthorized, type ApiAuth } from "@/lib/api-auth";
import { decryptFile, encryptFile } from "@/lib/crypto";

export const dynamic = "force-dynamic";

const MAX_BYTES = 3 * 1024 * 1024;
const DOCUMENT_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const PATH_PATTERN =
  /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/[A-Za-z0-9._-]+$/i;

async function canAccess(auth: ApiAuth, bookingId: string) {
  const { data } = await auth.supabase
    .from("bookings")
    .select("id,customer_id,provider_id")
    .eq("id", bookingId)
    .maybeSingle();

  return Boolean(
    data &&
      (data.customer_id === auth.userId || data.provider_id === auth.userId),
  );
}

/** Encrypts and stores a chat image (booking participants only). */
export async function POST(request: Request) {
  const auth = await getApiAuth(request);
  if (!auth) return unauthorized();

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "invalid_form" }, { status: 400 });
  }

  const bookingId = String(form.get("booking_id") ?? "");
  if (!PATH_PATTERN.test(`${bookingId}/${auth.userId}/x`)) {
    return Response.json({ error: "ไม่พบรายการจอง" }, { status: 400 });
  }
  if (!(await canAccess(auth, bookingId))) return forbidden();

  const file = form.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "ไม่พบไฟล์รูปภาพ" }, { status: 400 });
  }

  const declared = String(form.get("mimeType") ?? "");
  const mime = DOCUMENT_TYPES[file.type] ? file.type : declared;
  const extension = DOCUMENT_TYPES[mime];
  if (!extension) {
    return Response.json(
      { error: "รองรับเฉพาะรูปภาพ JPG, PNG และ WEBP" },
      { status: 400 },
    );
  }
  if (file.size === 0) {
    return Response.json({ error: "ไฟล์รูปภาพว่างเปล่า" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return Response.json({ error: "ขนาดรูปต้องไม่เกิน 3 MB" }, { status: 413 });
  }

  const encrypted = await encryptFile(
    new Uint8Array(await file.arrayBuffer()),
    mime,
  );
  const path = `${bookingId}/${auth.userId}/${crypto.randomUUID()}.${extension}.enc`;

  const { error } = await auth.supabase.storage
    .from("chat-images")
    .upload(path, encrypted, {
      cacheControl: "3600",
      contentType: mime,
      upsert: false,
    });

  if (error) {
    return Response.json(
      { error: "อัปโหลดรูปไม่สำเร็จ กรุณาลองใหม่" },
      { status: 500 },
    );
  }
  return Response.json({ path });
}

/** Streams a decrypted chat image to a booking participant. */
export async function GET(request: Request) {
  const auth = await getApiAuth(request);
  if (!auth) return unauthorized();

  const path = new URL(request.url).searchParams.get("path") ?? "";
  const match = PATH_PATTERN.exec(path);
  if (!match) return Response.json({ error: "not_found" }, { status: 404 });

  const bookingId = match[1];
  if (!(await canAccess(auth, bookingId))) return forbidden();

  const { data: object, error } = await auth.supabase.storage
    .from("chat-images")
    .download(path);

  if (error || !object) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }

  let decrypted: { bytes: Uint8Array; mime: string };
  try {
    decrypted = await decryptFile(new Uint8Array(await object.arrayBuffer()));
  } catch {
    return Response.json(
      { error: "ไม่สามารถถอดรหัสรูปได้ (คีย์อาจถูกเปลี่ยน)" },
      { status: 500 },
    );
  }

  return new Response(decrypted.bytes as unknown as BodyInit, {
    headers: {
      "Content-Type": decrypted.mime,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
