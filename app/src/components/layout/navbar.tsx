"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Menu, Search, ShoppingBag, User, X } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { useCart } from "@/components/layout/cart-context";

const NAV_LINKS = [
  { label: "Community", href: "/community" },
  { label: "Pilots", href: "/pilots" },
  { label: "Fly Spots", href: "/fly-spots" },
  { label: "Gallery", href: "/gallery" },
  { label: "News & Events", href: "/events" },
  { label: "Marketplace", href: "/shop" },
  { label: "Rent Gear", href: "/rentals" },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { openCart, totalCount } = useCart();
  const { user, profile, signOut } = useAuth();
  const callsignLabel = profile?.callsign ? `@${profile.callsign}` : "Member Hub";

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
          {NAV_LINKS.map((item) => (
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
          {NAV_LINKS.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="text-sm font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface py-1"
            >
              {item.label}
            </Link>
          ))}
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
