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
    return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as { productId?: string } | null;
  const productId = body?.productId?.trim();
  if (!productId) {
    return NextResponse.json({ error: "Product ID wajib diisi." }, { status: 400 });
  }

  const { data: product, error: productError } = await supabase
    .from("products")
    .select("id, seller_id, images")
    .eq("id", productId)
    .maybeSingle();
  if (productError) {
    return NextResponse.json({ error: productError.message }, { status: 500 });
  }
  if (!product) {
    return NextResponse.json({ error: "Produk tidak ditemukan." }, { status: 404 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  const isAdmin = (profile as { role?: string } | null)?.role === "admin";
  if (!isAdmin && product.seller_id !== user.id) {
    return NextResponse.json({ error: "Tidak memiliki akses menghapus produk ini." }, { status: 403 });
  }

  const { error: deleteError } = await supabase
    .from("products")
    .delete()
    .eq("id", productId);
  if (deleteError) {
    return NextResponse.json({ error: deleteError.message }, { status: 500 });
  }

  const imageKeys = (Array.isArray(product.images) ? product.images : [])
    .map((image) => (typeof image === "string" ? getR2ObjectKeyFromPublicUrl(image) : null))
    .filter(
      (key): key is string =>
        typeof key === "string" && key.startsWith("products/")
    );

  try {
    const deletedImages = await deleteObjectsFromR2(imageKeys);
    return NextResponse.json({ deleted: true, deletedImages });
  } catch (error) {
    console.error("R2 product image cleanup error:", error);
    return NextResponse.json(
      {
        deleted: true,
        deletedImages: 0,
        warning: "Produk terhapus, tetapi gambar R2 belum berhasil dibersihkan.",
      },
      { status: 200 }
    );
  }
}
