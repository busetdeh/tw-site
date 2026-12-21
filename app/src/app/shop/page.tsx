"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Plus, Search } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { useCart } from "@/components/layout/cart-context";
import { MARKETPLACE_ITEMS, type ListingType } from "@/data/mock-data";
import { cn, formatRupiah } from "@/lib/utils";

const CATEGORIES: { label: string; value: "all" | ListingType }[] = [
  { label: "All", value: "all" },
  { label: "Official Merch", value: "official_merch" },
  { label: "FPV Spareparts", value: "sparepart" },
  { label: "Streamer Gear Rental", value: "rental" },
];

export default function ShopPage() {
  const [category, setCategory] = useState<"all" | ListingType>("all");
  const [condition, setCondition] = useState<"all" | "New" | "Used">("all");
  const [query, setQuery] = useState("");
  const { addItem } = useCart();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MARKETPLACE_ITEMS.filter((item) => {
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
  }, [category, condition, query]);

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-6 py-10 flex flex-col gap-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-outline pb-6">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
              MARKETPLACE &amp; RENTALS
            </h1>
            <p className="text-sm text-on-surface-muted">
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
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.value}
                type="button"
                onClick={() => setCategory(cat.value)}
                className={cn(
                  "px-4 py-2 rounded text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer",
                  category === cat.value
                    ? "bg-primary text-on-primary"
                    : "bg-surface-container border border-outline text-on-surface-muted hover:text-on-surface"
                )}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter by condition"
              value={condition}
              onChange={(e) => setCondition(e.target.value as "all" | "New" | "Used")}
              className="rounded bg-surface-container border border-outline text-xs font-semibold uppercase text-on-surface px-3 py-2 focus:border-secondary focus:ring-0"
            >
              <option value="all">Condition: All</option>
              <option value="New">New</option>
              <option value="Used">Used</option>
            </select>

            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search gear, seller, city..."
                className="w-full rounded bg-surface-container border border-outline text-sm text-on-surface placeholder:text-on-surface-muted pl-9 pr-3 py-2 focus:border-secondary focus:ring-0"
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
            {filtered.map((item) => {
              const isRental = item.listingType === "rental";
              const detailHref = isRental ? "/rentals" : `/shop/${item.slug}`;
              return (
                <article
                  key={item.slug}
                  className={cn(
                    "h-full bg-surface-container border border-outline rounded-md overflow-hidden flex flex-col transition-colors",
                    isRental ? "hover:border-primary" : "hover:border-outline-strong"
                  )}
                >
                  <Link href={detailHref} className="relative aspect-square bg-surface-deep border-b border-outline block overflow-hidden">
                    <Image
                      src={item.image}
                      alt={item.title}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                      className="object-cover hover:scale-105 transition-transform duration-300"
                    />
                    <span
                      className={cn(
                        "absolute top-3 left-3 px-2 py-1 rounded-sm text-xs font-semibold uppercase tracking-wider",
                        isRental && "bg-primary text-on-primary",
                        !isRental && item.listingType === "official_merch" && "bg-secondary text-on-secondary",
                        !isRental && item.listingType === "sparepart" && "bg-tertiary text-on-tertiary border border-outline-strong"
                      )}
                    >
                      {isRental ? "RENTAL" : item.listingType === "official_merch" ? "OFFICIAL" : item.condition.toUpperCase()}
                    </span>
                  </Link>

                  <div className="p-4 flex flex-col gap-1 flex-1">
                    <Link href={detailHref} className="text-base font-semibold text-on-surface hover:text-primary transition-colors">
                      {item.title}
                    </Link>
                    <p className="text-[13px] text-on-surface-muted">
                      {item.sellerName} • {item.originCity}
                    </p>
                  </div>

                  <div className="px-4 py-2.5 border-t border-outline flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "font-semibold tabular-nums",
                        isRental
                          ? "px-2 py-1 rounded-sm bg-primary text-on-primary text-xs uppercase"
                          : "text-base text-on-surface"
                      )}
                    >
                      {isRental ? `${formatRupiah(item.price)} / day` : formatRupiah(item.price)}
                    </span>

                    {isRental ? (
                      <Link
                        href="/rentals"
                        className="px-3 py-1.5 rounded border border-outline-strong hover:border-secondary text-on-surface text-xs font-semibold uppercase transition-colors"
                      >
                        Book
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          addItem({
                            id: item.slug,
                            title: item.title,
                            seller: `${item.sellerName} • ${item.originCity}`,
                            price: item.price,
                            quantity: 1,
                            image: item.image,
                            variant: item.variants?.[0] ?? item.condition,
                          })
                        }
                        className="px-3 py-1.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase transition-colors cursor-pointer"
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
      </main>

      <Footer />
    </div>
  );
}
