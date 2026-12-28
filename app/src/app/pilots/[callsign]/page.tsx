import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, BadgeCheck, MapPin, Store } from "lucide-react";
import { notFound } from "next/navigation";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import {
  PilotProfileTabs,
  type PilotThreadItem,
} from "@/components/pilots/pilot-profile-tabs";
import {
  MARKETPLACE_ITEMS,
  PILOTS,
  type MarketplaceItem,
  type PilotRecord,
} from "@/data/mock-data";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { DEMO_COMMUNITY_POSTS } from "@/lib/community";
import type { CommunityPost, PilotRig, Product } from "@/types/database";

export const dynamic = "force-dynamic";

async function loadPilotData(
  callsign: string
): Promise<{
  pilot: PilotRecord;
  listings: MarketplaceItem[];
  threads: PilotThreadItem[];
} | null> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data: p } = await supabase
        .from("public_pilots")
        .select("*")
        .ilike("callsign", callsign)
        .maybeSingle();

      if (p) {
        const [{ data: rigsData }, { data: prodsData }, { data: threadsData }] =
          await Promise.all([
            supabase.from("pilot_rigs").select("*").eq("pilot_id", p.id),
            supabase
              .from("products")
              .select("*, product_variants(stock)")
              .eq("seller_id", p.id)
              .eq("moderation_status", "approved")
              .eq("is_active", true),
            supabase
              .from("community_posts")
              .select("*")
              .eq("author_id", p.id)
              .is("parent_id", null)
              .in("moderation_status", ["active", "warning"])
              .order("created_at", { ascending: false })
              .limit(30),
          ]);

        const threads: PilotThreadItem[] = (
          (threadsData ?? []) as CommunityPost[]
        ).map((t) => ({
          id: t.id,
          content: t.content,
          tag: t.tag,
          images: Array.isArray(t.images) ? t.images : [],
          moderation_status: t.moderation_status,
          moderation_note: t.moderation_note,
          created_at: t.created_at,
        }));

        const rigs = ((rigsData ?? []) as PilotRig[]).map((r) => ({
          name: r.name,
          category: r.category,
          image: r.photo_url || "/images/pilot-profile/image_2.png",
          specs: [
            { label: "Frame", value: r.frame || r.name },
            { label: "Motor", value: r.motors || "-" },
            { label: "VTX", value: r.vtx_system || "-" },
            { label: "RX", value: r.rx_system || "-" },
            ...(r.specs_summary
              ? [{ label: "Short Desc", value: r.specs_summary }]
              : []),
          ],
        }));

        const listings: MarketplaceItem[] = (
          (prodsData ?? []) as (Product & { product_variants?: { stock: number }[] })[]
        ).map((item) => ({
          slug: item.slug,
          title: item.name,
          listingType: item.listing_type,
          category: item.listing_type === "official_merch" ? "Official Merch" : "FPV Sparepart",
          condition: item.condition === "used" ? "Used" : "New",
          price: item.base_price,
          depositAmount: item.deposit_amount > 0 ? item.deposit_amount : undefined,
          stock: item.product_variants?.[0]?.stock ?? 1,
          sellerName: `@${p.callsign}`,
          sellerCallsign: p.callsign,
          originCity: item.origin_city_name || p.city_name || "Indonesia",
          weightGrams: item.weight_grams,
          image: item.images?.[0] || "/images/shop/image_3.png",
          gallery: item.images?.length ? item.images : ["/images/shop/image_3.png"],
          description: item.description || "Listed by verified Throttle Warriors member.",
          specs: Object.entries(item.specs || {}).map(([label, value]) => ({
            label,
            value: String(value),
          })),
        }));

        return {
          pilot: {
            slug: p.callsign,
            callsign: `@${p.callsign.toUpperCase()}`,
            fullName: p.full_name || p.callsign,
            city: p.city_name || "Indonesia",
            specialty: (p.specialty as PilotRecord["specialty"]) || "Freestyle",
            avatar: p.avatar_url || "/images/pilots/image_1.png",
            verified: Boolean(p.is_seller_verified),
            primaryRig: rigs[0]?.name || "FPV Rig",
            rigsCount: rigs.length,
            itemsForSale: listings.length,
            bio: p.bio || "Throttle Warriors community FPV pilot.",
            rigs,
          },
          listings,
          threads,
        };
      }
    } catch {
      // fallback to mock data below
    }
  }

  const demoPilot = PILOTS.find((p) => p.slug === callsign);
  if (!demoPilot) return null;
  const demoThreads: PilotThreadItem[] = DEMO_COMMUNITY_POSTS.filter(
    (p) => p.author.callsign.toLowerCase() === demoPilot.slug.toLowerCase()
  ).map((t) => ({
    id: t.id,
    content: t.content,
    tag: t.tag,
    images: t.images,
    moderation_status: t.moderation_status,
    moderation_note: t.moderation_note,
    created_at: t.created_at,
  }));
  return {
    pilot: demoPilot,
    listings: MARKETPLACE_ITEMS.filter((item) => item.sellerCallsign === demoPilot.slug),
    threads: demoThreads,
  };
}

export default async function PilotProfilePage({
  params,
}: {
  params: Promise<{ callsign: string }>;
}) {
  const { callsign } = await params;
  const result = await loadPilotData(callsign);
  if (!result) notFound();

  const { pilot, listings, threads } = result;

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 lg:px-6 py-6 sm:py-8 lg:py-12 flex flex-col gap-6 sm:gap-8">
        <Link
          href="/pilots"
          className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Squadron Roster
        </Link>

        {/* Banner */}
        <section className="relative overflow-hidden rounded-md bg-surface-container border border-outline p-4 sm:p-8 flex flex-col md:flex-row md:items-center gap-5 sm:gap-6">
          <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-md overflow-hidden border-2 border-primary shrink-0 bg-surface-deep">
            <Image
              src={pilot.avatar}
              alt={pilot.callsign}
              fill
              sizes="112px"
              unoptimized={pilot.avatar.startsWith("http")}
              className="object-cover"
            />
          </div>
          <div className="flex-1 flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
                {pilot.callsign}
              </h1>
              {pilot.verified && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm bg-primary text-on-primary text-xs font-semibold uppercase tracking-wider">
                  <BadgeCheck className="w-3.5 h-3.5" />
                  Verified Pilot
                </span>
              )}
            </div>
            <p className="inline-flex items-center gap-1.5 text-sm text-on-surface-muted">
              <MapPin className="w-4 h-4 text-primary" />
              {pilot.fullName} • {pilot.city} • {pilot.specialty}
            </p>
            <p className="text-sm text-on-surface-muted max-w-2xl leading-6">{pilot.bio}</p>
            {(listings.length > 0 || pilot.sellerType === "store") && (
              <Link
                href={`/seller/${encodeURIComponent(pilot.slug)}`}
                className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-outline-strong hover:border-secondary bg-surface text-xs font-semibold uppercase tracking-wider text-on-surface w-fit transition-colors"
              >
                <Store className="w-3.5 h-3.5" />
                Lihat Katalog Marketplace ({listings.length})
              </Link>
            )}
          </div>
        </section>

        <PilotProfileTabs pilot={pilot} listings={listings} threads={threads} />
      </main>
      <Footer />
    </div>
  );
}
