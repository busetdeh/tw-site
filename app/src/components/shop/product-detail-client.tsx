"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronRight, Minus, Plus, ShieldCheck, ShoppingBag, Truck } from "lucide-react";
import { useCart } from "@/components/layout/cart-context";
import type { MarketplaceItem } from "@/data/mock-data";
import { cn, formatRupiah } from "@/lib/utils";

export function ProductDetailClient({ item }: { item: MarketplaceItem }) {
  const [activeImage, setActiveImage] = useState(item.gallery[0] ?? item.image);
  const [selectedVariant, setSelectedVariant] = useState(item.variants?.[0] ?? "");
  const [qty, setQty] = useState(1);
  const { addItem } = useCart();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
      {/* Left Gallery */}
      <div className="lg:col-span-6 flex flex-col gap-3">
        <div className="relative aspect-square rounded-md bg-surface-deep border border-outline overflow-hidden">
          <Image
            src={activeImage}
            alt={item.title}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover"
          />
        </div>
        <div className="grid grid-cols-4 gap-3">
          {item.gallery.map((img, i) => (
            <button
              key={`${img}-${i}`}
              type="button"
              onClick={() => setActiveImage(img)}
              className={cn(
                "relative aspect-square rounded overflow-hidden bg-surface-deep border cursor-pointer transition-colors",
                activeImage === img ? "border-2 border-primary" : "border-outline hover:border-outline-strong"
              )}
            >
              <Image src={img} alt={`${item.title} view ${i + 1}`} fill sizes="120px" className="object-cover" />
            </button>
          ))}
        </div>
      </div>

      {/* Right Details */}
      <div className="lg:col-span-6 flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-1 rounded-sm bg-tertiary border border-outline-strong text-xs font-semibold uppercase tracking-wider">
              {item.condition}
            </span>
            <span className="px-2 py-1 rounded-sm border border-secondary text-xs font-semibold uppercase tracking-wider">
              {item.listingType === "official_merch" ? "OFFICIAL STORE" : "MEMBER LISTING"}
            </span>
          </div>

          <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
            {item.title}
          </h1>
          <div className="flex items-baseline gap-4">
            <span className="font-headline text-headline-lg text-on-surface tabular-nums">
              {formatRupiah(item.price)}
            </span>
            <span className="text-[13px] text-on-surface-muted tabular-nums">
              In stock ({item.stock} units)
            </span>
          </div>
          <p className="text-sm text-on-surface-muted leading-6">{item.description}</p>
        </div>

        {/* Seller Card */}
        <Link
          href={
            item.listingType === "official_merch"
              ? "/shop"
              : item.listingType === "rental"
                ? "/rentals"
                : item.sellerCallsign
                  ? `/seller/${encodeURIComponent(item.sellerCallsign)}`
                  : "/shop"
          }
          className="flex items-center justify-between gap-4 p-4 rounded-md bg-surface-container border border-outline hover:border-outline-strong transition-colors"
        >
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-muted">
              Sold by
            </span>
            <span className="text-base font-semibold text-on-surface">{item.sellerName}</span>
            <span className="text-[13px] text-on-surface-muted">
              {item.originCity} •{" "}
              {item.listingType === "official_merch"
                ? "Throttle Warriors Official Store"
                : item.listingType === "rental"
                  ? "Official TW Gear Rental"
                  : item.sellerType === "store"
                    ? "Verified Store Partner"
                    : "Verified Squadron Seller"}
            </span>
          </div>
          <ChevronRight className="w-5 h-5 text-on-surface-muted" />
        </Link>

        {/* Variants */}
        {item.variants && item.variants.length > 0 && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider">
              <span className="text-on-surface-muted">Variant</span>
              <span className="text-on-surface">{selectedVariant}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {item.variants.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setSelectedVariant(v)}
                  className={cn(
                    "px-3 py-2.5 rounded text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer",
                    selectedVariant === v
                      ? "border-2 border-primary bg-surface-container-high text-on-surface"
                      : "border border-outline bg-surface-container text-on-surface-muted hover:border-outline-strong"
                  )}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Qty + Add to Cart */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="inline-flex items-center justify-between border border-outline bg-surface-container rounded min-h-[44px] px-1">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="w-9 h-9 inline-flex items-center justify-center text-on-surface-muted hover:text-on-surface cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-10 text-center text-sm font-semibold tabular-nums">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(item.stock, q + 1))}
                aria-label="Increase quantity"
                className="w-9 h-9 inline-flex items-center justify-center text-on-surface-muted hover:text-on-surface cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                addItem({
                  id: `${item.slug}-${selectedVariant}`,
                  slug: item.slug,
                  title: item.title,
                  seller: `${item.sellerName} • ${item.originCity}`,
                  price: item.price,
                  quantity: qty,
                  image: item.image,
                  variant: selectedVariant || item.condition,
                  listingType: item.listingType,
                })
              }
              className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-2.5 min-h-[44px] rounded bg-primary hover:bg-primary-hover text-on-primary text-sm font-semibold uppercase tracking-wider transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              Add to Cart
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded bg-surface-container border border-outline text-[13px] text-on-surface-muted">
            <span className="inline-flex items-center gap-2">
              <Truck className="w-4 h-4" />
              Ships from <strong className="text-on-surface">{item.originCity}</strong> • {item.weightGrams}g
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4" />
              Escrow Protected
            </span>
          </div>
        </div>

        {/* Specs */}
        <section className="flex flex-col gap-2 pt-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-on-surface">
            Technical Specifications
          </h2>
          <div className="rounded-md bg-surface-container border border-outline divide-y divide-outline">
            {item.specs.map((spec) => (
              <div key={spec.label} className="grid grid-cols-2 px-4 py-2.5 text-[13px]">
                <span className="text-on-surface-muted">{spec.label}</span>
                <span className="text-on-surface text-right font-medium">{spec.value}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
