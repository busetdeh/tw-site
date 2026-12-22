"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Pagination } from "@/components/ui/pagination";
import { NEWS_CATEGORY_LABELS, type NewsCategory, type NewsPost } from "@/data/news";

const NEWS_PER_PAGE = 6;

const CATEGORY_TABS: { value: "all" | NewsCategory; label: string }[] = [
  { value: "all", label: "All" },
  { value: "recap", label: NEWS_CATEGORY_LABELS.recap },
  { value: "rules", label: NEWS_CATEGORY_LABELS.rules },
  { value: "gear", label: NEWS_CATEGORY_LABELS.gear },
  { value: "chapter", label: NEWS_CATEGORY_LABELS.chapter },
];

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function PostImage({ post, priority = false }: { post: NewsPost; priority?: boolean }) {
  return (
    <Image
      src={post.coverImage}
      alt={post.imageAlt}
      fill
      priority={priority}
      unoptimized={post.coverImage.startsWith("http")}
      sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
      className="object-cover transition-transform duration-300 ease-out group-hover:scale-105"
    />
  );
}

export function NewsBlog({ posts, embedded = false }: { posts: NewsPost[]; embedded?: boolean }) {
  const [activeCategory, setActiveCategory] = useState<"all" | NewsCategory>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const normalizedQuery = query.trim().toLowerCase();

  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      const matchesCategory = activeCategory === "all" || post.category === activeCategory;
      const searchable = `${post.title} ${post.summary} ${post.location} ${post.categoryLabel}`.toLowerCase();
      return matchesCategory && (!normalizedQuery || searchable.includes(normalizedQuery));
    });
  }, [activeCategory, normalizedQuery, posts]);

  const totalPages = Math.max(1, Math.ceil(filteredPosts.length / NEWS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const paginatedPosts = useMemo(
    () =>
      filteredPosts.slice(
        (currentPage - 1) * NEWS_PER_PAGE,
        currentPage * NEWS_PER_PAGE
      ),
    [filteredPosts, currentPage]
  );

  const featuredPost = posts.find((post) => post.isFeatured) ?? posts[0];

  return (
    <section className={cn(embedded ? "border-t border-outline py-10 sm:py-12" : "flex-1 py-8 sm:py-12")}>
      <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 flex flex-col gap-8 sm:gap-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-outline pb-5 sm:pb-6">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
              NEWS &amp; EVENTS BLOG
            </h1>
            <p className="text-sm text-on-surface-muted">
              Race recaps, chapter announcements, spec rules, and FPV build dispatches from across Indonesia.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                }}
                placeholder="Search articles, events..."
                aria-label="Search blog articles"
                className="w-full sm:w-64 pl-9 pr-3 py-2 min-h-10 rounded bg-surface-container border border-outline focus:border-secondary focus:ring-0 text-on-surface placeholder:text-on-surface-muted text-sm"
              />
            </div>
            <Link
              href="/events/register"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-10 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider transition-colors"
            >
              <CalendarDays className="w-4 h-4" />
              Register Event
            </Link>
          </div>
        </div>

        {featuredPost && (
          <Link
            href={`/news/${featuredPost.slug}`}
            className="group bg-surface-container border border-outline hover:border-outline-strong rounded-md overflow-hidden grid grid-cols-1 lg:grid-cols-12 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <div className="relative lg:col-span-7 aspect-video lg:aspect-auto lg:min-h-[320px] bg-surface-deep overflow-hidden border-b lg:border-b-0 lg:border-r border-outline block">
              <PostImage post={featuredPost} priority />
              <span className="absolute top-3 left-3 inline-flex items-center px-2 py-1 rounded-sm bg-secondary text-on-secondary text-[11px] font-semibold uppercase tracking-wider">
                HIGHLIGHT EVENT
              </span>
            </div>
            <div className="lg:col-span-5 p-5 sm:p-6 lg:p-8 flex flex-col justify-between gap-6">
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-1 rounded-sm bg-tertiary text-on-tertiary border border-outline-strong text-[11px] font-semibold uppercase">
                    {featuredPost.categoryLabel}
                  </span>
                  <span className="text-xs font-semibold uppercase text-on-surface-muted tabular-nums">
                    {formatDate(featuredPost.publishedAt)} • {featuredPost.location}
                  </span>
                </div>
                <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface group-hover:text-primary transition-colors text-balance">
                  {featuredPost.title}
                </h2>
                <p className="text-sm text-on-surface-muted text-pretty">{featuredPost.summary}</p>
              </div>
              <div className="pt-4 border-t border-outline flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-col">
                  <span className="text-sm font-semibold text-on-surface">{featuredPost.authorName}</span>
                  <span className="text-xs text-on-surface-muted">{featuredPost.readMinutes} min read</span>
                </div>
                <span className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-10 rounded border border-secondary group-hover:bg-secondary group-hover:text-on-secondary text-on-surface text-xs font-semibold uppercase tracking-wider transition-colors">
                  Read Full Recap <ArrowRight className="w-4 h-4" />
                </span>
              </div>
            </div>
          </Link>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Blog categories">
            {CATEGORY_TABS.map((tab) => {
              const isActive = activeCategory === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setActiveCategory(tab.value);
                    setPage(1);
                  }}
                  className={cn(
                    "shrink-0 px-3 py-1.5 rounded-sm text-[11px] font-semibold uppercase tracking-wider transition-colors cursor-pointer",
                    isActive
                      ? "bg-primary text-on-primary"
                      : "bg-surface-container border border-outline hover:border-outline-strong text-on-surface-muted"
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <span className="text-sm text-on-surface-muted tabular-nums">{filteredPosts.length} articles</span>
        </div>

        {filteredPosts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 items-stretch">
            {paginatedPosts.map((post) => (
              <Link
                key={post.id}
                href={`/news/${post.slug}`}
                className="group h-full bg-surface-container border border-outline hover:border-outline-strong rounded-md overflow-hidden flex flex-col transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <div className="relative aspect-video bg-surface-deep overflow-hidden border-b border-outline">
                  <PostImage post={post} />
                  <span className="absolute top-3 left-3 px-2 py-1 rounded-sm bg-tertiary text-on-tertiary border border-outline-strong text-[11px] font-semibold uppercase tracking-wider">
                    {post.categoryLabel}
                  </span>
                </div>
                <div className="p-4 flex flex-col justify-between gap-4 flex-1">
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold uppercase text-on-surface-muted tabular-nums">
                      {formatDate(post.publishedAt)} • {post.location}
                    </span>
                    <h3 className="text-lg font-semibold text-on-surface line-clamp-2">{post.title}</h3>
                    <p className="text-sm text-on-surface-muted line-clamp-3">{post.summary}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase text-on-surface">
                    <span>Read Article</span>
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="py-16 text-center rounded-md border border-outline bg-surface-container text-sm text-on-surface-muted">
            No articles match your current filter.
          </div>
        )}

        <Pagination
          currentPage={currentPage}
          totalItems={filteredPosts.length}
          pageSize={NEWS_PER_PAGE}
          onPageChange={setPage}
        />
      </div>
    </section>
  );
}
