"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronDown, Menu, Search, ShoppingBag, User, X } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { useCart } from "@/components/layout/cart-context";

const PRIMARY_LINKS = [
  { label: "Community", href: "/community" },
  { label: "News & Events", href: "/events" },
  { label: "Marketplace", href: "/shop" },
  { label: "Rent Gear", href: "/rentals" },
];

const EXPLORE_LINKS = [
  { label: "Pilots", href: "/pilots" },
  { label: "Fly Spots", href: "/fly-spots" },
  { label: "Gallery", href: "/gallery" },
  { label: "Training & Repair", href: "/repair-booking" },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const exploreRef = useRef<HTMLDivElement>(null);
  const { openCart, totalCount } = useCart();
  const { user, profile, signOut } = useAuth();
  const callsignLabel = profile?.callsign ? `@${profile.callsign}` : "Member Hub";

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        exploreRef.current &&
        !exploreRef.current.contains(event.target as Node)
      ) {
        setExploreOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <header className="sticky top-0 z-40 bg-surface/95 backdrop-blur border-b border-outline">
      <div className="max-w-7xl mx-auto px-4 lg:px-6 h-16 flex items-center justify-between gap-4">
        <Link
          href="/"
          className="inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm shrink-0"
        >
          <Image
            src="/images/logo-throttle-warriors.jpg"
            alt="Throttle Warriors"
            width={154}
            height={44}
            priority
            className="h-10 w-auto object-contain mix-blend-lighten"
          />
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-6"
        >
          <Link
            href="/community"
            className="text-xs font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface transition-colors"
          >
            Community
          </Link>

          <div ref={exploreRef} className="relative">
            <button
              type="button"
              onClick={() => setExploreOpen((prev) => !prev)}
              aria-expanded={exploreOpen}
              aria-haspopup="menu"
              className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface transition-colors cursor-pointer"
            >
              <span>Explore</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${
                  exploreOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {exploreOpen && (
              <div
                role="menu"
                className="absolute left-0 top-full mt-3 w-48 rounded-md bg-surface-container border border-outline-strong shadow-xl py-1.5 z-50"
              >
                {EXPLORE_LINKS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    role="menuitem"
                    onClick={() => setExploreOpen(false)}
                    className="block px-4 py-2 text-xs font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface hover:bg-surface-container-high transition-colors"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            )}
          </div>

          {PRIMARY_LINKS.slice(1).map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="text-xs font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/shop"
            aria-label="Search marketplace and pilots"
            className="inline-flex items-center justify-center w-10 h-10 rounded border border-outline bg-surface-container hover:border-outline-strong text-on-surface transition-colors"
          >
            <Search className="w-4 h-4" />
          </Link>

          <button
            type="button"
            onClick={openCart}
            aria-label={`Shopping cart, ${totalCount} items`}
            className="relative inline-flex items-center justify-center w-10 h-10 rounded border border-outline bg-surface-container hover:border-outline-strong text-on-surface transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            {totalCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute -top-1.5 -right-1.5 inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-primary text-on-primary text-xs font-semibold tabular-nums"
              >
                {totalCount}
              </span>
            )}
          </button>

          {user ? (
            <div className="hidden sm:flex items-center gap-2">
              {profile?.role === "admin" && (
                <Link
                  href="/admin"
                  className="inline-flex items-center justify-center px-3 py-2 min-h-[40px] rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider transition-colors"
                >
                  Admin
                </Link>
              )}
              <Link
                href="/dashboard"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] rounded border border-secondary bg-transparent hover:bg-secondary hover:text-on-secondary text-on-surface text-xs font-semibold uppercase tracking-wider transition-colors"
              >
                <User className="w-3.5 h-3.5" />
                {callsignLabel}
              </Link>
            </div>
          ) : (
            <Link
              href="/login"
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 min-h-[40px] rounded border border-secondary bg-transparent hover:bg-secondary hover:text-on-secondary text-on-surface text-xs font-semibold uppercase tracking-wider transition-colors"
            >
              Join Free / Login
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded border border-outline bg-surface-container text-on-surface cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-outline bg-surface-container px-4 py-4 flex flex-col gap-3">
          {PRIMARY_LINKS.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="text-sm font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface py-1"
            >
              {item.label}
            </Link>
          ))}
          <div className="border-t border-outline pt-2 flex flex-col gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-primary py-0.5">
              Explore
            </span>
            {EXPLORE_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="text-sm font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface py-1 pl-3"
              >
                {item.label}
              </Link>
            ))}
          </div>
          <div className="border-t border-outline pt-2 flex flex-col gap-1">
            <Link
              href="/dashboard"
              onClick={() => setMobileOpen(false)}
              className="text-sm font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface py-1"
            >
              Member Hub
            </Link>
            <Link
              href="/admin"
              onClick={() => setMobileOpen(false)}
              className="text-sm font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface py-1"
            >
              Admin Ops
            </Link>
          </div>
          {user ? (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                signOut();
              }}
              className="mt-2 inline-flex items-center justify-center px-4 py-2.5 rounded border border-primary text-primary text-xs font-semibold uppercase tracking-wider hover:bg-primary hover:text-on-primary transition-colors cursor-pointer"
            >
              Logout ({callsignLabel})
            </button>
          ) : (
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="mt-2 inline-flex items-center justify-center px-4 py-2.5 rounded border border-secondary text-on-surface text-xs font-semibold uppercase tracking-wider hover:bg-secondary hover:text-on-secondary transition-colors"
            >
              Join Free / Login
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
