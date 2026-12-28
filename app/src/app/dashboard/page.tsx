"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  LayoutDashboard,
  LogOut,
  QrCode,
  ReceiptText,
  ShieldCheck,
  Store,
  UserCog,
  Video,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn, formatRupiah } from "@/lib/utils";
import { Pagination } from "@/components/ui/pagination";

const DASHBOARD_PAGE_SIZE = 10;

interface MemberActivityRow {
  id: string;
  href: string;
  type: "order" | "rental";
  item: string;
  date: string;
  amount: number;
  status: string;
}

interface MemberEventRegistration {
  id: string;
  eventTitle: string;
  eventDate: string;
  location: string;
  qrCodeRef: string;
  paymentStatus: string;
  amountPaid: number;
  checkedIn: boolean;
}

export default function MemberDashboardPage() {
  const router = useRouter();
  const { user, profile, loading, signOut } = useAuth();
  const [filter, setFilter] = useState<"all" | "order" | "rental">("all");
  const [activityPage, setActivityPage] = useState(1);
  const [activityPageSize, setActivityPageSize] = useState(DASHBOARD_PAGE_SIZE);
  const [eventsPage, setEventsPage] = useState(1);
  const [eventsPageSize, setEventsPageSize] = useState(DASHBOARD_PAGE_SIZE);
  const [rigCount, setRigCount] = useState<number | null>(null);
  const [listingCount, setListingCount] = useState<number | null>(null);
  const [activeOrdersCount, setActiveOrdersCount] = useState<number>(0);
  const [pendingPayoutTotal, setPendingPayoutTotal] = useState<number>(0);
  const [activityRows, setActivityRows] = useState<MemberActivityRow[]>([]);
  const [eventRegs, setEventRegs] = useState<MemberEventRegistration[]>([]);

  useEffect(() => {
    if (!user || !isSupabaseConfigured()) return;
    const supabase = createClient();

    Promise.all([
      supabase
        .from("pilot_rigs")
        .select("id", { count: "exact", head: true })
        .eq("pilot_id", user.id),
      supabase
        .from("products")
        .select("id", { count: "exact", head: true })
        .eq("seller_id", user.id),
      supabase
        .from("event_registrations")
        .select("*")
        .eq("pilot_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("orders")
        .select("*")
        .eq("buyer_id", user.id)
        .order("created_at", { ascending: false })
        .limit(15),
      supabase
        .from("rental_bookings")
        .select("*")
        .eq("renter_id", user.id)
        .order("start_date", { ascending: false })
        .limit(15),
      supabase
        .from("seller_payouts")
        .select("net_amount")
        .eq("seller_id", user.id)
        .eq("payout_status", "pending"),
    ]).then(async ([rigsRes, prodsRes, regsRes, ordersRes, rentalsRes, payoutsRes]) => {
      setRigCount(rigsRes.count ?? 0);
      setListingCount(prodsRes.count ?? 0);

      const ordersList = ordersRes.data ?? [];
      const rentalsList = rentalsRes.data ?? [];
      setActiveOrdersCount(
        ordersList.filter(
          (o) => String(o.payment_status) === "pending" || String(o.payment_status) === "paid"
        ).length
      );
      setPendingPayoutTotal(
        (payoutsRes.data ?? []).reduce(
          (acc, p) => acc + Number((p as { net_amount: number }).net_amount || 0),
          0
        )
      );

      // Build live Purchases & Rentals rows
      const rentalProdIds = Array.from(
        new Set(rentalsList.map((r) => String(r.product_id)).filter(Boolean))
      );
      const prodNameMap = new Map<string, string>();
      if (rentalProdIds.length > 0) {
        const { data: prodData } = await supabase
          .from("products")
          .select("id, name")
          .in("id", rentalProdIds);
        for (const p of (prodData ?? []) as { id: string; name: string }[]) {
          prodNameMap.set(p.id, p.name);
        }
      }

      const mappedOrders: MemberActivityRow[] = ordersList.map((o) => ({
        id: String(o.order_number),
        href: `/orders/status/${encodeURIComponent(String(o.order_number))}`,
        type: "order",
        item: `Marketplace Order (${String(o.payment_method || "QRIS").toUpperCase()})`,
        date: new Date(String(o.created_at)).toLocaleDateString("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
        amount: Number(o.total_amount || 0),
        status: String(o.payment_status || "pending").replace(/_/g, " "),
      }));

      const mappedRentals: MemberActivityRow[] = rentalsList.map((r) => ({
        id: `RNT-${String(r.id).slice(0, 6).toUpperCase()}`,
        href: "/rentals",
        type: "rental",
        item: `${prodNameMap.get(String(r.product_id)) || "Streamer Gear"} (${Number(
          r.total_days || 1
        )}d)`,
        date: `${String(r.start_date)} – ${String(r.end_date)}`,
        amount:
          Number(r.daily_rate || 0) * Number(r.total_days || 1) +
          Number(r.deposit_amount || 0),
        status: String(r.rental_status || "reserved").replace(/_/g, " "),
      }));

      setActivityRows([...mappedOrders, ...mappedRentals]);

      const regs = regsRes.data ?? [];
      if (regs.length === 0) {
        setEventRegs([]);
        return;
      }

      const eventIds = Array.from(
        new Set(regs.map((r) => String(r.event_id)).filter(Boolean))
      );
      const evMap = new Map<
        string,
        { title: string; event_date: string; location: string; city: string | null }
      >();
      if (eventIds.length > 0) {
        const { data: evData } = await supabase
          .from("events")
          .select("id, title, event_date, location, city")
          .in("id", eventIds);
        for (const ev of (evData ?? []) as {
          id: string;
          title: string;
          event_date: string;
          location: string;
          city: string | null;
        }[]) {
          evMap.set(ev.id, ev);
        }
      }

      setEventRegs(
        regs.map((r) => {
          const ev = evMap.get(String(r.event_id));
          const dateLabel = ev?.event_date
            ? new Date(ev.event_date).toLocaleDateString("id-ID", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })
            : "—";
          return {
            id: String(r.id),
            eventTitle: ev?.title || "Event Throttle Warriors",
            eventDate: dateLabel,
            location: ev
              ? `${ev.location}${ev.city ? `, ${ev.city}` : ""}`
              : "Indonesia",
            qrCodeRef: String(r.qr_code_ref ?? r.id),
            paymentStatus: String(r.payment_status ?? "free"),
            amountPaid: Number(r.amount_paid ?? 0),
            checkedIn: Boolean(r.checked_in_at),
          };
        })
      );
    });
  }, [user]);

  const displayedEventRegs = eventRegs;

  const sourceActivity = activityRows;
  const rows =
    filter === "all"
      ? sourceActivity
      : sourceActivity.filter((a) => a.type === filter);

  const safeActivityPage = Math.min(
    activityPage,
    Math.max(1, Math.ceil(rows.length / activityPageSize))
  );
  const paginatedRows = rows.slice(
    (safeActivityPage - 1) * activityPageSize,
    safeActivityPage * activityPageSize
  );

  const safeEventsPage = Math.min(
    eventsPage,
    Math.max(1, Math.ceil(displayedEventRegs.length / eventsPageSize))
  );
  const paginatedEventRegs = displayedEventRegs.slice(
    (safeEventsPage - 1) * eventsPageSize,
    safeEventsPage * eventsPageSize
  );

  const displayCallsign = profile?.callsign
    ? `@${profile.callsign.toUpperCase()}`
    : "GUEST PILOT";
  const displayMeta = profile
    ? `${profile.full_name || user?.email || "Pilot"} • ${profile.city_name || "Belum atur kota"} • ${profile.specialty || "FPV Pilot"}`
    : "Silakan login untuk melihat aktivitas transaksi Anda";
  const displayId = user ? `TW-${user.id.slice(0, 8).toUpperCase()}` : "—";

  const handleSignOut = async () => {
    await signOut();
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sidebar */}
        <aside className="lg:col-span-3 flex flex-col gap-1">
          <Link href="/dashboard" className="flex items-center gap-2.5 px-4 py-2.5 rounded bg-surface-container border-l-2 border-primary text-sm font-semibold text-on-surface">
            <LayoutDashboard className="w-4 h-4 text-primary" />
            Overview &amp; Orders
          </Link>
          <Link href="/dashboard#purchases" className="flex items-center gap-2.5 px-4 py-2.5 rounded text-sm text-on-surface-muted hover:text-on-surface hover:bg-surface-container">
            <ReceiptText className="w-4 h-4" />
            Order Receipts
          </Link>
          <Link href="/dashboard/profile" className="flex items-center gap-2.5 px-4 py-2.5 rounded text-sm text-on-surface-muted hover:text-on-surface hover:bg-surface-container">
            <UserCog className="w-4 h-4" />
            Profil, Payout &amp; Rigs
          </Link>
          <Link href="/dashboard/selling" className="flex items-center gap-2.5 px-4 py-2.5 rounded text-sm text-on-surface-muted hover:text-on-surface hover:bg-surface-container">
            <Store className="w-4 h-4" />
            Selling Hub (Lapak)
          </Link>
          <Link href="/rentals" className="flex items-center gap-2.5 px-4 py-2.5 rounded text-sm text-on-surface-muted hover:text-on-surface hover:bg-surface-container">
            <Video className="w-4 h-4" />
            Streamer Rentals
          </Link>
          {profile?.role === "admin" && (
            <Link href="/admin" className="flex items-center gap-2.5 px-4 py-2.5 rounded text-sm font-semibold text-primary hover:bg-surface-container border border-primary/40 mt-2">
              <ShieldCheck className="w-4 h-4" />
              Admin Panel
            </Link>
          )}
          {user && (
            <button
              type="button"
              onClick={handleSignOut}
              className="mt-2 flex items-center gap-2.5 px-4 py-2.5 rounded text-sm text-primary hover:bg-surface-container cursor-pointer text-left"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          )}
        </aside>

        {/* Main Content */}
        <div className="lg:col-span-9 flex flex-col gap-6">
          {!loading && !user && isSupabaseConfigured() && (
            <div className="rounded-md bg-surface-container border border-primary/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-on-surface">
                Mode preview aktif. Masuk dengan akunmu untuk memuat profil, rig, dan riwayat transaksi asli dari Supabase.
              </p>
              <Link
                href="/login?next=/dashboard"
                className="px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider shrink-0 w-fit"
              >
                Login / Daftar Gratis
              </Link>
            </div>
          )}

          {/* Digital Member Card */}
          <section className="relative overflow-hidden rounded-md bg-surface-deep border border-outline-strong p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded-sm bg-primary text-on-primary text-[11px] font-bold uppercase tracking-wider">
                  {profile?.role === "admin"
                    ? "Admin Squadron"
                    : "Free Community Member"}
                </span>
                <span className="text-xs text-on-surface-muted tabular-nums">
                  ID: {displayId}
                </span>
              </div>
              <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
                {displayCallsign}
              </h1>
              <p className="text-sm text-on-surface-muted">{displayMeta}</p>
            </div>
            <div className="w-28 h-28 rounded bg-white text-black flex flex-col items-center justify-center gap-1 shrink-0 p-2">
              <QrCode className="w-20 h-20" />
              <span className="text-[9px] font-bold uppercase tracking-wider">
                Check-In QR
              </span>
            </div>
          </section>

          {/* Quick Stats */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: "Registered Rigs",
                value: user ? String(rigCount ?? 0) : "2",
              },
              {
                label: "Items Listed",
                value: user ? String(listingCount ?? 0) : "3",
              },
              { label: "Active Orders", value: user ? String(activeOrdersCount) : "2" },
              {
                label: "Pending Payout",
                value: user ? formatRupiah(pendingPayoutTotal) : "Rp 427k",
              },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-md bg-surface-container border border-outline p-4"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-muted">
                  {s.label}
                </p>
                <p className="font-headline text-headline-lg text-on-surface tabular-nums mt-1">
                  {s.value}
                </p>
              </div>
            ))}
          </section>

          {/* Activity Table */}
          <section
            id="purchases"
            className="rounded-md bg-surface-container border border-outline p-5 flex flex-col gap-4 scroll-mt-24"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-headline text-headline-sm uppercase text-on-surface">
                Purchases &amp; Rentals
              </h2>
              <div className="flex gap-2">
                {(["all", "order", "rental"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => {
                      setFilter(f);
                      setActivityPage(1);
                    }}
                    className={cn(
                      "px-3 py-1 rounded text-xs font-semibold uppercase cursor-pointer",
                      filter === f
                        ? "bg-primary text-on-primary"
                        : "bg-surface border border-outline text-on-surface-muted"
                    )}
                  >
                    {f === "all" ? "All" : f === "order" ? "Purchases" : "Rentals"}
                  </button>
                ))}
              </div>
            </div>

            {rows.length === 0 ? (
              <div className="py-8 text-center text-sm text-on-surface-muted border border-dashed border-outline rounded">
                Belum ada transaksi pembelian atau sewa.
              </div>
            ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs uppercase text-on-surface-muted border-b border-outline">
                  <tr>
                    <th className="py-2.5 pr-4">Ref</th>
                    <th className="py-2.5 pr-4">Item</th>
                    <th className="py-2.5 pr-4">Date</th>
                    <th className="py-2.5 pr-4">Total</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline">
                  {paginatedRows.map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 pr-4 font-mono text-xs text-on-surface-muted">
                        <Link
                          href={r.href}
                          className="hover:text-primary underline-offset-2 hover:underline"
                        >
                          {r.id}
                        </Link>
                      </td>
                      <td className="py-3 pr-4 text-on-surface font-medium">
                        {r.item}
                      </td>
                      <td className="py-3 pr-4 text-on-surface-muted whitespace-nowrap">
                        {r.date}
                      </td>
                      <td className="py-3 pr-4 tabular-nums">
                        {formatRupiah(r.amount)}
                      </td>
                      <td className="py-3">
                        <span className="px-2 py-0.5 rounded-sm bg-tertiary border border-outline-strong text-xs font-semibold uppercase">
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )}
            <Pagination
              currentPage={safeActivityPage}
              totalItems={rows.length}
              pageSize={activityPageSize}
              onPageChange={setActivityPage}
              onPageSizeChange={setActivityPageSize}
              className="pt-3"
            />
          </section>

          {/* Registered Events List */}
          <section
            id="event-registrations"
            className="rounded-md bg-surface-container border border-outline p-5 flex flex-col gap-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-primary" />
                <h2 className="font-headline text-headline-sm uppercase text-on-surface">
                  Event Registered List
                </h2>
              </div>
              <Link
                href="/events/register"
                className="text-xs font-semibold uppercase tracking-wider text-primary hover:underline"
              >
                + Daftar Event Baru
              </Link>
            </div>

            {displayedEventRegs.length === 0 ? (
              <div className="rounded border border-dashed border-outline p-6 text-center text-sm text-on-surface-muted">
                Kamu belum terdaftar di event manapun.{" "}
                <Link href="/events" className="text-primary hover:underline font-semibold">
                  Lihat jadwal event
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase text-on-surface-muted border-b border-outline">
                    <tr>
                      <th className="py-2.5 pr-4">QR Ref</th>
                      <th className="py-2.5 pr-4">Event</th>
                      <th className="py-2.5 pr-4">Tanggal</th>
                      <th className="py-2.5 pr-4">Biaya</th>
                      <th className="py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline">
                    {paginatedEventRegs.map((reg) => (
                      <tr key={reg.id}>
                        <td className="py-3 pr-4 font-mono text-xs text-on-surface-muted whitespace-nowrap">
                          {reg.qrCodeRef}
                        </td>
                        <td className="py-3 pr-4">
                          <p className="text-on-surface font-medium">{reg.eventTitle}</p>
                          <p className="text-xs text-on-surface-muted">{reg.location}</p>
                        </td>
                        <td className="py-3 pr-4 text-on-surface-muted whitespace-nowrap">
                          {reg.eventDate}
                        </td>
                        <td className="py-3 pr-4 tabular-nums whitespace-nowrap">
                          {reg.amountPaid > 0 ? formatRupiah(reg.amountPaid) : "Gratis"}
                        </td>
                        <td className="py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={cn(
                                "px-2 py-0.5 rounded-sm text-xs font-semibold uppercase border",
                                reg.paymentStatus === "paid" &&
                                  "bg-success/15 border-success/40 text-green-400",
                                reg.paymentStatus === "pending" &&
                                  "bg-amber-500/15 border-amber-500/40 text-amber-300",
                                reg.paymentStatus === "rejected" &&
                                  "bg-primary/15 border-primary/40 text-primary",
                                reg.paymentStatus === "free" &&
                                  "bg-tertiary border-outline-strong text-on-surface"
                              )}
                            >
                              {reg.paymentStatus}
                            </span>
                            {reg.checkedIn && (
                              <span className="px-2 py-0.5 rounded-sm bg-success/20 border border-success/40 text-green-400 text-[10px] font-semibold uppercase">
                                Checked In
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination
              currentPage={safeEventsPage}
              totalItems={displayedEventRegs.length}
              pageSize={eventsPageSize}
              onPageChange={setEventsPage}
              onPageSizeChange={setEventsPageSize}
              className="pt-3"
            />
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
