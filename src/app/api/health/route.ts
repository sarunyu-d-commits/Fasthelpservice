import { encryptionKeyId, isEncryptionConfigured } from "@/lib/crypto";

export const dynamic = "force-dynamic";

/**
 * Public health/status probe used to confirm that a deployment actually picked
 * up its environment variables (e.g. DATA_ENCRYPTION_KEY after a redeploy).
 * It never returns secrets — only whether encryption is on and the public key id.
 */
export async function GET() {
  const encryptionEnabled = isEncryptionConfigured();

  return Response.json(
    {
      ok: true,
      commit: process.env.VERCEL_GIT_COMMIT_SHA ?? null,
      environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? null,
      encryption: {
        enabled: encryptionEnabled,
        keyId: encryptionEnabled ? await encryptionKeyId() : null,
      },
    },
    { headers: { "cache-control": "no-store" } },
  );
}
