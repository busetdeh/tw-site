import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { ProductDetailClient } from "@/components/shop/product-detail-client";
import { MARKETPLACE_ITEMS, type MarketplaceItem } from "@/data/mock-data";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { Product, ProductVariant } from "@/types/database";

export const dynamic = "force-dynamic";

async function loadProductBySlug(slug: string): Promise<MarketplaceItem | null> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("products")
        .select("*, product_variants(*)")
        .eq("slug", slug)
        .eq("moderation_status", "approved")
        .eq("is_active", true)
        .maybeSingle();

      if (data) {
        const p = data as Product & { product_variants?: ProductVariant[] };
        const { data: seller } = await supabase
          .from("public_pilots")
          .select("callsign, city_name, seller_type, store_name")
          .eq("id", p.seller_id)
          .maybeSingle();

        const sellerRow = seller as {
          callsign: string;
          city_name: string | null;
          seller_type?: "pilot" | "store" | null;
          store_name?: string | null;
        } | null;

        const isOfficial =
          p.listing_type === "official_merch" || p.listing_type === "rental";
        const sellerType: "pilot" | "store" = isOfficial
          ? "store"
          : sellerRow?.seller_type === "store"
            ? "store"
            : "pilot";
        const displaySellerName = isOfficial
          ? "Official TW"
          : sellerType === "store" && sellerRow?.store_name
            ? sellerRow.store_name
            : sellerRow?.callsign
              ? `@${sellerRow.callsign}`
              : "TW Member";

        const images = p.images?.length ? p.images : ["/images/shop/image_3.png"];
        const variants = (p.product_variants ?? [])
          .map((v) => v.label)
          .filter((lbl) => lbl && lbl !== "Default");
        const stock = (p.product_variants ?? []).reduce(
          (sum, v) => sum + (v.stock ?? 0),
          0
        );

        return {
          slug: p.slug,
          title: p.name,
          listingType: p.listing_type,
          category:
            p.listing_type === "official_merch"
              ? "Official Merch"
              : p.listing_type === "rental"
                ? "Streamer Gear Rental"
                : "FPV Sparepart",
          condition: p.condition === "used" ? "Used" : "New",
          price: p.base_price,
          depositAmount: p.deposit_amount > 0 ? p.deposit_amount : undefined,
          stock: stock || 1,
          sellerName: displaySellerName,
          sellerCallsign: isOfficial ? "official-tw" : sellerRow?.callsign || undefined,
          sellerType,
          storeName: isOfficial ? "Official TW Store" : sellerRow?.store_name || undefined,
          originCity: p.origin_city_name || sellerRow?.city_name || "Indonesia",
          weightGrams: p.weight_grams,
          image: images[0],
          gallery: images,
          variants: variants.length > 0 ? variants : undefined,
          description:
            p.description || "Verified listing on the Throttle Warriors community marketplace.",
          specs: Object.entries(p.specs || {}).map(([label, value]) => ({
            label,
            value: String(value),
          })),
        };
      }
    } catch {
      // fall through to demo catalog
    }
  }

  return MARKETPLACE_ITEMS.find((i) => i.slug === slug) ?? null;
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = await loadProductBySlug(slug);
  if (!item) notFound();

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 lg:px-6 py-6 sm:py-8 lg:py-12 flex flex-col gap-5 sm:gap-6">
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/shop"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Marketplace
          </Link>
          <span className="text-xs text-on-surface-muted uppercase tracking-wider">
            {item.category}
          </span>
        </div>
        <ProductDetailClient item={item} />
      </main>
      <Footer />
    </div>
  );
}
