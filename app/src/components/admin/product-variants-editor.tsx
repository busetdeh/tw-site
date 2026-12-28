"use client";

import { useState } from "react";
import { Layers, Plus, Sparkles, Trash2 } from "lucide-react";

export interface VariantDraft {
  /** Existing DB row id (undefined for newly added rows). */
  id?: string;
  label: string;
  color: string;
  size: string;
  priceOverride: string;
  stock: number;
}

export function buildVariantLabel(color: string, size: string, fallback = ""): string {
  const parts = [color.trim(), size.trim()].filter(Boolean);
  if (parts.length > 0) return parts.join(" / ");
  return fallback.trim() || "Default";
}

export function ProductVariantsEditor({
  variants,
  onChange,
  onRemoveExisting,
  defaultStock = 1,
  basePrice,
}: {
  variants: VariantDraft[];
  onChange: (next: VariantDraft[]) => void;
  onRemoveExisting?: (id: string) => void;
  defaultStock?: number;
  basePrice?: number;
}) {
  const [colorsInput, setColorsInput] = useState("");
  const [sizesInput, setSizesInput] = useState("");
  const [genStock, setGenStock] = useState<number>(Math.max(0, defaultStock));
  const [genError, setGenError] = useState<string | null>(null);

  const handleGenerate = () => {
    const colors = colorsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const sizes = sizesInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (colors.length === 0 && sizes.length === 0) {
      setGenError("Isi minimal satu Warna atau Size (pisahkan dengan koma).");
      return;
    }

    setGenError(null);
    const existingLabels = new Set(variants.map((v) => v.label.toLowerCase()));
    const created: VariantDraft[] = [];

    const colorList = colors.length > 0 ? colors : [""];
    const sizeList = sizes.length > 0 ? sizes : [""];

    for (const c of colorList) {
      for (const s of sizeList) {
        const label = buildVariantLabel(c, s);
        if (existingLabels.has(label.toLowerCase())) continue;
        existingLabels.add(label.toLowerCase());
        created.push({
          label,
          color: c,
          size: s,
          priceOverride: "",
          stock: Math.max(0, genStock),
        });
      }
    }

    if (created.length === 0) {
      setGenError("Semua kombinasi tersebut sudah ada di daftar varian.");
      return;
    }

    onChange([...variants, ...created]);
    setColorsInput("");
    setSizesInput("");
  };

  const handleAddManual = () => {
    onChange([
      ...variants,
      {
        label: "",
        color: "",
        size: "",
        priceOverride: "",
        stock: Math.max(0, defaultStock),
      },
    ]);
  };

  const handleUpdate = (idx: number, patch: Partial<VariantDraft>) => {
    onChange(
      variants.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        if ("color" in patch || "size" in patch) {
          next.label = buildVariantLabel(next.color, next.size, next.label);
        }
        return next;
      })
    );
  };

  const handleRemove = (idx: number) => {
    const target = variants[idx];
    if (target?.id && onRemoveExisting) {
      onRemoveExisting(target.id);
    }
    onChange(variants.filter((_, i) => i !== idx));
  };

  const totalStock = variants.reduce((sum, v) => sum + (Number(v.stock) || 0), 0);

  return (
    <div className="rounded-md bg-surface-deep border border-outline p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-primary" />
          <span className="font-label text-label-sm uppercase text-on-surface">
            Varian Produk (Warna &amp; Size)
          </span>
          {variants.length > 0 && (
            <span className="px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-[10px] font-semibold uppercase text-on-surface-muted tabular-nums">
              {variants.length} varian • Total stok {totalStock}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleAddManual}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-outline-strong hover:border-secondary text-[11px] font-semibold uppercase text-on-surface cursor-pointer transition-colors"
        >
          <Plus className="w-3 h-3" />
          Tambah Manual
        </button>
      </div>

      {/* Quick Combination Generator */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end rounded bg-surface-container border border-outline p-3">
        <label className="sm:col-span-4 flex flex-col gap-1 text-[10px] font-semibold uppercase text-on-surface-muted">
          Warna (pisah koma)
          <input
            type="text"
            value={colorsInput}
            onChange={(e) => setColorsInput(e.target.value)}
            placeholder="Black, Red, White"
            className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-xs text-on-surface px-2.5 py-1.5"
          />
        </label>
        <label className="sm:col-span-4 flex flex-col gap-1 text-[10px] font-semibold uppercase text-on-surface-muted">
          Size (pisah koma)
          <input
            type="text"
            value={sizesInput}
            onChange={(e) => setSizesInput(e.target.value)}
            placeholder="S, M, L, XL"
            className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-xs text-on-surface px-2.5 py-1.5"
          />
        </label>
        <label className="sm:col-span-2 flex flex-col gap-1 text-[10px] font-semibold uppercase text-on-surface-muted">
          Stok Awal
          <input
            type="number"
            min={0}
            value={genStock}
            onChange={(e) => setGenStock(Math.max(0, Number(e.target.value) || 0))}
            className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-xs text-on-surface px-2.5 py-1.5 tabular-nums"
          />
        </label>
        <button
          type="button"
          onClick={handleGenerate}
          className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 min-h-[30px] rounded bg-secondary text-on-secondary text-[11px] font-semibold uppercase cursor-pointer hover:opacity-90 transition-opacity"
        >
          <Sparkles className="w-3 h-3" />
          Generate
        </button>
        {genError && (
          <p className="sm:col-span-12 text-[11px] text-primary">{genError}</p>
        )}
      </div>

      {/* Variants List */}
      {variants.length === 0 ? (
        <p className="text-[11px] text-on-surface-muted">
          Opsional. Kosongkan jika produk hanya memiliki 1 stok standar, atau gunakan generator di atas untuk membuat kombinasi Warna &amp; Size (mis. <strong className="text-on-surface">Black / L</strong>).
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-outline text-[10px] uppercase text-on-surface-muted">
                <th className="py-1.5 pr-2">Label Tampil</th>
                <th className="py-1.5 pr-2">Warna</th>
                <th className="py-1.5 pr-2">Size</th>
                <th className="py-1.5 pr-2">Harga Khusus (Opsional)</th>
                <th className="py-1.5 pr-2 w-20">Stok</th>
                <th className="py-1.5 w-8"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline">
              {variants.map((v, idx) => (
                <tr key={v.id || `new-${idx}`}>
                  <td className="py-1.5 pr-2">
                    <input
                      type="text"
                      value={v.label}
                      onChange={(e) => handleUpdate(idx, { label: e.target.value })}
                      placeholder="Black / L"
                      className="w-full min-w-[110px] rounded bg-surface-container border border-outline focus:border-secondary focus:ring-0 px-2 py-1 text-xs text-on-surface"
                    />
                  </td>
                  <td className="py-1.5 pr-2">
                    <input
                      type="text"
                      value={v.color}
                      onChange={(e) => handleUpdate(idx, { color: e.target.value })}
                      placeholder="Black"
                      className="w-full min-w-[80px] rounded bg-surface-container border border-outline focus:border-secondary focus:ring-0 px-2 py-1 text-xs text-on-surface"
                    />
                  </td>
                  <td className="py-1.5 pr-2">
                    <input
                      type="text"
                      value={v.size}
                      onChange={(e) => handleUpdate(idx, { size: e.target.value })}
                      placeholder="L"
                      className="w-full min-w-[60px] rounded bg-surface-container border border-outline focus:border-secondary focus:ring-0 px-2 py-1 text-xs text-on-surface"
                    />
                  </td>
                  <td className="py-1.5 pr-2">
                    <input
                      type="text"
                      value={v.priceOverride}
                      onChange={(e) =>
                        handleUpdate(idx, {
                          priceOverride: e.target.value.replace(/[^0-9]/g, ""),
                        })
                      }
                      placeholder={basePrice ? `${basePrice} (default)` : "Ikut harga utama"}
                      className="w-full min-w-[110px] rounded bg-surface-container border border-outline focus:border-secondary focus:ring-0 px-2 py-1 text-xs text-on-surface tabular-nums"
                    />
                  </td>
                  <td className="py-1.5 pr-2">
                    <input
                      type="number"
                      min={0}
                      value={v.stock}
                      onChange={(e) =>
                        handleUpdate(idx, {
                          stock: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-20 rounded bg-surface-container border border-outline focus:border-secondary focus:ring-0 px-2 py-1 text-xs text-on-surface tabular-nums"
                    />
                  </td>
                  <td className="py-1.5 text-right">
                    <button
                      type="button"
                      onClick={() => handleRemove(idx)}
                      aria-label={`Hapus varian ${v.label || idx + 1}`}
                      className="p-1 rounded text-on-surface-muted hover:text-primary cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
