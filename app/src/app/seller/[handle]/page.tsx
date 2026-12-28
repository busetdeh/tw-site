import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, BadgeCheck, MapPin, ShieldCheck, Store, User } from "lucide-react";
import { notFound } from "next/navigation";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import {
  SellerCatalogClient,
  type SellerCatalogProduct,
} from "@/components/seller/seller-catalog-client";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { Product, SellerType } from "@/types/database";

export const dynamic = "force-dynamic";

interface SellerProfileData {
  id: string;
  callsign: string;
  displayName: string;
  fullName: string;
  sellerType: SellerType;
  avatarUrl: string;
  city: string;
  specialty: string;
  bio: string;
  verified: boolean;
  items: SellerCatalogProduct[];
}

async function loadSellerCatalog(handle: string): Promise<SellerProfileData | null> {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();

  if (handle.toLowerCase() === "official-tw") {
    const { data: prodsData } = await supabase
      .from("products")
      .select("*, product_variants(stock)")
      .in("listing_type", ["official_merch", "rental"])
      .eq("moderation_status", "approved")
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    const items: SellerCatalogProduct[] = (
      (prodsData ?? []) as (Product & { product_variants?: { stock: number }[] })[]
    ).map((item) => {
      const stock = (item.product_variants ?? []).reduce(
        (sum, v) => sum + (v.stock ?? 0),
        0
      );
      return {
        id: item.id,
        slug: item.slug,
        title: item.name,
        listingType: item.listing_type,
        condition: item.condition === "used" ? "Used" : "New",
        price: item.base_price,
        depositAmount: item.deposit_amount > 0 ? item.deposit_amount : undefined,
        stock: stock || 1,
        originCity: item.origin_city_name || "Jakarta Selatan",
        image: item.images?.[0] || "/images/shop/image_3.png",
        createdAt: item.created_at,
      };
    });

    return {
      id: "official-tw",
      callsign: "official-tw",
      displayName: "Official TW Store",
      fullName: "Throttle Warriors",
      sellerType: "store",
      avatarUrl: "/images/logo-throttle-warriors.jpg",
      city: "Jakarta Selatan",
      specialty: "Official Merch & Gear Rental",
      bio: "Etalase resmi Throttle Warriors untuk official merchandise dan penyewaan perlengkapan livestreaming FPV.",
      verified: true,
      items,
    };
  }

  const { data: p } = await supabase
    .from("public_pilots")
    .select("*")
    .ilike("callsign", handle)
    .maybeSingle();

  if (!p) return null;

  const row = p as {
    id: string;
    callsign: string;
    full_name: string | null;
    avatar_url: string | null;
    city_name: string | null;
    specialty: string | null;
    bio: string | null;
    is_seller_verified: boolean;
    seller_type?: SellerType | null;
    store_name?: string | null;
  };

  const { data: prodsData } = await supabase
    .from("products")
    .select("*, product_variants(stock)")
    .eq("seller_id", row.id)
    .eq("moderation_status", "approved")
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  const sellerType: SellerType = row.seller_type === "store" ? "store" : "pilot";
  const displayName =
    sellerType === "store" && row.store_name
      ? row.store_name
      : `@${row.callsign.toUpperCase()}`;

  const items: SellerCatalogProduct[] = (
    (prodsData ?? []) as (Product & { product_variants?: { stock: number }[] })[]
  ).map((item) => {
    const stock = (item.product_variants ?? []).reduce(
      (sum, v) => sum + (v.stock ?? 0),
      0
    );
    return {
      id: item.id,
      slug: item.slug,
      title: item.name,
      listingType: item.listing_type,
      condition: item.condition === "used" ? "Used" : "New",
      price: item.base_price,
      depositAmount: item.deposit_amount > 0 ? item.deposit_amount : undefined,
      stock: stock || 1,
      originCity: item.origin_city_name || row.city_name || "Indonesia",
      image: item.images?.[0] || "/images/shop/image_3.png",
      createdAt: item.created_at,
    };
  });

  return {
    id: row.id,
    callsign: row.callsign,
    displayName,
    fullName: row.full_name || row.callsign,
    sellerType,
    avatarUrl: row.avatar_url || "/images/pilots/image_1.png",
    city: row.city_name || "Indonesia",
    specialty: row.specialty || (sellerType === "store" ? "Toko Mitra" : "FPV Pilot"),
    bio:
      row.bio ||
      (sellerType === "store"
        ? "Toko mitra resmi yang menitip jual produk FPV di Throttle Warriors Marketplace."
        : "Pilot komunitas Throttle Warriors yang menjual gear & sparepart FPV."),
    verified: Boolean(row.is_seller_verified),
    items,
  };
}

export default async function SellerCatalogPage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  const seller = await loadSellerCatalog(handle);
  if (!seller) notFound();

  const totalStock = seller.items.reduce((sum, i) => sum + i.stock, 0);

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 lg:px-6 py-6 sm:py-8 lg:py-12 flex flex-col gap-6 sm:gap-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/shop"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Marketplace
          </Link>

          {seller.sellerType === "pilot" && (
            <Link
              href={`/pilots/${encodeURIComponent(seller.callsign)}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-outline-strong hover:border-secondary text-xs font-semibold uppercase tracking-wider text-on-surface transition-colors"
            >
              <User className="w-3.5 h-3.5" />
              Lihat Profil &amp; Rig Pilot
            </Link>
          )}
        </div>

        {/* Store / Pilot Catalog Header */}
        <section className="relative overflow-hidden rounded-md bg-surface-container border border-outline p-5 sm:p-8 flex flex-col md:flex-row md:items-center gap-5 sm:gap-6">
          <div className="relative w-20 h-20 sm:w-28 sm:h-28 rounded-md overflow-hidden border-2 border-primary shrink-0 bg-surface-deep">
            <Image
              src={seller.avatarUrl}
              alt={seller.displayName}
              fill
              sizes="112px"
              unoptimized={seller.avatarUrl.startsWith("http")}
              className="object-cover"
            />
          </div>

          <div className="flex-1 flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
                {seller.displayName}
              </h1>
              <span
                className={cnBadge(seller.sellerType)}
              >
                {seller.sellerType === "store" ? (
                  <>
                    <Store className="w-3.5 h-3.5" />
                    Store Partner
                  </>
                ) : (
                  <>
                    <User className="w-3.5 h-3.5" />
                    Pilot Seller
                  </>
                )}
              </span>
              {seller.verified && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm bg-primary text-on-primary text-xs font-semibold uppercase tracking-wider">
                  <BadgeCheck className="w-3.5 h-3.5" />
                  Verified Seller
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-on-surface-muted">
              <span>@{seller.callsign}</span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                {seller.city}
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-primary" />
                Escrow Protected
              </span>
            </div>

            <p className="text-sm text-on-surface-muted max-w-2xl leading-6">
              {seller.bio}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 shrink-0">
            <div className="rounded bg-surface-deep border border-outline px-4 py-3 text-center">
              <p className="font-headline text-headline-md text-on-surface tabular-nums">
                {seller.items.length}
              </p>
              <p className="text-[11px] uppercase tracking-wider text-on-surface-muted">
                Produk Aktif
              </p>
            </div>
            <div className="rounded bg-surface-deep border border-outline px-4 py-3 text-center">
              <p className="font-headline text-headline-md text-on-surface tabular-nums">
                {totalStock}
              </p>
              <p className="text-[11px] uppercase tracking-wider text-on-surface-muted">
                Total Stok
              </p>
            </div>
          </div>
        </section>

        <SellerCatalogClient
          handle={seller.callsign}
          displayName={seller.displayName}
          items={seller.items}
        />
      </main>
      <Footer />
    </div>
  );
}

function cnBadge(sellerType: SellerType): string {
  return sellerType === "store"
    ? "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm bg-secondary text-on-secondary text-xs font-semibold uppercase tracking-wider"
    : "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm bg-tertiary border border-outline-strong text-on-surface text-xs font-semibold uppercase tracking-wider";
}
