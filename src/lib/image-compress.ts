"use client";

/**
 * Browser-side downscale so phone photos fit through server actions and the
 * Supabase storage size limit after encryption (base64 adds ~33%).
 */
export async function compressImageFile(
  file: File | Blob,
  { maxBytes, maxEdge }: { maxBytes: number; maxEdge: number },
): Promise<File | Blob> {
  if (file.size <= maxBytes) return file;
  if (typeof document === "undefined") return file;

  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const compressed = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.82),
    );
    return compressed && compressed.size < file.size ? compressed : file;
  } catch {
    return file;
  }
}
