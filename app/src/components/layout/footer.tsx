import Link from "next/link";
import Image from "next/image";

export function Footer() {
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
            Free-to-join Indonesian FPV drone community, member marketplace, and streamer gear rental.
          </p>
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
            Jakarta Selatan • Mon–Sun 10:00–20:00 WIB
          </p>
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
