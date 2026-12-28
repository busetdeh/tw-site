"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  Globe,
  Newspaper,
  Play,
  ShoppingBag,
  X,
} from "lucide-react";
import type { CommunityLinkCategory, ParsedTwLink } from "@/lib/community-links";
import { cn } from "@/lib/utils";

const CATEGORY_META: Record<
  CommunityLinkCategory,
  {
    badge: string;
    icon: typeof ShoppingBag;
    badgeClass: string;
  }
> = {
  marketplace: {
    badge: "MARKETPLACE",
    icon: ShoppingBag,
    badgeClass: "bg-primary/15 border-primary/40 text-primary",
  },
  news: {
    badge: "NEWS",
    icon: Newspaper,
    badgeClass: "bg-secondary/15 border-secondary/50 text-secondary",
  },
  event: {
    badge: "EVENT",
    icon: CalendarDays,
    badgeClass: "bg-emerald-500/15 border-emerald-500/40 text-emerald-400",
  },
  youtube: {
    badge: "YOUTUBE",
    icon: Play,
    badgeClass: "bg-red-500/15 border-red-500/40 text-red-400",
  },
  facebook: {
    badge: "FACEBOOK",
    icon: Globe,
    badgeClass: "bg-blue-500/15 border-blue-500/40 text-blue-400",
  },
  instagram: {
    badge: "INSTAGRAM",
    icon: Globe,
    badgeClass: "bg-pink-500/15 border-pink-500/40 text-pink-400",
  },
};

export function TwLinkCard({
  link,
  onRemove,
  compact = false,
}: {
  link: ParsedTwLink;
  onRemove?: () => void;
  compact?: boolean;
}) {
  const meta = CATEGORY_META[link.category];
  const Icon = meta.icon;

  const content = (
    <div
      className={cn(
        "group flex items-center justify-between gap-3 rounded-md bg-surface-deep border border-outline hover:border-secondary transition-colors",
        compact ? "px-3 py-2" : "px-3.5 py-2.5"
      )}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={cn(
            "shrink-0 w-9 h-9 rounded border flex items-center justify-center",
            meta.badgeClass
          )}
        >
          <Icon className="w-4 h-4" />
        </div>
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className={cn(
                "px-1.5 py-0.5 rounded-sm border text-[9px] font-semibold uppercase tracking-wider shrink-0",
                meta.badgeClass
              )}
            >
              {meta.badge}
            </span>
            <span className="text-[11px] font-mono text-on-surface-muted truncate">
              {link.href}
            </span>
          </div>
          <span className="text-sm font-semibold text-on-surface truncate group-hover:text-secondary transition-colors">
            {link.label}
          </span>
          {!compact && (
            <span className="text-xs text-on-surface-muted truncate">
              {link.sublabel}
            </span>
          )}
        </div>
      </div>

      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          aria-label="Hapus link TW"
          className="shrink-0 p-1 rounded text-on-surface-muted hover:text-primary hover:bg-surface-container cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      ) : (
        <ArrowUpRight className="w-4 h-4 shrink-0 text-on-surface-muted group-hover:text-secondary transition-colors" />
      )}
    </div>
  );

  if (onRemove) return content;

  if (link.isExternal || /^https?:\/\//i.test(link.href)) {
    return (
      <a
        href={link.href}
        target="_blank"
        rel="noopener noreferrer"
        className="block"
      >
        {content}
      </a>
    );
  }

  return (
    <Link href={link.href} className="block">
      {content}
    </Link>
  );
}
