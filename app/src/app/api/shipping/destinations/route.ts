import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const apiKey = process.env.RAJAONGKIR_API_KEY?.trim();
  const baseUrl = (process.env.RAJAONGKIR_BASE_URL || "https://rajaongkir.komerce.id/api/v1")
    .trim()
    .replace(/\/+$/, "");
  const search = new URL(request.url).searchParams.get("search")?.trim() || "";

  if (!apiKey) {
    return NextResponse.json(
      { error: "RAJAONGKIR_API_KEY belum dikonfigurasi." },
      { status: 503 }
    );
  }
  if (search.length < 2) {
    return NextResponse.json({ data: [] });
  }

  try {
    const url = new URL(`${baseUrl}/destination/domestic-destination`);
    url.searchParams.set("search", search);
    url.searchParams.set("limit", "20");
    url.searchParams.set("offset", "0");

    const response = await fetch(url, {
      headers: { key: apiKey },
      next: { revalidate: 86_400 },
    });
    const payload = (await response.json().catch(() => null)) as {
      data?: unknown;
      meta?: { message?: string };
    } | null;

    if (!response.ok) {
      return NextResponse.json(
        { error: payload?.meta?.message || "Gagal mencari wilayah RajaOngkir." },
        { status: response.status }
      );
    }

    return NextResponse.json({ data: Array.isArray(payload?.data) ? payload.data : [] });
  } catch (error) {
    console.error("RajaOngkir destination lookup error:", error);
    return NextResponse.json(
      { error: "Tidak dapat terhubung ke layanan RajaOngkir." },
      { status: 502 }
    );
  }
}
