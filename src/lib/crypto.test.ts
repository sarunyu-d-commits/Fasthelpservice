import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  decryptFile,
  decryptText,
  encryptFile,
  encryptText,
  encryptionKeyId,
  isEncryptedFile,
  isEncryptedText,
  resetEncryptionCache,
  safeDecryptText,
} from "./crypto";

const KEY_A = Buffer.alloc(32, 11).toString("base64");
const KEY_B = Buffer.alloc(32, 22).toString("base64");

function useKey(current: string | undefined, previous?: string) {
  if (current === undefined) delete process.env.DATA_ENCRYPTION_KEY;
  else process.env.DATA_ENCRYPTION_KEY = current;
  if (previous === undefined) delete process.env.DATA_ENCRYPTION_KEY_PREVIOUS;
  else process.env.DATA_ENCRYPTION_KEY_PREVIOUS = previous;
  resetEncryptionCache();
}

describe("field encryption", () => {
  beforeEach(() => useKey(KEY_A));

  it("round-trips Thai text and emoji", async () => {
    const plain = "สวัสดีครับ 🔧 ช่างจะถึงใน 15 นาที";
    const cipher = await encryptText(plain, "chat");
    expect(cipher).not.toBeNull();
    expect(isEncryptedText(cipher)).toBe(true);
    expect(cipher).not.toContain("สวัสดี");
    expect(await decryptText(cipher, "chat")).toBe(plain);
  });

  it("produces a different ciphertext for every call", async () => {
    const first = await encryptText("same", "chat");
    const second = await encryptText("same", "chat");
    expect(first).not.toBe(second);
  });

  it("passes legacy plaintext through unchanged", async () => {
    expect(await decryptText("ข้อความเก่า", "chat")).toBe("ข้อความเก่า");
    expect(isEncryptedText("ข้อความเก่า")).toBe(false);
  });

  it("binds ciphertext to its purpose", async () => {
    const cipher = await encryptText("secret", "chat");
    await expect(decryptText(cipher, "verification")).rejects.toThrow();
  });

  it("detects tampering", async () => {
    const cipher = (await encryptText("secret", "chat"))!;
    const tampered = cipher.slice(0, -2) + (cipher.endsWith("AA") ? "BB" : "AA");
    await expect(decryptText(tampered, "chat")).rejects.toThrow();
  });

  it("can decrypt values written with a previous key", async () => {
    const cipher = await encryptText("rotate me", "chat");
    useKey(KEY_B, KEY_A);
    expect(await decryptText(cipher, "chat")).toBe("rotate me");
    await expect(decryptText(cipher, "chat")).resolves.toBeTruthy();
    expect(await encryptionKeyId()).not.toBeNull();
  });

  it("fails to decrypt when the key is gone", async () => {
    const cipher = await encryptText("secret", "chat");
    useKey(KEY_B);
    await expect(decryptText(cipher, "chat")).rejects.toThrow(/ไม่พบคีย์/);
  });

  it("stores plaintext when no key is configured (graceful fallback)", async () => {
    useKey(undefined);
    expect(await encryptText("no key", "chat")).toBe("no key");
  });

  it("safeDecryptText never throws", async () => {
    const cipher = await encryptText("secret", "chat");
    useKey(KEY_B);
    expect(await safeDecryptText(cipher, "chat", "—")).toBe("—");
  });

  it("keeps empty values empty", async () => {
    expect(await encryptText("", "chat")).toBe("");
    expect(await encryptText(null, "chat")).toBeNull();
    expect(await decryptText(null, "chat")).toBeNull();
  });
});

describe("file encryption", () => {
  beforeEach(() => useKey(KEY_A));

  const png = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4, 5,
  ]);

  it("round-trips bytes and keeps the mime type", async () => {
    const encrypted = await encryptFile(png, "image/png");
    expect(await isEncryptedFile(encrypted)).toBe(true);
    const decrypted = await decryptFile(encrypted);
    expect(decrypted.mime).toBe("image/png");
    expect(Array.from(decrypted.bytes)).toEqual(Array.from(png));
  });

  it("reads legacy unencrypted images by sniffing the mime type", async () => {
    const decrypted = await decryptFile(png);
    expect(decrypted.mime).toBe("image/png");
    expect(Array.from(decrypted.bytes)).toEqual(Array.from(png));
  });

  it("rejects tampered envelopes", async () => {
    const encrypted = await encryptFile(png, "image/png");
    const parsed = JSON.parse(new TextDecoder().decode(encrypted));
    parsed.data = parsed.data.slice(0, -4) + "AAAA";
    const tampered = new TextEncoder().encode(JSON.stringify(parsed));
    await expect(decryptFile(tampered)).rejects.toThrow();
  });
});
