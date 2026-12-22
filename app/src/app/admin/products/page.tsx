"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Loader2, Plus, Upload } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { uploadUserImage } from "@/lib/supabase/storage";
import { cn } from "@/lib/utils";
import type { ListingType, Product } from "@/types/database";

type CatalogCategory = "merch" | "sparepart" | "rental";

interface CatalogItem {
  id: string;
  title: string;
  sku: string;
  category: CatalogCategory;
  priceAmount: number;
  depositAmount: number;
  stock: number;
  unitLabel: string;
  statusLabel: string;
  image: string;
  variantId?: string;
  isLive?: boolean;
}

const DEMO_ITEMS: CatalogItem[] = [
  {
    id: "row-1",
    title: "TW Carbon Pit Tee",
    sku: "SKU: TW-MRC-001",
    category: "merch",
    priceAmount: 225000,
    depositAmount: 0,
    stock: 24,
    unitLabel: "pcs",
    statusLabel: "Ready",
    image: "/images/admin-products/image_1.png",
  },
  {
    id: "row-2",
    title: "TW Squadron Heavy Hoodie",
    sku: "SKU: TW-MRC-004",
    category: "merch",
    priceAmount: 420000,
    depositAmount: 0,
    stock: 14,
    unitLabel: "pcs",
    statusLabel: "Ready",
    image: "/images/admin-products/image_2.png",
  },
  {
    id: "row-3",
    title: "Velox V3 2207 1950KV (Set of 4)",
    sku: "SKU: TW-PRT-112",
    category: "sparepart",
    priceAmount: 890000,
    depositAmount: 0,
    stock: 8,
    unitLabel: "set",
    statusLabel: "Ready",
    image: "/images/admin-products/image_3.png",
  },
  {
    id: "row-4",
    title: "TBS Crossfire Nano RX Pro",
    sku: "SKU: TW-PRT-119",
    category: "sparepart",
    priceAmount: 580000,
    depositAmount: 0,
    stock: 2,
    unitLabel: "pcs",
    statusLabel: "Low Stock",
    image: "/images/admin-products/image_4.png",
  },
  {
    id: "row-5",
    title: "Ground Station Streamer Pack",
    sku: "UNIT: TW-RNT-01 • Basecamp Jaksel",
    category: "rental",
    priceAmount: 150000,
    depositAmount: 200000,
    stock: 4,
    unitLabel: "unit",
    statusLabel: "Available",
    image: "/images/admin-products/image_5.png",
  },
  {
    id: "row-6",
    title: "4-Channel Analog DVR Race Pack",
    sku: "UNIT: TW-RNT-03 • Surabaya",
    category: "rental",
    priceAmount: 180000,
    depositAmount: 250000,
    stock: 2,
    unitLabel: "unit",
    statusLabel: "Available",
    image: "/images/admin-products/image_6.png",
  },
];

const DEFAULT_IMG: Record<CatalogCategory, string> = {
  merch: "/images/admin-products/image_1.png",
  sparepart: "/images/admin-products/image_3.png",
  rental: "/images/admin-products/image_5.png",
};

const CAT_TO_LISTING_TYPE: Record<CatalogCategory, ListingType> = {
  merch: "official_merch",
  sparepart: "sparepart",
  rental: "rental",
};

const LISTING_TYPE_TO_CAT: Record<ListingType, CatalogCategory> = {
  official_merch: "merch",
  sparepart: "sparepart",
  rental: "rental",
};

const BADGE_MAP: Record<CatalogCategory, { label: string; className: string }> = {
  merch: {
    label: "OFFICIAL MERCH",
    className: "bg-secondary text-on-secondary",
  },
  sparepart: {
    label: "SPAREPART FPV",
    className: "bg-tertiary text-on-tertiary border border-outline-strong",
  },
  rental: {
    label: "UNIT RENTAL",
    className: "bg-surface border border-primary text-on-surface",
  },
};

function parseRupiahInput(raw: string): number {
  const digits = raw.replace(/[^0-9]/g, "");
  return digits ? Number(digits) : 0;
}

function formatNumber(n: number): string {
  return new Intl.NumberFormat("id-ID").format(n);
}

function makeSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return `${base || "item"}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function AdminProductsPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const isAdmin = profile?.role === "admin";

  const [items, setItems] = useState<CatalogItem[]>(DEMO_ITEMS);
  const [usingLiveData, setUsingLiveData] = useState(false);
  const [filter, setFilter] = useState<"all" | CatalogCategory>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<CatalogCategory>("merch");
  const [priceInput, setPriceInput] = useState("");
  const [depositInput, setDepositInput] = useState("200000");
  const [stock, setStock] = useState(10);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const nameInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2500);
  };

  const fetchProducts = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("products")
      .select("*, product_variants(id, stock)")
      .order("created_at", { ascending: false });

    if (error || !data || data.length === 0) {
      setUsingLiveData(false);
      return;
    }

    const mapped: CatalogItem[] = (
      data as (Product & { product_variants?: { id: string; stock: number }[] })[]
    ).map((p) => {
      const cat = LISTING_TYPE_TO_CAT[p.listing_type];
      const firstVariant = p.product_variants?.[0];
      const qty = firstVariant?.stock ?? 1;
      return {
        id: p.id,
        title: p.name,
        sku: p.sku || `SLUG: ${p.slug}`,
        category: cat,
        priceAmount: p.base_price,
        depositAmount: p.deposit_amount,
        stock: qty,
        unitLabel: cat === "rental" ? "unit" : "pcs",
        statusLabel:
          p.moderation_status === "pending_review"
            ? "Pending Review"
            : p.moderation_status === "rejected"
              ? "Rejected"
              : qty <= 2
                ? "Low Stock"
                : cat === "rental"
                  ? "Available"
                  : "Ready",
        image: p.images?.[0] || DEFAULT_IMG[cat],
        variantId: firstVariant?.id,
        isLive: true,
      };
    });

    setItems(mapped);
    setUsingLiveData(true);
  }, []);

  useEffect(() => {
    if (isAdmin) {
      fetchProducts();
    }
  }, [isAdmin, fetchProducts]);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setCategory("merch");
    setPriceInput("");
    setDepositInput("200000");
    setStock(10);
    setImageFile(null);
  };

  const handleOpenCreate = () => {
    resetForm();
    nameInputRef.current?.focus();
  };

  const handleEdit = (item: CatalogItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setCategory(item.category);
    setPriceInput(String(item.priceAmount));
    setDepositInput(String(item.depositAmount || 200000));
    setStock(item.stock);
    setImageFile(null);
    nameInputRef.current?.focus();
  };

  const handleDelete = async (item: CatalogItem) => {
    if (!item.isLive || !isAdmin || !isSupabaseConfigured()) {
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      if (editingId === item.id) resetForm();
      showToast("Item Dihapus (Demo)");
      return;
    }

    try {
      const supabase = createClient();
      const { error } = await supabase.from("products").delete().eq("id", item.id);
      if (error) throw error;
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      if (editingId === item.id) resetForm();
      showToast("Item Dihapus");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus item.");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const priceAmount = parseRupiahInput(priceInput);
    const depositAmount =
      category === "rental" ? Math.max(1000, parseRupiahInput(depositInput)) : 0;

    if (!cleanTitle || priceAmount <= 0) {
      setErrorMsg("Nama item dan harga wajib diisi.");
      return;
    }

    if (!user || !isAdmin || !isSupabaseConfigured()) {
      // Demo fallback mode
      if (editingId) {
        setItems((prev) =>
          prev.map((item) =>
            item.id === editingId
              ? {
                  ...item,
                  title: cleanTitle,
                  category,
                  priceAmount,
                  depositAmount,
                  stock,
                  statusLabel:
                    stock <= 2 ? "Low Stock" : category === "rental" ? "Available" : "Ready",
                }
              : item
          )
        );
        showToast("Item Diperbarui (Demo)");
      } else {
        setItems((prev) => [
          {
            id: `row-${Date.now()}`,
            title: cleanTitle,
            sku: `SKU: TW-NEW-${String(prev.length + 1).padStart(3, "0")}`,
            category,
            priceAmount,
            depositAmount,
            stock,
            unitLabel: category === "rental" ? "unit" : "pcs",
            statusLabel:
              stock <= 2 ? "Low Stock" : category === "rental" ? "Available" : "Ready",
            image: DEFAULT_IMG[category],
          },
          ...prev,
        ]);
        showToast("Item Ditambahkan (Demo)");
      }
      resetForm();
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      let uploadedUrl: string | undefined;

      if (imageFile) {
        const uploaded = await uploadUserImage("products", user.id, imageFile);
        uploadedUrl = uploaded.publicUrl;
      }

      const existing = items.find((i) => i.id === editingId);
      const listingType = CAT_TO_LISTING_TYPE[category];

      if (editingId && existing?.isLive) {
        const updatePayload: Record<string, unknown> = {
          name: cleanTitle,
          listing_type: listingType,
          base_price: priceAmount,
          deposit_amount: depositAmount,
          moderation_status: "approved",
          is_active: true,
        };
        if (uploadedUrl) {
          updatePayload.images = [uploadedUrl];
        }

        const { error } = await supabase
          .from("products")
          .update(updatePayload)
          .eq("id", editingId);
        if (error) throw error;

        if (existing.variantId) {
          await supabase
            .from("product_variants")
            .update({ stock })
            .eq("id", existing.variantId);
        } else {
          await supabase.from("product_variants").insert({
            product_id: editingId,
            label: "Default",
            stock,
          });
        }
        showToast("Item Diperbarui (Live Sync)");
      } else {
        const { data: created, error } = await supabase
          .from("products")
          .insert({
            seller_id: user.id,
            listing_type: listingType,
            sku: `TW-${category.slice(0, 3).toUpperCase()}-${String(items.length + 1).padStart(3, "0")}`,
            name: cleanTitle,
            slug: makeSlug(cleanTitle),
            condition: "new",
            base_price: priceAmount,
            deposit_amount: depositAmount,
            weight_grams: category === "rental" ? 2000 : 300,
            origin_city_name: profile?.city_name || "Jakarta Selatan",
            images: [uploadedUrl || DEFAULT_IMG[category]],
            moderation_status: "approved",
            is_active: true,
          })
          .select("id")
          .single();
        if (error) throw error;

        await supabase.from("product_variants").insert({
          product_id: created.id,
          label: "Default",
          stock,
        });
        showToast("Item Ditambahkan (Live ke /shop)");
      }

      resetForm();
      await fetchProducts();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan item.");
    } finally {
      setSaving(false);
    }
  };

  const filteredItems =
    filter === "all" ? items : items.filter((item) => item.category === filter);

  const merchCount = items.filter((i) => i.category === "merch").length;
  const sparepartCount = items.filter((i) => i.category === "sparepart").length;
  const rentalCount = items.filter((i) => i.category === "rental").length;
  const lowStockCount = items.filter((i) => i.stock <= 2).length;

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />

      {/* Admin Sub-Nav */}
      <div className="border-b border-outline bg-surface-container/60">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 h-12 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 overflow-x-auto">
            <span className="hidden sm:inline-flex px-2 py-0.5 rounded-sm bg-surface border border-outline-strong text-on-surface font-label text-label-sm uppercase tracking-wider shrink-0">
              BASECAMP ADMIN
            </span>
            <Link
              href="/admin"
              className="font-label text-label-md uppercase tracking-wider text-on-surface-muted hover:text-on-surface transition-colors whitespace-nowrap"
            >
              Operations
            </Link>
            <Link
              href="/admin/products"
              className="font-label text-label-md uppercase tracking-wider text-on-surface border-b-2 border-primary py-3 whitespace-nowrap"
            >
              Catalog &amp; Rental CRUD
            </Link>
            <Link
              href="/admin/events"
              className="font-label text-label-md uppercase tracking-wider text-on-surface-muted hover:text-on-surface transition-colors whitespace-nowrap"
            >
              Event Management
            </Link>
            <Link
              href="/shop"
              className="font-label text-label-md uppercase tracking-wider text-on-surface-muted hover:text-on-surface transition-colors whitespace-nowrap"
            >
              Live Storefront
            </Link>
          </div>
          <Link
            href="/admin"
            className="hidden md:inline-flex items-center px-3 py-1 rounded border border-outline-strong hover:border-secondary text-on-surface font-label text-label-sm uppercase tracking-wider transition-colors whitespace-nowrap"
          >
            Rental Calendar
          </Link>
        </div>
      </div>

      <main className="flex-1 py-8 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 flex flex-col gap-8">
          {!authLoading && !isAdmin && isSupabaseConfigured() && (
            <div className="rounded-md bg-surface-container border border-primary/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-on-surface">
                Mode preview aktif. Masuk dengan akun ber-role <strong>admin</strong> untuk menyimpan perubahan katalog langsung ke Supabase &amp; Realtime `/shop`.
              </p>
              <Link
                href="/login?next=/admin/products"
                className="px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider shrink-0 w-fit"
              >
                Login Admin
              </Link>
            </div>
          )}

          {/* Page Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-outline pb-6">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted">
                  {usingLiveData ? "Supabase Live" : "Demo Data"}
                </span>
              </div>
              <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
                CRUD OFFICIAL MERCH, SPAREPART &amp; RENTAL
              </h1>
              <p className="font-body text-body-md text-on-surface-muted">
                Tambah, ubah, dan kelola stok Official Merch, Sparepart FPV, serta
                Unit Rental Ground Station beserta deposit wajib.
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex items-center justify-center gap-1.5 px-6 py-2 min-h-[40px] rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md uppercase tracking-wider transition-colors w-fit cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Item Baru</span>
            </button>
          </div>

          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-surface-container border border-outline rounded-lg p-4 flex flex-col gap-1">
              <span className="font-label text-label-sm uppercase text-on-surface-muted">
                Official Merch SKUs
              </span>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                {merchCount}
              </span>
            </div>
            <div className="bg-surface-container border border-outline rounded-lg p-4 flex flex-col gap-1">
              <span className="font-label text-label-sm uppercase text-on-surface-muted">
                FPV Spareparts
              </span>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                {sparepartCount}
              </span>
            </div>
            <div className="bg-surface-container border border-outline rounded-lg p-4 flex flex-col gap-1">
              <span className="font-label text-label-sm uppercase text-on-surface-muted">
                Unit Rental Aktif
              </span>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                {rentalCount}
              </span>
            </div>
            <div className="bg-surface-container border border-outline rounded-lg p-4 flex flex-col gap-1">
              <span className="font-label text-label-sm uppercase text-on-surface-muted">
                Stok Menipis / Servis
              </span>
              <span className="font-headline text-headline-lg text-primary tabular-nums">
                {lowStockCount}
              </span>
            </div>
          </div>

          {/* Create / Edit Item Form Panel */}
          <section
            aria-label="Form tambah atau edit item"
            className="bg-surface-container border border-outline-strong rounded-lg p-6 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between gap-2 border-b border-outline pb-2">
              <h2 className="font-headline text-headline-sm uppercase text-on-surface">
                {editingId ? "EDIT ITEM KATALOG" : "TAMBAH ITEM KATALOG / RENTAL"}
              </h2>
              {toast && (
                <span className="px-2 py-1 rounded-sm bg-secondary text-on-secondary font-label text-label-sm uppercase">
                  {toast}
                </span>
              )}
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3 rounded bg-surface border border-primary/60 text-xs text-primary"
              >
                {errorMsg}
              </div>
            )}

            <form
              onSubmit={handleSave}
              className="grid grid-cols-1 md:grid-cols-6 gap-4 items-end"
            >
              <div className="md:col-span-2 flex flex-col gap-1">
                <label
                  htmlFor="item-name"
                  className="font-label text-label-sm uppercase text-on-surface-muted"
                >
                  Nama Produk / Unit
                </label>
                <input
                  ref={nameInputRef}
                  id="item-name"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="cth: TW Carbon Pit Tee"
                  className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-sm px-3 py-2"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="item-cat"
                  className="font-label text-label-sm uppercase text-on-surface-muted"
                >
                  Kategori
                </label>
                <select
                  id="item-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CatalogCategory)}
                  className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-sm px-3 py-2"
                >
                  <option value="merch">Official Merch</option>
                  <option value="sparepart">Sparepart FPV</option>
                  <option value="rental">Unit Rental</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="item-price"
                  className="font-label text-label-sm uppercase text-on-surface-muted"
                >
                  Harga / Tarif (Rp)
                </label>
                <input
                  id="item-price"
                  type="text"
                  required
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  placeholder="225000"
                  className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-sm px-3 py-2 tabular-nums"
                />
              </div>

              {category === "rental" ? (
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="item-deposit"
                    className="font-label text-label-sm uppercase text-primary"
                  >
                    Deposit Wajib (Rp)
                  </label>
                  <input
                    id="item-deposit"
                    type="text"
                    required
                    value={depositInput}
                    onChange={(e) => setDepositInput(e.target.value)}
                    placeholder="200000"
                    className="rounded bg-surface-deep border border-primary/60 focus:border-primary focus:ring-0 text-on-surface font-body text-body-sm px-3 py-2 tabular-nums"
                  />
                </div>
              ) : (
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="item-stock"
                    className="font-label text-label-sm uppercase text-on-surface-muted"
                  >
                    Stok / Unit
                  </label>
                  <input
                    id="item-stock"
                    type="number"
                    min={0}
                    required
                    value={stock}
                    onChange={(e) => setStock(Number(e.target.value) || 0)}
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-sm px-3 py-2 tabular-nums"
                  />
                </div>
              )}

              <div className="flex items-center gap-1.5">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[38px] rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary font-label text-label-md uppercase tracking-wider transition-colors cursor-pointer"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Simpan
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-3 py-2 min-h-[38px] rounded border border-outline-strong hover:border-secondary text-on-surface-muted hover:text-on-surface font-label text-label-sm uppercase transition-colors cursor-pointer"
                >
                  Reset
                </button>
              </div>

              {isAdmin && (
                <div className="md:col-span-6 flex flex-wrap items-center gap-3 pt-1">
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded border border-outline-strong bg-surface-deep hover:border-secondary text-xs text-on-surface cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {imageFile
                        ? imageFile.name
                        : "Upload Foto Produk (Auto WebP)"}
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
                      className="sr-only"
                    />
                  </label>
                  {category === "rental" && (
                    <label className="inline-flex items-center gap-2 text-xs text-on-surface-muted">
                      <span>Jumlah Unit:</span>
                      <input
                        type="number"
                        min={1}
                        value={stock}
                        onChange={(e) => setStock(Math.max(1, Number(e.target.value) || 1))}
                        className="w-20 rounded bg-surface-deep border border-outline px-2 py-1 text-on-surface tabular-nums"
                      />
                    </label>
                  )}
                </div>
              )}
            </form>
          </section>

          {/* Category Tabs & Count */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div
              className="flex flex-wrap items-center gap-2"
              role="tablist"
              aria-label="Filter kategori katalog"
            >
              {(
                [
                  { id: "all", label: "Semua" },
                  { id: "merch", label: "Official Merch" },
                  { id: "sparepart", label: "Sparepart FPV" },
                  { id: "rental", label: "Unit Rental" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === tab.id}
                  onClick={() => setFilter(tab.id)}
                  className={cn(
                    "px-4 py-1.5 rounded-sm font-label text-label-md uppercase tracking-wider transition-colors cursor-pointer",
                    filter === tab.id
                      ? "bg-primary text-on-primary"
                      : "bg-surface-container border border-outline hover:border-outline-strong text-on-surface-muted"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="font-body text-body-sm text-on-surface-muted tabular-nums">
              {filteredItems.length} item aktif
            </span>
          </div>

          {/* CRUD Inventory Table */}
          <div className="bg-surface-container border border-outline rounded-lg overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline bg-surface-container-high">
                  <th className="px-6 py-4 font-label text-label-sm uppercase tracking-wider text-on-surface-muted">
                    Item &amp; SKU
                  </th>
                  <th className="px-4 py-4 font-label text-label-sm uppercase tracking-wider text-on-surface-muted">
                    Kategori
                  </th>
                  <th className="px-4 py-4 font-label text-label-sm uppercase tracking-wider text-on-surface-muted">
                    Harga / Tarif
                  </th>
                  <th className="px-4 py-4 font-label text-label-sm uppercase tracking-wider text-on-surface-muted">
                    Stok / Status
                  </th>
                  <th className="px-6 py-4 font-label text-label-sm uppercase tracking-wider text-on-surface-muted text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {filteredItems.map((item) => {
                  const badge = BADGE_MAP[item.category];
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-surface-container-high/50 transition-colors"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-4">
                          <div className="relative w-11 h-11 rounded overflow-hidden border border-outline bg-surface-deep shrink-0">
                            <Image
                              src={item.image}
                              alt={item.title}
                              fill
                              sizes="44px"
                              unoptimized={item.image.startsWith("http")}
                              className="object-cover"
                            />
                          </div>
                          <div className="flex flex-col">
                            <span className="font-title text-title-md text-on-surface">
                              {item.title}
                            </span>
                            <span className="font-body text-body-sm text-on-surface-muted tabular-nums">
                              {item.sku}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`px-2 py-1 rounded-sm font-label text-label-sm uppercase whitespace-nowrap ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-col">
                          <span className="font-title text-title-md text-on-surface tabular-nums whitespace-nowrap">
                            Rp {formatNumber(item.priceAmount)}
                            {item.category === "rental" ? " / hari" : ""}
                          </span>
                          {item.depositAmount > 0 && (
                            <span className="font-body text-body-sm text-primary tabular-nums whitespace-nowrap">
                              Deposit Rp {formatNumber(item.depositAmount)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-4 font-body text-body-sm text-on-surface tabular-nums whitespace-nowrap">
                        {item.stock} {item.unitLabel} • {item.statusLabel}
                      </td>
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleEdit(item)}
                            className="px-3 py-1.5 rounded border border-outline-strong hover:border-secondary text-on-surface font-label text-label-sm uppercase transition-colors cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            className="px-3 py-1.5 rounded border border-outline-strong hover:border-primary text-on-surface-muted hover:text-on-surface font-label text-label-sm uppercase transition-colors cursor-pointer"
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
