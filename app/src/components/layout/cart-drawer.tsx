"use client";

import Link from "next/link";
import Image from "next/image";
import { Minus, Plus, ShieldCheck, Trash2, X } from "lucide-react";
import { useCart } from "@/components/layout/cart-context";
import { formatRupiah } from "@/lib/utils";

export function CartDrawer() {
  const { items, isOpen, closeCart, updateQty, removeItem, totalCount } = useCart();

  if (!isOpen) return null;

  const subtotal = items.reduce(
    (sum, item) => sum + item.price * item.quantity * (item.rentalDays ?? 1),
    0
  );
  const deposits = items.reduce(
    (sum, item) => sum + (item.depositAmount ?? 0) * item.quantity,
    0
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping cart">
      <button
        type="button"
        aria-label="Close cart overlay"
        onClick={closeCart}
        className="absolute inset-0 bg-black/70 backdrop-blur-xs cursor-pointer"
      />

      <aside className="relative w-full max-w-md bg-surface-container border-l border-outline h-full flex flex-col">
        <div className="px-5 h-16 border-b border-outline flex items-center justify-between">
          <h2 className="font-headline text-headline-sm uppercase tracking-wider text-on-surface tabular-nums">
            YOUR CART ({totalCount})
          </h2>
          <button
            type="button"
            onClick={closeCart}
            aria-label="Close cart"
            className="w-9 h-9 rounded border border-outline bg-surface hover:border-secondary inline-flex items-center justify-center text-on-surface-muted hover:text-on-surface transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
          {items.length === 0 ? (
            <div className="py-16 text-center flex flex-col items-center gap-3">
              <p className="text-sm text-on-surface-muted">Your cart is empty.</p>
              <Link
                href="/shop"
                onClick={closeCart}
                className="px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider"
              >
                Explore Marketplace
              </Link>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-md bg-surface border border-outline flex gap-3"
              >
                <div className="relative w-20 h-20 rounded overflow-hidden bg-surface-deep border border-outline shrink-0">
                  <Image
                    src={item.image}
                    alt={item.title}
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                </div>

                <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-on-surface truncate">
                        {item.title}
                      </h3>
                      <p className="text-xs text-on-surface-muted truncate">
                        {item.seller}
                      </p>
                      {item.variant && (
                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded-sm bg-tertiary text-[11px] font-medium text-on-surface-muted">
                          {item.variant}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label={`Remove ${item.title}`}
                      className="text-on-surface-muted hover:text-primary transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center border border-outline rounded bg-surface-container">
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, -1)}
                        aria-label="Decrease quantity"
                        className="w-7 h-7 inline-flex items-center justify-center text-on-surface-muted hover:text-on-surface cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-7 text-center text-xs font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, 1)}
                        aria-label="Increase quantity"
                        className="w-7 h-7 inline-flex items-center justify-center text-on-surface-muted hover:text-on-surface cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-semibold text-on-surface tabular-nums">
                      {formatRupiah(item.price * item.quantity * (item.rentalDays ?? 1))}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="p-5 border-t border-outline bg-surface-deep flex flex-col gap-3">
          <div className="flex items-center justify-between text-sm text-on-surface-muted">
            <span>Subtotal</span>
            <span className="tabular-nums text-on-surface font-medium">
              {formatRupiah(subtotal)}
            </span>
          </div>
          {deposits > 0 && (
            <div className="flex items-center justify-between text-sm text-on-surface-muted">
              <span>Mandatory Rental Deposit</span>
              <span className="tabular-nums text-primary font-medium">
                {formatRupiah(deposits)}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between pt-2 border-t border-outline">
            <span className="text-sm font-semibold uppercase tracking-wider text-on-surface">
              Estimated Total
            </span>
            <span className="font-headline text-headline-sm text-on-surface tabular-nums">
              {formatRupiah(subtotal + deposits)}
            </span>
          </div>

          <Link
            href="/checkout"
            onClick={closeCart}
            className="w-full inline-flex items-center justify-center px-5 py-3 rounded bg-primary hover:bg-primary-hover text-on-primary text-sm font-semibold uppercase tracking-wider transition-colors"
          >
            Proceed to Checkout
          </Link>

          <p className="inline-flex items-center justify-center gap-1.5 text-[11px] text-on-surface-muted">
            <ShieldCheck className="w-3.5 h-3.5 text-on-surface-muted" />
            Escrow protected until items arrive
          </p>
        </div>
      </aside>
    </div>
  );
}
