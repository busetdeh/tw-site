"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  Loader2,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  ShoppingBag,
  Trash2,
  Upload,
  Wallet,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { uploadUserImage } from "@/lib/supabase/storage";
import {
  buildVariantLabel,
  ProductVariantsEditor,
  type VariantDraft,
} from "@/components/admin/product-variants-editor";
import { cn, formatRupiah } from "@/lib/utils";
import { Pagination } from "@/components/ui/pagination";
import type { PlatformSettings, Product, ProductVariant, SubOrder } from "@/types/database";

const SHIPPING_SLA_HOURS = 12;
const SELLER_PAGE_SIZE = 10;

interface SellerOrderRow {
  id: string;
  orderNumber: string;
  buyerName: string;
  buyerCity: string;
  courier: string;
  isSelfPickup?: boolean;
  trackingNumber: string;
  subtotal: number;
  fulfillmentStatus: string;
  itemsSummary: string;
  referenceTimestamp?: string;
  isLive?: boolean;
}

function getShippingUrgency(ord: SellerOrderRow, nowMs: number) {
  const needsShipping =
    ord.fulfillmentStatus === "to_process" && !ord.isSelfPickup;
  if (!needsShipping || !ord.referenceTimestamp) {
    return { needsShipping, isOverdue: false, hoursElapsed: 0, remainingHours: SHIPPING_SLA_HOURS };
  }
  const refMs = new Date(ord.referenceTimestamp).getTime();
  if (!Number.isFinite(refMs)) {
    return { needsShipping, isOverdue: false, hoursElapsed: 0, remainingHours: SHIPPING_SLA_HOURS };
  }
  const hoursElapsed = Math.max(0, (nowMs - refMs) / (60 * 60 * 1000));
  const isOverdue = hoursElapsed >= SHIPPING_SLA_HOURS;
  const remainingHours = Math.max(0, Math.ceil(SHIPPING_SLA_HOURS - hoursElapsed));
  return {
    needsShipping,
    isOverdue,
    hoursElapsed: Math.floor(hoursElapsed),
    remainingHours,
  };
}

interface SellerListingRow {
  id: string;
  title: string;
  condition: "New" | "Used";
  price: number;
  stock: number;
  status: "Live" | "Pending Approval" | "Rejected";
  note?: string | null;
  image: string;
  variants: VariantDraft[];
}

function computeFee(price: number, settings: PlatformSettings): number {
  if (settings.seller_fee_type === "percentage") {
    return Math.round((price * Number(settings.seller_fee_percent)) / 100);
  }
  if (settings.seller_fee_type === "fixed") {
    return Math.min(price, settings.seller_fee_fixed);
  }
  return Math.min(
    price,
    Math.round((price * Number(settings.seller_fee_percent)) / 100) +
      settings.seller_fee_fixed
  );
}

function makeSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return `${base || "listing"}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function SellerHubPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const [tab, setTab] = useState<"listings" | "orders" | "payouts">("listings");
  const [listingsPage, setListingsPage] = useState(1);
  const [listingsPageSize, setListingsPageSize] = useState(SELLER_PAGE_SIZE);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersPageSize, setOrdersPageSize] = useState(SELLER_PAGE_SIZE);
  const [modalOpen, setModalOpen] = useState(false);
  const [listings, setListings] = useState<SellerListingRow[]>([]);
  const [feeSettings, setFeeSettings] = useState<PlatformSettings>({
    id: "global",
    seller_fee_type: "percentage",
    seller_fee_percent: 5,
    seller_fee_fixed: 0,
    require_listing_approval: true,
    updated_by: null,
    updated_at: "",
  });

  // Add / Edit listing modal state
  const [editingListingId, setEditingListingId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newCondition, setNewCondition] = useState<"new" | "used">("used");
  const [newPrice, setNewPrice] = useState(500000);
  const [newStock, setNewStock] = useState(1);
  const [newVariants, setNewVariants] = useState<VariantDraft[]>([]);
  const [removedVariantIds, setRemovedVariantIds] = useState<string[]>([]);
  const [newImage, setNewImage] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);
  const [deletingListingId, setDeletingListingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sellerOrders, setSellerOrders] = useState<SellerOrderRow[]>([]);
  const [trackingInputs, setTrackingInputs] = useState<Record<string, string>>({});
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [orderNotice, setOrderNotice] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [realtimeLive, setRealtimeLive] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!newImage) {
      setImagePreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(newImage);
    setImagePreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [newImage]);

  const ordersToShip = sellerOrders.filter(
    (ord) => ord.fulfillmentStatus === "to_process"
  );
  const overdueOrders = ordersToShip.filter(
    (ord) => getShippingUrgency(ord, nowMs).isOverdue
  );

  const feeAmount = computeFee(newPrice, feeSettings);
  const netPayout = Math.max(0, newPrice - feeAmount);

  const feeLabel =
    feeSettings.seller_fee_type === "percentage"
      ? `${feeSettings.seller_fee_percent}%`
      : feeSettings.seller_fee_type === "fixed"
        ? formatRupiah(feeSettings.seller_fee_fixed)
        : `${feeSettings.seller_fee_percent}% + ${formatRupiah(feeSettings.seller_fee_fixed)}`;

  const fetchData = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    setRefreshing(true);
    try {
    const supabase = createClient();

    const { data: settingsData } = await supabase
      .from("platform_settings")
      .select("*")
      .eq("id", "global")
      .maybeSingle();

    if (settingsData) {
      setFeeSettings(settingsData as PlatformSettings);
    }

    if (!user) return;
    const { data: prods } = await supabase
      .from("products")
      .select("*, product_variants(id, sku, label, attributes, price_override, stock)")
      .eq("seller_id", user.id)
      .order("created_at", { ascending: false });

    if (prods) {
      setListings(
        (prods as (Product & { product_variants?: ProductVariant[] })[]).map(
          (p) => {
            const rawVars = p.product_variants ?? [];
            const mappedVars: VariantDraft[] = rawVars.map((v) => ({
              id: v.id,
              label: v.label || "Default",
              color: String(v.attributes?.color || ""),
              size: String(v.attributes?.size || ""),
              priceOverride:
                v.price_override !== null && v.price_override !== undefined
                  ? String(v.price_override)
                  : "",
              stock: Number(v.stock ?? 0),
            }));
            const totalStock =
              rawVars.length > 0
                ? rawVars.reduce((sum, v) => sum + Number(v.stock ?? 0), 0)
                : 1;
            return {
              id: p.id,
              title: p.name,
              condition: p.condition === "used" ? "Used" : "New",
              price: p.base_price,
              stock: totalStock,
              status:
                p.moderation_status === "approved"
                  ? "Live"
                  : p.moderation_status === "rejected"
                    ? "Rejected"
                    : "Pending Approval",
              note: p.moderation_note,
              image: p.images?.[0] || "/images/shop/image_3.png",
              variants: mappedVars,
            };
          }
        )
      );
    }

    // Load incoming sub_orders for this seller
    const { data: subRaw } = await supabase
      .from("sub_orders")
      .select("*")
      .eq("seller_id", user.id)
      .order("created_at", { ascending: false });

    if (subRaw && subRaw.length > 0) {
      const subs = subRaw as SubOrder[];
      const orderIds = Array.from(new Set(subs.map((s) => s.order_id)));
      const subIds = subs.map((s) => s.id);

      const [ordersRes, itemsRes] = await Promise.all([
        supabase
          .from("orders")
          .select("id, order_number, shipping_address, reviewed_at, created_at")
          .in("id", orderIds),
        supabase
          .from("order_items")
          .select("sub_order_id, product_id, quantity")
          .in("sub_order_id", subIds),
      ]);

      const orderMap = new Map<
        string,
        {
          order_number: string;
          shipping_address: Record<string, string>;
          reviewed_at?: string | null;
          created_at?: string;
        }
      >();
      for (const o of (ordersRes.data ?? []) as {
        id: string;
        order_number: string;
        shipping_address: Record<string, string>;
        reviewed_at?: string | null;
        created_at?: string;
      }[]) {
        orderMap.set(o.id, o);
      }

      const prodIds = Array.from(
        new Set(
          (itemsRes.data ?? []).map((i) =>
            String((i as { product_id: string }).product_id)
          )
        )
      );
      const prodNameMap = new Map<string, string>();
      if (prodIds.length > 0) {
        const { data: pData } = await supabase
          .from("products")
          .select("id, name")
          .in("id", prodIds);
        for (const p of (pData ?? []) as { id: string; name: string }[]) {
          prodNameMap.set(p.id, p.name);
        }
      }

      const summaryMap = new Map<string, string[]>();
      for (const i of (itemsRes.data ?? []) as {
        sub_order_id: string;
        product_id: string;
        quantity: number;
      }[]) {
        const list = summaryMap.get(i.sub_order_id) ?? [];
        list.push(`${prodNameMap.get(i.product_id) || "Item"} (x${i.quantity})`);
        summaryMap.set(i.sub_order_id, list);
      }

      setSellerOrders(
        subs.map((s) => {
          const ord = orderMap.get(s.order_id);
          const addr = ord?.shipping_address || {};
          const courierLabel = s.courier || "Courier";
          return {
            id: s.id,
            orderNumber: ord?.order_number || s.id.slice(0, 8).toUpperCase(),
            buyerName: addr.full_name || "Buyer",
            buyerCity: addr.city || "Indonesia",
            courier: courierLabel,
            isSelfPickup: /self[- ]?pickup|pickup at tw/i.test(courierLabel),
            trackingNumber: s.tracking_number || "",
            subtotal: s.subtotal,
            fulfillmentStatus: s.fulfillment_status,
            itemsSummary: (summaryMap.get(s.id) ?? []).join(", ") || "Order items",
            referenceTimestamp: ord?.reviewed_at || s.updated_at || s.created_at,
            isLive: true,
          };
        })
      );
    } else if (subRaw) {
      setSellerOrders([]);
    }
    setLastSyncedAt(new Date());
    } finally {
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Realtime auto-refresh for seller listings, incoming orders, and payouts
  useEffect(() => {
    if (!user || !isSupabaseConfigured()) {
      return;
    }
    const supabase = createClient();
    const channel = supabase
      .channel(`seller-hub-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "sub_orders",
          filter: `seller_id=eq.${user.id}`,
        },
        () => {
          fetchData();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "products",
          filter: `seller_id=eq.${user.id}`,
        },
        () => {
          fetchData();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "seller_payouts",
          filter: `seller_id=eq.${user.id}`,
        },
        () => {
          fetchData();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
        },
        () => {
          fetchData();
        }
      )
      .subscribe((status) => {
        setRealtimeLive(status === "SUBSCRIBED");
      });

    return () => {
      setRealtimeLive(false);
      supabase.removeChannel(channel);
    };
  }, [user, fetchData]);

  const openAddListingModal = () => {
    setEditingListingId(null);
    setNewTitle("");
    setNewCondition("used");
    setNewPrice(500000);
    setNewStock(1);
    setNewVariants([]);
    setRemovedVariantIds([]);
    setNewImage(null);
    setExistingImageUrl(null);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEditListingModal = (l: SellerListingRow) => {
    setEditingListingId(l.id);
    setNewTitle(l.title);
    setNewCondition(l.condition === "Used" ? "used" : "new");
    setNewPrice(l.price);
    setNewStock(l.stock);
    setNewVariants(
      l.variants.filter(
        (v) =>
          v.label &&
          !["default", "new", "used"].includes(v.label.toLowerCase())
      )
    );
    setRemovedVariantIds([]);
    setNewImage(null);
    setExistingImageUrl(l.image || null);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleDeleteListing = async (l: SellerListingRow) => {
    if (!user || !isSupabaseConfigured()) return;
    const confirmed = window.confirm(
      `Hapus produk "${l.title}" beserta semua fotonya?`
    );
    if (!confirmed) return;

    setDeletingListingId(l.id);
    setErrorMsg(null);
    try {
      const response = await fetch("/api/products/delete", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ productId: l.id }),
      });
      const result = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        throw new Error(result?.error || "Gagal menghapus produk.");
      }
      setListings((prev) => prev.filter((item) => item.id !== l.id));
      if (editingListingId === l.id) {
        setModalOpen(false);
        setEditingListingId(null);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus produk.");
    } finally {
      setDeletingListingId(null);
    }
  };

  const handleSubmitListing = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = newTitle.trim();
    if (!cleanTitle || newPrice <= 0) {
      setErrorMsg("Nama produk dan harga jual wajib diisi.");
      return;
    }

    if (!user || !isSupabaseConfigured()) {
      setErrorMsg("Login dengan Supabase aktif untuk menambah atau mengedit produk.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      let uploadedUrl: string | undefined;
      if (newImage) {
        const uploaded = await uploadUserImage("products", user.id, newImage);
        uploadedUrl = uploaded.publicUrl;
      }

      const validVariants = newVariants
        .map((v) => ({
          ...v,
          label: buildVariantLabel(v.color, v.size, v.label),
        }))
        .filter((v) => v.label && v.label.toLowerCase() !== "default");

      if (editingListingId) {
        const updatePayload: Record<string, unknown> = {
          name: cleanTitle,
          condition: newCondition,
          base_price: newPrice,
        };
        if (uploadedUrl) {
          updatePayload.images = [uploadedUrl];
        }
        const { error } = await supabase
          .from("products")
          .update(updatePayload)
          .eq("id", editingListingId)
          .eq("seller_id", user.id);
        if (error) throw error;

        if (removedVariantIds.length > 0) {
          await supabase
            .from("product_variants")
            .delete()
            .in("id", removedVariantIds);
        }

        const existingRow = listings.find((x) => x.id === editingListingId);
        if (validVariants.length > 0) {
          const placeholders = (existingRow?.variants ?? []).filter(
            (v) =>
              v.id &&
              ["default", "new", "used"].includes(v.label.toLowerCase())
          );
          if (placeholders.length > 0) {
            await supabase
              .from("product_variants")
              .delete()
              .in(
                "id",
                placeholders.map((p) => p.id!)
              );
          }

          for (const v of validVariants) {
            const attributes: Record<string, string> = {};
            if (v.color.trim()) attributes.color = v.color.trim();
            if (v.size.trim()) attributes.size = v.size.trim();
            const overrideNum = Number(v.priceOverride.replace(/[^0-9]/g, ""));
            const payload = {
              label: v.label,
              attributes,
              price_override: overrideNum > 0 ? overrideNum : null,
              stock: Math.max(0, Number(v.stock) || 0),
            };
            if (v.id) {
              await supabase
                .from("product_variants")
                .update(payload)
                .eq("id", v.id);
            } else {
              await supabase.from("product_variants").insert({
                product_id: editingListingId,
                ...payload,
              });
            }
          }
        } else {
          const firstVarId = existingRow?.variants?.[0]?.id;
          if (firstVarId) {
            await supabase
              .from("product_variants")
              .update({ stock: newStock })
              .eq("id", firstVarId);
          } else {
            await supabase.from("product_variants").insert({
              product_id: editingListingId,
              label: newCondition === "used" ? "Used" : "New",
              stock: newStock,
            });
          }
        }
      } else {
        const { data: created, error } = await supabase
          .from("products")
          .insert({
            seller_id: user.id,
            listing_type: "sparepart",
            name: cleanTitle,
            slug: makeSlug(cleanTitle),
            condition: newCondition,
            base_price: newPrice,
            deposit_amount: 0,
            weight_grams: 250,
            origin_city_name: profile?.city_name || "Bandung",
            images: [uploadedUrl || "/images/shop/image_3.png"],
            is_active: true,
          })
          .select("id")
          .single();
        if (error) throw error;

        if (validVariants.length > 0) {
          await supabase.from("product_variants").insert(
            validVariants.map((v) => {
              const attributes: Record<string, string> = {};
              if (v.color.trim()) attributes.color = v.color.trim();
              if (v.size.trim()) attributes.size = v.size.trim();
              const overrideNum = Number(v.priceOverride.replace(/[^0-9]/g, ""));
              return {
                product_id: created.id,
                label: v.label,
                attributes,
                price_override: overrideNum > 0 ? overrideNum : null,
                stock: Math.max(0, Number(v.stock) || 0),
              };
            })
          );
        } else {
          await supabase.from("product_variants").insert({
            product_id: created.id,
            label: newCondition === "used" ? "Used" : "New",
            stock: newStock,
          });
        }
      }

      setModalOpen(false);
      setEditingListingId(null);
      setNewTitle("");
      setNewVariants([]);
      setRemovedVariantIds([]);
      setNewImage(null);
      await fetchData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal mengajukan listing.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-6 py-10 flex flex-col gap-6">
        {!authLoading && !user && isSupabaseConfigured() && (
          <div className="rounded-md bg-surface-container border border-primary/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-on-surface">
              Masuk dengan akun member untuk menjual sparepart &amp; memantau status moderasi listing aslimu.
            </p>
            <Link
              href="/login?next=/dashboard/selling"
              className="px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider shrink-0 w-fit"
            >
              Login
            </Link>
          </div>
        )}

        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-outline pb-6">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-xs uppercase font-semibold text-on-surface-muted hover:text-on-surface">
                <ArrowLeft className="w-3.5 h-3.5" /> Member Hub
              </Link>
              {user && isSupabaseConfigured() && (
                <>
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-[10px] font-semibold uppercase tracking-wider text-on-surface-muted">
                    <span
                      className={cn(
                        "w-1.5 h-1.5 rounded-full",
                        realtimeLive ? "bg-emerald-500 animate-pulse" : "bg-amber-400"
                      )}
                    />
                    {realtimeLive ? "Realtime Live" : "Connecting..."}
                  </span>
                  <button
                    type="button"
                    onClick={() => fetchData()}
                    disabled={refreshing}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-[10px] font-semibold uppercase text-on-surface-muted hover:text-on-surface cursor-pointer disabled:opacity-60"
                    title={
                      lastSyncedAt
                        ? `Terakhir sinkron: ${lastSyncedAt.toLocaleTimeString("id-ID")}`
                        : "Muat ulang data"
                    }
                  >
                    <RefreshCw className={cn("w-3 h-3", refreshing && "animate-spin")} />
                    Refresh
                  </button>
                </>
              )}
            </div>
            <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
              MY SELLER HUB
            </h1>
            <p className="text-sm text-on-surface-muted">
              Shipping from:{" "}
              <strong className="text-on-surface">
                {profile?.city_name || "Bandung"}
              </strong>{" "}
              • Current Platform Fee:{" "}
              <strong className="text-primary">{feeLabel}</strong>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {profile?.callsign && (
              <Link
                href={`/seller/${encodeURIComponent(profile.callsign)}`}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded border border-outline-strong hover:border-secondary bg-surface-container text-on-surface text-xs font-semibold uppercase tracking-wider transition-colors"
              >
                Lihat Katalog Saya
              </Link>
            )}
            <button
              type="button"
              onClick={openAddListingModal}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add New Listing
            </button>
          </div>
        </div>

        {/* Overdue Shipping Notification Banner (>12h) */}
        {overdueOrders.length > 0 && (
          <div
            role="alert"
            className="rounded-md bg-primary/15 border border-primary/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-primary shrink-0 mt-0.5" />
              <div className="flex flex-col gap-0.5">
                <p className="text-sm font-semibold text-on-surface">
                  {overdueOrders.length} pesanan melewati batas 12 jam belum dikirim!
                </p>
                <p className="text-xs text-on-surface-muted">
                  Order{" "}
                  <span className="font-mono text-on-surface font-semibold">
                    {overdueOrders.map((o) => `#${o.orderNumber}`).join(", ")}
                  </span>{" "}
                  perlu segera dikirim dan diinput nomor resinya. Pengingat juga dikirim ke email terdaftar.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTab("orders")}
              className="px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider shrink-0 w-fit cursor-pointer"
            >
              Proses Sekarang
            </button>
          </div>
        )}

        {/* Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-md bg-surface-container border border-outline p-5">
            <p className="text-xs uppercase font-semibold text-on-surface-muted">Active Listings</p>
            <p className="font-headline text-headline-lg tabular-nums mt-1">
              {listings.length}
            </p>
          </div>
          <div className={cn(
            "rounded-md bg-surface-container border p-5",
            overdueOrders.length > 0 ? "border-primary" : "border-primary/50"
          )}>
            <p className="text-xs uppercase font-semibold text-primary">Orders to Ship</p>
            <div className="flex items-baseline gap-2 mt-1">
              <p className="font-headline text-headline-lg tabular-nums">
                {ordersToShip.length}
              </p>
              {overdueOrders.length > 0 && (
                <span className="text-[11px] font-semibold uppercase text-primary">
                  ({overdueOrders.length} lewat 12j)
                </span>
              )}
            </div>
          </div>
          <div className="rounded-md bg-surface-container border border-outline p-5">
            <p className="text-xs uppercase font-semibold text-on-surface-muted">Available Payout Balance</p>
            <p className="font-headline text-headline-lg tabular-nums mt-1">
              {user ? "Rp 0" : "Rp 1.250.000"}
            </p>
          </div>
        </div>

        {/* Sidebar + Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className="lg:col-span-3 flex flex-row lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {([
              {
                id: "listings",
                label: "My Listings",
                count: listings.length,
                icon: Package,
              },
              {
                id: "orders",
                label: "Incoming Orders",
                count: sellerOrders.length,
                icon: ShoppingBag,
              },
              {
                id: "payouts",
                label: "Payout History",
                count: null,
                icon: Wallet,
              },
            ] as const).map((t) => {
              const Icon = t.icon;
              const isActive = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "flex items-center justify-between gap-2.5 px-4 py-2.5 rounded text-xs font-semibold uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 transition-colors text-left",
                    isActive
                      ? "bg-surface-container border-l-2 border-primary text-on-surface"
                      : "text-on-surface-muted hover:text-on-surface hover:bg-surface-container/60 border-l-2 border-transparent"
                  )}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon
                      className={cn(
                        "w-4 h-4 shrink-0",
                        isActive ? "text-primary" : "text-on-surface-muted"
                      )}
                    />
                    {t.label}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    {t.id === "orders" && overdueOrders.length > 0 && (
                      <span
                        className="inline-flex h-2 w-2 rounded-full bg-red-400 animate-pulse"
                        aria-label="Pesanan lewat 12 jam"
                      />
                    )}
                    {t.count !== null && (
                      <span
                        className={cn(
                          "px-1.5 py-0.5 rounded-sm text-[10px] tabular-nums",
                          isActive
                            ? "bg-primary/20 text-primary"
                            : "bg-surface border border-outline text-on-surface-muted"
                        )}
                      >
                        {t.count}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </aside>

          <section className="lg:col-span-9 rounded-md bg-surface-container border border-outline p-5 overflow-x-auto">
          {tab === "listings" && (
            listings.length === 0 ? (
              <p className="py-8 text-center text-sm text-on-surface-muted">
                Belum ada listing. Klik <strong>Add New Listing</strong> untuk mulai menjual sparepart FPV.
              </p>
            ) : (
              <table className="w-full text-sm text-left">
                <thead className="text-xs uppercase text-on-surface-muted border-b border-outline">
                  <tr>
                    <th className="py-2.5 pr-4">Product</th>
                    <th className="py-2.5 pr-4">Condition</th>
                    <th className="py-2.5 pr-4">Price</th>
                    <th className="py-2.5 pr-4">Stock</th>
                    <th className="py-2.5 pr-4">Moderation Status</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline">
                  {listings
                    .slice(
                      (Math.min(listingsPage, Math.max(1, Math.ceil(listings.length / listingsPageSize))) - 1) *
                        listingsPageSize,
                      Math.min(listingsPage, Math.max(1, Math.ceil(listings.length / listingsPageSize))) *
                        listingsPageSize
                    )
                    .map((l) => {
                    const variantCount = l.variants.filter(
                      (v) =>
                        v.label &&
                        !["default", "new", "used"].includes(v.label.toLowerCase())
                    ).length;
                    return (
                    <tr key={l.id}>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-3">
                          <div className="relative w-10 h-10 rounded overflow-hidden border border-outline bg-surface shrink-0">
                            <Image
                              src={l.image || "/images/shop/image_3.png"}
                              alt={l.title}
                              fill
                              sizes="40px"
                              unoptimized={Boolean(l.image?.startsWith("http"))}
                              className="object-cover"
                            />
                          </div>
                          <div>
                            <p className="font-medium text-on-surface">{l.title}</p>
                            {variantCount > 0 && (
                              <p className="text-[11px] text-on-surface-muted mt-0.5 tabular-nums">
                                {variantCount} varian (warna/size)
                              </p>
                            )}
                            {l.note && (
                              <p className="text-xs text-primary mt-0.5">
                                Catatan Admin: {l.note}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-on-surface-muted">{l.condition}</td>
                      <td className="py-3 pr-4 tabular-nums">{formatRupiah(l.price)}</td>
                      <td className="py-3 pr-4 tabular-nums">{l.stock}</td>
                      <td className="py-3 pr-4">
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-sm text-xs font-semibold uppercase whitespace-nowrap",
                            l.status === "Live" && "bg-secondary text-on-secondary",
                            l.status === "Pending Approval" && "bg-tertiary border border-outline-strong text-on-surface-muted",
                            l.status === "Rejected" && "bg-primary/20 border border-primary/50 text-primary"
                          )}
                        >
                          {l.status}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditListingModal(l)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-outline-strong hover:border-secondary text-[11px] font-semibold uppercase text-on-surface cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={deletingListingId === l.id}
                            onClick={() => handleDeleteListing(l)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-primary/50 hover:bg-primary hover:text-on-primary text-[11px] font-semibold uppercase text-primary cursor-pointer disabled:opacity-50 transition-colors"
                          >
                            {deletingListingId === l.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Trash2 className="w-3 h-3" />
                            )}
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  );})}
                </tbody>
              </table>
            )
          )}

          {tab === "listings" && (
            <Pagination
              currentPage={Math.min(
                listingsPage,
                Math.max(1, Math.ceil(listings.length / listingsPageSize))
              )}
              totalItems={listings.length}
              pageSize={listingsPageSize}
              onPageChange={setListingsPage}
              onPageSizeChange={setListingsPageSize}
              className="pt-4 mt-4"
            />
          )}

          {tab === "orders" && (
            <div className="flex flex-col gap-4">
              {orderNotice && (
                <div className="rounded bg-success/15 border border-success/40 px-3 py-2 text-xs text-green-400">
                  {orderNotice}
                </div>
              )}
              {ordersToShip.length > 0 && (
                <div className="rounded bg-surface border border-outline px-3 py-2 text-xs text-on-surface-muted flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>
                    Mohon kirim pesanan secepatnya (target maksimal{" "}
                    <strong className="text-on-surface">12 jam</strong> setelah pembayaran disetujui). Pesanan yang melewati 12 jam belum diinput resi akan memicu notifikasi ke email &amp; dashboard ini.
                  </span>
                </div>
              )}
              {sellerOrders.length === 0 ? (
                <p className="py-8 text-center text-sm text-on-surface-muted">
                  Belum ada pesanan masuk untuk lapakmu saat ini.
                </p>
              ) : (
                <div className="divide-y divide-outline">
                  {sellerOrders
                    .slice(
                      (Math.min(ordersPage, Math.max(1, Math.ceil(sellerOrders.length / ordersPageSize))) - 1) *
                        ordersPageSize,
                      Math.min(ordersPage, Math.max(1, Math.ceil(sellerOrders.length / ordersPageSize))) *
                        ordersPageSize
                    )
                    .map((ord) => {
                    const trackingVal =
                      trackingInputs[ord.id] ?? ord.trackingNumber;
                    const urgency = getShippingUrgency(ord, nowMs);
                    return (
                      <div
                        key={ord.id}
                        className={cn(
                          "py-4 first:pt-1 last:pb-1 flex flex-col lg:flex-row lg:items-center justify-between gap-4",
                          urgency.isOverdue && "bg-primary/5 -mx-5 px-5 border-l-2 border-primary"
                        )}
                      >
                        <div className="flex flex-col gap-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-on-surface">
                              {ord.orderNumber} • {ord.buyerName}
                            </p>
                            <span className="px-2 py-0.5 rounded-sm bg-surface border border-outline-strong text-[10px] font-semibold uppercase text-on-surface-muted">
                              {ord.fulfillmentStatus.replace(/_/g, " ")}
                            </span>
                            {urgency.needsShipping && urgency.isOverdue && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-primary/20 border border-primary/60 text-primary text-[10px] font-bold uppercase">
                                <AlertTriangle className="w-3 h-3" />
                                Lewat 12 Jam • {urgency.hoursElapsed}j Menunggu
                              </span>
                            )}
                            {urgency.needsShipping && !urgency.isOverdue && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[10px] font-semibold uppercase">
                                <Clock className="w-3 h-3" />
                                Kirim Secepatnya{ord.referenceTimestamp ? ` • Sisa ~${urgency.remainingHours}j` : ""}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-on-surface-muted">
                            {ord.itemsSummary} • {ord.courier} • {ord.buyerCity} •{" "}
                            <span className="tabular-nums text-on-surface font-medium">
                              {formatRupiah(ord.subtotal)}
                            </span>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={trackingVal}
                            onChange={(e) =>
                              setTrackingInputs((prev) => ({
                                ...prev,
                                [ord.id]: e.target.value,
                              }))
                            }
                            placeholder="Input tracking # (Resi)"
                            className="rounded bg-surface border border-outline text-xs px-3 py-2 text-on-surface focus:border-secondary focus:ring-0"
                          />
                          <button
                            type="button"
                            disabled={busyOrderId === ord.id}
                            onClick={async () => {
                              const cleanedTracking = trackingVal.trim();
                              if (!cleanedTracking) {
                                setErrorMsg("Nomor resi wajib diisi sebelum menandai dikirim.");
                                return;
                              }
                              setErrorMsg(null);
                              if (!ord.isLive || !isSupabaseConfigured()) {
                                setErrorMsg("Login dengan Supabase aktif untuk memperbarui resi.");
                                return;
                              }
                              setBusyOrderId(ord.id);
                              const supabase = createClient();
                              const { error } = await supabase
                                .from("sub_orders")
                                .update({
                                  tracking_number: cleanedTracking,
                                  fulfillment_status: "shipped",
                                })
                                .eq("id", ord.id);
                              setBusyOrderId(null);
                              if (error) {
                                setErrorMsg(error.message);
                                return;
                              }
                              setSellerOrders((prev) =>
                                prev.map((row) =>
                                  row.id === ord.id
                                    ? {
                                        ...row,
                                        trackingNumber: cleanedTracking,
                                        fulfillmentStatus: "shipped",
                                      }
                                    : row
                                )
                              );
                              setOrderNotice(`Pesanan ${ord.orderNumber} ditandai Shipped (Resi: ${cleanedTracking}).`);
                            }}
                            className="px-4 py-2 rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary text-xs font-semibold uppercase cursor-pointer"
                          >
                            {busyOrderId === ord.id
                              ? "Saving..."
                              : ord.fulfillmentStatus === "shipped"
                                ? "Update Resi"
                                : "Mark Shipped"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <Pagination
                currentPage={Math.min(
                  ordersPage,
                  Math.max(1, Math.ceil(sellerOrders.length / ordersPageSize))
                )}
                totalItems={sellerOrders.length}
                pageSize={ordersPageSize}
                onPageChange={setOrdersPage}
                onPageSizeChange={setOrdersPageSize}
                className="pt-4"
              />
            </div>
          )}

          {tab === "payouts" && (
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-on-surface-muted border-b border-outline">
                <tr>
                  <th className="py-2.5 pr-4">Order</th>
                  <th className="py-2.5 pr-4">Gross</th>
                  <th className="py-2.5 pr-4">Platform Fee ({feeLabel})</th>
                  <th className="py-2.5 pr-4">Net Payout</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                <tr>
                  <td className="py-3 pr-4 font-mono text-xs">ORD-2026-840</td>
                  <td className="py-3 pr-4 tabular-nums">Rp 450.000</td>
                  <td className="py-3 pr-4 tabular-nums text-primary">-Rp 22.500</td>
                  <td className="py-3 pr-4 tabular-nums font-semibold">Rp 427.500</td>
                  <td className="py-3">
                    <span className="px-2 py-0.5 rounded-sm bg-tertiary border border-outline-strong text-xs font-semibold uppercase">
                      Transferred (BCA)
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          )}
          </section>
        </div>
      </main>

      {/* Add Listing Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs overflow-y-auto">
          <form
            onSubmit={handleSubmitListing}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-md bg-surface-container border border-outline p-6 flex flex-col gap-4 my-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md uppercase">
                {editingListingId ? "Edit Listing" : "Add New Listing"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="text-on-surface-muted hover:text-on-surface cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-on-surface-muted bg-surface p-2.5 rounded border border-outline">
              New member listings require admin approval before going live on the marketplace.
            </p>
            {errorMsg && (
              <p role="alert" className="text-xs text-primary">
                {errorMsg}
              </p>
            )}
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Product title (e.g. DJI O3 Air Unit)"
              className="rounded bg-surface border border-outline text-sm px-3 py-2.5 text-on-surface focus:border-secondary focus:ring-0"
            />
            <div className="grid grid-cols-3 gap-3">
              <select
                value={newCondition}
                onChange={(e) => setNewCondition(e.target.value as "new" | "used")}
                className="rounded bg-surface border border-outline text-sm px-3 py-2.5 text-on-surface"
              >
                <option value="used">Used</option>
                <option value="new">New</option>
              </select>
              <input
                type="number"
                required
                min={1000}
                value={newPrice}
                onChange={(e) => setNewPrice(Math.max(0, Number(e.target.value) || 0))}
                placeholder="Price (Rp)"
                className="rounded bg-surface border border-outline text-sm px-3 py-2.5 text-on-surface tabular-nums"
              />
              <input
                type="number"
                required
                min={1}
                value={newStock}
                onChange={(e) => setNewStock(Math.max(1, Number(e.target.value) || 1))}
                placeholder="Stock"
                className="rounded bg-surface border border-outline text-sm px-3 py-2.5 text-on-surface tabular-nums"
              />
            </div>

            <ProductVariantsEditor
              variants={newVariants}
              onChange={setNewVariants}
              onRemoveExisting={(id) =>
                setRemovedVariantIds((prev) =>
                  prev.includes(id) ? prev : [...prev, id]
                )
              }
              defaultStock={newStock}
              basePrice={newPrice}
            />

            {user && (
              <div className="flex items-center gap-3">
                <div className="relative w-16 h-16 rounded-md overflow-hidden border border-outline bg-surface shrink-0">
                  <Image
                    src={
                      imagePreviewUrl ||
                      existingImageUrl ||
                      "/images/shop/image_3.png"
                    }
                    alt={newTitle || "Thumbnail produk"}
                    fill
                    sizes="64px"
                    unoptimized={Boolean(
                      (imagePreviewUrl || existingImageUrl || "").startsWith("http") ||
                        (imagePreviewUrl || "").startsWith("blob:")
                    )}
                    className="object-cover"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="inline-flex items-center gap-2 px-3 py-2 rounded border border-outline bg-surface text-xs text-on-surface-muted hover:text-on-surface cursor-pointer w-fit">
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {newImage
                        ? newImage.name
                        : editingListingId
                          ? "Ganti Foto (Auto WebP)"
                          : "Upload Foto (Auto WebP)"}
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => setNewImage(e.target.files?.[0] ?? null)}
                      className="sr-only"
                    />
                  </label>
                  <span className="text-[10px] uppercase tracking-wider text-on-surface-muted">
                    {imagePreviewUrl
                      ? "Preview foto baru"
                      : existingImageUrl
                        ? "Foto saat ini"
                        : "Foto default"}
                    {" • "}Rekomendasi: <strong className="text-on-surface">1000 × 1000 px</strong> (1:1)
                  </span>
                </div>
              </div>
            )}

            {/* Live Platform Fee Preview */}
            <div className="rounded bg-surface border border-outline p-4 text-xs flex flex-col gap-1.5">
              <div className="flex justify-between text-on-surface-muted">
                <span>Selling Price</span>
                <span className="tabular-nums text-on-surface">{formatRupiah(newPrice)}</span>
              </div>
              <div className="flex justify-between text-on-surface-muted">
                <span>Platform Service Fee ({feeLabel})</span>
                <span className="tabular-nums text-primary">-{formatRupiah(feeAmount)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-outline font-semibold text-sm text-on-surface">
                <span>Est. Net Payout</span>
                <span className="tabular-nums">{formatRupiah(netPayout)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {editingListingId ? "Simpan Perubahan" : "Submit for Approval"}
            </button>
          </form>
        </div>
      )}

      <Footer />
    </div>
  );
}
