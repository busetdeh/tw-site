"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { SiteSettings } from "@/types/database";

interface FooterSettingsState {
  short_description: string;
  address: string;
  operating_hours: string;
  contact_whatsapp: string | null;
  contact_email: string | null;
  instagram_url: string | null;
  youtube_url: string | null;
  tiktok_url: string | null;
  discord_url: string | null;
}

const DEFAULT_FOOTER_SETTINGS: FooterSettingsState = {
  short_description:
    "Free-to-join Indonesian FPV drone community, member marketplace, and streamer gear rental.",
  address: "Jakarta Selatan",
  operating_hours: "Mon–Sun 10:00–20:00 WIB",
  contact_whatsapp: null,
  contact_email: null,
  instagram_url: null,
  youtube_url: null,
  tiktok_url: null,
  discord_url: null,
};

const SOCIAL_ICONS: Record<string, React.ReactNode> = {
  Instagram: (
    <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z" />
    </svg>
  ),
  YouTube: (
    <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  ),
  TikTok: (
    <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
    </svg>
  ),
  Discord: (
    <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  ),
};

export function Footer() {
  const [settings, setSettings] = useState<FooterSettingsState>(DEFAULT_FOOTER_SETTINGS);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    const loadSettings = () => {
      const supabase = createClient();
      supabase
        .from("site_settings")
        .select("*")
        .eq("id", "global")
        .maybeSingle()
        .then(({ data }) => {
          if (!data) return;
          const s = data as SiteSettings;
          setSettings({
            short_description: s.short_description || DEFAULT_FOOTER_SETTINGS.short_description,
            address: s.address || DEFAULT_FOOTER_SETTINGS.address,
            operating_hours: s.operating_hours || DEFAULT_FOOTER_SETTINGS.operating_hours,
            contact_whatsapp: s.contact_whatsapp,
            contact_email: s.contact_email,
            instagram_url: s.instagram_url,
            youtube_url: s.youtube_url,
            tiktok_url: s.tiktok_url,
            discord_url: s.discord_url,
          });
        });
    };

    loadSettings();
    window.addEventListener("tw:site-settings-updated", loadSettings);
    return () => {
      window.removeEventListener("tw:site-settings-updated", loadSettings);
    };
  }, []);

  const socials = [
    { label: "Instagram", href: settings.instagram_url },
    { label: "YouTube", href: settings.youtube_url },
    { label: "TikTok", href: settings.tiktok_url },
    { label: "Discord", href: settings.discord_url },
  ].filter((item): item is { label: string; href: string } => Boolean(item.href));

  return (
    <footer className="bg-surface-deep border-t border-outline mt-auto">
      <div className="max-w-7xl mx-auto px-4 lg:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="flex flex-col gap-3">
          <Link href="/" className="inline-flex items-center w-fit">
            <Image
              src="/images/logo-throttle-warriors.jpg"
              alt="Throttle Warriors"
              width={168}
              height={48}
              className="h-12 w-auto object-contain"
            />
          </Link>
          <p className="text-[13px] leading-5 text-on-surface-muted">
            {settings.short_description}
          </p>
          {socials.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {socials.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  title={s.label}
                  className="inline-flex items-center justify-center w-9 h-9 rounded bg-surface-container border border-outline hover:border-primary text-on-surface-muted hover:text-on-surface transition-colors"
                >
                  {SOCIAL_ICONS[s.label]}
                </a>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-on-surface">
            Community
          </h4>
          <Link href="/pilots" className="text-[13px] text-on-surface-muted hover:text-on-surface transition-colors">
            Squadron Roster
          </Link>
          <Link href="/fly-spots" className="text-[13px] text-on-surface-muted hover:text-on-surface transition-colors">
            Fly Spots Directory
          </Link>
          <Link href="/gallery" className="text-[13px] text-on-surface-muted hover:text-on-surface transition-colors">
            Squadron Gallery
          </Link>
          <Link href="/events" className="text-[13px] text-on-surface-muted hover:text-on-surface transition-colors">
            Events Calendar
          </Link>
        </div>

        <div className="flex flex-col gap-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-on-surface">
            Marketplace &amp; Hub
          </h4>
          <Link href="/shop" className="text-[13px] text-on-surface-muted hover:text-on-surface transition-colors">
            Official Merch &amp; Parts
          </Link>
          <Link href="/rentals" className="text-[13px] text-on-surface-muted hover:text-on-surface transition-colors">
            Streamer Gear Rental
          </Link>
          <Link href="/repair-booking" className="text-[13px] text-on-surface-muted hover:text-on-surface transition-colors">
            Repair &amp; Tuning Bench
          </Link>
          <Link href="/dashboard" className="text-[13px] text-on-surface-muted hover:text-on-surface transition-colors">
            Member &amp; Seller Hub
          </Link>
        </div>

        <div className="flex flex-col gap-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-on-surface">
            Basecamp
          </h4>
          <p className="text-[13px] text-on-surface-muted">
            {settings.address}
            {settings.operating_hours ? ` • ${settings.operating_hours}` : ""}
          </p>
          {settings.contact_whatsapp && (
            <p className="text-[13px] text-on-surface-muted">
              WA: {settings.contact_whatsapp}
            </p>
          )}
          {settings.contact_email && (
            <a
              href={`mailto:${settings.contact_email}`}
              className="text-[13px] text-on-surface-muted hover:text-on-surface transition-colors"
            >
              {settings.contact_email}
            </a>
          )}
          <p className="text-[13px] text-on-surface-muted">
            © 2026 Throttle Warriors
          </p>
          <div className="pt-2 border-t border-outline flex flex-wrap items-center gap-x-3 gap-y-1 text-xs uppercase tracking-wider">
            <Link href="/terms" className="text-on-surface-muted hover:text-on-surface transition-colors">
              Terms
            </Link>
            <span className="text-on-surface-muted">•</span>
            <Link href="/privacy" className="text-on-surface-muted hover:text-on-surface transition-colors">
              Privacy
            </Link>
            <span className="text-on-surface-muted">•</span>
            <Link href="/rental-policy" className="text-on-surface-muted hover:text-on-surface transition-colors">
              Rental Policy
            </Link>
            <span className="text-on-surface-muted">•</span>
            <Link href="/admin" className="text-on-surface-muted hover:text-primary transition-colors">
              Admin Ops
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
