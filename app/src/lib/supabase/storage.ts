import { createClient } from "./client";

export type StorageBucket =
  | "avatars"
  | "rigs"
  | "products"
  | "gallery"
  | "payout-proofs";

interface CompressOptions {
  maxWidth?: number;
  quality?: number;
}

/**
 * Kompres gambar di sisi browser ke format WebP sebelum upload ke Supabase Storage
 * untuk menghemat kuota storage & egress bandwidth.
 */
export async function compressImageToWebP(
  file: File,
  { maxWidth = 1280, quality = 0.82 }: CompressOptions = {}
): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/webp") {
    return file;
  }

  const bitmap = await createImageBitmap(file);
  const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
  const targetWidth = Math.round(bitmap.width * scale);
  const targetHeight = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) return file;

  ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/webp", quality)
  );

  if (!blob) return file;

  const cleanName = file.name.replace(/\.[^.]+$/, "") || "upload";
  return new File([blob], `${cleanName}.webp`, { type: "image/webp" });
}

/**
 * Upload file ke folder `{userId}/...` agar lolos kebijakan RLS Storage.
 */
export async function uploadUserImage(
  bucket: Exclude<StorageBucket, "payout-proofs">,
  userId: string,
  file: File,
  options?: CompressOptions
): Promise<{ path: string; publicUrl: string }> {
  const supabase = createClient();
  const webpFile = await compressImageToWebP(file, options);
  const path = `${userId}/${Date.now()}-${webpFile.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;

  const { error } = await supabase.storage.from(bucket).upload(path, webpFile, {
    contentType: webpFile.type,
    upsert: false,
  });

  if (error) throw error;

  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return { path, publicUrl: data.publicUrl };
}
