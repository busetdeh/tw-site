"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Check,
  Copy,
  Loader2,
  Lock,
  MapPin,
  Minus,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { useCart, type CartItem } from "@/components/layout/cart-context";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { uploadUserImage } from "@/lib/supabase/storage";
import type { PaymentSettings } from "@/types/database";
import { formatRupiah } from "@/lib/utils";

interface DestinationSuggestion {
  id: number | string;
  label?: string;
  province_name?: string;
  city_name?: string;
  district_name?: string;
  subdistrict_name?: string;
  zip_code?: string;
}

interface ShippingOption {
  id: string;
  courier: string;
  service: string;
  description: string;
  etd: string;
  cost: number;
  label: string;
}

interface SellerRateInfo {
  originId: string | null;
  originLabel: string;
  weightGrams: number;
  source: "rajaongkir" | "fallback";
  note?: string;
  options: ShippingOption[];
}

const SELF_PICKUP_OPTION: ShippingOption = {
  id: "self-pickup-tw",
  courier: "SELF_PICKUP",
  service: "OFFICE_TW",
  description: "Ambil langsung di Office / Basecamp Throttle Warriors",
  etd: "Setelah disetujui admin",
  cost: 0,
  label: "Self-Pickup — Office / Basecamp TW",
};

const FALLBACK_COURIER_OPTIONS: ShippingOption[] = [
  {
    id: "fallback-jne-reg",
    courier: "JNE",
    service: "REG",
    description: "Layanan Reguler",
    etd: "2-3 hari",
    cost: 18000,
    label: "JNE REG (2-3 hari)",
  },
  {
    id: "fallback-sicepat-best",
    courier: "SICEPAT",
    service: "BEST",
    description: "Besok Sampai Tujuan",
    etd: "1 hari",
    cost: 28000,
    label: "SICEPAT BEST (1 hari)",
  },
];

export default function CheckoutPage() {
  const router = useRouter();
  const { user, profile } = useAuth();
  const { items, hydrated, updateQty, removeItem, clearCart } = useCart();

  // Buyer contact fields (pre-filled from logged-in profile if available)
  const [fullName, setFullName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [destinationId, setDestinationId] = useState("");
  const [destQuery, setDestQuery] = useState("");
  const [destResults, setDestResults] = useState<DestinationSuggestion[]>([]);
  const [searchingDest, setSearchingDest] = useState(false);

  // Live RajaOngkir rates per seller
  const [ratesBySeller, setRatesBySeller] = useState<Record<string, SellerRateInfo>>({});
  const [loadingRates, setLoadingRates] = useState(false);

  // Per-seller selected courier option map and per-rental handover cost map
  const [selectedCouriers, setSelectedCouriers] = useState<Record<string, ShippingOption>>({});
  const [rentalHandovers, setRentalHandovers] = useState<Record<string, number>>({});
  const [paymentMethod, setPaymentMethod] = useState<"qris" | "va" | "ewallet">("qris");
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings | null>(null);
  const [copiedAccId, setCopiedAccId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [proofError, setProofError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    supabase
      .from("payment_settings")
      .select("*")
      .eq("id", "global")
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        const ps = data as PaymentSettings;
        setPaymentSettings(ps);
        if (!ps.qris_enabled && ps.manual_transfer_enabled) {
          setPaymentMethod("va");
        } else if (ps.qris_enabled) {
          setPaymentMethod("qris");
        }
      });
  }, []);

  useEffect(() => {
    if (profile) {
      setFullName((prev) => prev || profile.full_name || "");
      setWhatsapp((prev) => prev || profile.whatsapp || "");
      setCity((prev) => prev || profile.city_name || "");
      if (profile.rajaongkir_destination_id) {
        setDestinationId((prev) => prev || profile.rajaongkir_destination_id || "");
      }
    }
    if (user?.email) {
      setEmail((prev) => prev || user.email || "");
    }
  }, [user, profile]);

  // Debounced RajaOngkir destination search
  useEffect(() => {
    const q = destQuery.trim();
    if (q.length < 3) {
      setDestResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearchingDest(true);
      try {
        const res = await fetch(
          `/api/shipping/destinations?search=${encodeURIComponent(q)}`
        );
        const json = (await res.json().catch(() => null)) as {
          data?: DestinationSuggestion[];
        } | null;
        if (res.ok && Array.isArray(json?.data)) {
          setDestResults(json.data);
        }
      } finally {
        setSearchingDest(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [destQuery]);

  // Split regular items (grouped by seller) and rental items
  const { sellerGroups, rentalItems } = useMemo(() => {
    const groups = new Map<string, CartItem[]>();
    const rentals: CartItem[] = [];

    for (const item of items) {
      if (item.isRental) {
        rentals.push(item);
      } else {
        const key = item.seller || "Official TW";
        const list = groups.get(key) ?? [];
        list.push(item);
        groups.set(key, list);
      }
    }

    return {
      sellerGroups: Array.from(groups.entries()).map(([seller, list]) => ({
        seller,
        items: list,
      })),
      rentalItems: rentals,
    };
  }, [items]);

  const itemsSubtotal = useMemo(
    () =>
      sellerGroups.reduce(
        (sum, group) =>
          sum + group.items.reduce((s, i) => s + i.price * i.quantity, 0),
        0
      ),
    [sellerGroups]
  );

  const rentalSubtotal = useMemo(
    () =>
      rentalItems.reduce(
        (sum, i) => sum + i.price * (i.rentalDays ?? 1) * i.quantity,
        0
      ),
    [rentalItems]
  );

  const mandatoryDeposit = useMemo(
    () =>
      rentalItems.reduce(
        (sum, i) => sum + (i.depositAmount ?? 0) * i.quantity,
        0
      ),
    [rentalItems]
  );

  // Fetch live RajaOngkir shipping costs whenever destination or seller groups change
  useEffect(() => {
    if (sellerGroups.length === 0) return;

    let cancelled = false;
    const loadRates = async () => {
      setLoadingRates(true);
      try {
        const res = await fetch("/api/shipping/cost", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            destinationId,
            sellerGroups: sellerGroups.map((g) => ({
              sellerKey: g.seller,
              items: g.items.map((i) => ({
                slug: i.slug,
                id: i.id,
                quantity: i.quantity,
              })),
            })),
          }),
        });
        const json = (await res.json().catch(() => null)) as {
          ratesBySeller?: Record<string, SellerRateInfo>;
        } | null;
        if (!cancelled && res.ok && json?.ratesBySeller) {
          setRatesBySeller(json.ratesBySeller);
          setSelectedCouriers((prev) => {
            const next = { ...prev };
            for (const g of sellerGroups) {
              const info = json.ratesBySeller?.[g.seller];
              const options = info?.options?.length
                ? info.options
                : FALLBACK_COURIER_OPTIONS;
              const existing = next[g.seller];
              if (!existing || !options.some((o) => o.id === existing.id)) {
                next[g.seller] = options[0];
              }
            }
            return next;
          });
        }
      } finally {
        if (!cancelled) setLoadingRates(false);
      }
    };

    loadRates();
    return () => {
      cancelled = true;
    };
  }, [destinationId, sellerGroups]);

  const shippingTotal = useMemo(() => {
    const regularShipping = sellerGroups.reduce((sum, g) => {
      const chosen =
        selectedCouriers[g.seller] ??
        ratesBySeller[g.seller]?.options?.[0] ??
        FALLBACK_COURIER_OPTIONS[0];
      return sum + chosen.cost;
    }, 0);
    const rentalShipping = rentalItems.reduce(
      (sum, i) => sum + (rentalHandovers[i.id] ?? 0),
      0
    );
    return regularShipping + rentalShipping;
  }, [sellerGroups, selectedCouriers, ratesBySeller, rentalItems, rentalHandovers]);

  const grandTotal = itemsSubtotal + rentalSubtotal + shippingTotal + mandatoryDeposit;

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 lg:px-6 py-6 sm:py-8 lg:py-12 flex flex-col gap-5 sm:gap-6">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/shop"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Marketplace
          </Link>
          <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-muted">
            Multi-Seller Escrow Checkout
          </span>
        </div>

        <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
          CHECKOUT
        </h1>

        {!hydrated ? (
          <div className="rounded-md bg-surface-container border border-outline p-12 text-center text-sm text-on-surface-muted">
            Memuat keranjang belanjamu...
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-md bg-surface-container border border-outline p-10 sm:p-14 flex flex-col items-center justify-center text-center gap-4">
            <div className="w-14 h-14 rounded-full bg-surface-deep border border-outline flex items-center justify-center">
              <ShoppingBag className="w-6 h-6 text-on-surface-muted" />
            </div>
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-headline-md uppercase text-on-surface">
                Keranjang Belanja Kosong
              </h2>
              <p className="text-sm text-on-surface-muted max-w-md">
                Belum ada produk atau unit sewa di keranjangmu. Tambahkan item dari marketplace atau halaman rental terlebih dahulu.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Link
                href="/shop"
                className="px-5 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider transition-colors"
              >
                Explore Marketplace
              </Link>
              <Link
                href="/rentals"
                className="px-5 py-2.5 rounded border border-secondary hover:bg-secondary hover:text-on-secondary text-on-surface text-xs font-semibold uppercase tracking-wider transition-colors"
              >
                Browse Rentals
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Forms */}
            <div className="lg:col-span-7 flex flex-col gap-6">
              {/* Contact */}
              <section className="rounded-md bg-surface-container border border-outline p-4 sm:p-5 flex flex-col gap-4">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-on-surface">
                  1. Buyer / Pilot Contact
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    type="text"
                    placeholder="Full Name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="rounded bg-surface border border-outline text-sm px-3 py-2.5 text-on-surface focus:border-secondary focus:ring-0"
                  />
                  <input
                    type="tel"
                    placeholder="WhatsApp Number"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    className="rounded bg-surface border border-outline text-sm px-3 py-2.5 text-on-surface focus:border-secondary focus:ring-0"
                  />
                </div>
                <input
                  type="email"
                  placeholder="Email Address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="rounded bg-surface border border-outline text-sm px-3 py-2.5 text-on-surface focus:border-secondary focus:ring-0"
                />
              </section>

              {/* Address */}
              <section className="rounded-md bg-surface-container border border-outline p-4 sm:p-5 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-on-surface">
                    2. Shipping Address (RajaOngkir)
                  </h2>
                  {destinationId ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-emerald-500/15 border border-emerald-500/40 text-[10px] font-semibold uppercase text-emerald-400">
                      <MapPin className="w-3 h-3" />
                      ID Destinasi: {destinationId}
                    </span>
                  ) : (
                    <span className="text-[11px] text-amber-400">
                      Pilih kecamatan tujuan untuk tarif live
                    </span>
                  )}
                </div>

                {/* Live RajaOngkir Destination Search */}
                <div className="relative flex flex-col gap-1">
                  <label
                    htmlFor="ro-search"
                    className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted"
                  >
                    Cari Kecamatan / Kota Tujuan (RajaOngkir)
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="ro-search"
                      type="text"
                      value={destQuery}
                      onChange={(e) => setDestQuery(e.target.value)}
                      placeholder="Ketik min. 3 huruf, cth: Tebet, Bandung, Surabaya..."
                      className="w-full rounded bg-surface border border-outline text-sm pl-9 pr-9 py-2.5 text-on-surface focus:border-secondary focus:ring-0"
                    />
                    {searchingDest && (
                      <Loader2 className="w-4 h-4 animate-spin text-on-surface-muted absolute right-3 top-1/2 -translate-y-1/2" />
                    )}
                  </div>

                  {destResults.length > 0 && (
                    <div className="mt-1 max-h-56 overflow-y-auto rounded bg-surface-deep border border-outline-strong divide-y divide-outline z-20">
                      {destResults.map((d) => {
                        const label =
                          d.label ||
                          [d.subdistrict_name, d.district_name, d.city_name, d.province_name]
                            .filter(Boolean)
                            .join(", ");
                        return (
                          <button
                            key={String(d.id)}
                            type="button"
                            onClick={() => {
                              setDestinationId(String(d.id));
                              setCity(label);
                              if (d.zip_code) setPostalCode(d.zip_code);
                              setDestQuery("");
                              setDestResults([]);
                            }}
                            className="w-full px-3 py-2 text-left text-xs text-on-surface hover:bg-surface-container cursor-pointer flex items-center justify-between gap-2"
                          >
                            <span className="truncate">{label}</span>
                            {d.zip_code && (
                              <span className="text-on-surface-muted tabular-nums shrink-0">
                                {d.zip_code}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <input
                  type="text"
                  placeholder="Street address, unit, landmark"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="rounded bg-surface border border-outline text-sm px-3 py-2.5 text-on-surface focus:border-secondary focus:ring-0"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    type="text"
                    placeholder="City / District"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="rounded bg-surface border border-outline text-sm px-3 py-2.5 text-on-surface focus:border-secondary focus:ring-0"
                  />
                  <input
                    type="text"
                    placeholder="Postal Code"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    className="rounded bg-surface border border-outline text-sm px-3 py-2.5 text-on-surface focus:border-secondary focus:ring-0"
                  />
                </div>
              </section>

              {/* Dynamic Grouped Fulfillment */}
              <section className="flex flex-col gap-4">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-on-surface">
                  3. Fulfillment per Seller &amp; Rental
                </h2>

                {sellerGroups.map((group, idx) => {
                  const totalQty = group.items.reduce((s, i) => s + i.quantity, 0);
                  const rateInfo = ratesBySeller[group.seller];
                  const options = rateInfo?.options?.length
                    ? rateInfo.options
                    : FALLBACK_COURIER_OPTIONS;
                  const selectedCourier =
                    selectedCouriers[group.seller] ?? options[0];

                  return (
                    <div
                      key={group.seller}
                      className="rounded-md bg-surface-container border border-outline p-4 flex flex-col gap-3"
                    >
                      <div className="flex items-center justify-between text-xs uppercase tracking-wider gap-2">
                        <span className="font-semibold text-on-surface truncate">
                          Shipment {idx + 1} • {group.seller}
                        </span>
                        <span className="text-on-surface-muted shrink-0 tabular-nums">
                          {totalQty} {totalQty === 1 ? "Item" : "Items"}
                        </span>
                      </div>

                      <div className="divide-y divide-outline">
                        {group.items.map((item) => (
                          <div
                            key={item.id}
                            className="py-3 first:pt-1 flex items-center gap-3"
                          >
                            <div className="relative w-14 h-14 rounded bg-surface-deep border border-outline overflow-hidden shrink-0">
                              {item.image && (
                                <Image
                                  src={item.image}
                                  alt={item.title}
                                  fill
                                  sizes="56px"
                                  unoptimized={item.image.startsWith("http")}
                                  className="object-cover"
                                />
                              )}
                            </div>

                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-on-surface truncate">
                                {item.title}
                              </p>
                              {item.variant && (
                                <p className="text-xs text-on-surface-muted truncate">
                                  {item.variant}
                                </p>
                              )}
                              <p className="text-xs font-semibold text-on-surface tabular-nums mt-0.5">
                                {formatRupiah(item.price * item.quantity)}
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                aria-label={`Kurangi ${item.title}`}
                                onClick={() => updateQty(item.id, -1)}
                                className="w-7 h-7 rounded bg-surface border border-outline hover:border-secondary flex items-center justify-center text-on-surface cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-6 text-center text-xs font-semibold tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                aria-label={`Tambah ${item.title}`}
                                onClick={() => updateQty(item.id, 1)}
                                className="w-7 h-7 rounded bg-surface border border-outline hover:border-secondary flex items-center justify-center text-on-surface cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Hapus ${item.title}`}
                                onClick={() => removeItem(item.id)}
                                className="w-7 h-7 rounded bg-surface border border-outline hover:border-primary hover:text-primary flex items-center justify-center text-on-surface-muted cursor-pointer ml-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="text-on-surface-muted uppercase tracking-wider font-semibold">
                            Pilih Kurir {rateInfo ? `• ${rateInfo.weightGrams}g dari ${rateInfo.originLabel}` : ""}
                          </span>
                          {loadingRates ? (
                            <span className="inline-flex items-center gap-1 text-on-surface-muted">
                              <Loader2 className="w-3 h-3 animate-spin" />
                              Menghitung ongkir...
                            </span>
                          ) : selectedCourier.id === SELF_PICKUP_OPTION.id ? (
                            <span className="px-1.5 py-0.5 rounded-sm bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 font-semibold uppercase text-[10px]">
                              Self-Pickup Gratis
                            </span>
                          ) : rateInfo?.source === "rajaongkir" ? (
                            <span className="px-1.5 py-0.5 rounded-sm bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 font-semibold uppercase text-[10px]">
                              RajaOngkir Live
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded-sm bg-amber-500/15 border border-amber-500/40 text-amber-400 font-semibold uppercase text-[10px]">
                              Estimasi
                            </span>
                          )}
                        </div>
                        {(() => {
                          const isOfficialMerchGroup =
                            group.items.length > 0 &&
                            group.items.every((i) => i.listingType === "official_merch");
                          const selectableOptions = isOfficialMerchGroup
                            ? [SELF_PICKUP_OPTION, ...options]
                            : options;
                          return (
                            <>
                              <select
                                aria-label={`Courier for ${group.seller}`}
                                value={selectedCourier.id}
                                onChange={(e) => {
                                  const found =
                                    selectableOptions.find((o) => o.id === e.target.value) ??
                                    selectableOptions[0];
                                  setSelectedCouriers((prev) => ({
                                    ...prev,
                                    [group.seller]: found,
                                  }));
                                }}
                                className="rounded bg-surface border border-outline text-sm pl-3 pr-8 py-2 text-on-surface focus:border-secondary focus:ring-0"
                              >
                                {selectableOptions.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.label} — {c.cost === 0 ? "Gratis" : formatRupiah(c.cost)}
                                  </option>
                                ))}
                              </select>
                              {isOfficialMerchGroup &&
                                selectedCourier.id === SELF_PICKUP_OPTION.id && (
                                  <p className="text-[11px] text-emerald-400">
                                    Ambil langsung di Office / Basecamp TW menggunakan QR Code referensi pada halaman Order Receipt setelah pembayaran divalidasi admin.
                                  </p>
                                )}
                            </>
                          );
                        })()}
                        {selectedCourier.id !== SELF_PICKUP_OPTION.id &&
                          rateInfo?.source === "fallback" &&
                          rateInfo.note && (
                            <p className="text-[11px] text-amber-400/90">{rateInfo.note}</p>
                          )}
                      </div>
                    </div>
                  );
                })}

                {rentalItems.map((item) => {
                  const days = item.rentalDays ?? 1;
                  const handoverFee = rentalHandovers[item.id] ?? 0;
                  const lineRentalFee = item.price * days * item.quantity;
                  const lineDeposit = (item.depositAmount ?? 0) * item.quantity;

                  return (
                    <div
                      key={item.id}
                      className="rounded-md bg-surface-container border border-primary/60 p-4 flex flex-col gap-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs uppercase tracking-wider">
                        <span className="font-semibold text-primary">
                          Rental • {item.seller}
                        </span>
                        <span className="px-1.5 py-0.5 rounded-sm bg-secondary text-on-secondary text-[10px] font-bold">
                          DEPOSIT REQUIRED
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="relative w-14 h-14 rounded bg-surface-deep border border-outline overflow-hidden shrink-0">
                          {item.image && (
                            <Image
                              src={item.image}
                              alt={item.title}
                              fill
                              sizes="56px"
                              unoptimized={item.image.startsWith("http")}
                              className="object-cover"
                            />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-on-surface truncate">
                            {item.title}
                          </p>
                          <p className="text-xs text-on-surface-muted tabular-nums">
                            {days} {days === 1 ? "day" : "days"} × {formatRupiah(item.price)} ={" "}
                            {formatRupiah(lineRentalFee)}
                            {lineDeposit > 0 && (
                              <> • Deposit {formatRupiah(lineDeposit)}</>
                            )}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label={`Hapus ${item.title}`}
                          onClick={() => removeItem(item.id)}
                          className="w-7 h-7 rounded bg-surface border border-outline hover:border-primary hover:text-primary flex items-center justify-center text-on-surface-muted cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-3 text-sm pt-1">
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="radio"
                            name={`rental-handover-${item.id}`}
                            checked={handoverFee === 0}
                            onChange={() =>
                              setRentalHandovers((prev) => ({
                                ...prev,
                                [item.id]: 0,
                              }))
                            }
                            className="text-primary focus:ring-0 bg-surface border-outline"
                          />
                          <span>Self-Pickup — Office / Basecamp TW (Gratis)</span>
                        </label>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="radio"
                            name={`rental-handover-${item.id}`}
                            checked={handoverFee === 35000}
                            onChange={() =>
                              setRentalHandovers((prev) => ({
                                ...prev,
                                [item.id]: 35000,
                              }))
                            }
                            className="text-primary focus:ring-0 bg-surface border-outline"
                          />
                          <span>Instant Courier (Rp 35.000)</span>
                        </label>
                      </div>
                    </div>
                  );
                })}
              </section>

              {/* Payment Method */}
              <section className="rounded-md bg-surface-container border border-outline p-4 sm:p-5 flex flex-col gap-4">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-on-surface">
                  4. Payment Method
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(!paymentSettings || paymentSettings.qris_enabled) && (
                    <button
                      type="button"
                      onClick={() => setPaymentMethod("qris")}
                      className={`p-3 rounded-md text-left cursor-pointer transition-colors flex items-center gap-3 ${
                        paymentMethod === "qris"
                          ? "border-2 border-primary bg-surface-container-high"
                          : "border border-outline bg-surface hover:border-outline-strong"
                      }`}
                    >
                      <QrCode className="w-5 h-5 text-primary shrink-0" />
                      <div>
                        <p className="text-sm font-semibold text-on-surface">QRIS</p>
                        <p className="text-xs text-on-surface-muted">
                          {paymentSettings?.qris_label || "Scan e-wallet / m-banking"}
                        </p>
                      </div>
                    </button>
                  )}

                  {(!paymentSettings || paymentSettings.manual_transfer_enabled) && (
                    <button
                      type="button"
                      onClick={() => setPaymentMethod("va")}
                      className={`p-3 rounded-md text-left cursor-pointer transition-colors flex items-center gap-3 ${
                        paymentMethod === "va"
                          ? "border-2 border-primary bg-surface-container-high"
                          : "border border-outline bg-surface hover:border-outline-strong"
                      }`}
                    >
                      <Building2 className="w-5 h-5 text-primary shrink-0" />
                      <div>
                        <p className="text-sm font-semibold text-on-surface">
                          Transfer Manual
                        </p>
                        <p className="text-xs text-on-surface-muted">
                          {paymentSettings?.manual_transfer_accounts?.length
                            ? paymentSettings.manual_transfer_accounts
                                .map((a) => a.bank)
                                .join(" / ")
                            : "BCA / Mandiri / BNI"}
                        </p>
                      </div>
                    </button>
                  )}
                </div>

                {/* QRIS Preview */}
                {paymentMethod === "qris" && (
                  <div className="rounded-md bg-surface-deep border border-outline p-4 flex flex-col sm:flex-row gap-4 items-center sm:items-start">
                    {paymentSettings?.qris_image_url ? (
                      <div className="relative w-36 h-36 rounded bg-white p-1.5 border border-outline-strong shrink-0 overflow-hidden">
                        <Image
                          src={paymentSettings.qris_image_url}
                          alt={paymentSettings.qris_label || "QRIS"}
                          fill
                          sizes="144px"
                          unoptimized={paymentSettings.qris_image_url.startsWith("http")}
                          className="object-contain"
                        />
                      </div>
                    ) : (
                      <div className="w-28 h-28 rounded bg-surface border border-outline flex items-center justify-center shrink-0">
                        <QrCode className="w-10 h-10 text-on-surface-muted/40" />
                      </div>
                    )}
                    <div className="flex flex-col gap-1.5 text-xs text-on-surface-muted">
                      <span className="font-semibold uppercase tracking-wider text-on-surface">
                        {paymentSettings?.qris_label || "QRIS Throttle Warriors"}
                      </span>
                      <p className="leading-5">
                        {paymentSettings?.qris_instructions ||
                          "Scan kode QRIS di atas setelah klik Pay Now. Detail pembayaran lengkap juga tersedia pada halaman Order Receipt."}
                      </p>
                    </div>
                  </div>
                )}

                {/* Manual Bank Accounts Preview */}
                {paymentMethod === "va" && (
                  <div className="rounded-md bg-surface-deep border border-outline p-4 flex flex-col gap-3">
                    {paymentSettings?.manual_transfer_accounts?.length ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {paymentSettings.manual_transfer_accounts.map((acc) => (
                          <div
                            key={acc.id}
                            className="p-3 rounded bg-surface border border-outline flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                                {acc.bank}
                              </div>
                              <div className="text-sm font-semibold text-on-surface tabular-nums truncate">
                                {acc.account_number}
                              </div>
                              <div className="text-[11px] text-on-surface-muted truncate">
                                a.n. {acc.account_holder}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard
                                  ?.writeText(acc.account_number)
                                  .catch(() => {});
                                setCopiedAccId(acc.id);
                                setTimeout(() => setCopiedAccId(null), 1800);
                              }}
                              aria-label={`Copy rekening ${acc.bank}`}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-outline-strong hover:border-secondary text-[10px] font-semibold uppercase text-on-surface cursor-pointer shrink-0"
                            >
                              {copiedAccId === acc.id ? (
                                <Check className="w-3 h-3 text-emerald-400" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              {copiedAccId === acc.id ? "Copied" : "Copy"}
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-on-surface-muted">
                        Admin belum menambahkan rekening transfer manual di{" "}
                        <span className="text-on-surface">Admin → Payment Settings</span>.
                      </p>
                    )}
                    <p className="text-xs text-on-surface-muted leading-5">
                      {paymentSettings?.manual_transfer_instructions ||
                        "Transfer sesuai total tagihan ke rekening resmi di atas, lalu konfirmasi bukti transfer ke Admin."}
                    </p>
                  </div>
                )}
              </section>
            </div>

            {/* Right Summary */}
            <aside className="lg:col-span-5 lg:sticky lg:top-24 rounded-md bg-surface-container border border-outline p-4 sm:p-6 flex flex-col gap-4">
              <h2 className="font-headline text-headline-sm uppercase text-on-surface">
                ORDER SUMMARY
              </h2>

              <div className="flex flex-col gap-2 text-sm">
                {itemsSubtotal > 0 && (
                  <div className="flex justify-between text-on-surface-muted">
                    <span>Items Subtotal</span>
                    <span className="tabular-nums text-on-surface">
                      {formatRupiah(itemsSubtotal)}
                    </span>
                  </div>
                )}
                {rentalSubtotal > 0 && (
                  <div className="flex justify-between text-on-surface-muted">
                    <span>Rental Fee Subtotal</span>
                    <span className="tabular-nums text-on-surface">
                      {formatRupiah(rentalSubtotal)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-on-surface-muted">
                  <span>
                    Shipping ({sellerGroups.length}{" "}
                    {sellerGroups.length === 1 ? "Shipment" : "Shipments"}
                    {rentalItems.length > 0 ? ` + ${rentalItems.length} Rental` : ""})
                  </span>
                  <span className="tabular-nums text-on-surface">
                    {shippingTotal === 0 ? "Free" : formatRupiah(shippingTotal)}
                  </span>
                </div>
                {mandatoryDeposit > 0 && (
                  <div className="flex justify-between text-on-surface-muted">
                    <span>Mandatory Rental Deposit</span>
                    <span className="tabular-nums text-primary font-medium">
                      {formatRupiah(mandatoryDeposit)}
                    </span>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-outline flex justify-between items-baseline">
                <span className="text-sm font-semibold uppercase tracking-wider">Total</span>
                <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                  {formatRupiah(grandTotal)}
                </span>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded bg-primary/15 border border-primary/50 text-xs text-primary flex flex-col gap-2"
                >
                  <span>{errorMsg}</span>
                  {!user && (
                    <Link
                      href="/login?next=/checkout"
                      className="underline font-semibold uppercase tracking-wider w-fit"
                    >
                      Login Sekarang →
                    </Link>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setErrorMsg(null);
                  setProofError(null);
                  if (!user) {
                    setErrorMsg(
                      "Silakan login terlebih dahulu untuk menyelesaikan checkout."
                    );
                    return;
                  }
                  if (!fullName.trim() || !whatsapp.trim()) {
                    setErrorMsg("Nama lengkap dan nomor WhatsApp wajib diisi.");
                    return;
                  }
                  setShowPaymentModal(true);
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary text-sm font-semibold uppercase tracking-wider transition-colors cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Lock className="w-4 h-4" />
                )}
                {submitting ? "Memproses Order..." : "Pay Now"}
              </button>

              <p className="inline-flex items-center justify-center gap-1.5 text-xs text-on-surface-muted text-center">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                Payment held safely in escrow until items are received.
              </p>
            </aside>
          </div>
        )}
      </main>

      {/* Compact Payment Instructions & Proof Upload Modal */}
      {showPaymentModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-lg bg-surface-container border border-outline-strong shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-outline">
              <div className="flex items-center gap-2 min-w-0">
                {paymentMethod === "qris" ? (
                  <QrCode className="w-5 h-5 text-primary shrink-0" />
                ) : (
                  <Building2 className="w-5 h-5 text-primary shrink-0" />
                )}
                <h2
                  id="payment-modal-title"
                  className="font-headline text-base uppercase text-on-surface truncate"
                >
                  {paymentMethod === "qris"
                    ? "Pembayaran QRIS"
                    : "Transfer Manual"}
                </h2>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowPaymentModal(false)}
                aria-label="Tutup popup pembayaran"
                className="p-1.5 rounded border border-outline hover:border-outline-strong text-on-surface-muted hover:text-on-surface disabled:opacity-40 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 flex flex-col gap-4 overflow-y-auto">
              <div className="p-3 rounded-md bg-surface-deep border border-outline flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-muted">
                  Total Tagihan
                </span>
                <span className="font-headline text-lg text-primary tabular-nums">
                  {formatRupiah(grandTotal)}
                </span>
              </div>

              {paymentMethod === "qris" ? (
                <div className="flex flex-col items-center gap-3 text-center">
                  {paymentSettings?.qris_image_url ? (
                    <div className="relative w-52 h-52 rounded-md bg-white p-2 border border-outline-strong overflow-hidden">
                      <Image
                        src={paymentSettings.qris_image_url}
                        alt={paymentSettings.qris_label || "QRIS"}
                        fill
                        sizes="208px"
                        unoptimized={paymentSettings.qris_image_url.startsWith("http")}
                        className="object-contain"
                      />
                    </div>
                  ) : (
                    <div className="w-40 h-40 rounded-md bg-surface-deep border border-outline flex items-center justify-center">
                      <QrCode className="w-12 h-12 text-on-surface-muted/40" />
                    </div>
                  )}
                  <div className="flex flex-col gap-1">
                    <p className="text-xs font-semibold uppercase tracking-wider text-on-surface">
                      {paymentSettings?.qris_label || "QRIS Throttle Warriors"}
                    </p>
                    <p className="text-xs text-on-surface-muted leading-5">
                      {paymentSettings?.qris_instructions ||
                        "Scan kode QRIS di atas sesuai total tagihan, lalu upload bukti transaksi di bawah."}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {paymentSettings?.manual_transfer_accounts?.length ? (
                    paymentSettings.manual_transfer_accounts.map((acc) => (
                      <div
                        key={acc.id}
                        className="p-3 rounded-md bg-surface-deep border border-outline flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                            {acc.bank}
                          </div>
                          <div className="text-sm font-semibold text-on-surface tabular-nums truncate">
                            {acc.account_number}
                          </div>
                          <div className="text-[11px] text-on-surface-muted truncate">
                            a.n. {acc.account_holder}
                          </div>
                          {acc.notes && (
                            <div className="text-[10px] text-on-surface-muted/80 truncate">
                              {acc.notes}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard
                              ?.writeText(acc.account_number)
                              .catch(() => {});
                            setCopiedAccId(acc.id);
                            setTimeout(() => setCopiedAccId(null), 1800);
                          }}
                          aria-label={`Copy rekening ${acc.bank}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-outline-strong hover:border-secondary text-[10px] font-semibold uppercase text-on-surface cursor-pointer shrink-0"
                        >
                          {copiedAccId === acc.id ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          {copiedAccId === acc.id ? "Copied" : "Copy"}
                        </button>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-on-surface-muted">
                      Admin belum menambahkan rekening transfer manual.
                    </p>
                  )}
                  <p className="text-xs text-on-surface-muted leading-5">
                    {paymentSettings?.manual_transfer_instructions ||
                      "Transfer sesuai total tagihan ke rekening resmi di atas, lalu upload bukti transaksi di bawah."}
                  </p>
                </div>
              )}

              {proofError && (
                <div
                  role="alert"
                  className="p-2.5 rounded bg-primary/15 border border-primary/50 text-xs text-primary"
                >
                  {proofError}
                </div>
              )}

              <label
                className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                  submitting ? "opacity-60 pointer-events-none" : ""
                }`}
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Mengunggah Bukti &amp; Memproses...
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    Upload Bukti Transaksi
                  </>
                )}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={submitting}
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file || !user) return;

                    setProofError(null);
                    setErrorMsg(null);
                    setSubmitting(true);
                    try {
                      const { publicUrl } = await uploadUserImage(
                        "payment-proofs",
                        user.id,
                        file,
                        { maxWidth: 1280, maxHeight: 1280, quality: 0.88 }
                      );

                      const courierPayload: Record<
                        string,
                        { label: string; cost: number }
                      > = {};
                      for (const group of sellerGroups) {
                        const chosen =
                          selectedCouriers[group.seller] ??
                          ratesBySeller[group.seller]?.options?.[0] ??
                          FALLBACK_COURIER_OPTIONS[0];
                        courierPayload[group.seller] = {
                          label: chosen.label,
                          cost: chosen.cost,
                        };
                      }

                      const res = await fetch("/api/checkout", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          items,
                          paymentMethod,
                          paymentProofUrl: publicUrl,
                          fullName,
                          whatsapp,
                          email,
                          address,
                          city,
                          postalCode,
                          destinationId,
                          sellerCouriers: courierPayload,
                          rentalHandovers,
                        }),
                      });

                      const json = await res.json();
                      if (!res.ok) {
                        setProofError(
                          json.error || "Checkout gagal diproses."
                        );
                        return;
                      }

                      clearCart();
                      setShowPaymentModal(false);
                      router.push(
                        `/orders/status/${encodeURIComponent(
                          json.orderNumber
                        )}?method=${paymentMethod}&submitted=1`
                      );
                    } catch (err) {
                      setProofError(
                        err instanceof Error
                          ? err.message
                          : "Gagal mengunggah bukti transaksi."
                      );
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                />
              </label>

              <p className="text-[11px] text-center text-on-surface-muted">
                Format PNG, JPG, atau WebP. Setelah diunggah, pesanan langsung masuk untuk divalidasi admin.
              </p>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
