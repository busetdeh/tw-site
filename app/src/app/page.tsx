import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { HeroCarousel } from "@/components/home/hero-carousel";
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
import { cn } from "@/lib/utils";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />

      <main id="top" className="flex-1">
        {/* Hero Carousel */}
        <HeroCarousel />

        {/* Community Stats Strip */}
        <section
          aria-label="Community highlights"
          className="border-b border-outline bg-surface-container"
        >
          <div className="max-w-7xl mx-auto px-4 lg:px-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-outline">
              {COMMUNITY_STATS.map((stat) => (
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
              {FEATURED_ITEMS.map((item) => (
                <article
                  key={item.id}
                  className={cn(
                    "group h-full min-w-[84%] snap-start bg-surface-container border border-outline rounded-md overflow-hidden flex flex-col transition-colors sm:min-w-0",
                    item.badge === "RENTAL"
                      ? "hover:border-primary"
                      : "hover:border-outline-strong"
                  )}
                >
                  <div className="relative aspect-square bg-surface-deep overflow-hidden border-b border-outline">
                    <Image
                      src={item.image}
                      alt={item.imageAlt}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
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
                    <h3 className="text-base font-semibold text-on-surface">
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
                    <Link
                      href={item.href}
                      className={cn(
                        "px-4 py-1.5 rounded text-xs font-semibold uppercase transition-colors",
                        item.ctaVariant === "primary"
                          ? "bg-primary hover:bg-primary-hover text-on-primary"
                          : "border border-outline-strong hover:border-secondary text-on-surface"
                      )}
                    >
                      {item.ctaLabel}
                    </Link>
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
              {FEATURED_PILOTS.map((pilot) => (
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
            <article className="group bg-surface-container border border-outline hover:border-outline-strong rounded-md overflow-hidden grid grid-cols-1 lg:grid-cols-12 transition-colors">
              <div className="relative lg:col-span-7 aspect-video lg:aspect-auto lg:min-h-[320px] bg-surface-deep overflow-hidden border-b lg:border-b-0 lg:border-r border-outline">
                <Image
                  src={HIGHLIGHT_EVENT.image}
                  alt={HIGHLIGHT_EVENT.imageAlt}
                  fill
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className="object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                />
                <span className="absolute top-4 left-4 inline-flex items-center px-2 py-1 rounded-sm bg-secondary text-on-secondary text-xs font-semibold uppercase tracking-wider">
                  HIGHLIGHT EVENT
                </span>
              </div>

              <div className="lg:col-span-5 p-6 lg:p-8 flex flex-col justify-between gap-6">
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-muted tabular-nums">
                    {HIGHLIGHT_EVENT.dateLocation}
                  </span>
                  <h3 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface text-balance">
                    {HIGHLIGHT_EVENT.title}
                  </h3>
                  <p className="text-sm text-on-surface-muted text-pretty">
                    {HIGHLIGHT_EVENT.summary}
                  </p>
                </div>

                <div className="pt-4 border-t border-outline flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-6">
                    {HIGHLIGHT_EVENT.stats.map((stat) => (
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
                  <Link
                    href={HIGHLIGHT_EVENT.href}
                    className="inline-flex items-center justify-center px-4 py-2 rounded border border-secondary bg-transparent hover:bg-secondary hover:text-on-secondary text-on-surface text-xs font-semibold uppercase tracking-wider transition-colors"
                  >
                    {HIGHLIGHT_EVENT.ctaLabel}
                  </Link>
                </div>
              </div>
            </article>

            {/* News Grid */}
            <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:mx-0 md:grid md:grid-cols-2 md:gap-6 md:overflow-visible md:px-0">
              {NEWS_ITEMS.map((item) => (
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
              {TRAINING_REPAIR_ITEMS.map((service) => (
                <article
                  key={service.id}
                  className="h-full min-w-[84%] snap-start bg-surface-container border border-outline hover:border-outline-strong rounded-md overflow-hidden flex flex-col transition-colors md:min-w-0"
                >
                  <div className="relative aspect-video bg-surface-deep overflow-hidden border-b border-outline">
                    <Image
                      src={service.image}
                      alt={service.imageAlt}
                      fill
                      sizes="(max-width: 768px) 100vw, 50vw"
                      className="object-cover"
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
                    <h3 className="text-lg font-semibold text-on-surface">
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
                    <Link
                      href={service.href}
                      className={cn(
                        "px-4 py-2 rounded text-xs font-semibold uppercase tracking-wider transition-colors",
                        service.ctaVariant === "primary"
                          ? "bg-primary hover:bg-primary-hover text-on-primary"
                          : "border border-secondary bg-transparent hover:bg-secondary hover:text-on-secondary text-on-surface"
                      )}
                    >
                      {service.ctaLabel}
                    </Link>
                  </div>
                </article>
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
              {UPCOMING_EVENTS.map((ev) => (
                <div
                  key={ev.id}
                  className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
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
                      <h3 className="text-lg font-semibold text-on-surface">
                        {ev.title}
                      </h3>
                      <p className="text-[13px] text-on-surface-muted">
                        {ev.details}
                      </p>
                    </div>
                  </div>
                  <Link
                    href={ev.href}
                    className="inline-flex items-center justify-center px-4 py-2 rounded border border-secondary bg-transparent hover:bg-secondary hover:text-on-secondary text-on-surface text-xs font-semibold uppercase tracking-wider transition-colors self-start sm:self-center"
                  >
                    {ev.ctaLabel}
                  </Link>
                </div>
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
              {HOME_GALLERY_HIGHLIGHTS.map((shot) => (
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
              {HOME_FLY_SPOTS.map((spot) => (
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
      </main>

      <Footer />
    </div>
  );
}
