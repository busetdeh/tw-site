"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { HERO_SLIDES, type HeroSlide } from "@/data/homepage";
import { cn } from "@/lib/utils";

export function HeroCarousel({ slides }: { slides?: HeroSlide[] }) {
  const activeSlides = slides && slides.length > 0 ? slides : HERO_SLIDES;
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const safeIndex = activeIndex % activeSlides.length;

  const stepSlide = (delta: number) => {
    setActiveIndex((prev) => (prev + delta + activeSlides.length) % activeSlides.length);
  };

  useEffect(() => {
    if (isPaused || activeSlides.length <= 1) return;

    const interval = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % activeSlides.length);
    }, 7000);

    return () => window.clearInterval(interval);
  }, [isPaused, activeSlides.length]);

  return (
    <section
      aria-label="Featured highlights carousel"
      className="relative overflow-hidden border-b border-outline bg-surface-deep"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setIsPaused(false);
        }
      }}
    >
      <div className="overflow-hidden">
        <div
          className="flex min-h-[420px] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none lg:min-h-[520px]"
          style={{ transform: `translateX(-${safeIndex * 100}%)` }}
          aria-live="polite"
        >
          {activeSlides.map((slide, index) => {
            const isActive = index === safeIndex;

            return (
              <div
                key={slide.id}
                className="relative flex min-w-full items-center"
                aria-hidden={!isActive}
              >
                <div className="absolute inset-0">
                  <Image
                    src={slide.image}
                    alt={slide.imageAlt}
                    fill
                    priority={index === 0}
                    sizes="100vw"
                    unoptimized={slide.image.startsWith("http")}
                    className="object-cover object-center opacity-75"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-surface via-surface/90 to-surface/35" />
                </div>

                <div className="relative w-full max-w-7xl mx-auto px-4 py-16 lg:px-6 lg:py-24">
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
                      {index === 0 ? (
                        <h1 className="relative font-headline text-display-lg-mobile lg:text-display-lg uppercase tracking-tight text-on-surface text-balance">
                          {slide.headline}
                        </h1>
                      ) : (
                        <h2 className="relative font-headline text-display-lg-mobile lg:text-display-lg uppercase tracking-tight text-on-surface text-balance">
                          {slide.headline}
                        </h2>
                      )}
                    </div>

                    <p className="text-base leading-6 text-on-surface-muted max-w-prose text-pretty">
                      {slide.description}
                    </p>

                    <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 sm:gap-4 pt-1">
                      <Link
                        href={slide.primaryCta.href}
                        tabIndex={isActive ? undefined : -1}
                        className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-2.5 min-h-[44px] rounded bg-primary hover:bg-primary-hover text-on-primary text-sm font-semibold uppercase tracking-wider transition-colors"
                      >
                        {slide.primaryCta.label}
                      </Link>
                      <Link
                        href={slide.secondaryCta.href}
                        tabIndex={isActive ? undefined : -1}
                        className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-2.5 min-h-[44px] rounded border border-secondary bg-transparent hover:bg-secondary hover:text-on-secondary text-on-surface text-sm font-semibold uppercase tracking-wider transition-colors"
                      >
                        {slide.secondaryCta.label}
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Carousel Controls */}
      <div className="relative max-w-7xl mx-auto px-4 lg:px-6 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2" role="tablist" aria-label="Hero slides">
          {activeSlides.map((slide, index) => (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={index === safeIndex}
              aria-label={`Slide ${index + 1}: ${slide.headline}`}
              onClick={() => setActiveIndex(index)}
              className={cn(
                "h-1.5 rounded-sm transition-all cursor-pointer",
                index === safeIndex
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
