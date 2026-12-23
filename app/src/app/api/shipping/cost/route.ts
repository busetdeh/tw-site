import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import type { Product } from "@/types/database";

export const runtime = "nodejs";

export interface ShippingRateOption {
  id: string;
  courier: string;
  service: string;
  description: string;
  etd: string;
  cost: number;
  label: string;
}

export interface SellerShippingResult {
  originId: string | null;
  originLabel: string;
  weightGrams: number;
  source: "rajaongkir" | "fallback";
  note?: string;
  options: ShippingRateOption[];
}

const FALLBACK_OPTIONS: ShippingRateOption[] = [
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

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createSupabaseAdmin(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function extractSlug(item: { slug?: string; id?: string }): string {
  if (item.slug && item.slug.trim()) return item.slug.trim();
  return String(item.id || "").replace(/-\d{4}-\d{2}-\d{2}-\d{4}-\d{2}-\d{2}$/, "");
}

async function resolveOriginIdByCityName(
  cityName: string,
  baseUrl: string,
  apiKey: string
): Promise<string | null> {
  const clean = cityName.trim();
  if (clean.length < 2) return null;
  try {
    const url = new URL(`${baseUrl}/destination/domestic-destination`);
    url.searchParams.set("search", clean);
    url.searchParams.set("limit", "1");
    url.searchParams.set("offset", "0");
    const res = await fetch(url, {
      headers: { key: apiKey },
      next: { revalidate: 86_400 },
    });
    if (!res.ok) return null;
    const json = (await res.json().catch(() => null)) as {
      data?: { id?: string | number }[];
    } | null;
    const first = json?.data?.[0];
    return first?.id !== undefined ? String(first.id) : null;
  } catch {
    return null;
  }
}

interface KomerceCostItem {
  name?: string;
  code?: string;
  service?: string;
  description?: string;
  cost?: number;
  etd?: string;
}

async function fetchRajaOngkirCost(params: {
  baseUrl: string;
  apiKey: string;
  origin: string;
  destination: string;
  weight: number;
  courier: string;
}): Promise<{ options: ShippingRateOption[]; error?: string }> {
  const body = new URLSearchParams({
    origin: params.origin,
    destination: params.destination,
    weight: String(Math.max(100, Math.round(params.weight))),
    courier: params.courier,
    price: "lowest",
  });

  const res = await fetch(`${params.baseUrl}/calculate/domestic-cost`, {
    method: "POST",
    headers: {
      key: params.apiKey,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
    cache: "no-store",
  });

  const payload = (await res.json().catch(() => null)) as {
    data?: KomerceCostItem[];
    meta?: { message?: string };
  } | null;

  if (!res.ok || !Array.isArray(payload?.data)) {
    return {
      options: [],
      error: payload?.meta?.message || `HTTP ${res.status} dari RajaOngkir`,
    };
  }

  const seen = new Set<string>();
  const options: ShippingRateOption[] = [];

  for (const row of payload.data) {
    const cost = Math.round(Number(row.cost ?? 0));
    if (cost <= 0) continue;
    const code = String(row.code || row.name || "KURIR").toUpperCase();
    const service = String(row.service || "REG").toUpperCase();
    const etd = String(row.etd || "").trim();
    const id = `${code.toLowerCase()}-${service.toLowerCase()}-${cost}`;
    if (seen.has(id)) continue;
    seen.add(id);

    const etdLabel = etd ? ` (${etd})` : "";
    options.push({
      id,
      courier: code,
      service,
      description: String(row.description || "").trim(),
      etd,
      cost,
      label: `${code} ${service}${etdLabel}`,
    });
  }

  options.sort((a, b) => a.cost - b.cost);
  return { options };
}

export async function POST(request: Request) {
  const apiKey = process.env.RAJAONGKIR_API_KEY?.trim();
  const baseUrl = (
    process.env.RAJAONGKIR_BASE_URL || "https://rajaongkir.komerce.id/api/v1"
  )
    .trim()
    .replace(/\/+$/, "");
  const defaultOriginId =
    process.env.RAJAONGKIR_DEFAULT_ORIGIN_ID?.trim() || null;

  const body = (await request.json().catch(() => null)) as {
    destinationId?: string | number;
    sellerGroups?: {
      sellerKey: string;
      items: { slug?: string; id?: string; quantity: number }[];
    }[];
  } | null;

  const destinationId = String(body?.destinationId || "").trim();
  const sellerGroups = Array.isArray(body?.sellerGroups) ? body.sellerGroups : [];

  if (sellerGroups.length === 0) {
    return NextResponse.json({ ratesBySeller: {} });
  }

  const ratesBySeller: Record<string, SellerShippingResult> = {};

  if (!apiKey) {
    for (const group of sellerGroups) {
      ratesBySeller[group.sellerKey] = {
        originId: null,
        originLabel: "Default",
        weightGrams: 500,
        source: "fallback",
        note: "RAJAONGKIR_API_KEY belum diset di server.",
        options: FALLBACK_OPTIONS,
      };
    }
    return NextResponse.json({ ratesBySeller });
  }

  if (!destinationId) {
    for (const group of sellerGroups) {
      ratesBySeller[group.sellerKey] = {
        originId: null,
        originLabel: "-",
        weightGrams: 500,
        source: "fallback",
        note: "Pilih kota/kecamatan tujuan terlebih dahulu untuk menghitung ongkir live RajaOngkir.",
        options: FALLBACK_OPTIONS,
      };
    }
    return NextResponse.json({ ratesBySeller });
  }

  const admin = getAdminClient();
  const allSlugs = Array.from(
    new Set(sellerGroups.flatMap((g) => g.items.map(extractSlug)).filter(Boolean))
  );

  const productBySlug = new Map<string, Product>();
  const profileDestById = new Map<string, { destId: string | null; city: string | null }>();

  if (admin && allSlugs.length > 0) {
    const { data: dbProducts } = await admin
      .from("products")
      .select("*")
      .in("slug", allSlugs);
    const products = (dbProducts ?? []) as Product[];
    for (const p of products) {
      productBySlug.set(p.slug, p);
    }

    const sellerIds = Array.from(
      new Set(products.map((p) => p.seller_id).filter(Boolean))
    );
    if (sellerIds.length > 0) {
      const { data: sellerProfs } = await admin
        .from("profiles")
        .select("id, rajaongkir_destination_id, city_name")
        .in("id", sellerIds);
      for (const sp of (sellerProfs ?? []) as {
        id: string;
        rajaongkir_destination_id: string | null;
        city_name: string | null;
      }[]) {
        profileDestById.set(sp.id, {
          destId: sp.rajaongkir_destination_id,
          city: sp.city_name,
        });
      }
    }
  }

  const courierList =
    process.env.RAJAONGKIR_COURIERS?.trim() || "jne:sicepat:jnt:anteraja:pos";

  for (const group of sellerGroups) {
    let totalWeight = 0;
    let originId: string | null = null;
    let originLabel = "Indonesia";

    for (const item of group.items) {
      const qty = Math.max(1, Number(item.quantity) || 1);
      const product = productBySlug.get(extractSlug(item));
      totalWeight += (product?.weight_grams && product.weight_grams > 0
        ? product.weight_grams
        : 250) * qty;

      if (!originId && product) {
        originLabel = product.origin_city_name || originLabel;
        if (product.origin_city_id) {
          originId = String(product.origin_city_id);
        } else {
          const sp = profileDestById.get(product.seller_id);
          if (sp?.destId) originId = String(sp.destId);
          if (sp?.city && originLabel === "Indonesia") originLabel = sp.city;
        }
      }
    }

    if (!originId && originLabel !== "Indonesia") {
      originId = await resolveOriginIdByCityName(originLabel, baseUrl, apiKey);
    }

    if (!originId) {
      originId =
        defaultOriginId ||
        (await resolveOriginIdByCityName("Jakarta Selatan", baseUrl, apiKey));
      if (originId && originLabel === "Indonesia") {
        originLabel = "Jakarta Selatan";
      }
    }

    const weightGrams = Math.max(100, Math.round(totalWeight));

    if (!originId) {
      ratesBySeller[group.sellerKey] = {
        originId: null,
        originLabel,
        weightGrams,
        source: "fallback",
        note: "Origin pengiriman penjual belum ditemukan.",
        options: FALLBACK_OPTIONS,
      };
      continue;
    }

    try {
      let { options, error } = await fetchRajaOngkirCost({
        baseUrl,
        apiKey,
        origin: originId,
        destination: destinationId,
        weight: weightGrams,
        courier: courierList,
      });

      // Fallback retry with JNE only if multi-courier string rejected by account tier
      if (options.length === 0 && courierList !== "jne") {
        const retry = await fetchRajaOngkirCost({
          baseUrl,
          apiKey,
          origin: originId,
          destination: destinationId,
          weight: weightGrams,
          courier: "jne",
        });
        options = retry.options;
        error = retry.error || error;
      }

      if (options.length === 0) {
        ratesBySeller[group.sellerKey] = {
          originId,
          originLabel,
          weightGrams,
          source: "fallback",
          note: error || "Tarif RajaOngkir tidak ditemukan, memakai tarif estimasi.",
          options: FALLBACK_OPTIONS,
        };
      } else {
        ratesBySeller[group.sellerKey] = {
          originId,
          originLabel,
          weightGrams,
          source: "rajaongkir",
          options,
        };
      }
    } catch (err) {
      console.error("RajaOngkir cost calculation error:", err);
      ratesBySeller[group.sellerKey] = {
        originId,
        originLabel,
        weightGrams,
        source: "fallback",
        note: "Gagal menghubungi API RajaOngkir.",
        options: FALLBACK_OPTIONS,
      };
    }
  }

  return NextResponse.json({ ratesBySeller });
}
