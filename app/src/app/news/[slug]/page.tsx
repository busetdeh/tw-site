import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowRight, CalendarDays, Clock3, MapPin } from "lucide-react";
import { notFound } from "next/navigation";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { getPublishedNewsPost } from "@/lib/news";

export const dynamic = "force-dynamic";

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

export default async function NewsDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPublishedNewsPost(slug);
  if (!post) notFound();

  const paragraphs = post.content.split("\n\n").filter(Boolean);

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <main className="flex-1 py-8 sm:py-12">
        <article className="max-w-4xl mx-auto px-3 sm:px-4 lg:px-6 flex flex-col gap-6 sm:gap-8">
          <div className="flex items-center justify-between gap-4">
            <Link href="/news" className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface transition-colors">
              <ArrowLeft className="w-4 h-4" />
              Back to News
            </Link>
            <span className="text-xs text-on-surface-muted uppercase tracking-wider">{post.categoryLabel}</span>
          </div>

          <header className="flex flex-col gap-4 border-b border-outline pb-6 sm:pb-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-1 rounded-sm bg-tertiary text-on-tertiary border border-outline-strong text-[11px] font-semibold uppercase tracking-wider">
                {post.categoryLabel}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs text-on-surface-muted tabular-nums">
                <CalendarDays className="w-3.5 h-3.5 text-primary" />
                {formatDate(post.publishedAt)}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs text-on-surface-muted">
                <Clock3 className="w-3.5 h-3.5 text-primary" />
                {post.readMinutes} min read
              </span>
            </div>
            <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface text-balance">
              {post.title}
            </h1>
            <p className="text-base leading-6 text-on-surface-muted text-pretty">{post.summary}</p>
            <div className="flex flex-wrap items-center gap-4 text-sm text-on-surface-muted">
              <span className="font-semibold text-on-surface">{post.authorName}</span>
              <span className="inline-flex items-center gap-1.5"><MapPin className="w-4 h-4 text-primary" />{post.location}</span>
            </div>
          </header>

          <div className="relative aspect-video rounded-md overflow-hidden border border-outline bg-surface-deep">
            <Image
              src={post.coverImage}
              alt={post.imageAlt}
              fill
              priority
              unoptimized={post.coverImage.startsWith("http")}
              sizes="(max-width: 768px) 100vw, 896px"
              className="object-cover"
            />
          </div>

          <div className="max-w-3xl mx-auto w-full flex flex-col gap-5 text-base leading-7 text-on-surface-muted">
            {paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </div>

          <div className="border-t border-outline pt-6 flex items-center justify-between gap-4">
            <Link href="/news" className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface transition-colors">
              <ArrowLeft className="w-4 h-4" />
              All Articles
            </Link>
            <Link href="/events/register" className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider transition-colors">
              Register for an Event
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </article>
      </main>
      <Footer />
    </div>
  );
}
