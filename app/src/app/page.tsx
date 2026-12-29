import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { HeroCarousel } from "@/components/home/hero-carousel";
import { PromoHighlight } from "@/components/home/promo-highlight";
import { PromoPopup } from "@/components/home/promo-popup";
import { ComingSoonPage } from "@/components/home/coming-soon";
import {
  COMMUNITY_STATS,
  FEATURED_ITEMS,
  FEATURED_PILOTS,
  HIGHLIGHT_EVENT,
  HOME_FLY_SPOTS,
  HOME_GALLERY_HIGHLIGHTS,
  NEWS_ITEMS,
  TRAINING_REPAIR_ITEMS,
  UPCOMING_EVENTS,
} from "@/data/homepage";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn, formatRupiah } from "@/lib/utils";
import {
  COMMUNITY_TAG_LABELS,
  DEMO_COMMUNITY_POSTS,
  formatRelativeTime,
} from "@/lib/community";
import type {
  CommunityPost,
  EventItem,
  FlySpot,
  GalleryItem,
  HeroBanner,
  Product,
  Promotion,
  ServiceProgram,
  SiteSettings,
} from "@/types/database";

export const dynamic = "force-dynamic";

async function loadHomeData() {
  if (!isSupabaseConfigured()) {
    return null;
  }

  try {
    const supabase = await createClient();
    const [
      productsRes,
      pilotsRes,
      rigsRes,
      eventsRes,
      newsRes,
      galleryRes,
      spotsRes,
      bannersRes,
      promotionsRes,
      servicesRes,
      threadsRes,
      pilotCountRes,
      productCountRes,
      eventCountRes,
      spotCountRes,
    ] = await Promise.all([
      supabase
        .from("products")
        .select("*")
        .eq("moderation_status", "approved")
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(4),
      supabase
        .from("public_pilots")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(3),
      supabase.from("pilot_rigs").select("pilot_id, name, is_primary"),
      supabase
        .from("events")
        .select("*")
        .eq("is_published", true)
        .order("event_date", { ascending: true })
        .limit(3),
      supabase
        .from("news_posts")
        .select("*")
        .eq("is_published", true)
        .order("is_featured", { ascending: false })
        .order("published_at", { ascending: false })
        .limit(3),
      supabase
        .from("gallery_items")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(3),
      supabase
        .from("fly_spots")
        .select("*")
        .eq("is_published", true)
        .order("created_at", { ascending: false })
        .limit(3),
      supabase
        .from("hero_banners")
        .select("*")
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase
        .from("promotions")
        .select("*")
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false }),
      supabase
        .from("service_programs")
        .select("*")
        .eq("is_published", true)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true })
        .limit(6),
      supabase
        .from("community_posts")
        .select("*")
        .is("parent_id", null)
        .in("moderation_status", ["active", "warning"])
        .order("created_at", { ascending: false })
        .limit(3),
      supabase.from("public_pilots").select("id", { count: "exact", head: true }),
      supabase
        .from("products")
        .select("id", { count: "exact", head: true })
        .eq("moderation_status", "approved")
        .eq("is_active", true),
      supabase
        .from("events")
        .select("id", { count: "exact", head: true })
        .eq("is_published", true),
      supabase
        .from("fly_spots")
        .select("id", { count: "exact", head: true })
        .eq("is_published", true),
    ]);

    const rawThreads = (threadsRes.data ?? []) as CommunityPost[];
    const threadAuthorIds = Array.from(new Set(rawThreads.map((t) => t.author_id)));
    let threadAuthors: {
      id: string;
      callsign: string;
      city_name: string | null;
      avatar_url: string | null;
    }[] = [];
    if (threadAuthorIds.length > 0) {
      const { data: ta } = await supabase
        .from("public_pilots")
        .select("id, callsign, city_name, avatar_url")
        .in("id", threadAuthorIds);
      threadAuthors = (ta ?? []) as typeof threadAuthors;
    }
    // public_pilots excludes banned/deleted pilots, so also hide their threads
    // from admins who can otherwise see every row through RLS.
    const visibleThreadAuthorIds = new Set(threadAuthors.map((p) => p.id));
    const visibleThreads = rawThreads.filter((t) =>
      visibleThreadAuthorIds.has(t.author_id)
    );

    return {
      products: (productsRes.data ?? []) as Product[],
      pilots: (pilotsRes.data ?? []) as {
        id: string;
        callsign: string;
        city_name: string | null;
        specialty: string | null;
        avatar_url: string | null;
      }[],
      rigs: (rigsRes.data ?? []) as {
        pilot_id: string;
        name: string;
        is_primary: boolean;
      }[],
      events: (eventsRes.data ?? []) as EventItem[],
      news: (newsRes.data ?? []) as {
        id: string;
        slug: string;
        title: string;
        category_label: string;
        summary: string;
        cover_image: string;
        image_alt: string;
        location: string;
        published_at: string;
        read_minutes: number;
      }[],
      gallery: (galleryRes.data ?? []) as GalleryItem[],
      spots: (spotsRes.data ?? []) as FlySpot[],
      banners: (bannersRes.data ?? []) as HeroBanner[],
      promotions: (promotionsRes.error ? [] : promotionsRes.data ?? []) as Promotion[],
      services: (servicesRes.error ? [] : servicesRes.data ?? []) as ServiceProgram[],
      threads: visibleThreads,
      threadAuthors,
      counts: {
        pilots: pilotCountRes.count ?? 0,
        products: productCountRes.count ?? 0,
        events: eventCountRes.count ?? 0,
        spots: spotCountRes.count ?? 0,
      },
    };
  } catch {
    return null;
  }
}

async function checkAdminAccess(): Promise<{
  isAdmin: boolean;
  siteSettings: SiteSettings | null;
}> {
  if (!isSupabaseConfigured()) {
    return { isAdmin: false, siteSettings: null };
  }

  try {
    const supabase = await createClient();
    const [{ data: authData }, { data: siteData }] = await Promise.all([
      supabase.auth.getUser(),
      supabase.from("site_settings").select("*").eq("id", "global").maybeSingle(),
    ]);

    const user = authData.user;
    if (!user) {
      return {
        isAdmin: false,
        siteSettings: (siteData as SiteSettings | null) ?? null,
      };
    }

    const { data: profileData } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    return {
      isAdmin: (profileData as { role?: string } | null)?.role === "admin",
      siteSettings: (siteData as SiteSettings | null) ?? null,
    };
  } catch {
    return { isAdmin: false, siteSettings: null };
  }
}

export default async function HomePage() {
  const { isAdmin, siteSettings } = await checkAdminAccess();

  const isComingSoonEnabled = siteSettings?.coming_soon_mode ?? true;
  if (isComingSoonEnabled && !isAdmin) {
    return (
      <ComingSoonPage
        shortDescription={siteSettings?.short_description}
        instagramUrl={siteSettings?.instagram_url}
        youtubeUrl={siteSettings?.youtube_url}
        tiktokUrl={siteSettings?.tiktok_url}
        discordUrl={siteSettings?.discord_url}
      />
    );
  }

  const live = await loadHomeData();

  const stats =
    live &&
    (live.counts.pilots > 0 ||
      live.counts.products > 0 ||
      live.counts.events > 0 ||
      live.counts.spots > 0)
      ? [
          {
            value: live.counts.pilots > 0 ? String(live.counts.pilots) : COMMUNITY_STATS[0].value,
            label: "Registered Pilots",
            tabular: true,
          },
          {
            value: live.counts.products > 0 ? String(live.counts.products) : COMMUNITY_STATS[1].value,
            label: "Live Gear & Merch",
            tabular: true,
          },
          {
            value: live.counts.events > 0 ? String(live.counts.events) : COMMUNITY_STATS[2].value,
            label: "Published Events",
            tabular: true,
          },
          {
            value: live.counts.spots > 0 ? String(live.counts.spots) : COMMUNITY_STATS[3].value,
            label: "Verified Fly Spots",
            tabular: true,
          },
        ]
      : COMMUNITY_STATS;

  const featuredItems =
    live && live.products.length > 0
      ? live.products.map((p) => {
          const isRental = p.listing_type === "rental";
          return {
            id: p.id,
            title: p.name,
            seller: p.origin_city_name || "Indonesia",
            badge: (isRental
              ? "RENTAL"
              : p.listing_type === "official_merch"
                ? "OFFICIAL"
                : "USED") as "OFFICIAL" | "USED" | "RENTAL",
            priceLabel: isRental
              ? `${formatRupiah(p.base_price)} / day`
              : formatRupiah(p.base_price),
            image: p.images?.[0] || "/images/shop/image_1.png",
            imageAlt: p.name,
            href: isRental ? `/rentals/${p.slug}` : `/shop/${p.slug}`,
            ctaLabel: isRental ? "Book" : "View",
            ctaVariant: (isRental ? "primary" : "outline") as "primary" | "outline",
          };
        })
      : FEATURED_ITEMS;

  const featuredPilots =
    live && live.pilots.length > 0
      ? live.pilots.map((p) => {
          const pilotRigs = live.rigs.filter((r) => r.pilot_id === p.id);
          const primary = pilotRigs.find((r) => r.is_primary) ?? pilotRigs[0];
          return {
            callsign: `@${p.callsign.toUpperCase()}`,
            location: p.city_name || "Indonesia",
            specialty: p.specialty || "Freestyle",
            avatar: p.avatar_url || "/images/pilots/image_1.png",
            avatarAlt: p.callsign,
            rigTag: primary?.name || "FPV Rig",
            meta: `${pilotRigs.length} Rigs`,
            href: `/pilots/${p.callsign}`,
          };
        })
      : FEATURED_PILOTS;

  const highlightPost = live && live.news.length > 0 ? live.news[0] : null;
  const highlightEventCard = highlightPost
    ? {
        image: highlightPost.cover_image || HIGHLIGHT_EVENT.image,
        imageAlt: highlightPost.image_alt || highlightPost.title,
        dateLocation: `${new Date(highlightPost.published_at).toLocaleDateString("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })} • ${highlightPost.location}`,
        title: highlightPost.title,
        summary: highlightPost.summary,
        stats: [
          { value: `${highlightPost.read_minutes}m`, label: "Read Time" },
          { value: highlightPost.category_label, label: "Category" },
        ],
        href: `/news/${highlightPost.slug}`,
        ctaLabel: "Read Story",
      }
    : HIGHLIGHT_EVENT;

  const newsCards =
    live && live.news.length > 1
      ? live.news.slice(1, 3).map((n) => ({
          id: n.id,
          category: n.category_label,
          date: new Date(n.published_at).toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }),
          title: n.title,
          summary: n.summary,
          image: n.cover_image || "/images/events/image_2.png",
          imageAlt: n.image_alt || n.title,
          href: `/news/${n.slug}`,
          ctaLabel: "Read Dispatch",
        }))
      : NEWS_ITEMS;

  const upcomingEvents =
    live && live.events.length > 0
      ? live.events.map((ev, idx) => {
          const d = new Date(ev.event_date);
          const day = Number.isNaN(d.getTime()) ? "01" : String(d.getDate()).padStart(2, "0");
          const month = Number.isNaN(d.getTime())
            ? "FEB"
            : d.toLocaleDateString("en-US", { month: "short" }).toUpperCase();
          return {
            id: ev.id,
            day,
            month,
            title: ev.title,
            details: `${ev.location}${ev.city ? `, ${ev.city}` : ""} • ${ev.registration_fee > 0 ? formatRupiah(ev.registration_fee) : "Free Entry"}`,
            href: "/events/register",
            ctaLabel: "Register",
            accent: (idx === 0 ? "red" : idx === 1 ? "white" : "dark") as
              | "red"
              | "white"
              | "dark",
          };
        })
      : UPCOMING_EVENTS;

  const serviceCards =
    live && live.services && live.services.length > 0
      ? live.services.map((s) => ({
          id: s.id,
          badge: s.category === "training" ? "Training / Lesson" : "Repair & Tuning",
          badgeVariant: s.category === "training" ? ("light" as const) : ("dark" as const),
          title: s.title,
          description: s.subtitle || s.description || "Program resmi Throttle Warriors.",
          meta: `${s.price > 0 ? formatRupiah(s.price) : "Gratis"}${
            s.duration_label ? ` • ${s.duration_label}` : ""
          }`,
          ctaLabel: s.category === "training" ? "Daftar Kelas" : "Booking Repair",
          ctaVariant: s.category === "training" ? ("primary" as const) : ("outline" as const),
          href: `/repair-booking?service=${encodeURIComponent(s.slug)}&category=${s.category}`,
          image:
            s.image_url ||
            (s.category === "training" ? "/images/image_1.png" : "/images/repair/image_1.png"),
          imageAlt: s.title,
        }))
      : TRAINING_REPAIR_ITEMS;

  const galleryShots =
    live && live.gallery.length > 0
      ? live.gallery.map((g, idx) => ({
          id: g.id,
          title: g.title,
          subtitle: g.media_type === "video" ? "Flight Reel" : "Squadron Photo",
          badge: g.category.toUpperCase(),
          badgeVariant: (idx === 0 ? "primary" : idx === 1 ? "light" : "muted") as
            | "primary"
            | "light"
            | "muted",
          image: g.thumbnail_url || g.media_url || "/images/gallery/image_1.png",
          imageAlt: g.title,
          href: `/gallery?album=${encodeURIComponent(g.album_name?.trim() || g.id)}`,
        }))
      : HOME_GALLERY_HIGHLIGHTS;

  const flySpots =
    live && live.spots.length > 0
      ? live.spots.map((s, idx) => ({
          id: s.id,
          title: s.name,
          subtitle: `${s.city} • ${s.spot_type}`,
          badge: s.spot_type.toUpperCase(),
          badgeVariant: (idx === 0 ? "light" : idx === 1 ? "surface" : "muted") as
            | "light"
            | "surface"
            | "muted",
          image: s.cover_image || "/images/spots/image_1.png",
          imageAlt: s.name,
          href: `/fly-spots/${s.slug}`,
        }))
      : HOME_FLY_SPOTS;

  const nowIso = new Date().toISOString();
  const activePromotions = (live?.promotions ?? []).filter((p) => {
    if (!p.is_active) return false;
    if (p.starts_at && p.starts_at > nowIso) return false;
    if (p.ends_at && p.ends_at < nowIso) return false;
    return true;
  });
  const highlightPromos = activePromotions.filter((p) => p.show_as_highlight);
  const popupPromo = activePromotions.find((p) => p.show_as_popup) ?? null;

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <PromoPopup promo={popupPromo} />

      <main id="top" className="flex-1">
        {/* Hero Carousel */}
        <HeroCarousel
          slides={
            live && live.banners.length > 0
              ? live.banners.map((b) => ({
                  id: b.id,
                  headline: b.headline,
                  description: b.description,
                  image: b.image_url,
                  imageAlt: b.image_alt || b.headline,
                  primaryCta: {
                    label: b.primary_cta_label,
                    href: b.primary_cta_href,
                  },
                  secondaryCta: {
                    label: b.secondary_cta_label,
                    href: b.secondary_cta_href,
                  },
                }))
              : undefined
          }
        />

        {/* Community Stats Strip */}
        <section
          aria-label="Community highlights"
          className="border-b border-outline bg-surface-container"
        >
          <div className="max-w-7xl mx-auto px-4 lg:px-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-outline">
              {stats.map((stat) => (
                <div
                  key={stat.label}
                  className="py-6 px-4 lg:px-6 flex flex-col items-center justify-center text-center gap-1"
                >
                  <span
                    className={cn(
                      "font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface",
                      stat.tabular && "tabular-nums"
                    )}
                  >
                    {stat.value}
                  </span>
                  <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-muted">
                    {stat.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Highlight Promotions */}
        <PromoHighlight promotions={highlightPromos} />

        {/* Featured Marketplace & Rentals */}
        <section id="marketplace" className="py-16 border-b border-outline">
          <div className="max-w-7xl mx-auto px-4 lg:px-6 flex flex-col gap-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
                  FEATURED MARKETPLACE &amp; RENTALS
                </h2>
                <p className="text-sm text-on-surface-muted">
                  Official drops, pilot-tested spareparts, and ready-to-stream ground station kits.
                </p>
              </div>
              <Link
                href="/shop"
                className="inline-flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wider text-on-surface hover:text-primary transition-colors"
              >
                <span>Browse All Gear</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-6 sm:overflow-visible sm:px-0 lg:grid-cols-4">
              {featuredItems.map((item) => (
                <article
                  key={item.id}
                  className={cn(
                    "group relative h-full min-w-[84%] snap-start bg-surface-container border border-outline rounded-md overflow-hidden flex flex-col transition-colors sm:min-w-0",
                    item.badge === "RENTAL"
                      ? "hover:border-primary"
                      : "hover:border-outline-strong"
                  )}
                >
                  <Link
                    href={item.href}
                    aria-label={item.title}
                    className="absolute inset-0 z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
                  />
                  <div className="relative aspect-square bg-surface-deep overflow-hidden border-b border-outline">
                    <Image
                      src={item.image}
                      alt={item.imageAlt}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                      unoptimized={item.image.startsWith("http")}
                      className="object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                    />
                    <span
                      className={cn(
                        "absolute top-3 left-3 inline-flex items-center px-2 py-1 rounded-sm text-xs font-semibold uppercase tracking-wider",
                        item.badge === "OFFICIAL" &&
                          "bg-secondary text-on-secondary",
                        item.badge === "USED" &&
                          "bg-tertiary text-on-tertiary border border-outline-strong",
                        item.badge === "RENTAL" && "bg-primary text-on-primary"
                      )}
                    >
                      {item.badge}
                    </span>
                  </div>

                  <div className="p-4 flex flex-col gap-1 flex-1">
                    <h3 className="text-base font-semibold text-on-surface group-hover:text-primary transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-[13px] text-on-surface-muted">
                      {item.seller}
                    </p>
                  </div>

                  <div className="px-4 py-2.5 border-t border-outline flex items-center justify-between gap-2">
                    {item.badge === "RENTAL" ? (
                      <span className="px-2 py-1 rounded-sm bg-primary text-on-primary text-xs font-semibold uppercase tabular-nums">
                        {item.priceLabel}
                      </span>
                    ) : (
                      <span className="text-base font-semibold text-on-surface tabular-nums">
                        {item.priceLabel}
                      </span>
                    )}
                    <span
                      className={cn(
                        "px-4 py-1.5 rounded text-xs font-semibold uppercase transition-colors",
                        item.ctaVariant === "primary"
                          ? "bg-primary group-hover:bg-primary-hover text-on-primary"
                          : "border border-outline-strong group-hover:border-secondary text-on-surface"
                      )}
                    >
                      {item.ctaLabel}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Featured Pilots & Rigs */}
        <section id="pilots" className="py-16 border-b border-outline">
          <div className="max-w-7xl mx-auto px-4 lg:px-6 flex flex-col gap-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
                  FEATURED PILOTS &amp; RIGS
                </h2>
                <p className="text-sm text-on-surface-muted">
                  Active squadron pilots sharing build specs and verified spareparts.
                </p>
              </div>
              <Link
                href="/pilots"
                className="inline-flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wider text-on-surface hover:text-primary transition-colors"
              >
                <span>Squadron Roster</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
              {featuredPilots.map((pilot) => (
                <Link
                  key={pilot.callsign}
                  href={pilot.href}
                  className="h-full bg-surface-container border border-outline hover:border-secondary rounded-md p-6 flex flex-col justify-between gap-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <div className="flex items-center gap-4">
                    <div className="relative w-16 h-16 rounded-md overflow-hidden border border-outline shrink-0">
                      <Image
                        src={pilot.avatar}
                        alt={pilot.avatarAlt}
                        fill
                        sizes="64px"
                        unoptimized={pilot.avatar.startsWith("http")}
                        className="object-cover"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <h3 className="font-headline text-headline-md uppercase text-on-surface">
                        {pilot.callsign}
                      </h3>
                      <span className="text-[13px] text-on-surface-muted">
                        {pilot.location} • {pilot.specialty}
                      </span>
                    </div>
                  </div>
                  <div className="pt-2.5 border-t border-outline flex items-center justify-between gap-2">
                    <span className="px-2 py-1 rounded-sm bg-tertiary text-on-tertiary border border-outline-strong text-xs font-semibold uppercase">
                      {pilot.rigTag}
                    </span>
                    <span className="text-xs font-semibold text-on-surface-muted tabular-nums">
                      {pilot.meta}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Event Highlights & News */}
        <section id="event-news" className="py-16 border-b border-outline">
          <div className="max-w-7xl mx-auto px-4 lg:px-6 flex flex-col gap-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
                  EVENT HIGHLIGHTS &amp; NEWS
                </h2>
                <p className="text-sm text-on-surface-muted">
                  Race recaps, podium telemetry, and official squadron dispatches.
                </p>
              </div>
              <Link
                href="/events"
                className="inline-flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wider text-on-surface hover:text-primary transition-colors"
              >
                <span>All Dispatches</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Highlight Event Featured Card */}
            <Link
              href={highlightEventCard.href}
              className="group bg-surface-container border border-outline hover:border-outline-strong rounded-md overflow-hidden grid grid-cols-1 lg:grid-cols-12 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <div className="relative lg:col-span-7 aspect-video lg:aspect-auto lg:min-h-[320px] bg-surface-deep overflow-hidden border-b lg:border-b-0 lg:border-r border-outline">
                <Image
                  src={highlightEventCard.image}
                  alt={highlightEventCard.imageAlt}
                  fill
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  unoptimized={highlightEventCard.image.startsWith("http")}
                  className="object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                />
                <span className="absolute top-4 left-4 inline-flex items-center px-2 py-1 rounded-sm bg-secondary text-on-secondary text-xs font-semibold uppercase tracking-wider">
                  HIGHLIGHT EVENT
                </span>
              </div>

              <div className="lg:col-span-5 p-6 lg:p-8 flex flex-col justify-between gap-6">
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-muted tabular-nums">
                    {highlightEventCard.dateLocation}
                  </span>
                  <h3 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface group-hover:text-primary transition-colors text-balance">
                    {highlightEventCard.title}
                  </h3>
                  <p className="text-sm text-on-surface-muted text-pretty">
                    {highlightEventCard.summary}
                  </p>
                </div>

                <div className="pt-4 border-t border-outline flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-6">
                    {highlightEventCard.stats.map((stat) => (
                      <div key={stat.label} className="flex flex-col">
                        <span className="font-headline text-headline-sm text-on-surface tabular-nums">
                          {stat.value}
                        </span>
                        <span className="text-xs font-semibold uppercase text-on-surface-muted">
                          {stat.label}
                        </span>
                      </div>
                    ))}
                  </div>
                  <span className="inline-flex items-center justify-center px-4 py-2 rounded border border-secondary bg-transparent group-hover:bg-secondary group-hover:text-on-secondary text-on-surface text-xs font-semibold uppercase tracking-wider transition-colors">
                    {highlightEventCard.ctaLabel}
                  </span>
                </div>
              </div>
            </Link>

            {/* News Grid */}
            <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:mx-0 md:grid md:grid-cols-2 md:gap-6 md:overflow-visible md:px-0">
              {newsCards.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  className="group h-full min-w-[84%] snap-start bg-surface-container border border-outline hover:border-secondary rounded-md overflow-hidden flex flex-col transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:min-w-0"
                >
                  <div className="relative aspect-video bg-surface-deep overflow-hidden border-b border-outline">
                    <Image
                      src={item.image}
                      alt={item.imageAlt}
                      fill
                      sizes="(max-width: 768px) 100vw, 50vw"
                      unoptimized={item.image.startsWith("http")}
                      className="object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                    />
                  </div>
                  <div className="p-6 flex flex-col justify-between gap-4 flex-1">
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-sm bg-tertiary text-on-tertiary border border-outline-strong text-xs font-semibold uppercase">
                          {item.category}
                        </span>
                        <span className="text-xs font-semibold uppercase text-on-surface-muted tabular-nums">
                          {item.date}
                        </span>
                      </div>
                      <h3 className="text-lg font-semibold text-on-surface pt-1">
                        {item.title}
                      </h3>
                      <p className="text-sm text-on-surface-muted">
                        {item.summary}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase text-on-surface">
                      <span>{item.ctaLabel}</span>
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* FPV Training & Repair */}
        <section id="training-repair" className="py-16 border-b border-outline">
          <div className="max-w-7xl mx-auto px-4 lg:px-6 flex flex-col gap-8">
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
                FPV TRAINING &amp; REPAIR
              </h2>
              <p className="text-sm text-on-surface-muted">
                1-on-1 flight coaching, PID tuning, and certified bench diagnostics at TW Basecamp.
              </p>
            </div>

            <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:mx-0 md:grid md:grid-cols-2 md:gap-6 md:overflow-visible md:px-0">
              {serviceCards.map((service) => (
                <Link
                  key={service.id}
                  href={service.href}
                  className="group h-full min-w-[84%] snap-start bg-surface-container border border-outline hover:border-outline-strong rounded-md overflow-hidden flex flex-col transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:min-w-0"
                >
                  <div className="relative aspect-video bg-surface-deep overflow-hidden border-b border-outline">
                    <Image
                      src={service.image}
                      alt={service.imageAlt}
                      fill
                      sizes="(max-width: 768px) 100vw, 50vw"
                      unoptimized={service.image.startsWith("http")}
                      className="object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                    />
                    <span
                      className={cn(
                        "absolute top-3 left-3 inline-flex items-center px-2 py-1 rounded-sm text-xs font-semibold uppercase tracking-wider",
                        service.badgeVariant === "light"
                          ? "bg-secondary text-on-secondary"
                          : "bg-tertiary text-on-tertiary border border-outline-strong"
                      )}
                    >
                      {service.badge}
                    </span>
                  </div>
                  <div className="p-6 flex flex-col gap-1.5 flex-1">
                    <h3 className="text-lg font-semibold text-on-surface group-hover:text-primary transition-colors">
                      {service.title}
                    </h3>
                    <p className="text-sm text-on-surface-muted">
                      {service.description}
                    </p>
                  </div>
                  <div className="px-6 py-4 border-t border-outline flex flex-wrap items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-on-surface tabular-nums">
                      {service.meta}
                    </span>
                    <span
                      className={cn(
                        "px-4 py-2 rounded text-xs font-semibold uppercase tracking-wider transition-colors",
                        service.ctaVariant === "primary"
                          ? "bg-primary group-hover:bg-primary-hover text-on-primary"
                          : "border border-secondary bg-transparent group-hover:bg-secondary group-hover:text-on-secondary text-on-surface"
                      )}
                    >
                      {service.ctaLabel}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Upcoming Events */}
        <section id="events" className="py-16 border-b border-outline">
          <div className="max-w-7xl mx-auto px-4 lg:px-6 flex flex-col gap-8">
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
                UPCOMING EVENTS
              </h2>
              <p className="text-sm text-on-surface-muted">
                Weekend bandos, time-trial qualifiers, and micro-whoop nights.
              </p>
            </div>

            <div className="bg-surface-container border border-outline rounded-md divide-y divide-outline">
              {upcomingEvents.map((ev) => (
                <Link
                  key={ev.id}
                  href={ev.href}
                  className="group p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-surface-container-high transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                >
                  <div className="flex items-center gap-6">
                    <div
                      className={cn(
                        "w-16 h-16 rounded-sm flex flex-col items-center justify-center shrink-0",
                        ev.accent === "red" && "bg-primary text-on-primary",
                        ev.accent === "white" && "bg-secondary text-on-secondary",
                        ev.accent === "dark" &&
                          "bg-tertiary text-on-tertiary border border-outline-strong"
                      )}
                    >
                      <span className="font-headline text-headline-md leading-none tabular-nums">
                        {ev.day}
                      </span>
                      <span className="text-xs font-semibold uppercase">
                        {ev.month}
                      </span>
                    </div>
                    <div className="flex flex-col gap-1">
                      <h3 className="text-lg font-semibold text-on-surface group-hover:text-primary transition-colors">
                        {ev.title}
                      </h3>
                      <p className="text-[13px] text-on-surface-muted">
                        {ev.details}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center justify-center px-4 py-2 rounded border border-secondary bg-transparent group-hover:bg-secondary group-hover:text-on-secondary text-on-surface text-xs font-semibold uppercase tracking-wider transition-colors self-end sm:self-center">
                    {ev.ctaLabel}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Squadron Gallery */}
        <section id="gallery" className="py-16 border-b border-outline">
          <div className="max-w-7xl mx-auto px-4 lg:px-6 flex flex-col gap-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
                  SQUADRON GALLERY
                </h2>
                <p className="text-sm text-on-surface-muted">
                  Flight frames, bando sessions, and pit-lane moments captured by TW pilots.
                </p>
              </div>
              <Link
                href="/gallery"
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-on-surface hover:text-on-surface-muted transition-colors"
              >
                <span>View Full Gallery</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0">
              {galleryShots.map((shot) => (
                <Link
                  key={shot.id}
                  href={shot.href}
                  className="group h-full min-w-[84%] snap-start bg-surface-container border border-outline hover:border-outline-strong rounded-md overflow-hidden flex flex-col transition-colors md:min-w-0"
                >
                  <div className="relative aspect-video bg-surface-deep overflow-hidden border-b border-outline">
                    <Image
                      src={shot.image}
                      alt={shot.imageAlt}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      unoptimized={shot.image.startsWith("http")}
                      className="object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                    />
                    <span
                      className={cn(
                        "absolute top-3 left-3 px-2 py-1 rounded-sm text-xs font-semibold uppercase tracking-wider",
                        shot.badgeVariant === "muted" &&
                          "bg-tertiary text-on-tertiary border border-outline-strong",
                        shot.badgeVariant === "light" &&
                          "bg-secondary text-on-secondary",
                        shot.badgeVariant === "primary" &&
                          "bg-primary text-on-primary"
                      )}
                    >
                      {shot.badge}
                    </span>
                  </div>
                  <div className="p-4 flex flex-col gap-1 flex-1">
                    <h3 className="text-base font-semibold text-on-surface">
                      {shot.title}
                    </h3>
                    <p className="text-[13px] text-on-surface-muted">
                      {shot.subtitle}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Fly Spots */}
        <section id="fly-spots" className="py-16">
          <div className="max-w-7xl mx-auto px-4 lg:px-6 flex flex-col gap-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
                  FLY SPOTS
                </h2>
                <p className="text-sm text-on-surface-muted">
                  Pilot-verified bandos, indoor race tracks, and open mountain ridges across Indonesia.
                </p>
              </div>
              <Link
                href="/fly-spots"
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-on-surface hover:text-on-surface-muted transition-colors"
              >
                <span>Explore All Spots</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0">
              {flySpots.map((spot) => (
                <Link
                  key={spot.id}
                  href={spot.href}
                  className="group h-full min-w-[84%] snap-start bg-surface-container border border-outline hover:border-outline-strong rounded-md overflow-hidden flex flex-col transition-colors md:min-w-0"
                >
                  <div className="relative aspect-video bg-surface-deep overflow-hidden border-b border-outline">
                    <Image
                      src={spot.image}
                      alt={spot.imageAlt}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      unoptimized={spot.image.startsWith("http")}
                      className="object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                    />
                    <span
                      className={cn(
                        "absolute top-3 left-3 px-2 py-1 rounded-sm text-xs font-semibold uppercase tracking-wider",
                        spot.badgeVariant === "muted" &&
                          "bg-tertiary text-on-tertiary border border-outline-strong",
                        spot.badgeVariant === "light" &&
                          "bg-secondary text-on-secondary",
                        spot.badgeVariant === "surface" &&
                          "bg-surface border border-outline-strong text-on-surface"
                      )}
                    >
                      {spot.badge}
                    </span>
                  </div>
                  <div className="p-4 flex flex-col gap-1 flex-1">
                    <h3 className="text-base font-semibold text-on-surface">
                      {spot.title}
                    </h3>
                    <p className="text-[13px] text-on-surface-muted">
                      {spot.subtitle}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Community Feed Teaser */}
        <section id="community-feed" className="py-16 border-t border-outline">
          <div className="max-w-7xl mx-auto px-4 lg:px-6 flex flex-col gap-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                  Diskusi Pilot Terbaru
                </span>
                <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
                  COMMUNITY FEED
                </h2>
              </div>
              <Link
                href="/community"
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-on-surface hover:text-primary transition-colors w-fit"
              >
                Lihat Semua
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {(live && live.threads.length > 0
                ? live.threads.map((t) => {
                    const author =
                      live.threadAuthors.find((p) => p.id === t.author_id) ||
                      live.pilots.find((p) => p.id === t.author_id);
                    return {
                      id: t.id,
                      callsign: author?.callsign || "pilot",
                      city: author?.city_name || null,
                      avatar: author?.avatar_url || "/images/pilots/image_1.png",
                      tag: t.tag,
                      content: t.content,
                      createdAt: t.created_at,
                    };
                  })
                : DEMO_COMMUNITY_POSTS.slice(0, 3).map((t) => ({
                    id: t.id,
                    callsign: t.author.callsign,
                    city: t.author.city_name,
                    avatar: t.author.avatar_url || "/images/pilots/image_1.png",
                    tag: t.tag,
                    content: t.content,
                    createdAt: t.created_at,
                  }))
              ).map((thread) => (
                <Link
                  key={thread.id}
                  href="/community"
                  className="p-5 rounded-md bg-surface-container border border-outline hover:border-secondary flex flex-col justify-between gap-4 transition-colors"
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative w-8 h-8 rounded-full overflow-hidden border border-outline-strong bg-surface-deep shrink-0">
                          <Image
                            src={thread.avatar}
                            alt={thread.callsign}
                            fill
                            sizes="32px"
                            unoptimized={thread.avatar.startsWith("http")}
                            className="object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-on-surface truncate">
                            @{thread.callsign}
                          </div>
                          <div className="text-[11px] text-on-surface-muted truncate">
                            {[thread.city, formatRelativeTime(thread.createdAt)]
                              .filter(Boolean)
                              .join(" • ")}
                          </div>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-sm bg-surface-deep border border-outline text-[10px] font-semibold uppercase tracking-wider text-on-surface-muted shrink-0">
                        #{COMMUNITY_TAG_LABELS[thread.tag] || thread.tag}
                      </span>
                    </div>
                    <p className="text-sm leading-6 text-on-surface-muted line-clamp-3">
                      {thread.content}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-primary">
                    Buka Thread
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
