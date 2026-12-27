import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { getAllAdminNotificationEmails, queueNotification } from "@/lib/notifications";
import {
  adminOrderCompletedPayoutEmail,
  sellerShippingOverdueEmail,
} from "@/lib/email-templates";

/**
 * Scheduled maintenance endpoint (Vercel Cron / external cron).
 * Lindungi dengan header `Authorization: Bearer <CRON_SECRET>`.
 *
 * Tugas:
 * 1. Expire order `pending` > 24 jam & batalkan reservasi rental yang menggantung.
 * 2. Auto-complete `sub_orders` berstatus `delivered` > 3 hari (Escrow H+3).
 * 3. Reminder admin 1x24 jam untuk `sub_orders` `completed` yang belum ada payout.
 * 4. Reminder seller (email + log in_app) untuk `sub_orders` `to_process` > 12 jam belum dikirim.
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
  const adminEmails = await getAllAdminNotificationEmails();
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

  // 4. Remind sellers (>12h) for paid sub_orders still in `to_process` without tracking
  let shippingRemindersSent = 0;
  const shippingOverdueCutoff = new Date(now - 12 * 60 * 60 * 1000).toISOString();
  const { data: overdueSubsRaw } = await admin
    .from("sub_orders")
    .select("id, order_id, seller_id, courier, subtotal, updated_at, created_at")
    .eq("fulfillment_status", "to_process")
    .lt("updated_at", shippingOverdueCutoff)
    .limit(50);

  const overdueSubs = (
    (overdueSubsRaw ?? []) as {
      id: string;
      order_id: string;
      seller_id: string;
      courier: string | null;
      subtotal: number;
      updated_at: string;
      created_at: string;
    }[]
  ).filter((s) => !/self[- ]?pickup|pickup at tw/i.test(s.courier || ""));

  if (overdueSubs.length > 0) {
    const overdueSubIds = overdueSubs.map((s) => s.id);
    const overdueOrderIds = Array.from(new Set(overdueSubs.map((s) => s.order_id)));
    const overdueSellerIds = Array.from(new Set(overdueSubs.map((s) => s.seller_id)));
    const overdueEventKeys = overdueSubIds.map((id) => `shipping_overdue:${id}`);

    const [ordersRes, itemsRes, profilesRes, logsRes] = await Promise.all([
      admin
        .from("orders")
        .select("id, order_number, payment_status, shipping_address, reviewed_at")
        .in("id", overdueOrderIds),
      admin
        .from("order_items")
        .select("sub_order_id, quantity, products(name)")
        .in("sub_order_id", overdueSubIds),
      admin
        .from("profiles")
        .select("id, full_name, callsign")
        .in("id", overdueSellerIds),
      admin
        .from("notification_logs")
        .select("event_type")
        .in("event_type", overdueEventKeys),
    ]);

    const orderMap = new Map(
      (
        (ordersRes.data ?? []) as {
          id: string;
          order_number: string;
          payment_status: string;
          shipping_address?: { full_name?: string; city?: string };
          reviewed_at?: string | null;
        }[]
      ).map((o) => [o.id, o])
    );

    const itemsBySub = new Map<string, string[]>();
    for (const it of (itemsRes.data ?? []) as {
      sub_order_id: string;
      quantity: number;
      products?: { name?: string } | null;
    }[]) {
      const list = itemsBySub.get(it.sub_order_id) ?? [];
      list.push(`${it.products?.name || "Produk"} x${it.quantity}`);
      itemsBySub.set(it.sub_order_id, list);
    }

    const sellerNameMap = new Map<string, string>();
    for (const pr of (profilesRes.data ?? []) as {
      id: string;
      full_name?: string | null;
      callsign?: string | null;
    }[]) {
      sellerNameMap.set(pr.id, pr.full_name || pr.callsign || "Seller");
    }

    const alreadyNotified = new Set(
      ((logsRes.data ?? []) as { event_type: string }[]).map((l) => l.event_type)
    );

    for (const sub of overdueSubs) {
      const eventKey = `shipping_overdue:${sub.id}`;
      if (alreadyNotified.has(eventKey)) continue;

      const order = orderMap.get(sub.order_id);
      if (!order || order.payment_status !== "paid") continue;

      const refTs = new Date(
        order.reviewed_at || sub.updated_at || sub.created_at
      ).getTime();
      const hoursElapsed = Math.max(12, Math.floor((now - refTs) / (60 * 60 * 1000)));
      const sellerName = sellerNameMap.get(sub.seller_id) || "Seller";
      const itemsSummary = (itemsBySub.get(sub.id) ?? ["Produk order"]).join(", ");

      // Log in-app dashboard notification
      await queueNotification({
        recipientId: sub.seller_id,
        channel: "in_app",
        eventType: `shipping_overdue_inapp:${sub.id}`,
        title: `Segera kirim Order #${order.order_number} (>${hoursElapsed} jam)`,
        body: `Pesanan ${itemsSummary} sudah melewati batas 12 jam belum dikirim. Mohon input nomor resi di Seller Hub.`,
      });

      if (process.env.RESEND_API_KEY) {
        let sellerEmail: string | null = null;
        try {
          const { data } = await admin.auth.admin.getUserById(sub.seller_id);
          sellerEmail = data.user?.email || null;
        } catch {
          sellerEmail = null;
        }
        if (!sellerEmail) continue;

        const msg = sellerShippingOverdueEmail({
          sellerName,
          orderNumber: order.order_number,
          buyerName: order.shipping_address?.full_name || "Buyer",
          buyerCity: order.shipping_address?.city || "Indonesia",
          courier: sub.courier || "Kurir",
          subtotal: sub.subtotal,
          itemsSummary,
          hoursElapsed,
        });
        const res = await queueNotification({
          recipientId: sub.seller_id,
          channel: "email",
          eventType: eventKey,
          target: sellerEmail,
          title: msg.subject,
          body: msg.text,
          html: msg.html,
        });
        if (res.status === "sent") shippingRemindersSent += 1;
      }
    }
  }

  return NextResponse.json({
    ok: true,
    expiredOrdersCount: expiredIds.length,
    autoCompletedSubOrdersCount: (completedSubs ?? []).length,
    payoutRemindersSent,
    shippingRemindersSent,
    ranAt: new Date().toISOString(),
  });
}
