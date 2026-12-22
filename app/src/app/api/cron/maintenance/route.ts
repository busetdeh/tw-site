import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

/**
 * Scheduled maintenance endpoint (Vercel Cron / external cron).
 * Lindungi dengan header `Authorization: Bearer <CRON_SECRET>`.
 *
 * Tugas:
 * 1. Expire order `pending` > 24 jam & batalkan reservasi rental yang menggantung.
 * 2. Auto-complete `sub_orders` berstatus `delivered` > 3 hari (Escrow H+3).
 */
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json(
      { error: "Supabase service key belum dikonfigurasi." },
      { status: 500 }
    );
  }

  const admin = createSupabaseAdmin(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const now = Date.now();
  const expireCutoff = new Date(now - 24 * 60 * 60 * 1000).toISOString();
  const escrowCutoff = new Date(now - 3 * 24 * 60 * 60 * 1000).toISOString();

  // 1. Expire pending orders older than 24 hours
  const { data: expiredOrders } = await admin
    .from("orders")
    .update({ payment_status: "expired" })
    .eq("payment_status", "pending")
    .lt("created_at", expireCutoff)
    .select("id");

  const expiredIds = (expiredOrders ?? []).map((o) => String(o.id));
  if (expiredIds.length > 0) {
    const { data: expiredSubs } = await admin
      .from("sub_orders")
      .update({ fulfillment_status: "cancelled" })
      .in("order_id", expiredIds)
      .eq("fulfillment_status", "waiting_payment")
      .select("id");

    const subIds = (expiredSubs ?? []).map((s) => String(s.id));
    if (subIds.length > 0) {
      await admin
        .from("rental_bookings")
        .update({ rental_status: "cancelled" })
        .in("sub_order_id", subIds)
        .eq("rental_status", "reserved");
    }
  }

  // 2. Auto-complete delivered sub_orders older than 3 days (Escrow H+3)
  const { data: completedSubs } = await admin
    .from("sub_orders")
    .update({ fulfillment_status: "completed" })
    .eq("fulfillment_status", "delivered")
    .lt("updated_at", escrowCutoff)
    .select("id");

  return NextResponse.json({
    ok: true,
    expiredOrdersCount: expiredIds.length,
    autoCompletedSubOrdersCount: (completedSubs ?? []).length,
    ranAt: new Date().toISOString(),
  });
}
