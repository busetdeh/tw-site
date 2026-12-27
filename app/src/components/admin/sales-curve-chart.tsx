"use client";

import { useMemo, useState } from "react";
import { TrendingUp } from "lucide-react";
import { cn, formatRupiah } from "@/lib/utils";

export interface SalesChartPoint {
  date: string; // YYYY-MM-DD
  label: string; // short display label
  merch: number;
  rental: number;
  seller: number;
}

export type SalesRangeDays = 7 | 30 | 90;

interface SalesCurveChartProps {
  data: SalesChartPoint[];
  range: SalesRangeDays;
  onRangeChange: (next: SalesRangeDays) => void;
  isLive: boolean;
  loading?: boolean;
}

type SeriesKey = "merch" | "rental" | "seller";

const SERIES_META: {
  key: SeriesKey;
  label: string;
  stroke: string;
  dotClass: string;
  pillActive: string;
}[] = [
  {
    key: "merch",
    label: "Produk Merch",
    stroke: "#e11d48",
    dotClass: "bg-[#e11d48]",
    pillActive: "border-[#e11d48]/60 bg-[#e11d48]/15 text-on-surface",
  },
  {
    key: "rental",
    label: "Rental",
    stroke: "#38bdf8",
    dotClass: "bg-[#38bdf8]",
    pillActive: "border-[#38bdf8]/60 bg-[#38bdf8]/15 text-on-surface",
  },
  {
    key: "seller",
    label: "Produk Seller",
    stroke: "#10b981",
    dotClass: "bg-[#10b981]",
    pillActive: "border-[#10b981]/60 bg-[#10b981]/15 text-on-surface",
  },
];

function formatCompactAxis(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1)}M`;
  }
  if (value >= 1_000) {
    return `${Math.round(value / 1_000)}K`;
  }
  return String(Math.round(value));
}

/**
 * Monotone cubic interpolation path (never overshoots below baseline 0).
 */
function buildSmoothPath(points: { x: number; y: number }[], maxY: number): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  const clampY = (y: number) => Math.min(maxY, Math.max(0, y));
  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;

    const tension = 0.22;
    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = clampY(p1.y + (p2.y - p0.y) * tension);
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = clampY(p2.y - (p3.y - p1.y) * tension);

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }

  return d;
}

export function SalesCurveChart({
  data,
  range,
  onRangeChange,
  isLive,
  loading,
}: SalesCurveChartProps) {
  const [visible, setVisible] = useState<Record<SeriesKey, boolean>>({
    merch: true,
    rental: true,
    seller: true,
  });
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 920;
  const height = 270;
  const pad = { top: 20, right: 20, bottom: 34, left: 54 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const totals = useMemo(() => {
    return data.reduce(
      (acc, pt) => ({
        merch: acc.merch + pt.merch,
        rental: acc.rental + pt.rental,
        seller: acc.seller + pt.seller,
      }),
      { merch: 0, rental: 0, seller: 0 }
    );
  }, [data]);

  const maxVal = useMemo(() => {
    let m = 0;
    for (const pt of data) {
      if (visible.merch && pt.merch > m) m = pt.merch;
      if (visible.rental && pt.rental > m) m = pt.rental;
      if (visible.seller && pt.seller > m) m = pt.seller;
    }
    if (m <= 0) return 1_000_000;
    // Nice rounded ceiling
    const magnitude = Math.pow(10, Math.floor(Math.log10(m)));
    return Math.ceil((m * 1.15) / magnitude) * magnitude;
  }, [data, visible]);

  const gridTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => maxVal * t);

  const xForIndex = (idx: number) => {
    if (data.length <= 1) return pad.left + plotW / 2;
    return pad.left + (idx / (data.length - 1)) * plotW;
  };

  const yForValue = (val: number) => {
    return pad.top + plotH - (Math.max(0, val) / maxVal) * plotH;
  };

  const labelStep = data.length <= 8 ? 1 : data.length <= 31 ? 5 : 14;

  const activePoint = hoverIdx !== null ? data[hoverIdx] ?? null : null;

  const toggleSeries = (key: SeriesKey) => {
    setVisible((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (!next.merch && !next.rental && !next.seller) return prev;
      return next;
    });
  };

  return (
    <section className="rounded-md bg-surface-container border border-outline p-5 flex flex-col gap-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary" />
            <h2 className="font-headline text-headline-sm uppercase text-on-surface">
              Tren Penjualan (Curve Chart)
            </h2>
            {!isLive && (
              <span className="px-2 py-0.5 rounded-sm bg-surface border border-outline text-[10px] font-semibold uppercase text-on-surface-muted">
                Demo
              </span>
            )}
          </div>
          <p className="text-xs text-on-surface-muted">
            Perbandingan omzet lunas harian untuk Produk Merch, Rental, dan Produk Seller ({range} hari terakhir).
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {([7, 30, 90] as const).map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => onRangeChange(days)}
              className={cn(
                "px-3 py-1.5 rounded text-[11px] font-semibold uppercase tracking-wider cursor-pointer transition-colors",
                range === days
                  ? "bg-primary text-on-primary"
                  : "bg-surface border border-outline text-on-surface-muted hover:text-on-surface"
              )}
            >
              {days}H
            </button>
          ))}
        </div>
      </div>

      {/* Legend / Totals */}
      <div className="flex flex-wrap gap-2">
        {SERIES_META.map((s) => {
          const isOn = visible[s.key];
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => toggleSeries(s.key)}
              className={cn(
                "inline-flex items-center gap-2 px-3 py-1.5 rounded border text-xs font-semibold cursor-pointer transition-opacity",
                isOn
                  ? s.pillActive
                  : "border-outline bg-surface text-on-surface-muted opacity-50"
              )}
            >
              <span className={cn("w-2.5 h-2.5 rounded-full shrink-0", s.dotClass)} />
              <span className="uppercase tracking-wider text-[11px]">{s.label}</span>
              <span className="tabular-nums font-bold">
                {formatRupiah(totals[s.key])}
              </span>
            </button>
          );
        })}
      </div>

      {/* Chart Canvas */}
      <div className="relative w-full overflow-x-auto">
        <div className={cn("min-w-[560px] transition-opacity", loading && "opacity-60")}>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto block select-none"
            role="img"
            aria-label="Curve chart penjualan produk merch, rental, dan produk seller"
            onMouseLeave={() => setHoverIdx(null)}
          >
            <defs>
              {SERIES_META.map((s) => (
                <linearGradient
                  key={`grad-${s.key}`}
                  id={`tw-area-${s.key}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor={s.stroke} stopOpacity="0.28" />
                  <stop offset="100%" stopColor={s.stroke} stopOpacity="0.01" />
                </linearGradient>
              ))}
            </defs>

            {/* Horizontal grid lines & Y labels */}
            {gridTicks.map((tick, i) => {
              const y = yForValue(tick);
              return (
                <g key={`grid-${i}`}>
                  <line
                    x1={pad.left}
                    y1={y}
                    x2={width - pad.right}
                    y2={y}
                    stroke="#27272a"
                    strokeDasharray={i === 0 ? undefined : "4 4"}
                    strokeWidth={1}
                  />
                  <text
                    x={pad.left - 10}
                    y={y + 4}
                    textAnchor="end"
                    fill="#9ca3af"
                    fontSize={11}
                    fontFamily="ui-monospace, SFMono-Regular, monospace"
                  >
                    {tick === 0 ? "0" : formatCompactAxis(tick)}
                  </text>
                </g>
              );
            })}

            {/* Area fills & smooth curves */}
            {SERIES_META.map((s) => {
              if (!visible[s.key] || data.length === 0) return null;
              const pts = data.map((pt, idx) => ({
                x: xForIndex(idx),
                y: yForValue(pt[s.key]),
              }));
              const linePath = buildSmoothPath(pts, pad.top + plotH);
              const firstX = pts[0].x;
              const lastX = pts[pts.length - 1].x;
              const baseY = pad.top + plotH;
              const areaPath = `${linePath} L ${lastX.toFixed(2)} ${baseY.toFixed(2)} L ${firstX.toFixed(2)} ${baseY.toFixed(2)} Z`;

              return (
                <g key={`series-${s.key}`}>
                  <path d={areaPath} fill={`url(#tw-area-${s.key})`} />
                  <path
                    d={linePath}
                    fill="none"
                    stroke={s.stroke}
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              );
            })}

            {/* X-axis labels */}
            {data.map((pt, idx) => {
              const show = idx === 0 || idx === data.length - 1 || idx % labelStep === 0;
              if (!show) return null;
              return (
                <text
                  key={`xl-${pt.date}`}
                  x={xForIndex(idx)}
                  y={height - 10}
                  textAnchor="middle"
                  fill="#9ca3af"
                  fontSize={10.5}
                  fontFamily="ui-monospace, SFMono-Regular, monospace"
                >
                  {pt.label}
                </text>
              );
            })}

            {/* Hover crosshair & dots */}
            {hoverIdx !== null && data[hoverIdx] && (
              <g pointerEvents="none">
                <line
                  x1={xForIndex(hoverIdx)}
                  y1={pad.top}
                  x2={xForIndex(hoverIdx)}
                  y2={pad.top + plotH}
                  stroke="#52525b"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                />
                {SERIES_META.map((s) =>
                  visible[s.key] ? (
                    <circle
                      key={`dot-${s.key}`}
                      cx={xForIndex(hoverIdx)}
                      cy={yForValue(data[hoverIdx][s.key])}
                      r={4.5}
                      fill={s.stroke}
                      stroke="#141417"
                      strokeWidth={2}
                    />
                  ) : null
                )}
              </g>
            )}

            {/* Invisible hover hit targets */}
            {data.map((pt, idx) => {
              const slotW = data.length > 1 ? plotW / (data.length - 1) : plotW;
              const x = xForIndex(idx) - slotW / 2;
              return (
                <rect
                  key={`hit-${pt.date}`}
                  x={Math.max(pad.left, x)}
                  y={pad.top}
                  width={Math.max(8, slotW)}
                  height={plotH}
                  fill="transparent"
                  onMouseEnter={() => setHoverIdx(idx)}
                />
              );
            })}
          </svg>
        </div>

        {/* Tooltip */}
        {activePoint && hoverIdx !== null && (
          <div
            className="pointer-events-none absolute top-2 right-4 rounded-md bg-[#101012]/95 border border-outline-strong px-3.5 py-2.5 shadow-xl text-xs min-w-[190px]"
          >
            <p className="font-mono text-[11px] font-semibold text-on-surface-muted mb-1.5 border-b border-outline pb-1">
              {activePoint.date}
            </p>
            <div className="flex flex-col gap-1">
              {SERIES_META.map((s) =>
                visible[s.key] ? (
                  <div key={s.key} className="flex items-center justify-between gap-4">
                    <span className="inline-flex items-center gap-1.5 text-on-surface-muted">
                      <span className={cn("w-2 h-2 rounded-full", s.dotClass)} />
                      {s.label}
                    </span>
                    <span className="font-mono font-semibold text-on-surface tabular-nums">
                      {formatRupiah(activePoint[s.key])}
                    </span>
                  </div>
                ) : null
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
