"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Plus, RefreshCw, Search } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Pagination } from "@/components/ui/pagination";
import { useCart } from "@/components/layout/cart-context";
import { MARKETPLACE_ITEMS, type ListingType } from "@/data/mock-data";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn, formatRupiah } from "@/lib/utils";
import type { Product } from "@/types/database";

const CATEGORIES: { label: string; value: "all" | ListingType }[] = [
  { label: "All", value: "all" },
  { label: "Official Merch", value: "official_merch" },
  { label: "FPV Spareparts", value: "sparepart" },
  { label: "Streamer Gear Rental", value: "rental" },
];
const SHOP_PER_PAGE = 8;

interface DisplayItem {
  slug: string;
  title: string;
  listingType: ListingType;
  condition: "New" | "Used";
  sellerName: string;
  originCity: string;
  price: number;
  image: string;
  deposit?: number;
  variants?: string[];
}

const FALLBACK_IMAGE: Record<ListingType, string> = {
  official_merch: "/images/shop/image_1.png",
  sparepart: "/images/shop/image_3.png",
  rental: "/images/rental/image_1.png",
};

export default function ShopPage() {
  const [category, setCategory] = useState<"all" | ListingType>("all");
  const [condition, setCondition] = useState<"all" | "New" | "Used">("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [liveItems, setLiveItems] = useState<DisplayItem[] | null>(null);
  const [realtimeStatus, setRealtimeStatus] = useState<"connecting" | "live" | "demo">(
    isSupabaseConfigured() ? "connecting" : "demo"
  );
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const { addItem } = useCart();

  const fetchProducts = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setRealtimeStatus("demo");
      return;
    }

    setIsRefreshing(true);
    try {
      const supabase = createClient();
      const { data: products, error } = await supabase
        .from("products")
        .select("*")
        .eq("moderation_status", "approved")
        .eq("is_active", true)
        .order("created_at", { ascending: false });

      if (error || !products) {
        return;
      }

      if (products.length === 0) {
        setLiveItems(null);
        setLastSyncedAt(
          new Date().toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
          })
        );
        return;
      }

      const sellerIds = Array.from(
        new Set((products as Product[]).map((p) => p.seller_id).filter(Boolean))
      );
      const sellerMap = new Map<string, { callsign: string; city_name: string | null }>();

      if (sellerIds.length > 0) {
        const { data: pilots } = await supabase
          .from("public_pilots")
          .select("id, callsign, city_name")
          .in("id", sellerIds);

        if (pilots) {
          for (const p of pilots as {
            id: string;
            callsign: string;
            city_name: string | null;
          }[]) {
            sellerMap.set(p.id, { callsign: p.callsign, city_name: p.city_name });
          }
        }
      }

      const mapped: DisplayItem[] = (products as Product[]).map((p) => {
        const seller = sellerMap.get(p.seller_id);
        return {
          slug: p.slug,
          title: p.name,
          listingType: p.listing_type,
          condition: p.condition === "used" ? "Used" : "New",
          sellerName:
            p.listing_type === "official_merch"
              ? "Official TW"
              : seller
                ? `@${seller.callsign}`
                : "TW Member",
          originCity: p.origin_city_name || seller?.city_name || "Indonesia",
          price: p.base_price,
          deposit: p.deposit_amount > 0 ? p.deposit_amount : undefined,
          image: p.images?.[0] || FALLBACK_IMAGE[p.listing_type],
        };
      });

      setLiveItems(mapped);
      setLastSyncedAt(
        new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        })
      );
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();

    if (!isSupabaseConfigured()) return;

    const supabase = createClient();
    const channel = supabase
      .channel("marketplace-products-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "products" },
        () => {
          fetchProducts();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "product_variants" },
        () => {
          fetchProducts();
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setRealtimeStatus("live");
        }
      });

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        fetchProducts();
      }
    };
    window.addEventListener("focus", handleVisibility);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener("focus", handleVisibility);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [fetchProducts]);

  const sourceItems: DisplayItem[] = liveItems ?? MARKETPLACE_ITEMS;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sourceItems.filter((item) => {
      if (category !== "all" && item.listingType !== category) return false;
      if (condition !== "all" && item.condition !== condition) return false;
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !item.sellerName.toLowerCase().includes(q) &&
        !item.originCity.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [sourceItems, category, condition, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / SHOP_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const paginated = useMemo(
    () =>
      filtered.slice(
        (currentPage - 1) * SHOP_PER_PAGE,
        currentPage * SHOP_PER_PAGE
      ),
    [filtered, currentPage]
  );

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 lg:px-6 py-6 sm:py-10 flex flex-col gap-6 sm:gap-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 sm:gap-4 border-b border-outline pb-4 sm:pb-6">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted">
                <span
                  className={cn(
                    "w-1.5 h-1.5 rounded-full",
                    realtimeStatus === "live"
                      ? "bg-green-500 animate-pulse"
                      : "bg-primary"
                  )}
                />
                {realtimeStatus === "live"
                  ? liveItems
                    ? "Live Sync"
                    : "Live Sync • Demo Catalog"
                  : "Demo Catalog"}
                {lastSyncedAt && (
                  <span className="tabular-nums opacity-75">• {lastSyncedAt}</span>
                )}
              </span>
              {isSupabaseConfigured() && (
                <button
                  type="button"
                  onClick={fetchProducts}
                  aria-label="Refresh marketplace"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface cursor-pointer"
                >
                  <RefreshCw
                    className={cn("w-3 h-3", isRefreshing && "animate-spin")}
                  />
                  Refresh
                </button>
              )}
            </div>
            <h1 className="font-headline text-3xl sm:text-display-md-mobile lg:text-display-md uppercase text-on-surface">
              MARKETPLACE &amp; RENTALS
            </h1>
            <p className="text-xs sm:text-sm text-on-surface-muted">
              Official Throttle Warriors drops, verified member spareparts, and daily streamer gear rental.
            </p>
          </div>
          <Link
            href="/dashboard/selling"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded border border-secondary bg-transparent hover:bg-secondary hover:text-on-secondary text-on-surface text-xs font-semibold uppercase tracking-wider transition-colors self-start md:self-auto"
          >
            <Plus className="w-4 h-4" />
            Sell Your Gear
          </Link>
        </div>

        {/* Category & Filter Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
          <div className="-mx-3 flex items-center gap-1.5 overflow-x-auto px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.value}
                type="button"
                onClick={() => {
                  setCategory(cat.value);
                  setPage(1);
                }}
                className={cn(
                  "shrink-0 whitespace-nowrap px-3 py-1.5 rounded text-[11px] font-semibold uppercase tracking-wider transition-colors cursor-pointer sm:px-4 sm:py-2 sm:text-xs",
                  category === cat.value
                    ? "bg-primary text-on-primary"
                    : "bg-surface-container border border-outline text-on-surface-muted hover:text-on-surface"
                )}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <select
              aria-label="Filter by condition"
              value={condition}
              onChange={(e) => {
                setCondition(e.target.value as "all" | "New" | "Used");
                setPage(1);
              }}
              className="min-w-0 flex-1 rounded bg-surface-container border border-outline text-[11px] font-semibold uppercase text-on-surface px-2.5 py-2 focus:border-secondary focus:ring-0 sm:flex-none sm:px-3 sm:text-xs"
            >
              <option value="all">Condition: All</option>
              <option value="New">New</option>
              <option value="Used">Used</option>
            </select>

            <div className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
              <Search className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search gear, seller, city..."
                className="w-full rounded bg-surface-container border border-outline text-xs text-on-surface placeholder:text-on-surface-muted pl-9 pr-2.5 py-2 focus:border-secondary focus:ring-0 sm:text-sm sm:pr-3"
              />
            </div>
          </div>
        </div>

        {/* Product Grid */}
        {filtered.length === 0 ? (
          <div className="py-16 text-center rounded-md border border-outline bg-surface-container text-sm text-on-surface-muted">
            No items match your current filter.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-6 items-stretch lg:grid-cols-4">
            {paginated.map((item) => {
              const isRental = item.listingType === "rental";
              const detailHref = isRental ? `/rentals/${item.slug}` : `/shop/${item.slug}`;
              return (
                <article
                  key={item.slug}
                  className={cn(
                    "group relative h-full min-w-0 bg-surface-container border border-outline rounded-md overflow-hidden flex flex-col transition-colors",
                    isRental ? "hover:border-primary" : "hover:border-outline-strong"
                  )}
                >
                  <Link
                    href={detailHref}
                    aria-label={item.title}
                    className="absolute inset-0 z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
                  />
                  <div className="relative aspect-square bg-surface-deep border-b border-outline block overflow-hidden">
                    <Image
                      src={item.image}
                      alt={item.title}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                      unoptimized={item.image.startsWith("http")}
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <span
                      className={cn(
                        "absolute top-2 left-2 px-1.5 py-0.5 rounded-sm text-[10px] font-semibold uppercase tracking-wider sm:top-3 sm:left-3 sm:px-2 sm:py-1 sm:text-xs",
                        isRental && "bg-primary text-on-primary",
                        !isRental && item.listingType === "official_merch" && "bg-secondary text-on-secondary",
                        !isRental && item.listingType === "sparepart" && "bg-tertiary text-on-tertiary border border-outline-strong"
                      )}
                    >
                      {isRental ? "RENTAL" : item.listingType === "official_merch" ? "OFFICIAL" : item.condition.toUpperCase()}
                    </span>
                  </div>

                  <div className="p-3 sm:p-4 flex flex-col gap-1 flex-1">
                    <h2 className="text-sm sm:text-base font-semibold leading-5 text-on-surface group-hover:text-primary transition-colors line-clamp-2">
                      {item.title}
                    </h2>
                    <p className="text-[11px] sm:text-[13px] text-on-surface-muted line-clamp-1">
                      {item.sellerName} • {item.originCity}
                    </p>
                  </div>

                  <div className="px-3 py-2 border-t border-outline flex items-center justify-between gap-1.5 sm:px-4 sm:py-2.5 sm:gap-2">
                    <span
                      className={cn(
                        "font-semibold tabular-nums",
                        isRental
                          ? "px-1.5 py-0.5 rounded-sm bg-primary text-on-primary text-[10px] uppercase sm:px-2 sm:py-1 sm:text-xs"
                          : "text-sm sm:text-base text-on-surface"
                      )}
                    >
                      {isRental ? `${formatRupiah(item.price)} / day` : formatRupiah(item.price)}
                    </span>

                    {isRental ? (
                      <span className="px-2 py-1 rounded border border-outline-strong group-hover:border-secondary text-on-surface text-[10px] font-semibold uppercase transition-colors sm:px-3 sm:py-1.5 sm:text-xs">
                        Book
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          addItem({
                            id: item.slug,
                            slug: item.slug,
                            title: item.title,
                            seller: `${item.sellerName} • ${item.originCity}`,
                            price: item.price,
                            quantity: 1,
                            image: item.image,
                            variant: item.variants?.[0] ?? item.condition,
                          })
                        }
                        className="relative z-20 px-2 py-1 rounded bg-primary hover:bg-primary-hover text-on-primary text-[10px] font-semibold uppercase transition-colors cursor-pointer sm:px-3 sm:py-1.5 sm:text-xs"
                      >
                        Add +
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <Pagination
          currentPage={currentPage}
          totalItems={filtered.length}
          pageSize={SHOP_PER_PAGE}
          onPageChange={setPage}
        />
      </main>

      <Footer />
    </div>
  );
}
