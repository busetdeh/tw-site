import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, BadgeCheck, MapPin } from "lucide-react";
import { notFound } from "next/navigation";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { PilotProfileTabs } from "@/components/pilots/pilot-profile-tabs";
import { MARKETPLACE_ITEMS, PILOTS } from "@/data/mock-data";

export function generateStaticParams() {
  return PILOTS.map((p) => ({ callsign: p.slug }));
}

export default async function PilotProfilePage({
  params,
}: {
  params: Promise<{ callsign: string }>;
}) {
  const { callsign } = await params;
  const pilot = PILOTS.find((p) => p.slug === callsign);
  if (!pilot) notFound();

  const listings = MARKETPLACE_ITEMS.filter(
    (item) => item.sellerCallsign === pilot.slug
  );

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-6 py-8 lg:py-12 flex flex-col gap-8">
        <Link
          href="/pilots"
          className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Squadron Roster
        </Link>

        {/* Banner */}
        <section className="relative overflow-hidden rounded-md bg-surface-container border border-outline p-6 sm:p-8 flex flex-col md:flex-row md:items-center gap-6">
          <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-md overflow-hidden border-2 border-primary shrink-0">
            <Image src={pilot.avatar} alt={pilot.callsign} fill sizes="112px" className="object-cover" />
          </div>
          <div className="flex-1 flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
                {pilot.callsign}
              </h1>
              {pilot.verified && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm bg-primary text-on-primary text-xs font-semibold uppercase tracking-wider">
                  <BadgeCheck className="w-3.5 h-3.5" />
                  Verified Pilot
                </span>
              )}
            </div>
            <p className="inline-flex items-center gap-1.5 text-sm text-on-surface-muted">
              <MapPin className="w-4 h-4 text-primary" />
              {pilot.fullName} • {pilot.city} • {pilot.specialty}
            </p>
            <p className="text-sm text-on-surface-muted max-w-2xl leading-6">{pilot.bio}</p>
          </div>
        </section>

        <PilotProfileTabs pilot={pilot} listings={listings} />
      </main>
      <Footer />
    </div>
  );
}
