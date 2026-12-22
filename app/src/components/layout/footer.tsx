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
                  className="px-2 py-1 rounded-sm bg-surface-container border border-outline hover:border-primary text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface transition-colors"
                >
                  {s.label}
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
          <div className="pt-2 border-t border-outline flex items-center gap-3 text-xs uppercase tracking-wider">
            <Link href="/dashboard/selling" className="text-on-surface-muted hover:text-on-surface transition-colors">
              Sell Gear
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
