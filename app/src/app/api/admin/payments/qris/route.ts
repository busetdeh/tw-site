import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  deleteObjectsFromR2,
  getR2ObjectKeyFromPublicUrl,
  isR2Configured,
} from "@/lib/r2";

export const runtime = "nodejs";

export async function DELETE(req: Request) {
  if (!isSupabaseConfigured() || !isR2Configured()) {
    return NextResponse.json(
      { error: "Supabase dan Cloudflare R2 harus dikonfigurasi." },
      { status: 503 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { error: "Silakan login terlebih dahulu." },
      { status: 401 }
    );
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  const isAdmin = (profile as { role?: string } | null)?.role === "admin";
  if (!isAdmin) {
    return NextResponse.json(
      { error: "Hanya admin yang dapat menghapus gambar QRIS." },
      { status: 403 }
    );
  }

  const body = (await req.json().catch(() => null)) as {
    imageUrl?: string;
  } | null;
  const imageUrl = body?.imageUrl?.trim() || "";
  if (!imageUrl) {
    return NextResponse.json(
      { error: "URL gambar QRIS wajib diisi." },
      { status: 400 }
    );
  }

  const key = getR2ObjectKeyFromPublicUrl(imageUrl);
  if (!key) {
    return NextResponse.json({ deleted: false, deletedImages: 0 });
  }

  // Izinkan penghapusan otomatis untuk object di folder payments/, atau asset
  // lama di gallery/ hanya jika tidak lagi dipakai oleh payment_settings.
  const isPaymentAsset = key.startsWith("payments/");
  let canDeleteLegacy = false;
  if (!isPaymentAsset && key.startsWith("gallery/")) {
    const { data: current } = await supabase
      .from("payment_settings")
      .select("qris_image_url")
      .eq("id", "global")
      .maybeSingle();
    const currentUrl =
      (current as { qris_image_url?: string | null } | null)?.qris_image_url ||
      "";
    canDeleteLegacy = currentUrl !== imageUrl;
  }

  if (!isPaymentAsset && !canDeleteLegacy) {
    return NextResponse.json(
      { error: "Object R2 bukan aset pembayaran yang dapat dihapus." },
      { status: 400 }
    );
  }

  try {
    const deletedImages = await deleteObjectsFromR2([key]);
    return NextResponse.json({ deleted: true, deletedImages });
  } catch (error) {
    console.error("R2 QRIS cleanup error:", error);
    return NextResponse.json(
      {
        deleted: false,
        deletedImages: 0,
        warning: "Gambar QRIS lama di Cloudflare R2 belum berhasil dibersihkan.",
      },
      { status: 200 }
    );
  }
}
