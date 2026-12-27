import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import {
  RentalDetailClient,
  type RentalDetailData,
} from "@/components/rentals/rental-detail-client";
import { MARKETPLACE_ITEMS } from "@/data/mock-data";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { Product } from "@/types/database";

export const dynamic = "force-dynamic";

const DEFAULT_INCLUDED = [
  "Ground Station Monitor & Receiver",
  "Capture Card & HDMI Cables",
  "Tripod / Power Bank Kit",
  "Hardcase Pelican-style",
];

async function loadRentalUnit(slug: string): Promise<RentalDetailData | null> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("products")
        .select("*")
        .eq("slug", slug)
        .eq("listing_type", "rental")
        .eq("moderation_status", "approved")
        .eq("is_active", true)
        .maybeSingle();

      if (data) {
        const p = data as Product;
        const includedFromSpecs = Object.values(p.specs || {}).filter(
          (v): v is string => typeof v === "string" && v.trim().length > 0
        );
        return {
          id: p.id,
          slug: p.slug,
          title: p.name,
          dailyRate: p.base_price,
          depositAmount: p.deposit_amount > 0 ? p.deposit_amount : 200000,
          image: p.images?.[0] || "/images/rental/image_1.png",
          originCity: p.origin_city_name || "Jakarta Selatan",
          description:
            p.description ||
            "Paket alat streamer Throttle Warriors siap pakai untuk event balap dan livestream FPV.",
          includedItems:
            includedFromSpecs.length > 0 ? includedFromSpecs : DEFAULT_INCLUDED,
          isLive: true,
        };
      }
    } catch {
      // fall through to demo catalog
    }
  }

  const demo = MARKETPLACE_ITEMS.find(
    (i) => i.slug === slug && i.listingType === "rental"
  );
  if (!demo) return null;

  return {
    id: demo.slug,
    slug: demo.slug,
    title: demo.title,
    dailyRate: demo.price,
    depositAmount: demo.depositAmount ?? 200000,
    image: demo.image,
    originCity: demo.originCity,
    description: demo.description,
    includedItems: demo.includedItems ?? DEFAULT_INCLUDED,
  };
}

export default async function RentalDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ start?: string }>;
}) {
  const { slug } = await params;
  const { start } = await searchParams;
  const unit = await loadRentalUnit(slug);
  if (!unit) notFound();

  const initialStartDate =
    start && /^\d{4}-\d{2}-\d{2}$/.test(start) ? start : undefined;

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-6 py-8 lg:py-12 flex flex-col gap-6">
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/rentals"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface"
          >
            <ArrowLeft className="w-4 h-4" />
            All Rental Units
          </Link>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            Deposit Required
          </span>
        </div>

        <RentalDetailClient unit={unit} initialStartDate={initialStartDate} />
      </main>
      <Footer />
    </div>
  );
}
