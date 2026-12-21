"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Plus } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { cn } from "@/lib/utils";

type CatalogCategory = "merch" | "sparepart" | "rental";

interface CatalogItem {
  id: string;
  title: string;
  sku: string;
  category: CatalogCategory;
  priceLabel: string;
  depositLabel?: string;
  stock: number;
  unitLabel: string;
  statusLabel: string;
  image: string;
}

const INITIAL_ITEMS: CatalogItem[] = [
  {
    id: "row-1",
    title: "TW Carbon Pit Tee",
    sku: "SKU: TW-MRC-001",
    category: "merch",
    priceLabel: "225.000",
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
    priceLabel: "420.000",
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
    priceLabel: "890.000",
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
    priceLabel: "580.000",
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
    priceLabel: "150.000 / hari",
    depositLabel: "200.000",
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
    priceLabel: "180.000 / hari",
    depositLabel: "250.000",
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

export default function AdminProductsPage() {
  const [items, setItems] = useState<CatalogItem[]>(INITIAL_ITEMS);
  const [filter, setFilter] = useState<"all" | CatalogCategory>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<CatalogCategory>("merch");
  const [priceLabel, setPriceLabel] = useState("");
  const [depositLabel, setDepositLabel] = useState("200.000");
  const [stock, setStock] = useState(10);
  const [toast, setToast] = useState<string | null>(null);

  const nameInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2200);
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setCategory("merch");
    setPriceLabel("");
    setDepositLabel("200.000");
    setStock(10);
  };

  const handleOpenCreate = () => {
    resetForm();
    nameInputRef.current?.focus();
  };

  const handleEdit = (item: CatalogItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setCategory(item.category);
    setPriceLabel(item.priceLabel);
    setDepositLabel(item.depositLabel ?? "200.000");
    setStock(item.stock);
    nameInputRef.current?.focus();
  };

  const handleDelete = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
    if (editingId === id) resetForm();
    showToast("Item Dihapus");
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanPrice = priceLabel.trim();
    if (!cleanTitle || !cleanPrice) return;

    if (editingId) {
      setItems((prev) =>
        prev.map((item) =>
          item.id === editingId
            ? {
                ...item,
                title: cleanTitle,
                category,
                priceLabel: cleanPrice,
                depositLabel: category === "rental" ? depositLabel.trim() || "200.000" : undefined,
                stock,
                statusLabel: stock <= 2 ? "Low Stock" : category === "rental" ? "Available" : "Ready",
              }
            : item
        )
      );
      showToast("Item Diperbarui");
    } else {
      const nextNum = items.length + 1;
      setItems((prev) => [
        ...prev,
        {
          id: `row-${Date.now()}`,
          title: cleanTitle,
          sku: `SKU: TW-NEW-${String(nextNum).padStart(3, "0")}`,
          category,
          priceLabel: cleanPrice,
          depositLabel: category === "rental" ? depositLabel.trim() || "200.000" : undefined,
          stock,
          unitLabel: category === "rental" ? "unit" : "pcs",
          statusLabel: stock <= 2 ? "Low Stock" : category === "rental" ? "Available" : "Ready",
          image: DEFAULT_IMG[category],
        },
      ]);
      showToast("Item Ditambahkan");
    }
    resetForm();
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
          {/* Page Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-outline pb-6">
            <div className="flex flex-col gap-1">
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
                  value={priceLabel}
                  onChange={(e) => setPriceLabel(e.target.value)}
                  placeholder="225.000"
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
                    value={depositLabel}
                    onChange={(e) => setDepositLabel(e.target.value)}
                    placeholder="200.000"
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
                  className="flex-1 px-4 py-2 min-h-[38px] rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md uppercase tracking-wider transition-colors cursor-pointer"
                >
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
                            Rp {item.priceLabel}
                          </span>
                          {item.depositLabel && (
                            <span className="font-body text-body-sm text-primary tabular-nums whitespace-nowrap">
                              Deposit Rp {item.depositLabel}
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
                            onClick={() => handleDelete(item.id)}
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
