import { forbidden, getApiAuth, unauthorized } from "@/lib/api-auth";
import { decryptFile, encryptFile } from "@/lib/crypto";

export const dynamic = "force-dynamic";

const MAX_BYTES = 3 * 1024 * 1024;
const DOCUMENT_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** Encrypts and stores the ID-card image (provider only). */
export async function POST(request: Request) {
  const auth = await getApiAuth(request);
  if (!auth) return unauthorized();
  if (auth.profile?.role !== "provider") return forbidden();

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "invalid_form" }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "ไม่พบไฟล์เอกสาร" }, { status: 400 });
  }

  // React Native blobs often arrive without a mime type, so the client also
  // declares the picker's mime type. It is validated against the allowlist.
  const declared = String(form.get("mimeType") ?? "");
  const mime = DOCUMENT_TYPES[file.type] ? file.type : declared;
  const extension = DOCUMENT_TYPES[mime];
  if (!extension) {
    return Response.json(
      { error: "รองรับเฉพาะไฟล์ JPG, PNG หรือ WebP" },
      { status: 400 },
    );
  }
  if (file.size === 0) {
    return Response.json({ error: "ไฟล์เอกสารว่างเปล่า" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return Response.json(
      { error: "รูปบัตรประชาชนต้องมีขนาดไม่เกิน 3MB" },
      { status: 413 },
    );
  }

  const encrypted = await encryptFile(
    new Uint8Array(await file.arrayBuffer()),
    mime,
  );
  const path = `${auth.userId}/${crypto.randomUUID()}.${extension}.enc`;

  const { error } = await auth.supabase.storage
    .from("verification-docs")
    .upload(path, encrypted, {
      cacheControl: "3600",
      // The bucket only allows image mime types; these bytes are an encrypted
      // envelope and are never exposed directly.
      contentType: mime,
      upsert: false,
    });

  if (error) {
    return Response.json(
      {
        error:
          "อัปโหลดเอกสารไม่สำเร็จ — ตรวจสอบว่ารัน SQL ระบบยืนยันตัวตนแล้ว",
      },
      { status: 500 },
    );
  }

  return Response.json({ path });
}

/** Streams a decrypted document to its owner or an admin. */
export async function GET(request: Request) {
  const auth = await getApiAuth(request);
  if (!auth) return unauthorized();

  const id = new URL(request.url).searchParams.get("id");
  if (!id) return Response.json({ error: "missing_id" }, { status: 400 });

  const { data: row } = await auth.supabase
    .from("provider_verifications")
    .select("id,provider_id,id_card_path")
    .eq("id", id)
    .maybeSingle();

  if (!row) return Response.json({ error: "not_found" }, { status: 404 });

  const isAdmin = auth.profile?.role === "admin";
  if (!isAdmin && row.provider_id !== auth.userId) return forbidden();

  const { data: object, error } = await auth.supabase.storage
    .from("verification-docs")
    .download(row.id_card_path);

  if (error || !object) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }

  let decrypted: { bytes: Uint8Array; mime: string };
  try {
    decrypted = await decryptFile(new Uint8Array(await object.arrayBuffer()));
  } catch {
    return Response.json(
      { error: "ไม่สามารถถอดรหัสเอกสารได้ (คีย์อาจถูกเปลี่ยน)" },
      { status: 500 },
    );
  }

  return new Response(decrypted.bytes as unknown as BodyInit, {
    headers: {
      "Content-Type": decrypted.mime,
      "Content-Disposition": `inline; filename="verification-${id}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
