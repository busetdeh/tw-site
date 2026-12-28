"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface PaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  pageSizeOptions?: number[];
  onPageSizeChange?: (size: number) => void;
  className?: string;
}

export const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 30, 40, 50];

export function Pagination({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  onPageSizeChange,
  className,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalPages <= 1 && (!onPageSizeChange || totalItems === 0)) return null;

  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  const pages: number[] = [];
  for (let p = 1; p <= totalPages; p++) {
    pages.push(p);
  }

  const go = (page: number) => {
    const next = Math.min(Math.max(1, page), totalPages);
    if (next === safePage) return;
    onPageChange(next);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <nav
      aria-label="Pagination"
      className={cn(
        "flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-outline",
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-muted tabular-nums">
          Showing {start}–{end} of {totalItems}
        </p>

        {onPageSizeChange && (
          <label className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-on-surface-muted">
            <span>Tampilkan</span>
            <select
              value={pageSize}
              onChange={(e) => {
                onPageSizeChange(Number(e.target.value));
                onPageChange(1);
              }}
              aria-label="Jumlah data per halaman"
              className="rounded bg-surface-container border border-outline focus:border-secondary focus:ring-0 px-2 py-1 text-xs font-semibold text-on-surface tabular-nums cursor-pointer"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {totalPages > 1 && (
      <div className="flex items-center gap-1.5 flex-wrap justify-center">
        <button
          type="button"
          onClick={() => go(safePage - 1)}
          disabled={safePage <= 1}
          aria-label="Previous page"
          className="inline-flex items-center gap-1 px-3 py-2 rounded border border-outline bg-surface-container hover:border-secondary disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold uppercase text-on-surface cursor-pointer transition-colors"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          Prev
        </button>

        {pages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => go(p)}
            aria-current={p === safePage ? "page" : undefined}
            className={cn(
              "min-w-[36px] h-9 px-2.5 rounded text-xs font-semibold tabular-nums cursor-pointer transition-colors",
              p === safePage
                ? "bg-primary text-on-primary"
                : "border border-outline bg-surface-container text-on-surface-muted hover:text-on-surface hover:border-outline-strong"
            )}
          >
            {p}
          </button>
        ))}

        <button
          type="button"
          onClick={() => go(safePage + 1)}
          disabled={safePage >= totalPages}
          aria-label="Next page"
          className="inline-flex items-center gap-1 px-3 py-2 rounded border border-outline bg-surface-container hover:border-secondary disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold uppercase text-on-surface cursor-pointer transition-colors"
        >
          Next
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
      )}
    </nav>
  );
}
