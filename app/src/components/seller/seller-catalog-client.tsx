"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Check, Copy, Search, ShoppingBag } from "lucide-react";
import { cn, formatRupiah } from "@/lib/utils";
import { Pagination } from "@/components/ui/pagination";
import type { ListingType } from "@/types/database";

const ITEMS_PER_PAGE = 12;

export interface SellerCatalogProduct {
  id: string;
  slug: string;
  title: string;
  listingType: ListingType;
  condition: "New" | "Used";
  price: number;
  depositAmount?: number;
  stock: number;
  originCity: string;
  image: string;
  createdAt: string;
}

type TypeFilter = "all" | ListingType;
type ConditionFilter = "all" | "New" | "Used";
type SortOption = "newest" | "price_asc" | "price_desc";

const TYPE_LABELS: Record<TypeFilter, string> = {
  all: "Semua",
  sparepart: "Sparepart",
  official_merch: "Official Merch",
  rental: "Rental",
};

export function SellerCatalogClient({
  handle,
  displayName,
  items,
}: {
  handle: string;
  displayName: string;
  items: SellerCatalogProduct[];
}) {
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [conditionFilter, setConditionFilter] = useState<ConditionFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const [copied, setCopied] = useState(false);

  const availableTypes = useMemo(() => {
    const types = new Set<ListingType>(items.map((i) => i.listingType));
    return (["all", "sparepart", "official_merch", "rental"] as TypeFilter[]).filter(
      (t) => t === "all" || types.has(t)
    );
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((item) => {
      if (typeFilter !== "all" && item.listingType !== typeFilter) return false;
      if (conditionFilter !== "all" && item.condition !== conditionFilter) return false;
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !item.originCity.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === "price_asc") {
      sorted.sort((a, b) => a.price - b.price);
    } else if (sortBy === "price_desc") {
      sorted.sort((a, b) => b.price - a.price);
    } else {
      sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    return sorted;
  }, [items, query, typeFilter, conditionFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedItems = useMemo(
    () =>
      filtered.slice(
        (safePage - 1) * ITEMS_PER_PAGE,
        safePage * ITEMS_PER_PAGE
      ),
    [filtered, safePage]
  );

  const handleCopyLink = () => {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/seller/${handle}`
        : `/seller/${handle}`;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(url).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section className="flex flex-col gap-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-md bg-surface-container border border-outline p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder={`Cari produk dari ${displayName}...`}
              className="w-full pl-9 pr-3 py-2 rounded bg-surface-deep border border-outline text-sm text-on-surface placeholder:text-on-surface-muted focus:border-secondary focus:ring-0"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as SortOption);
                setCurrentPage(1);
              }}
              aria-label="Urutkan produk"
              className="rounded bg-surface-deep border border-outline text-xs font-semibold uppercase tracking-wider text-on-surface px-3 py-2 focus:border-secondary focus:ring-0"
            >
              <option value="newest">Terbaru</option>
              <option value="price_asc">Harga Terendah</option>
              <option value="price_desc">Harga Tertinggi</option>
            </select>

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-outline-strong hover:border-secondary bg-surface text-xs font-semibold uppercase tracking-wider text-on-surface cursor-pointer transition-colors"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-primary" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? "Link Disalin" : "Bagikan Katalog"}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-outline">
          <div className="flex flex-wrap items-center gap-1.5">
            {availableTypes.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTypeFilter(t);
                  setCurrentPage(1);
                }}
                className={cn(
                  "px-3 py-1.5 rounded-sm text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors",
                  typeFilter === t
                    ? "bg-primary text-on-primary"
                    : "bg-surface border border-outline text-on-surface-muted hover:text-on-surface"
                )}
              >
                {TYPE_LABELS[t]}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {(["all", "New", "Used"] as ConditionFilter[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setConditionFilter(c);
                  setCurrentPage(1);
                }}
                className={cn(
                  "px-2.5 py-1 rounded-sm text-[11px] font-semibold uppercase tracking-wider cursor-pointer transition-colors",
                  conditionFilter === c
                    ? "bg-secondary text-on-secondary"
                    : "bg-surface border border-outline text-on-surface-muted hover:text-on-surface"
                )}
              >
                {c === "all" ? "All Kondisi" : c}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Count */}
      <div className="flex items-center justify-between text-xs text-on-surface-muted tabular-nums">
        <span>
          Menampilkan <strong className="text-on-surface">{filtered.length}</strong> dari{" "}
          {items.length} produk aktif
        </span>
      </div>

      {/* Grid */}
      {items.length === 0 ? (
        <div className="rounded-md bg-surface-container border border-outline p-12 text-center flex flex-col items-center gap-3">
          <ShoppingBag className="w-8 h-8 text-on-surface-muted" />
          <p className="font-headline text-headline-sm uppercase text-on-surface">
            Belum Ada Produk Aktif
          </p>
          <p className="text-sm text-on-surface-muted max-w-md">
            {displayName} belum memiliki produk yang disetujui dan tayang di marketplace saat ini.
          </p>
          <Link
            href="/shop"
            className="mt-1 px-4 py-2 rounded border border-outline-strong hover:border-secondary text-xs font-semibold uppercase tracking-wider text-on-surface"
          >
            Jelajahi Marketplace →
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-md bg-surface-container border border-outline p-10 text-center flex flex-col items-center gap-3">
          <p className="text-sm text-on-surface-muted">
            Tidak ada produk yang cocok dengan pencarian atau filter ini.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setTypeFilter("all");
              setConditionFilter("all");
            }}
            className="px-4 py-2 rounded border border-outline-strong hover:border-secondary text-xs font-semibold uppercase tracking-wider text-on-surface cursor-pointer"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <>
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
          {paginatedItems.map((item) => {
            const href =
              item.listingType === "rental"
                ? `/rentals/${item.slug}`
                : `/shop/${item.slug}`;
            return (
              <Link
                key={item.id}
                href={href}
                className="group rounded-md bg-surface-container border border-outline hover:border-secondary overflow-hidden flex flex-col transition-colors"
              >
                <div className="relative aspect-square bg-surface-deep overflow-hidden">
                  <Image
                    src={item.image}
                    alt={item.title}
                    fill
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                    unoptimized={item.image.startsWith("http")}
                    className="object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute top-2 left-2 flex flex-wrap gap-1">
                    <span className="px-1.5 py-0.5 rounded-sm bg-surface/90 border border-outline-strong text-[10px] font-semibold uppercase tracking-wider text-on-surface">
                      {item.condition}
                    </span>
                    {item.listingType === "rental" && (
                      <span className="px-1.5 py-0.5 rounded-sm bg-primary text-on-primary text-[10px] font-semibold uppercase tracking-wider">
                        Rental
                      </span>
                    )}
                    {item.listingType === "official_merch" && (
                      <span className="px-1.5 py-0.5 rounded-sm bg-secondary text-on-secondary text-[10px] font-semibold uppercase tracking-wider">
                        Official
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-2">
                  <div className="flex flex-col gap-1">
                    <h3 className="font-title text-sm sm:text-title-md text-on-surface line-clamp-2 group-hover:text-secondary transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-[11px] sm:text-xs text-on-surface-muted truncate">
                      {item.originCity} • Stok {item.stock}
                    </p>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-headline text-base sm:text-title-lg text-on-surface tabular-nums">
                      {formatRupiah(item.price)}
                      {item.listingType === "rental" && (
                        <span className="text-[11px] font-body text-on-surface-muted">
                          {" "}
                          /hari
                        </span>
                      )}
                    </span>
                    {item.depositAmount ? (
                      <span className="text-[10px] text-on-surface-muted tabular-nums">
                        Deposit {formatRupiah(item.depositAmount)}
                      </span>
                    ) : null}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
        <Pagination
          currentPage={safePage}
          totalItems={filtered.length}
          pageSize={ITEMS_PER_PAGE}
          onPageChange={setCurrentPage}
          className="pt-2"
        />
        </>
      )}
    </section>
  );
}
