import Link from "next/link";
import Image from "next/image";
import { Lock, ShieldCheck } from "lucide-react";

interface ComingSoonProps {
  shortDescription?: string | null;
  instagramUrl?: string | null;
  youtubeUrl?: string | null;
  tiktokUrl?: string | null;
  discordUrl?: string | null;
}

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

export function ComingSoonPage({
  shortDescription,
  instagramUrl,
  youtubeUrl,
  tiktokUrl,
  discordUrl,
}: ComingSoonProps) {
  const socials = [
    { label: "Instagram", href: instagramUrl },
    { label: "YouTube", href: youtubeUrl },
    { label: "TikTok", href: tiktokUrl },
    { label: "Discord", href: discordUrl },
  ].filter((item): item is { label: string; href: string } => Boolean(item.href));

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface selection:bg-primary selection:text-on-primary">
      <main className="flex-1 flex items-center py-8 lg:py-16">
        <div className="w-full max-w-7xl mx-auto px-4 lg:px-6 flex flex-col gap-10 lg:gap-14">
          {/* Standalone Brand Mark */}
          <div className="flex items-center justify-between gap-4 border-b border-outline pb-4">
            <Link
              href="/"
              className="inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
            >
              <Image
                src="/images/logo-throttle-warriors.jpg"
                alt="Throttle Warriors"
                width={180}
                height={52}
                priority
                className="h-11 sm:h-12 w-auto object-contain"
              />
            </Link>

            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-sm bg-surface-container border border-outline text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              Pre-Launch
            </span>
          </div>

          {/* Main Coming Soon Hero */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7 flex flex-col gap-6">
              <div className="relative inline-block w-fit">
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
                <h1 className="relative font-headline text-5xl sm:text-display-lg uppercase tracking-tight text-on-surface leading-[0.95]">
                  COMING SOON
                </h1>
              </div>

              <p className="text-base sm:text-lg leading-7 text-on-surface-muted max-w-xl">
                {shortDescription ||
                  "Free-to-join Indonesian FPV drone community, member marketplace, and streamer gear rental. Platform baru Throttle Warriors sedang dalam tahap finalisasi."}
              </p>

              {/* Feature Teaser Pills */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-xl pt-1">
                {[
                  { title: "Squadron Hub", desc: "Profil pilot, rigs & fly spots" },
                  { title: "Marketplace", desc: "Merch resmi & sparepart FPV" },
                  { title: "Gear Rental", desc: "Sewa unit streamer siap pakai" },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="rounded-md bg-surface-container border border-outline p-3.5 flex flex-col gap-1"
                  >
                    <span className="font-headline text-sm uppercase tracking-wider text-on-surface">
                      {item.title}
                    </span>
                    <span className="text-xs text-on-surface-muted leading-4">
                      {item.desc}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link
                  href="/login?next=/"
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider transition-colors"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Admin Login
                </Link>
                {socials.length > 0 && (
                  <div className="flex items-center gap-2">
                    {socials.map((s) => (
                      <a
                        key={s.label}
                        href={s.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={s.label}
                        title={s.label}
                        className="inline-flex items-center justify-center w-10 h-10 rounded bg-surface-container border border-outline hover:border-primary text-on-surface-muted hover:text-on-surface transition-colors"
                      >
                        {SOCIAL_ICONS[s.label]}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right Visual Card */}
            <div className="lg:col-span-5">
              <div className="relative aspect-[4/3] rounded-lg bg-surface-deep border border-outline-strong overflow-hidden">
                <Image
                  src="/images/image_1.png"
                  alt="Throttle Warriors FPV Drone"
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 42vw"
                  className="object-cover opacity-80"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/20 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 rounded bg-surface-deep/90 border border-outline px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                      Throttle Warriors ID
                    </span>
                    <span className="font-headline text-sm uppercase text-on-surface">
                      FLY. BUILD. TRADE.
                    </span>
                  </div>
                  <Lock className="w-4 h-4 text-on-surface-muted shrink-0" />
                </div>
              </div>
            </div>
          </section>

          {/* Bottom Line */}
          <div className="border-t border-outline pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-on-surface-muted">
            <span>© 2026 Throttle Warriors. All rights reserved.</span>
            <span>Akses penuh sementara hanya tersedia untuk Admin.</span>
          </div>
        </div>
      </main>
    </div>
  );
}
