import "server-only";

import {
  decryptText,
  encryptText,
  safeDecryptText,
  type EncryptionPurpose,
} from "./crypto";
import type { Message, ProviderVerification } from "./types";

const CHAT: EncryptionPurpose = "chat";
const VERIFICATION: EncryptionPurpose = "verification";

export const UNDECRYPTABLE_TEXT = "[ไม่สามารถถอดรหัสข้อความนี้ได้]";

/** Encrypts the free-text fields of a chat message before insert. */
export async function encryptChatFields(input: {
  body: string;
  locationLabel: string | null;
}): Promise<{ body: string; location_label: string | null }> {
  const [body, locationLabel] = await Promise.all([
    encryptText(input.body, CHAT),
    encryptText(input.locationLabel, CHAT),
  ]);
  return { body: body ?? "", location_label: locationLabel };
}

/** Decrypts a message row for rendering. Never throws. */
export async function decryptMessageRow(row: Message): Promise<Message> {
  const [body, locationLabel] = await Promise.all([
    safeDecryptText(row.body, CHAT, UNDECRYPTABLE_TEXT),
    safeDecryptText(row.location_label, CHAT, null),
  ]);
  return {
    ...row,
    body: body ?? "",
    location_label: locationLabel,
  };
}

export async function encryptVerificationFields(input: {
  legalName: string;
  phone: string;
  note?: string | null;
}): Promise<{ legal_name: string; phone: string; note: string | null }> {
  const [legalName, phone, note] = await Promise.all([
    encryptText(input.legalName, VERIFICATION),
    encryptText(input.phone, VERIFICATION),
    encryptText(input.note ?? null, VERIFICATION),
  ]);
  return {
    legal_name: legalName ?? "",
    phone: phone ?? "",
    note: note ?? null,
  };
}

/** Decrypts verification PII for provider/admin views. Never throws. */
export async function decryptVerificationRow<T extends ProviderVerification>(
  row: T,
): Promise<T> {
  const [legalName, phone, note] = await Promise.all([
    safeDecryptText(row.legal_name, VERIFICATION, "—"),
    safeDecryptText(row.phone, VERIFICATION, "—"),
    safeDecryptText(row.note, VERIFICATION, null),
  ]);
  return { ...row, legal_name: legalName ?? "—", phone: phone ?? "—", note };
}

/** Used by scripts/tests that need the raw value for verification. */
export { decryptText };
