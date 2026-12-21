"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { HERO_SLIDES } from "@/data/homepage";
import { cn } from "@/lib/utils";

export function HeroCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeSlide = HERO_SLIDES[activeIndex];

  const stepSlide = (delta: number) => {
    setActiveIndex((prev) => (prev + delta + HERO_SLIDES.length) % HERO_SLIDES.length);
  };

  return (
    <section
      aria-label="Featured highlights carousel"
      className="relative overflow-hidden border-b border-outline bg-surface-deep"
    >
      <div className="relative min-h-[420px] lg:min-h-[520px] flex items-center">
        <div className="absolute inset-0">
          <Image
            src={activeSlide.image}
            alt={activeSlide.imageAlt}
            fill
            priority={activeIndex === 0}
            sizes="100vw"
            className="object-cover object-center opacity-75"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-surface via-surface/90 to-surface/35" />
        </div>

        <div className="relative w-full max-w-7xl mx-auto px-4 lg:px-6 py-16 lg:py-24">
          <div className="max-w-2xl flex flex-col gap-6">
            <div className="relative inline-block">
              <svg
                className="absolute -left-3 -top-2 w-48 h-16 lg:w-64 lg:h-20 opacity-90 pointer-events-none"
                viewBox="0 0 240 80"
                fill="none"
                aria-hidden="true"
              >
                <polygon points="0,72 44,8 68,8 24,72" fill="#DC2626" />
                <polygon points="56,72 100,8 112,8 68,72" fill="#FFFFFF" opacity="0.22" />
                <polygon points="94,72 138,8 150,8 106,72" fill="#DC2626" opacity="0.55" />
              </svg>
              {activeIndex === 0 ? (
                <h1 className="relative font-headline text-display-lg-mobile lg:text-display-lg uppercase tracking-tight text-on-surface text-balance">
                  {activeSlide.headline}
                </h1>
              ) : (
                <p className="relative font-headline text-display-lg-mobile lg:text-display-lg uppercase tracking-tight text-on-surface text-balance">
                  {activeSlide.headline}
                </p>
              )}
            </div>

            <p className="text-base leading-6 text-on-surface-muted max-w-prose text-pretty">
              {activeSlide.description}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <Link
                href={activeSlide.primaryCta.href}
                className="inline-flex items-center justify-center px-6 py-2.5 min-h-[44px] rounded bg-primary hover:bg-primary-hover text-on-primary text-sm font-semibold uppercase tracking-wider transition-colors"
              >
                {activeSlide.primaryCta.label}
              </Link>
              <Link
                href={activeSlide.secondaryCta.href}
                className="inline-flex items-center justify-center px-6 py-2.5 min-h-[44px] rounded border border-secondary bg-transparent hover:bg-secondary hover:text-on-secondary text-on-surface text-sm font-semibold uppercase tracking-wider transition-colors"
              >
                {activeSlide.secondaryCta.label}
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Carousel Controls */}
      <div className="relative max-w-7xl mx-auto px-4 lg:px-6 pb-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2" role="tablist" aria-label="Hero slides">
          {HERO_SLIDES.map((slide, index) => (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={index === activeIndex}
              aria-label={`Slide ${index + 1}: ${slide.headline}`}
              onClick={() => setActiveIndex(index)}
              className={cn(
                "h-1.5 rounded-sm transition-all cursor-pointer",
                index === activeIndex
                  ? "w-10 bg-primary"
                  : "w-6 bg-outline-strong hover:bg-on-surface-muted"
              )}
            />
          ))}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => stepSlide(-1)}
            aria-label="Previous hero slide"
            className="inline-flex items-center justify-center w-10 h-10 rounded border border-outline bg-surface-container hover:border-secondary text-on-surface transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => stepSlide(1)}
            aria-label="Next hero slide"
            className="inline-flex items-center justify-center w-10 h-10 rounded border border-outline bg-surface-container hover:border-secondary text-on-surface transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </section>
  );
}
