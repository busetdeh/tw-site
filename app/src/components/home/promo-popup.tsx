"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Check, Copy, Sparkles, X } from "lucide-react";
import type { Promotion } from "@/types/database";

export function PromoPopup({ promo }: { promo: Promotion | null }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!promo) return;
    const key = `tw_promo_popup_dismissed_${promo.id}_${promo.updated_at || ""}`;
    try {
      if (window.sessionStorage.getItem(key) === "1") return;
    } catch {
      // Ignore storage errors
    }
    const timer = setTimeout(() => setOpen(true), 600);
    return () => clearTimeout(timer);
  }, [promo]);

  if (!promo || !open) return null;

  const dismiss = () => {
    setOpen(false);
    const key = `tw_promo_popup_dismissed_${promo.id}_${promo.updated_at || ""}`;
    try {
      window.sessionStorage.setItem(key, "1");
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="home-promo-popup-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div className="relative w-full max-w-md rounded-xl bg-surface-container border border-primary/60 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <button
          type="button"
          onClick={dismiss}
          aria-label="Tutup promo"
          className="absolute top-3 right-3 z-10 inline-flex items-center justify-center w-8 h-8 rounded-full bg-black/70 hover:bg-primary text-white cursor-pointer transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {promo.image_url && (
          <div className="relative aspect-[16/10] w-full bg-surface-deep border-b border-outline overflow-hidden">
            <Image
              src={promo.image_url}
              alt={promo.title}
              fill
              sizes="(max-width: 640px) 100vw, 448px"
              unoptimized={promo.image_url.startsWith("http")}
              className="object-cover"
            />
          </div>
        )}

        <div className="p-5 sm:p-6 flex flex-col gap-3 overflow-y-auto">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm bg-primary/15 border border-primary/40 text-primary text-[11px] font-bold uppercase tracking-wider w-fit">
            <Sparkles className="w-3 h-3" />
            {promo.badge_text || "PROMO"}
          </span>

          <h2
            id="home-promo-popup-title"
            className="font-headline text-xl sm:text-2xl uppercase text-on-surface text-balance"
          >
            {promo.title}
          </h2>

          {promo.subtitle && (
            <p className="text-sm text-on-surface-muted leading-6">
              {promo.subtitle}
            </p>
          )}

          {promo.promo_code && (
            <button
              type="button"
              onClick={() => {
                navigator.clipboard
                  ?.writeText(promo.promo_code || "")
                  .catch(() => {});
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              className="w-full px-4 py-2.5 rounded-md border border-dashed border-primary/60 bg-surface-deep flex items-center justify-between gap-2 text-xs cursor-pointer hover:border-secondary transition-colors"
            >
              <span className="text-on-surface-muted uppercase tracking-wider font-semibold">
                Kode Promo
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-sm font-bold text-on-surface">
                {promo.promo_code}
                {copied ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4 text-on-surface-muted" />
                )}
              </span>
            </button>
          )}

          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <Link
              href={promo.cta_href || "/shop"}
              onClick={dismiss}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-md bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider transition-colors"
            >
              <span>{promo.cta_label || "Lihat Promo"}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={dismiss}
              className="px-4 py-3 rounded-md border border-outline-strong hover:border-secondary text-xs font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface cursor-pointer"
            >
              Nanti Saja
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
