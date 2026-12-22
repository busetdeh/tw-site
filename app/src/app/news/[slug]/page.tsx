import Link from "next/link";
import Image from "next/image";
import { ArrowRight, CalendarDays, Clock3, MapPin } from "lucide-react";
import { notFound } from "next/navigation";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { getPublishedNewsPost } from "@/lib/news";

export const dynamic = "force-dynamic";

const PODIUM = [
  { position: "P1", pilot: "@RYUSPEED", detail: "Surabaya • Five33", lap: "18.4s", variant: "bg-primary text-on-primary" },
  { position: "P2", pilot: "@VORTEXFPV", detail: 'Bandung • Apex 5"', lap: "19.1s", variant: "bg-secondary text-on-secondary" },
  { position: "P3", pilot: "@KESTRELFPV", detail: "Jakarta • Shendrones", lap: "19.8s", variant: "bg-tertiary text-on-tertiary border border-outline-strong" },
];

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default async function NewsDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPublishedNewsPost(slug);
  if (!post) notFound();

  const paragraphs = post.content.split("\n\n").filter(Boolean);
  const isEventHighlight = post.isFeatured;

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />

      <main className="flex-1">
        <section className="border-b border-outline bg-surface">
          <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 py-8 sm:py-10 flex flex-col gap-5 sm:gap-6">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-on-surface-muted text-[11px] sm:text-xs font-semibold uppercase tracking-wider">
              <Link href="/" className="hover:text-on-surface transition-colors">Home</Link>
              <span aria-hidden="true">/</span>
              <Link href="/events" className="hover:text-on-surface transition-colors">News &amp; Events</Link>
              <span aria-hidden="true">/</span>
              <span className="text-on-surface truncate">{post.title}</span>
            </nav>

            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center px-2 py-1 rounded-sm bg-secondary text-on-secondary text-[11px] font-semibold uppercase tracking-wider">
                {isEventHighlight ? "HIGHLIGHT EVENT" : post.categoryLabel}
              </span>
              <span className="text-xs font-semibold uppercase text-on-surface-muted tabular-nums">
                {formatDate(post.publishedAt)} • {post.location}
              </span>
            </div>

            <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface max-w-4xl text-balance">
              {post.title}
            </h1>

            <div className="relative aspect-video w-full rounded-md overflow-hidden border border-outline bg-surface-deep">
              <Image
                src={post.coverImage}
                alt={post.imageAlt}
                fill
                priority
                unoptimized={post.coverImage.startsWith("http")}
                sizes="(max-width: 768px) 100vw, 1280px"
                className="object-cover"
              />
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 bg-surface-container border border-outline rounded-md divide-y lg:divide-y-0 lg:divide-x divide-outline">
              <div className="p-4 flex flex-col gap-1">
                <span className="font-headline text-headline-md text-on-surface uppercase">{post.categoryLabel}</span>
                <span className="text-[11px] font-semibold uppercase text-on-surface-muted">Story Type</span>
              </div>
              <div className="p-4 flex flex-col gap-1">
                <span className="font-headline text-headline-md text-on-surface tabular-nums">{formatDate(post.publishedAt)}</span>
                <span className="text-[11px] font-semibold uppercase text-on-surface-muted">Published</span>
              </div>
              <div className="p-4 flex flex-col gap-1">
                <span className="font-headline text-headline-md text-on-surface">{post.location}</span>
                <span className="text-[11px] font-semibold uppercase text-on-surface-muted">Location</span>
              </div>
              <div className="p-4 flex flex-col gap-1">
                <span className="font-headline text-headline-md text-on-surface tabular-nums">{post.readMinutes} MIN</span>
                <span className="text-[11px] font-semibold uppercase text-on-surface-muted">Read Time</span>
              </div>
            </div>
          </div>
        </section>

        <section className="py-10 sm:py-16">
          <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <article className="lg:col-span-8 flex flex-col gap-5 sm:gap-6">
              {paragraphs.map((paragraph, index) => (
                <p
                  key={paragraph}
                  className={index === 0
                    ? "text-lg leading-7 text-on-surface max-w-prose text-pretty"
                    : "text-sm leading-6 text-on-surface-muted max-w-prose text-pretty"}
                >
                  {paragraph}
                </p>
              ))}

              {paragraphs.length > 1 && (
                <>
                  <h2 className="font-headline text-headline-md uppercase text-on-surface pt-2">
                    {isEventHighlight ? "PIT LANE & BROADCAST SETUP" : "FIELD NOTES"}
                  </h2>
                  <p className="text-sm leading-6 text-on-surface-muted max-w-prose text-pretty">
                    {isEventHighlight
                      ? "The community crew kept the pit lane moving with clear calls, disciplined VTX checks, and a reliable broadcast setup from TW Basecamp."
                      : "This dispatch is part of the Throttle Warriors field log: practical notes, community updates, and verified stories from pilots across Indonesia."}
                  </p>
                </>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                {[post.coverImage, "/images/events/image_2.png"].map((image, index) => (
                  <figure key={image} className="group bg-surface-container border border-outline rounded-md overflow-hidden">
                    <div className="relative aspect-video bg-surface-deep overflow-hidden border-b border-outline">
                      <Image
                        src={image}
                        alt={index === 0 ? post.imageAlt : "Throttle Warriors event pit lane"}
                        fill
                        sizes="(max-width: 640px) 100vw, 400px"
                        className="object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                      />
                    </div>
                    <figcaption className="p-3 text-[13px] text-on-surface-muted">
                      {index === 0 ? post.title : "Community pit lane and flight operations."}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </article>

            <aside className="lg:col-span-4 flex flex-col gap-5 sm:gap-6 lg:sticky lg:top-24">
              <div className="bg-surface-container border border-outline rounded-md p-5 flex flex-col gap-4">
                <div className="flex items-center gap-3 border-b border-outline pb-4">
                  {post.authorAvatar ? (
                    <div className="relative w-10 h-10 rounded-sm overflow-hidden border border-outline shrink-0">
                      <Image src={post.authorAvatar} alt={post.authorName} fill sizes="40px" className="object-cover" />
                    </div>
                  ) : (
                    <div className="w-10 h-10 rounded-sm bg-primary/15 border border-primary/40 flex items-center justify-center text-primary font-headline text-lg">
                      TW
                    </div>
                  )}
                  <div>
                    <p className="text-sm font-semibold text-on-surface">{post.authorName}</p>
                    <p className="text-xs text-on-surface-muted">Throttle Warriors Dispatch</p>
                  </div>
                </div>
                <div className="flex flex-col gap-2 text-sm text-on-surface-muted">
                  <span className="inline-flex items-center gap-2"><CalendarDays className="w-4 h-4 text-primary" />{formatDate(post.publishedAt)}</span>
                  <span className="inline-flex items-center gap-2"><MapPin className="w-4 h-4 text-primary" />{post.location}</span>
                  <span className="inline-flex items-center gap-2"><Clock3 className="w-4 h-4 text-primary" />{post.readMinutes} min read</span>
                </div>
              </div>

              <div className="bg-surface-container border border-outline rounded-md p-5 flex flex-col gap-4">
                <h2 className="font-headline text-headline-md uppercase text-on-surface">
                  {isEventHighlight ? "OFFICIAL PODIUM" : "NEXT ACTION"}
                </h2>
                {isEventHighlight ? (
                  <div className="divide-y divide-outline">
                    {PODIUM.map((row) => (
                      <div key={row.position} className="py-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <span className={`w-7 h-7 rounded-sm ${row.variant} text-[11px] font-semibold flex items-center justify-center shrink-0`}>
                            {row.position}
                          </span>
                          <div>
                            <p className="text-sm font-semibold text-on-surface">{row.pilot}</p>
                            <p className="text-xs text-on-surface-muted">{row.detail}</p>
                          </div>
                        </div>
                        <span className="text-xs font-semibold text-on-surface tabular-nums">{row.lap}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm leading-6 text-on-surface-muted">
                    Explore the next community session or submit your own dispatch to the Squadron editorial desk.
                  </p>
                )}
                <Link href="/events/register" className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-11 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider transition-colors">
                  Register for an Event
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </aside>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
