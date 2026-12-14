import "server-only";

/**
 * Application-level encryption (AES-256-GCM).
 *
 * Threat model: protects sensitive values if the database, a storage bucket or
 * a leaked anon key is exposed without server access. It is NOT end-to-end
 * encryption — the server holds the key and must decrypt data to render it.
 *
 * Key source: DATA_ENCRYPTION_KEY (32-byte base64/hex recommended; any string
 * of at least 16 characters is accepted and stretched with SHA-256).
 * Previous key(s) can be provided in DATA_ENCRYPTION_KEY_PREVIOUS
 * (comma-separated) so old rows stay readable after rotation.
 *
 * Ciphertext format (fields):  enc:v1:<keyId>:<iv>:<ciphertext>
 * Ciphertext format (files):   UTF-8 JSON envelope { v, kid, mime, iv, data }
 * Anything that does not start with the prefix is treated as legacy plaintext.
 */

export type EncryptionPurpose = "chat" | "verification" | "document";

const FIELD_PREFIX = "enc:v1:";
const FILE_VERSION = 1;
const HKDF_SALT = "fasthelp:encryption:v1";
const KEY_ENV = "DATA_ENCRYPTION_KEY";
const PREVIOUS_KEY_ENV = "DATA_ENCRYPTION_KEY_PREVIOUS";
const MIN_SECRET_LENGTH = 16;

type RawKey = { id: string; bytes: Uint8Array };

type KeyRing = { current: RawKey; previous: RawKey[] };

type FileEnvelope = {
  v: number;
  kid: string;
  mime: string;
  iv: string;
  data: string;
};

let cachedRing: { cacheKey: string; ring: KeyRing } | null = null;
let warnedMissingKey = false;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBytes(value: string): Uint8Array {
  return encoder.encode(value);
}

function toBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  for (let index = 0; index < bytes.length; index += 1) {
    binary += String.fromCharCode(bytes[index]);
  }
  return btoa(binary);
}

function toBase64Url(bytes: Uint8Array): string {
  return toBase64(bytes)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(padded, "base64"));
  }
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function fromBase64(value: string): Uint8Array {
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(value, "base64"));
  }
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

async function sha256(bytes: Uint8Array): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    bytes as unknown as BufferSource,
  );
  return new Uint8Array(digest);
}

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

/** Accepts 64-char hex, base64/base64url of 32 bytes, or any long passphrase. */
async function decodeSecret(secret: string): Promise<Uint8Array | null> {
  const value = secret.trim();
  if (value.length < MIN_SECRET_LENGTH) return null;

  if (/^[0-9a-fA-F]{64}$/.test(value)) {
    const bytes = new Uint8Array(32);
    for (let index = 0; index < 32; index += 1) {
      bytes[index] = parseInt(value.slice(index * 2, index * 2 + 2), 16);
    }
    return bytes;
  }

  if (/^[A-Za-z0-9+/_=-]+$/.test(value)) {
    try {
      const bytes = /[-_]/.test(value)
        ? fromBase64Url(value)
        : fromBase64(value);
      if (bytes.length === 32) return bytes;
    } catch {
      // not base64 — fall through to passphrase stretching
    }
  }

  return sha256(toBytes(`fasthelp:env-key:${value}`));
}

function keyIdFromBytes(bytes: Uint8Array): Promise<string> {
  // 8-byte fingerprint is enough to pick a key during rotation.
  return sha256(bytes).then((digest) => toBase64Url(digest.slice(0, 8)));
}

async function buildRing(): Promise<KeyRing | null> {
  const currentSecret = process.env[KEY_ENV] ?? "";
  const previousSecrets = (process.env[PREVIOUS_KEY_ENV] ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  const cacheKey = `${currentSecret}\u0000${previousSecrets.join("\u0000")}`;
  if (cachedRing && cachedRing.cacheKey === cacheKey) return cachedRing.ring;

  const currentBytes = await decodeSecret(currentSecret);
  if (!currentBytes) {
    cachedRing = null;
    return null;
  }

  const current: RawKey = {
    id: await keyIdFromBytes(currentBytes),
    bytes: currentBytes,
  };

  const previous: RawKey[] = [];
  for (const secret of previousSecrets) {
    const bytes = await decodeSecret(secret);
    if (!bytes) continue;
    previous.push({ id: await keyIdFromBytes(bytes), bytes });
  }

  const ring = { current, previous };
  cachedRing = { cacheKey, ring };
  return ring;
}

/** Clears memoized keys — only for tests after changing process.env. */
export function resetEncryptionCache(): void {
  cachedRing = null;
  warnedMissingKey = false;
}

export function isEncryptionConfigured(): boolean {
  const secret = process.env[KEY_ENV] ?? "";
  return secret.trim().length >= MIN_SECRET_LENGTH;
}

export async function encryptionKeyId(): Promise<string | null> {
  const ring = await buildRing();
  return ring?.current.id ?? null;
}

export function warnEncryptionDisabled(): void {
  if (warnedMissingKey || !process.env.NODE_ENV) return;
  warnedMissingKey = true;
  console.warn(
    "[fasthelp] DATA_ENCRYPTION_KEY is not set — sensitive fields are stored as plain text.",
  );
}

function deriveInfo(purpose: EncryptionPurpose): Uint8Array {
  return toBytes(`fasthelp:${purpose}:v1`);
}

async function aesKey(raw: RawKey, purpose: EncryptionPurpose) {
  const base = await crypto.subtle.importKey(
    "raw",
    raw.bytes as unknown as BufferSource,
    "HKDF",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: toBytes(HKDF_SALT) as unknown as BufferSource,
      info: deriveInfo(purpose) as unknown as BufferSource,
    },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

async function findKey(
  ring: KeyRing,
  id: string,
): Promise<RawKey | null> {
  if (ring.current.id === id) return ring.current;
  return ring.previous.find((key) => key.id === id) ?? null;
}

export async function encryptText(
  plain: string | null | undefined,
  purpose: EncryptionPurpose,
): Promise<string | null> {
  if (plain == null || plain === "") return plain ?? null;

  const ring = await buildRing();
  if (!ring) {
    warnEncryptionDisabled();
    return plain;
  }

  const iv = randomBytes(12);
  const key = await aesKey(ring.current, purpose);
  const cipher = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: iv as unknown as BufferSource,
      additionalData: deriveInfo(purpose) as unknown as BufferSource,
    },
    key,
    toBytes(plain) as unknown as BufferSource,
  );

  return `${FIELD_PREFIX}${ring.current.id}:${toBase64Url(iv)}:${toBase64Url(
    new Uint8Array(cipher),
  )}`;
}

export function isEncryptedText(value: string | null | undefined): boolean {
  return typeof value === "string" && value.startsWith(FIELD_PREFIX);
}

/** Returns legacy plaintext unchanged; throws if ciphertext cannot be opened. */
export async function decryptText(
  value: string | null | undefined,
  purpose: EncryptionPurpose,
): Promise<string | null> {
  if (value == null || value === "") return value ?? null;
  if (!isEncryptedText(value)) return value;

  const parts = value.slice(FIELD_PREFIX.length).split(":");
  if (parts.length !== 3) throw new Error("รูปแบบข้อมูลเข้ารหัสไม่ถูกต้อง");

  const [id, ivPart, dataPart] = parts;
  const ring = await buildRing();
  if (!ring) throw new Error("ยังไม่ได้ตั้งค่าคีย์เข้ารหัส");

  const raw = await findKey(ring, id);
  if (!raw) throw new Error(`ไม่พบคีย์เข้ารหัส (${id})`);

  const key = await aesKey(raw, purpose);
  const plain = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: fromBase64Url(ivPart) as unknown as BufferSource,
      additionalData: deriveInfo(purpose) as unknown as BufferSource,
    },
    key,
    fromBase64Url(dataPart) as unknown as BufferSource,
  );
  return decoder.decode(plain);
}

/** Never throws — returns fallback when a value cannot be decrypted. */
export async function safeDecryptText(
  value: string | null | undefined,
  purpose: EncryptionPurpose,
  fallback: string | null = null,
): Promise<string | null> {
  try {
    return await decryptText(value, purpose);
  } catch {
    return fallback;
  }
}

function sniffMime(bytes: Uint8Array): string {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  ) {
    return "image/webp";
  }
  if (bytes.length >= 4 && String.fromCharCode(...bytes.slice(0, 4)) === "%PDF") {
    return "application/pdf";
  }
  return "application/octet-stream";
}

export async function encryptFile(
  bytes: Uint8Array,
  mime: string,
  purpose: EncryptionPurpose = "document",
): Promise<Uint8Array> {
  const ring = await buildRing();
  if (!ring) {
    warnEncryptionDisabled();
    return bytes;
  }

  const iv = randomBytes(12);
  const key = await aesKey(ring.current, purpose);
  const cipher = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: iv as unknown as BufferSource,
      additionalData: deriveInfo(purpose) as unknown as BufferSource,
    },
    key,
    bytes as unknown as BufferSource,
  );

  const envelope: FileEnvelope = {
    v: FILE_VERSION,
    kid: ring.current.id,
    mime,
    iv: toBase64Url(iv),
    data: toBase64Url(new Uint8Array(cipher)),
  };
  return toBytes(JSON.stringify(envelope));
}

export async function isEncryptedFile(bytes: Uint8Array): Promise<boolean> {
  if (bytes.length < 2 || bytes[0] !== 0x7b) return false; // "{"
  try {
    const parsed = JSON.parse(decoder.decode(bytes)) as Partial<FileEnvelope>;
    return parsed.v === FILE_VERSION && typeof parsed.kid === "string";
  } catch {
    return false;
  }
}

export async function decryptFile(
  bytes: Uint8Array,
): Promise<{ bytes: Uint8Array; mime: string }> {
  if (!(await isEncryptedFile(bytes))) {
    // Legacy plaintext file uploaded before encryption was enabled.
    return { bytes, mime: sniffMime(bytes) };
  }

  const envelope = JSON.parse(decoder.decode(bytes)) as FileEnvelope;
  const ring = await buildRing();
  if (!ring) throw new Error("ยังไม่ได้ตั้งค่าคีย์เข้ารหัส");

  const raw = await findKey(ring, envelope.kid);
  if (!raw) throw new Error(`ไม่พบคีย์เข้ารหัส (${envelope.kid})`);

  const key = await aesKey(raw, "document");
  const plain = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: fromBase64Url(envelope.iv) as unknown as BufferSource,
      additionalData: deriveInfo("document") as unknown as BufferSource,
    },
    key,
    fromBase64Url(envelope.data) as unknown as BufferSource,
  );

  return {
    bytes: new Uint8Array(plain),
    mime: envelope.mime || sniffMime(new Uint8Array(plain)),
  };
}

export const ENCRYPTED_FIELD_PREFIX = FIELD_PREFIX;
