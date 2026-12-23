import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { isR2Configured, uploadBufferToR2 } from "@/lib/r2";

export const runtime = "nodejs";

const ALLOWED_BUCKETS = new Set([
  "avatars",
  "rigs",
  "products",
  "gallery",
  "community",
  "payout-proofs",
  "payment-proofs",
  "payments",
]);

const ALLOWED_MIME_TYPES = new Set([
  "image/webp",
  "image/jpeg",
  "image/png",
  "image/gif",
]);

const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MB safety cap (client already compresses to WebP)

function sanitizeSegment(input: string): string {
  return input.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/\.{2,}/g, "_");
}

export async function POST(req: Request) {
  if (!isR2Configured()) {
    return NextResponse.json(
      { error: "Cloudflare R2 belum dikonfigurasi." },
      { status: 503 }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase auth belum dikonfigurasi." },
      { status: 503 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "Silakan login terlebih dahulu untuk mengunggah gambar." },
      { status: 401 }
    );
  }

  const formData = await req.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json(
      { error: "Format upload tidak valid." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  const rawBucket = String(formData.get("bucket") || "gallery").trim();
  const rawFolder = String(formData.get("folder") || user.id).trim();

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "File gambar tidak ditemukan." },
      { status: 400 }
    );
  }

  if (!ALLOWED_BUCKETS.has(rawBucket)) {
    return NextResponse.json(
      { error: "Kategori bucket tidak diizinkan." },
      { status: 400 }
    );
  }

  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: "Format file tidak didukung. Gunakan WebP, JPG, PNG, atau GIF." },
      { status: 400 }
    );
  }

  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { error: "Ukuran file melebihi batas maksimal 8 MB." },
      { status: 400 }
    );
  }

  // Enforce admin-only access for payout proofs & payment assets, and safe folder scoping for regular members
  const isAdminOnlyBucket =
    rawBucket === "payout-proofs" || rawBucket === "payments";
  let isAdmin = false;
  if (isAdminOnlyBucket || rawFolder !== user.id) {
    const { data: profileData } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    isAdmin = (profileData as { role?: string } | null)?.role === "admin";
  }

  if (isAdminOnlyBucket && !isAdmin) {
    return NextResponse.json(
      {
        error:
          rawBucket === "payments"
            ? "Hanya admin yang dapat mengunggah gambar pembayaran QRIS."
            : "Hanya admin yang dapat mengunggah bukti payout.",
      },
      { status: 403 }
    );
  }

  const safeFolder = isAdmin ? sanitizeSegment(rawFolder || user.id) : user.id;
  const safeName = sanitizeSegment(file.name || "image.webp");
  const key = `${rawBucket}/${safeFolder}/${Date.now()}-${safeName}`;

  try {
    const arrayBuffer = await file.arrayBuffer();
    const uploaded = await uploadBufferToR2({
      key,
      body: Buffer.from(arrayBuffer),
      contentType: file.type,
    });

    return NextResponse.json({
      path: uploaded.key,
      publicUrl: uploaded.publicUrl,
      provider: "r2",
    });
  } catch (err) {
    console.error("R2 upload error:", err);
    return NextResponse.json(
      { error: "Gagal mengunggah gambar ke Cloudflare R2." },
      { status: 500 }
    );
  }
}
