import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { getAdminNotificationEmails, queueNotification } from "@/lib/notifications";
import { adminOrderCompletedPayoutEmail } from "@/lib/email-templates";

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

  // 3. Remind admin(s) (1x24h) for completed sub_orders without seller_payouts
  let payoutRemindersSent = 0;
  const adminEmails = getAdminNotificationEmails();
  if (adminEmails.length > 0 && process.env.RESEND_API_KEY) {
    const reminderCutoff = new Date(now - 24 * 60 * 60 * 1000).toISOString();
    const { data: candidateSubs } = await admin
      .from("sub_orders")
      .select("id, order_id, subtotal, updated_at")
      .eq("fulfillment_status", "completed")
      .lt("updated_at", reminderCutoff)
      .limit(50);

    const subs = (candidateSubs ?? []) as {
      id: string;
      order_id: string;
      subtotal: number;
      updated_at: string;
    }[];

    if (subs.length > 0) {
      const subIds = subs.map((s) => s.id);
      const orderIds = Array.from(new Set(subs.map((s) => s.order_id)));
      const eventTypes = subIds.map((id) => `payout_reminder:${id}`);

      const [payoutsRes, ordersRes, logsRes] = await Promise.all([
        admin
          .from("seller_payouts")
          .select("sub_order_id")
          .in("sub_order_id", subIds),
        admin
          .from("orders")
          .select("id, order_number, payment_status, shipping_address")
          .in("id", orderIds),
        admin
          .from("notification_logs")
          .select("event_type")
          .in("event_type", eventTypes),
      ]);

      const paidOutSubIds = new Set(
        ((payoutsRes.data ?? []) as { sub_order_id: string }[]).map(
          (p) => p.sub_order_id
        )
      );
      const alreadyReminded = new Set(
        ((logsRes.data ?? []) as { event_type: string }[]).map(
          (l) => l.event_type
        )
      );
      const orderMap = new Map(
        (
          (ordersRes.data ?? []) as {
            id: string;
            order_number: string;
            payment_status: string;
            shipping_address?: { full_name?: string };
          }[]
        ).map((o) => [o.id, o])
      );

      for (const sub of subs) {
        const eventKey = `payout_reminder:${sub.id}`;
        if (paidOutSubIds.has(sub.id) || alreadyReminded.has(eventKey)) {
          continue;
        }
        const order = orderMap.get(sub.order_id);
        if (!order || order.payment_status !== "paid") continue;

        const msg = adminOrderCompletedPayoutEmail({
          orderNumber: order.order_number,
          buyerName: order.shipping_address?.full_name || "Buyer",
          totalAmount: sub.subtotal,
          sellerSummary: `Sub-Order ${sub.id.slice(0, 8).toUpperCase()}`,
          isReminder: true,
        });
        const res = await queueNotification({
          channel: "email",
          eventType: eventKey,
          target: adminEmails.join(", "),
          title: msg.subject,
          body: msg.text,
          html: msg.html,
        });
        if (res.status === "sent") payoutRemindersSent += 1;
      }
    }
  }

  return NextResponse.json({
    ok: true,
    expiredOrdersCount: expiredIds.length,
    autoCompletedSubOrdersCount: (completedSubs ?? []).length,
    payoutRemindersSent,
    ranAt: new Date().toISOString(),
  });
}
