import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  deleteObjectsFromR2,
  getR2ObjectKeyFromPublicUrl,
  isR2Configured,
} from "@/lib/r2";

export const runtime = "nodejs";

type RecordConfig = {
  ownerColumn?: string;
  imageColumns: string[];
  allowedPrefixes: string[];
  adminOnly?: boolean;
};

const RECORDS: Record<string, RecordConfig> = {
  pilot_rigs: {
    ownerColumn: "pilot_id",
    imageColumns: ["photo_url"],
    allowedPrefixes: ["rigs/"],
  },
  gallery_items: {
    ownerColumn: "pilot_id",
    imageColumns: ["media_url", "thumbnail_url"],
    allowedPrefixes: ["gallery/"],
  },
  community_posts: {
    ownerColumn: "author_id",
    imageColumns: ["images"],
    allowedPrefixes: ["community/", "gallery/"],
  },
  hero_banners: {
    imageColumns: ["image_url"],
    allowedPrefixes: ["gallery/"],
    adminOnly: true,
  },
  news_posts: {
    imageColumns: ["cover_image"],
    allowedPrefixes: ["gallery/"],
    adminOnly: true,
  },
  events: {
    imageColumns: ["cover_image"],
    allowedPrefixes: ["gallery/"],
    adminOnly: true,
  },
  fly_spots: {
    imageColumns: ["cover_image"],
    allowedPrefixes: ["gallery/"],
    adminOnly: true,
  },
  seller_payouts: {
    imageColumns: ["transfer_proof_url"],
    allowedPrefixes: ["payout-proofs/"],
    adminOnly: true,
  },
  event_registration_forms: {
    imageColumns: ["payment_qr_url"],
    allowedPrefixes: ["gallery/"],
    adminOnly: true,
  },
  promotions: {
    imageColumns: ["image_url"],
    allowedPrefixes: ["gallery/"],
    adminOnly: true,
  },
};

function collectStrings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(collectStrings);
  return [];
}

export async function DELETE(req: Request) {
  if (!isSupabaseConfigured() || !isR2Configured()) {
    return NextResponse.json(
      { error: "Supabase dan Cloudflare R2 harus dikonfigurasi." },
      { status: 503 }
    );
  }

  const body = (await req.json().catch(() => null)) as {
    table?: string;
    id?: string;
  } | null;
  const table = body?.table?.trim() || "";
  const id = body?.id?.trim() || "";
  const config = RECORDS[table];
  if (!config || !id) {
    return NextResponse.json({ error: "Target penghapusan tidak valid." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  const isAdmin = (profile as { role?: string } | null)?.role === "admin";

  const { data: row, error: rowError } = await supabase
    .from(table)
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (rowError) return NextResponse.json({ error: rowError.message }, { status: 500 });
  if (!row) return NextResponse.json({ error: "Data tidak ditemukan." }, { status: 404 });

  if (
    config.adminOnly
      ? !isAdmin
      : !isAdmin && (!config.ownerColumn || row[config.ownerColumn] !== user.id)
  ) {
    return NextResponse.json({ error: "Tidak memiliki akses menghapus data ini." }, { status: 403 });
  }

  const { error: deleteError } = await supabase.from(table).delete().eq("id", id);
  if (deleteError) return NextResponse.json({ error: deleteError.message }, { status: 500 });

  let rowsForCleanup: Record<string, unknown>[] = [row];
  if (table === "community_posts") {
    const { data: posts } = await supabase
      .from("community_posts")
      .select("id, parent_id, images");
    const descendants = new Set([id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const post of (posts || []) as { id: string; parent_id: string | null; images: unknown }[]) {
        if (post.parent_id && descendants.has(post.parent_id) && !descendants.has(post.id)) {
          descendants.add(post.id);
          changed = true;
        }
      }
    }
    rowsForCleanup = (posts || []).filter((post) => descendants.has(post.id)) as Record<
      string,
      unknown
    >[];
  }

  const imageKeys = rowsForCleanup
    .flatMap((cleanupRow) => config.imageColumns.flatMap((column) => collectStrings(cleanupRow[column])))
    .map((url) => getR2ObjectKeyFromPublicUrl(url))
    .filter(
      (key): key is string =>
        typeof key === "string" && config.allowedPrefixes.some((prefix) => key.startsWith(prefix))
    );

  try {
    const deletedImages = await deleteObjectsFromR2(imageKeys);
    return NextResponse.json({ deleted: true, deletedImages });
  } catch (error) {
    console.error(`R2 cleanup error for ${table}:`, error);
    return NextResponse.json({
      deleted: true,
      deletedImages: 0,
      warning: "Data terhapus, tetapi sebagian gambar R2 belum berhasil dibersihkan.",
    });
  }
}
