"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Columns3, Plus, RefreshCw, Search } from "lucide-react";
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

type SortOption = "newest" | "price_asc" | "price_desc";
type SellerFilter = "all" | "official" | "member";
type GridCols = 2 | 3 | 4 | 5 | 6;

const GRID_COLS_OPTIONS: GridCols[] = [2, 3, 4, 5, 6];
const GRID_COLS_CLASS: Record<GridCols, string> = {
  2: "grid-cols-2 lg:grid-cols-2",
  3: "grid-cols-2 md:grid-cols-3 lg:grid-cols-3",
  4: "grid-cols-2 md:grid-cols-3 lg:grid-cols-4",
  5: "grid-cols-2 md:grid-cols-3 lg:grid-cols-5",
  6: "grid-cols-2 md:grid-cols-4 lg:grid-cols-6",
};
const SHOP_COLS_STORAGE_KEY = "tw_shop_cols_v1";

interface DisplayItem {
  slug: string;
  title: string;
  listingType: ListingType;
  condition: "New" | "Used";
  sellerName: string;
  sellerType: "official" | "member";
  originCity: string;
  price: number;
  image: string;
  deposit?: number;
  variants?: string[];
  createdAt?: string;
}

const FALLBACK_IMAGE: Record<ListingType, string> = {
  official_merch: "/images/shop/image_1.png",
  sparepart: "/images/shop/image_3.png",
  rental: "/images/rental/image_1.png",
};

export default function ShopPage() {
  const [category, setCategory] = useState<"all" | ListingType>("all");
  const [condition, setCondition] = useState<"all" | "New" | "Used">("all");
  const [sellerType, setSellerType] = useState<SellerFilter>("all");
  const [cityFilter, setCityFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [gridCols, setGridCols] = useState<GridCols>(4);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    try {
      const saved = Number(window.localStorage.getItem(SHOP_COLS_STORAGE_KEY));
      if (GRID_COLS_OPTIONS.includes(saved as GridCols)) {
        setGridCols(saved as GridCols);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleSetGridCols = (cols: GridCols) => {
    setGridCols(cols);
    try {
      window.localStorage.setItem(SHOP_COLS_STORAGE_KEY, String(cols));
    } catch {
      // ignore storage errors
    }
  };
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
      const sellerMap = new Map<
        string,
        {
          callsign: string;
          city_name: string | null;
          seller_type?: "pilot" | "store" | null;
          store_name?: string | null;
        }
      >();

      if (sellerIds.length > 0) {
        const { data: pilots } = await supabase
          .from("public_pilots")
          .select("id, callsign, city_name, seller_type, store_name")
          .in("id", sellerIds);

        if (pilots) {
          for (const p of pilots as {
            id: string;
            callsign: string;
            city_name: string | null;
            seller_type?: "pilot" | "store" | null;
            store_name?: string | null;
          }[]) {
            sellerMap.set(p.id, {
              callsign: p.callsign,
              city_name: p.city_name,
              seller_type: p.seller_type,
              store_name: p.store_name,
            });
          }
        }
      }

      const mapped: DisplayItem[] = (products as Product[]).map((p) => {
        const seller = sellerMap.get(p.seller_id);
        const isOfficial =
          p.listing_type === "official_merch" || p.listing_type === "rental";
        const isStore = seller?.seller_type === "store";
        return {
          slug: p.slug,
          title: p.name,
          listingType: p.listing_type,
          condition: p.condition === "used" ? "Used" : "New",
          sellerName: isOfficial
            ? "Official TW"
            : isStore && seller?.store_name
              ? seller.store_name
              : seller
                ? `@${seller.callsign}`
                : "TW Member",
          sellerType: isOfficial ? "official" : "member",
          originCity: p.origin_city_name || seller?.city_name || "Indonesia",
          price: p.base_price,
          deposit: p.deposit_amount > 0 ? p.deposit_amount : undefined,
          image: p.images?.[0] || FALLBACK_IMAGE[p.listing_type],
          createdAt: p.created_at,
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

  const sourceItems: DisplayItem[] = useMemo(() => {
    if (liveItems) return liveItems;
    return MARKETPLACE_ITEMS.map((item) => ({
      ...item,
      sellerType:
        item.sellerName.toLowerCase().includes("official") ||
        item.listingType === "official_merch" ||
        item.listingType === "rental"
          ? "official"
          : "member",
    }));
  }, [liveItems]);

  const availableCities = useMemo(() => {
    const cities = new Set<string>();
    for (const item of sourceItems) {
      if (item.originCity?.trim()) cities.add(item.originCity.trim());
    }
    return Array.from(cities).sort((a, b) => a.localeCompare(b));
  }, [sourceItems]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = sourceItems.filter((item) => {
      if (category !== "all" && item.listingType !== category) return false;
      if (condition !== "all" && item.condition !== condition) return false;
      if (sellerType !== "all" && item.sellerType !== sellerType) return false;
      if (cityFilter !== "all" && item.originCity !== cityFilter) return false;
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

    if (sortBy === "price_asc") {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortBy === "price_desc") {
      return [...list].sort((a, b) => b.price - a.price);
    }
    return list;
  }, [sourceItems, category, condition, sellerType, cityFilter, sortBy, query]);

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

      <main className="flex-1 py-8 lg:py-16">
        <div className="max-w-7xl w-full mx-auto px-4 lg:px-6 flex flex-col gap-8">
          {/* 1. Minimal Header & Filter Block (Stitch Template) */}
          <div className="flex flex-col gap-6 border-b border-outline pb-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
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
                <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
                  MARKETPLACE &amp; RENTALS
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 sm:flex-initial">
                  <Search className="w-[18px] h-[18px] text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="shop-search"
                    type="search"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search parts, merch, gear..."
                    className="w-full sm:w-64 pl-9 pr-3 py-2 rounded bg-surface-container border border-outline text-on-surface placeholder:text-on-surface-muted font-body text-body-md focus:border-secondary focus:ring-0"
                  />
                </div>

                <select
                  aria-label="Sort listings"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value as SortOption);
                    setPage(1);
                  }}
                  className="rounded bg-surface-container border border-outline text-on-surface font-body text-body-md py-2 pl-3 pr-8 focus:border-secondary focus:ring-0"
                >
                  <option value="newest">Newest</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>

                <Link
                  href="/dashboard/selling"
                  className="hidden sm:inline-flex items-center justify-center gap-1 px-4 py-2 min-h-[40px] rounded border border-secondary bg-transparent hover:bg-secondary hover:text-on-secondary text-on-surface font-label text-label-md uppercase tracking-wider transition-colors"
                >
                  <Plus className="w-[18px] h-[18px]" />
                  <span>Sell Your Gear</span>
                </Link>
              </div>
            </div>

            {/* 2. Category & Filter Bar */}
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              {/* Primary Horizontal Tabs */}
              <div
                className="flex items-center gap-1.5 overflow-x-auto pb-1 xl:pb-0 xl:flex-nowrap xl:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                role="tablist"
                aria-label="Catalog categories"
              >
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.value}
                    type="button"
                    role="tab"
                    aria-selected={category === cat.value}
                    onClick={() => {
                      setCategory(cat.value);
                      setPage(1);
                    }}
                    className={cn(
                      "shrink-0 whitespace-nowrap px-2.5 py-1.5 rounded-sm font-label text-[11px] font-semibold uppercase tracking-wide transition-colors cursor-pointer",
                      category === cat.value
                        ? "bg-primary text-on-primary"
                        : "bg-surface-container border border-outline hover:border-outline-strong text-on-surface-muted hover:text-on-surface"
                    )}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* Compact Secondary Filter Strip + Column Switcher */}
              <div className="flex flex-wrap xl:flex-nowrap items-center gap-1.5 shrink-0">
                <select
                  aria-label="Condition"
                  value={condition}
                  onChange={(e) => {
                    setCondition(e.target.value as "all" | "New" | "Used");
                    setPage(1);
                  }}
                  className="rounded bg-surface-container border border-outline text-on-surface font-body text-xs py-1.5 pl-2.5 pr-7 focus:border-secondary focus:ring-0"
                >
                  <option value="all">Condition: All</option>
                  <option value="New">New</option>
                  <option value="Used">Used</option>
                </select>

                <select
                  aria-label="Seller type"
                  value={sellerType}
                  onChange={(e) => {
                    setSellerType(e.target.value as SellerFilter);
                    setPage(1);
                  }}
                  className="rounded bg-surface-container border border-outline text-on-surface font-body text-xs py-1.5 pl-2.5 pr-7 focus:border-secondary focus:ring-0"
                >
                  <option value="all">Seller: All</option>
                  <option value="official">Official TW</option>
                  <option value="member">Member</option>
                </select>

                <select
                  aria-label="City"
                  value={cityFilter}
                  onChange={(e) => {
                    setCityFilter(e.target.value);
                    setPage(1);
                  }}
                  className="rounded bg-surface-container border border-outline text-on-surface font-body text-xs py-1.5 pl-2.5 pr-7 focus:border-secondary focus:ring-0"
                >
                  <option value="all">City: All</option>
                  {availableCities.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>

                {/* Desktop Grid Column Switcher (2–6) */}
                <div
                  role="group"
                  aria-label="Columns per row"
                  className="hidden lg:inline-flex items-center gap-0.5 rounded bg-surface-container border border-outline p-0.5 shrink-0"
                >
                  <span
                    className="inline-flex items-center justify-center px-1.5 text-on-surface-muted"
                    aria-hidden="true"
                  >
                    <Columns3 className="w-3.5 h-3.5" />
                  </span>
                  {GRID_COLS_OPTIONS.map((cols) => (
                    <button
                      key={cols}
                      type="button"
                      aria-label={`${cols} columns`}
                      aria-pressed={gridCols === cols}
                      onClick={() => handleSetGridCols(cols)}
                      className={cn(
                        "w-6 h-6 rounded-sm font-label text-[11px] font-semibold tabular-nums transition-colors cursor-pointer",
                        gridCols === cols
                          ? "bg-primary text-on-primary"
                          : "text-on-surface-muted hover:text-on-surface hover:bg-surface-container-high"
                      )}
                    >
                      {cols}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* 3. Product Grid */}
          {filtered.length === 0 ? (
            <div className="py-16 text-center rounded-md border border-outline bg-surface-container text-sm text-on-surface-muted">
              No items match your current filter.
            </div>
          ) : (
            <div
              className={cn(
                "grid gap-3 items-stretch",
                gridCols >= 5 ? "sm:gap-4" : "sm:gap-6",
                GRID_COLS_CLASS[gridCols]
              )}
            >
              {paginated.map((item) => {
                const isRental = item.listingType === "rental";
                const detailHref = isRental
                  ? `/rentals/${item.slug}`
                  : `/shop/${item.slug}`;
                return (
                  <article
                    key={item.slug}
                    className={cn(
                      "group relative h-full min-w-0 bg-surface-container border border-outline rounded-md overflow-hidden flex flex-col transition-colors",
                      isRental
                        ? "hover:border-primary"
                        : "hover:border-outline-strong"
                    )}
                  >
                    <Link
                      href={detailHref}
                      aria-label={item.title}
                      className="absolute inset-0 z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
                    />
                    <div className="relative aspect-square bg-surface-deep border-b border-outline overflow-hidden">
                      <Image
                        src={item.image}
                        alt={item.title}
                        fill
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 50vw, 25vw"
                        unoptimized={item.image.startsWith("http")}
                        className="object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                      />
                      <span
                        className={cn(
                          "absolute top-3 left-3 px-2 py-0.5 rounded-sm font-label text-label-sm uppercase tracking-wider",
                          isRental && "bg-primary text-on-primary",
                          !isRental &&
                            item.listingType === "official_merch" &&
                            "bg-secondary text-on-secondary",
                          !isRental &&
                            item.listingType === "sparepart" &&
                            "bg-tertiary text-on-tertiary border border-outline-strong"
                        )}
                      >
                        {isRental
                          ? "RENTAL"
                          : item.listingType === "official_merch"
                            ? "OFFICIAL"
                            : item.condition.toUpperCase()}
                      </span>
                    </div>

                    <div
                      className={cn(
                        "flex flex-col gap-1 flex-1",
                        gridCols >= 5 ? "p-2.5 sm:p-3" : "p-3 sm:p-4"
                      )}
                    >
                      <h2
                        className={cn(
                          "font-title text-on-surface group-hover:text-primary transition-colors line-clamp-2",
                          gridCols >= 5
                            ? "text-xs sm:text-sm leading-snug"
                            : "text-sm sm:text-title-md"
                        )}
                      >
                        {item.title}
                      </h2>
                      <p className="font-body text-xs sm:text-body-sm text-on-surface-muted line-clamp-1">
                        {item.sellerName} • {item.originCity}
                      </p>
                    </div>

                    <footer
                      className={cn(
                        "border-t border-outline flex items-center justify-between gap-1.5",
                        gridCols >= 5 ? "px-2.5 py-2" : "px-3 sm:px-4 py-2"
                      )}
                    >
                      <span
                        className={cn(
                          "font-title tabular-nums truncate",
                          isRental
                            ? "px-1.5 py-0.5 rounded-sm bg-primary text-on-primary font-label text-[10px] uppercase"
                            : gridCols >= 5
                              ? "text-xs sm:text-sm text-on-surface"
                              : "text-sm sm:text-title-md text-on-surface"
                        )}
                      >
                        {isRental
                          ? `${formatRupiah(item.price)} / day`
                          : formatRupiah(item.price)}
                      </span>

                      {isRental ? (
                        <span className="px-2 sm:px-3 py-1 rounded border border-outline-strong group-hover:border-secondary text-on-surface font-label text-label-sm uppercase transition-colors">
                          Book
                        </span>
                      ) : item.condition === "Used" ? (
                        <span className="px-2 sm:px-3 py-1 rounded border border-outline-strong group-hover:border-secondary text-on-surface font-label text-label-sm uppercase transition-colors">
                          View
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
                              listingType: item.listingType,
                            })
                          }
                          className="relative z-20 px-2 sm:px-3 py-1 rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-sm uppercase transition-colors cursor-pointer"
                        >
                          Add +
                        </button>
                      )}
                    </footer>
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
        </div>
      </main>

      {/* Mobile Floating Sell CTA */}
      <Link
        href="/dashboard/selling"
        aria-label="Sell your gear"
        className="sm:hidden fixed bottom-5 right-4 z-40 inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-full bg-primary hover:bg-primary-hover text-on-primary shadow-lg font-label text-label-md uppercase tracking-wider transition-colors"
      >
        <Plus className="w-4 h-4" />
        <span>Sell</span>
      </Link>

      <Footer />
    </div>
  );
}
