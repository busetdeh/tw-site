"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export interface RentalCalendarUnit {
  id: string;
  name: string;
}

export interface RentalCalendarBooking {
  id: string;
  productId: string;
  startDate: string;
  endDate: string;
  status?: string;
  renter?: string;
}

interface RentalCalendarProps {
  units: RentalCalendarUnit[];
  bookings: RentalCalendarBooking[];
  title?: string;
  description?: string;
  showRenter?: boolean;
  showStatus?: boolean;
  onBookDate?: (date: string, productId: string | null) => void;
  bookActionLabel?: string;
  className?: string;
}

const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const WEEKDAY_LABELS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

const NON_BLOCKING_RENTAL_STATUSES = new Set([
  "cancelled",
  "deposit_refunded",
  "deposit_forfeited",
]);

const RENTAL_STATUS_LABELS: Record<string, string> = {
  reserved: "Reserved",
  picked_up: "Picked Up",
  returned: "Returned",
  deposit_refunded: "Deposit Refunded",
  deposit_forfeited: "Deposit Forfeited",
  cancelled: "Cancelled",
};

const subscribeToHydration = () => () => {};
const getClientHydrationSnapshot = () => true;
const getServerHydrationSnapshot = () => false;

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function toDateKey(year: number, month: number, day: number): string {
  return `${year}-${pad2(month + 1)}-${pad2(day)}`;
}

function parseDateKey(value: string): { year: number; month: number; day: number } {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return { year, month: month - 1, day };
}

function formatLongDate(key: string): string {
  const { year, month, day } = parseDateKey(key);
  if (!year || month < 0 || !day) return key;
  const weekday = new Date(year, month, day).getDay();
  return `${DAY_NAMES[weekday]}, ${day} ${MONTH_NAMES[month]} ${year}`;
}

function formatShortDate(key: string): string {
  const { year, month, day } = parseDateKey(key);
  if (!year || month < 0 || !day) return key;
  return `${day} ${MONTH_SHORT[month]} ${year}`;
}

function formatDateRange(startDate: string, endDate: string): string {
  if (startDate === endDate) return formatShortDate(startDate);
  return `${formatShortDate(startDate)} – ${formatShortDate(endDate)}`;
}

export function RentalCalendar({
  units,
  bookings,
  title = "KALENDER BOOKING GEAR",
  description = "Tanggal yang sudah dibooking ditandai merah. Klik tanggal untuk melihat detail unit.",
  showRenter = false,
  showStatus = false,
  onBookDate,
  bookActionLabel = "Booking dari Tanggal Ini",
  className,
}: RentalCalendarProps) {
  const [unitFilter, setUnitFilter] = useState("all");
  const [cursor, setCursor] = useState<{ year: number; month: number } | null>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [now] = useState(() => new Date());
  const isClient = useSyncExternalStore(
    subscribeToHydration,
    getClientHydrationSnapshot,
    getServerHydrationSnapshot
  );

  const unitNameById = useMemo(
    () => new Map(units.map((unit) => [unit.id, unit.name])),
    [units]
  );

  const activeUnitId =
    unitFilter === "all" || unitNameById.has(unitFilter) ? unitFilter : "all";

  const visibleBookings = useMemo(
    () =>
      bookings
        .filter((b) => !b.status || !NON_BLOCKING_RENTAL_STATUSES.has(b.status))
        .map((b) => ({
          ...b,
          startDate: b.startDate.slice(0, 10),
          endDate: b.endDate.slice(0, 10),
        }))
        .filter((b) => activeUnitId === "all" || b.productId === activeUnitId),
    [bookings, activeUnitId]
  );

  const { year, month } = cursor ?? {
    year: now.getFullYear(),
    month: now.getMonth(),
  };
  const todayKey = toDateKey(now.getFullYear(), now.getMonth(), now.getDate());

  const calendarCells = useMemo(() => {
    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{
      key: string;
      day: number;
      bookings: RentalCalendarBooking[];
    } | null> = [];

    for (let i = 0; i < firstWeekday; i++) cells.push(null);

    for (let day = 1; day <= daysInMonth; day++) {
      const key = toDateKey(year, month, day);
      cells.push({
        key,
        day,
        bookings: visibleBookings.filter(
          (b) => b.startDate <= key && b.endDate >= key
        ),
      });
    }

    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [year, month, visibleBookings]);

  const selectedDayBookings = useMemo(() => {
    if (!selectedDay) return [];
    return visibleBookings.filter(
      (b) => b.startDate <= selectedDay && b.endDate >= selectedDay
    );
  }, [selectedDay, visibleBookings]);

  const moveMonth = (offset: number) => {
    const next = new Date(year, month + offset, 1);
    setCursor({ year: next.getFullYear(), month: next.getMonth() });
    setSelectedDay(null);
  };

  const goToToday = () => {
    const today = new Date();
    setCursor({ year: today.getFullYear(), month: today.getMonth() });
    setSelectedDay(null);
  };

  const selectUnit = (unitId: string) => {
    setUnitFilter(unitId);
    setSelectedDay(null);
  };

  const uniqueDayUnits = (dayBookings: RentalCalendarBooking[]) =>
    Array.from(new Set(dayBookings.map((b) => unitNameById.get(b.productId) || "Unit rental")));

  if (!isClient) {
    return (
      <section
        aria-label={title}
        className={cn(
          "rounded-lg border border-outline bg-surface-container p-4 sm:p-6",
          className
        )}
      >
        <div className="h-[420px] animate-pulse rounded bg-surface-deep" />
      </section>
    );
  }

  if (units.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={title}
      className={cn(
        "rounded-lg border border-outline bg-surface-container p-4 sm:p-6 flex flex-col gap-4 sm:gap-5",
        className
      )}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <CalendarDays className="w-5 h-5 text-primary shrink-0 mt-0.5" />
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-headline-sm uppercase text-on-surface">
              {title}
            </h2>
            <p className="text-xs sm:text-sm text-on-surface-muted max-w-2xl">
              {description}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            aria-label="Bulan sebelumnya"
            onClick={() => moveMonth(-1)}
            className="p-2 rounded border border-outline-strong hover:border-secondary text-on-surface-muted hover:text-on-surface transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="min-w-[150px] sm:min-w-[170px] text-center font-headline text-headline-sm uppercase text-on-surface tabular-nums">
            {MONTH_NAMES[month]} {year}
          </span>
          <button
            type="button"
            aria-label="Bulan berikutnya"
            onClick={() => moveMonth(1)}
            className="p-2 rounded border border-outline-strong hover:border-secondary text-on-surface-muted hover:text-on-surface transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={goToToday}
            className="px-2.5 py-2 rounded border border-outline-strong hover:border-secondary text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface transition-colors cursor-pointer"
          >
            Hari ini
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <span className="font-label text-label-sm uppercase text-on-surface-muted shrink-0">
          Unit
        </span>
        <button
          type="button"
          aria-pressed={activeUnitId === "all"}
          onClick={() => selectUnit("all")}
          className={cn(
            "px-3 py-1.5 rounded-sm text-xs font-semibold uppercase tracking-wider whitespace-nowrap transition-colors cursor-pointer",
            activeUnitId === "all"
              ? "bg-primary text-on-primary"
              : "bg-surface border border-outline text-on-surface-muted hover:text-on-surface"
          )}
        >
          Semua Unit
        </button>
        {units.map((unit) => (
          <button
            key={unit.id}
            type="button"
            aria-pressed={activeUnitId === unit.id}
            onClick={() => selectUnit(unit.id)}
            className={cn(
              "max-w-[260px] truncate px-3 py-1.5 rounded-sm text-xs font-semibold uppercase tracking-wider whitespace-nowrap transition-colors cursor-pointer",
              activeUnitId === unit.id
                ? "bg-primary text-on-primary"
                : "bg-surface border border-outline text-on-surface-muted hover:text-on-surface"
            )}
          >
            {unit.name}
          </button>
        ))}
      </div>

      {visibleBookings.length === 0 && (
        <p className="rounded border border-dashed border-outline bg-surface px-3 py-2 text-xs text-on-surface-muted">
          Belum ada tanggal terbooking untuk{" "}
          {activeUnitId === "all" ? "semua unit" : "unit ini"}. Semua tanggal
          tersedia.
        </p>
      )}

      <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {WEEKDAY_LABELS.map((label) => (
          <div
            key={label}
            className="py-1 text-center font-label text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted"
          >
            {label}
          </div>
        ))}

        {calendarCells.map((cell, index) => {
          if (!cell) {
            return (
              <div
                key={`empty-${index}`}
                aria-hidden="true"
                className="min-h-[64px] sm:min-h-[92px]"
              />
            );
          }

          const isBooked = cell.bookings.length > 0;
          const isToday = cell.key === todayKey;
          const isPast = cell.key < todayKey;
          const isSelected = selectedDay === cell.key;
          const unitNames = uniqueDayUnits(cell.bookings);

          return (
            <button
              key={cell.key}
              type="button"
              onClick={() => setSelectedDay(cell.key)}
              aria-label={`${formatLongDate(cell.key)} — ${
                isBooked
                  ? `terbooking: ${unitNames.join(", ")}`
                  : isPast
                    ? "tanggal sudah lewat"
                    : "tersedia"
              }`}
              aria-pressed={isSelected}
              title={
                isBooked
                  ? `${formatLongDate(cell.key)} — ${unitNames.join(", ")}`
                  : isPast
                    ? `${formatLongDate(cell.key)} — tanggal sudah lewat`
                    : `${formatLongDate(cell.key)} — tersedia`
              }
              className={cn(
                "relative flex min-h-[64px] sm:min-h-[92px] flex-col rounded-sm border p-1.5 sm:p-2 text-left transition-colors cursor-pointer",
                isBooked
                  ? "border-primary/60 bg-primary/15 hover:bg-primary/25"
                  : isPast
                    ? "border-outline/60 bg-surface-deep/60 opacity-55 hover:opacity-80"
                    : "border-outline bg-surface hover:border-outline-strong",
                !isBooked && "text-on-surface-muted",
                isToday && "border-secondary",
                isSelected && "ring-1 ring-secondary"
              )}
            >
              <span
                className={cn(
                  "inline-flex h-6 w-6 items-center justify-center rounded-sm text-xs font-semibold tabular-nums",
                  isToday
                    ? "bg-secondary text-on-secondary"
                    : isBooked
                      ? "text-on-surface"
                      : "text-on-surface-muted"
                )}
              >
                {cell.day}
              </span>

              {isBooked && (
                <span className="mt-auto hidden sm:block truncate text-[10px] font-semibold uppercase tracking-wider text-primary">
                  {activeUnitId === "all" && units.length > 1
                    ? `${cell.bookings.length} unit`
                    : "Booked"}
                </span>
              )}

              {isBooked && (
                <span
                  aria-hidden="true"
                  className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-primary sm:hidden"
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-on-surface-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3.5 w-3.5 rounded-sm border border-primary/60 bg-primary/25" />
          Terbooking
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3.5 w-3.5 rounded-sm border border-outline bg-surface" />
          Tersedia
        </span>
        <span>Klik tanggal untuk melihat detail booking.</span>
      </div>

      <div className="rounded-md border border-outline bg-surface p-3 sm:p-4">
        {selectedDay ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-headline text-headline-sm uppercase text-on-surface">
                {formatLongDate(selectedDay)}
              </p>
              {onBookDate &&
                (selectedDay >= todayKey ? (
                  <button
                    type="button"
                    onClick={() =>
                      onBookDate(
                        selectedDay,
                        activeUnitId === "all" ? null : activeUnitId
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {bookActionLabel}
                  </button>
                ) : (
                  <span className="px-2.5 py-1 rounded-sm border border-outline bg-surface-deep text-[10px] font-semibold uppercase tracking-wider text-on-surface-muted">
                    Tanggal sudah lewat
                  </span>
                ))}
            </div>

            {selectedDayBookings.length === 0 ? (
              <p className="text-sm text-on-surface-muted">
                {selectedDay < todayKey
                  ? "Tanggal sudah lewat — tidak dapat membuat booking baru."
                  : "Tidak ada booking aktif — tanggal ini tersedia."}
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {selectedDayBookings.map((booking, index) => (
                  <li
                    key={booking.id || `${booking.productId}-${booking.startDate}-${index}`}
                    className="flex flex-col gap-1.5 rounded border border-outline bg-surface-container px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex flex-col gap-0.5">
                      <p className="font-title text-title-sm text-on-surface">
                        {unitNameById.get(booking.productId) || "Unit rental"}
                      </p>
                      <p className="text-xs text-on-surface-muted tabular-nums">
                        {formatDateRange(booking.startDate, booking.endDate)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {showRenter && booking.renter && (
                        <span className="text-xs text-on-surface-muted">
                          Penyewa: {booking.renter}
                        </span>
                      )}
                      {showStatus && booking.status && (
                        <span className="px-2 py-0.5 rounded-sm border border-outline-strong bg-surface-deep text-[10px] font-semibold uppercase tracking-wider text-on-surface-muted">
                          {RENTAL_STATUS_LABELS[booking.status] || booking.status}
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <p className="text-xs text-on-surface-muted">
            Pilih tanggal di kalender untuk melihat unit dan periode yang terbooking.
          </p>
        )}
      </div>
    </section>
  );
}
