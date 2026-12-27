export type StorageBucket =
  | "avatars"
  | "rigs"
  | "products"
  | "gallery"
  | "community"
  | "payout-proofs"
  | "payment-proofs"
  | "payments";

export interface CompressOptions {
  /** Lebar maksimum gambar dalam piksel (default: 1280) */
  maxWidth?: number;
  /** Tinggi maksimum gambar dalam piksel (default: 1280) */
  maxHeight?: number;
  /** Kualitas awal WebP 0..1 (default: 0.82) */
  quality?: number;
  /** Target ukuran maksimum dalam KB; kualitas diturunkan bertahap bila perlu (default: 350) */
  maxSizeKB?: number;
}

const SKIP_TYPES = new Set(["image/svg+xml", "image/gif"]);

/**
 * Kompres & ubah gambar ke format WebP langsung di browser sebelum upload
 * ke Supabase Storage. Tidak menambah bundle library eksternal.
 */
export async function compressImageToWebP(
  file: File,
  {
    maxWidth = 1280,
    maxHeight = 1280,
    quality = 0.82,
    maxSizeKB = 350,
  }: CompressOptions = {}
): Promise<File> {
  if (
    typeof window === "undefined" ||
    !file.type.startsWith("image/") ||
    SKIP_TYPES.has(file.type)
  ) {
    return file;
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file;
  }

  const maxBytes = maxSizeKB * 1024;
  const needsResize = bitmap.width > maxWidth || bitmap.height > maxHeight;

  // Jika sudah WebP, dimensinya sudah sesuai, dan ukurannya sudah di bawah target -> langsung pakai
  if (file.type === "image/webp" && !needsResize && file.size <= maxBytes) {
    bitmap.close();
    return file;
  }

  const scale = Math.min(1, maxWidth / bitmap.width, maxHeight / bitmap.height);
  const targetWidth = Math.max(1, Math.round(bitmap.width * scale));
  const targetHeight = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }

  ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
  bitmap.close();

  const encode = (q: number) =>
    new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", q)
    );

  let currentQuality = quality;
  let blob = await encode(currentQuality);
  while (blob && blob.size > maxBytes && currentQuality > 0.5) {
    currentQuality = Math.max(0.5, Number((currentQuality - 0.1).toFixed(2)));
    const next = await encode(currentQuality);
    if (!next) break;
    blob = next;
  }

  if (!blob) return file;

  // Jangan gunakan hasil kompres jika file asli sudah WebP dan lebih kecil
  if (file.type === "image/webp" && blob.size >= file.size) {
    return file;
  }

  const cleanName = file.name.replace(/\.[^.]+$/, "") || "upload";
  return new File([blob], `${cleanName}.webp`, { type: "image/webp" });
}

/**
 * Upload gambar ke Cloudflare R2 lewat `/api/upload` (dengan kompresi WebP otomatis di browser).
 * R2 wajib dikonfigurasi; Supabase Storage tidak digunakan sebagai fallback.
 */
export async function uploadStorageImage(
  bucket: StorageBucket,
  folder: string,
  file: File,
  options?: CompressOptions & { upsert?: boolean }
): Promise<{ path: string; publicUrl: string; compressedFile: File }> {
  const compressedFile = await compressImageToWebP(file, options);

  // 1. Prioritas utama: Cloudflare R2 via server route handler
  if (typeof window !== "undefined") {
    const formData = new FormData();
    formData.append("file", compressedFile);
    formData.append("bucket", bucket);
    formData.append("folder", folder);

    const res = await fetch("/api/upload", {
      method: "POST",
      body: formData,
    });

    if (res.ok) {
      const json = (await res.json()) as { path: string; publicUrl: string };
      return {
        path: json.path,
        publicUrl: json.publicUrl,
        compressedFile,
      };
    }

    const errJson = (await res.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(errJson?.error || "Gagal mengunggah gambar ke Cloudflare R2.");
  }

  throw new Error("Upload gambar hanya tersedia melalui Cloudflare R2.");
}

/**
 * Upload gambar milik user ke folder `{userId}/...` agar lolos kebijakan RLS Storage.
 */
export async function uploadUserImage(
  bucket: Exclude<StorageBucket, "payout-proofs" | "payments">,
  userId: string,
  file: File,
  options?: CompressOptions
): Promise<{ path: string; publicUrl: string }> {
  const { path, publicUrl } = await uploadStorageImage(
    bucket,
    userId,
    file,
    options
  );
  return { path, publicUrl };
}

export type StorageRecordTable =
  | "pilot_rigs"
  | "gallery_items"
  | "community_posts"
  | "hero_banners"
  | "news_posts"
  | "events"
  | "fly_spots"
  | "seller_payouts"
  | "event_registration_forms"
  | "promotions";

export async function deleteStorageRecord(
  table: StorageRecordTable,
  id: string
): Promise<{ warning?: string }> {
  const res = await fetch("/api/storage/delete-record", {
    method: "DELETE",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ table, id }),
  });
  const payload = (await res.json().catch(() => null)) as {
    error?: string;
    warning?: string;
  } | null;
  if (!res.ok) throw new Error(payload?.error || "Gagal menghapus data.");
  return { warning: payload?.warning };
}
