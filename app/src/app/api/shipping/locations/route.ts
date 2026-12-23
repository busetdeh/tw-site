import { NextResponse } from "next/server";

export const runtime = "nodejs";

const ENDPOINTS = {
  province: () => "destination/province",
  city: (parentId: string) => `destination/city/${encodeURIComponent(parentId)}`,
  district: (parentId: string) => `destination/district/${encodeURIComponent(parentId)}`,
  subdistrict: (parentId: string) => `destination/sub-district/${encodeURIComponent(parentId)}`,
} as const;

type LocationLevel = keyof typeof ENDPOINTS;

export async function GET(request: Request) {
  const apiKey = process.env.RAJAONGKIR_API_KEY?.trim();
  const baseUrl = (process.env.RAJAONGKIR_BASE_URL || "https://rajaongkir.komerce.id/api/v1")
    .trim()
    .replace(/\/+$/, "");
  const params = new URL(request.url).searchParams;
  const level = params.get("level") as LocationLevel | null;
  const parentId = params.get("parentId")?.trim() || "";

  if (!apiKey) {
    return NextResponse.json(
      { error: "RAJAONGKIR_API_KEY belum dikonfigurasi." },
      { status: 503 }
    );
  }
  if (!level || !(level in ENDPOINTS) || (level !== "province" && !parentId)) {
    return NextResponse.json({ error: "Parameter wilayah tidak valid." }, { status: 400 });
  }

  try {
    const path = level === "province" ? ENDPOINTS.province() : ENDPOINTS[level](parentId);
    const response = await fetch(`${baseUrl}/${path}`, {
      headers: { key: apiKey },
      next: { revalidate: 86_400 },
    });
    const payload = (await response.json().catch(() => null)) as {
      data?: unknown;
      meta?: { message?: string };
    } | null;

    if (!response.ok) {
      return NextResponse.json(
        { error: payload?.meta?.message || "Gagal memuat wilayah RajaOngkir." },
        { status: response.status }
      );
    }

    return NextResponse.json({ data: Array.isArray(payload?.data) ? payload.data : [] });
  } catch (error) {
    console.error("RajaOngkir location lookup error:", error);
    return NextResponse.json(
      { error: "Tidak dapat terhubung ke layanan RajaOngkir." },
      { status: 502 }
    );
  }
}
