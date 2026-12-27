import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getAllAdminNotificationEmails, queueNotification } from "@/lib/notifications";
import {
  adminOrderCompletedPayoutEmail,
  eventRegistrationEmail,
  productModerationEmail,
  repairBookingEmail,
  sellerPayoutEmail,
} from "@/lib/email-templates";

export const runtime = "nodejs";

type NotificationEvent =
  | "event_registered"
  | "repair_booking"
  | "buyer_completed_order"
  | "product_moderation"
  | "seller_payout";

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createSupabaseAdmin(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function resolveUserEmail(
  admin: ReturnType<typeof getAdminClient>,
  userId: string | null | undefined
): Promise<string | null> {
  if (!admin || !userId) return null;
  try {
    const { data } = await admin.auth.admin.getUserById(userId);
    return data.user?.email || null;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: false, skipped: true });
  }

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name, callsign")
    .eq("id", user.id)
    .maybeSingle();
  const isAdmin = (profile as { role?: string } | null)?.role === "admin";

  const body = (await req.json().catch(() => null)) as {
    event?: NotificationEvent;
    eventId?: string;
    ticketCode?: string;
    orderId?: string;
    bookingId?: string;
    bookingCode?: string;
    status?: string;
    productId?: string;
    decision?: "approved" | "rejected";
    note?: string | null;
    payoutId?: string;
  } | null;

  const event = body?.event;
  if (!event) {
    return NextResponse.json({ error: "Missing event" }, { status: 400 });
  }

  if (!process.env.RESEND_API_KEY) {
    return NextResponse.json({
      ok: true,
      sent: false,
      reason: "RESEND_API_KEY belum dikonfigurasi.",
    });
  }

  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json({ ok: true, sent: false, reason: "Service key missing" });
  }

  try {
    if (event === "event_registered" && body?.eventId && body?.ticketCode) {
      const { data: ev } = await admin
        .from("events")
        .select("title, event_date, location")
        .eq("id", body.eventId)
        .maybeSingle();
      if (!ev) return NextResponse.json({ ok: true, sent: false });

      const email = user.email || (await resolveUserEmail(admin, user.id));
      if (!email) return NextResponse.json({ ok: true, sent: false });

      const evData = ev as { title: string; event_date?: string; location?: string };
      const participantName =
        (profile as { full_name?: string; callsign?: string } | null)?.full_name ||
        (profile as { callsign?: string } | null)?.callsign ||
        "Pilot";
      const msg = eventRegistrationEmail({
        participantName,
        eventTitle: evData.title,
        eventDate: evData.event_date
          ? new Date(evData.event_date).toLocaleDateString("id-ID", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })
          : null,
        eventLocation: evData.location || null,
        ticketCode: body.ticketCode,
      });

      const res = await queueNotification({
        recipientId: user.id,
        channel: "email",
        eventType: "event_registered",
        target: email,
        title: msg.subject,
        body: msg.text,
        html: msg.html,
      });
      return NextResponse.json({ ok: true, sent: res.status === "sent" });
    }

    if (event === "repair_booking") {
      const query = body?.bookingId
        ? admin.from("repair_bookings").select("*").eq("id", body.bookingId).maybeSingle()
        : body?.bookingCode
          ? admin
              .from("repair_bookings")
              .select("*")
              .eq("booking_code", body.bookingCode)
              .maybeSingle()
          : null;
      if (!query) return NextResponse.json({ ok: true, sent: false });

      const { data: bookingRaw } = await query;
      if (!bookingRaw) return NextResponse.json({ ok: true, sent: false });
      const b = bookingRaw as {
        pilot_id: string;
        booking_code: string;
        service_type: string;
        scheduled_at: string | null;
        estimated_fee: number;
        status: string;
      };
      if (!isAdmin && b.pilot_id !== user.id) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      const targetEmail = await resolveUserEmail(admin, b.pilot_id);
      if (!targetEmail) return NextResponse.json({ ok: true, sent: false });

      const { data: pilotRow } = await admin
        .from("profiles")
        .select("full_name, callsign")
        .eq("id", b.pilot_id)
        .maybeSingle();
      const pilotName =
        (pilotRow as { full_name?: string; callsign?: string } | null)?.full_name ||
        (pilotRow as { callsign?: string } | null)?.callsign ||
        "Pilot";
      const nextStatus = body?.status || b.status;

      const msg = repairBookingEmail({
        pilotName,
        bookingCode: b.booking_code,
        serviceType: b.service_type,
        scheduledAt: b.scheduled_at
          ? new Date(b.scheduled_at).toLocaleString("id-ID", {
              day: "2-digit",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })
          : null,
        status: nextStatus,
        estimatedFee: b.estimated_fee,
      });

      const res = await queueNotification({
        recipientId: b.pilot_id,
        channel: "email",
        eventType: `repair_${nextStatus}`,
        target: targetEmail,
        title: msg.subject,
        body: msg.text,
        html: msg.html,
      });
      return NextResponse.json({ ok: true, sent: res.status === "sent" });
    }

    if (event === "buyer_completed_order" && body?.orderId) {
      const { data: orderRaw } = await admin
        .from("orders")
        .select("id, order_number, buyer_id, total_amount, shipping_address")
        .eq("id", body.orderId)
        .maybeSingle();
      if (!orderRaw) return NextResponse.json({ ok: true, sent: false });

      const o = orderRaw as {
        id: string;
        order_number: string;
        buyer_id: string;
        total_amount: number;
        shipping_address?: { full_name?: string };
      };
      if (!isAdmin && o.buyer_id !== user.id) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      const adminEmails = await getAllAdminNotificationEmails();
      if (adminEmails.length === 0) {
        return NextResponse.json({ ok: true, sent: false, reason: "ADMIN_NOTIFICATION_EMAIL not set" });
      }

      const msg = adminOrderCompletedPayoutEmail({
        orderNumber: o.order_number,
        buyerName: o.shipping_address?.full_name || "Buyer",
        totalAmount: o.total_amount,
        isReminder: false,
      });
      const res = await queueNotification({
        channel: "email",
        eventType: "buyer_completed_order_admin",
        target: adminEmails.join(", "),
        title: msg.subject,
        body: msg.text,
        html: msg.html,
      });
      return NextResponse.json({ ok: true, sent: res.status === "sent" });
    }

    // Admin-only events below
    if (!isAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (event === "product_moderation" && body?.productId && body?.decision) {
      const { data: prodRaw } = await admin
        .from("products")
        .select("name, seller_id, moderation_note")
        .eq("id", body.productId)
        .maybeSingle();
      if (!prodRaw) return NextResponse.json({ ok: true, sent: false });

      const prod = prodRaw as {
        name: string;
        seller_id: string;
        moderation_note: string | null;
      };
      const sellerEmail = await resolveUserEmail(admin, prod.seller_id);
      if (!sellerEmail) return NextResponse.json({ ok: true, sent: false });

      const { data: sellerProfile } = await admin
        .from("profiles")
        .select("full_name, callsign")
        .eq("id", prod.seller_id)
        .maybeSingle();
      const sellerName =
        (sellerProfile as { full_name?: string; callsign?: string } | null)?.full_name ||
        (sellerProfile as { callsign?: string } | null)?.callsign ||
        "Seller";

      const msg = productModerationEmail({
        sellerName,
        productName: prod.name,
        decision: body.decision,
        note: body.note ?? prod.moderation_note,
      });
      const res = await queueNotification({
        recipientId: prod.seller_id,
        channel: "email",
        eventType: `product_${body.decision}`,
        target: sellerEmail,
        title: msg.subject,
        body: msg.text,
        html: msg.html,
      });
      return NextResponse.json({ ok: true, sent: res.status === "sent" });
    }

    if (event === "seller_payout" && body?.payoutId) {
      const { data: payoutRaw } = await admin
        .from("seller_payouts")
        .select("seller_id, gross_amount, platform_fee, net_amount, transfer_proof_url")
        .eq("id", body.payoutId)
        .maybeSingle();
      if (!payoutRaw) return NextResponse.json({ ok: true, sent: false });

      const p = payoutRaw as {
        seller_id: string;
        gross_amount: number;
        platform_fee: number;
        net_amount: number;
        transfer_proof_url: string | null;
      };
      const sellerEmail = await resolveUserEmail(admin, p.seller_id);
      if (!sellerEmail) return NextResponse.json({ ok: true, sent: false });

      const { data: sellerProfile } = await admin
        .from("profiles")
        .select("full_name, callsign")
        .eq("id", p.seller_id)
        .maybeSingle();
      const sellerName =
        (sellerProfile as { full_name?: string; callsign?: string } | null)?.full_name ||
        (sellerProfile as { callsign?: string } | null)?.callsign ||
        "Seller";

      const msg = sellerPayoutEmail({
        sellerName,
        netAmount: p.net_amount,
        grossAmount: p.gross_amount,
        platformFee: p.platform_fee,
        proofUrl: p.transfer_proof_url,
      });
      const res = await queueNotification({
        recipientId: p.seller_id,
        channel: "email",
        eventType: "seller_payout_transferred",
        target: sellerEmail,
        title: msg.subject,
        body: msg.text,
        html: msg.html,
      });
      return NextResponse.json({ ok: true, sent: res.status === "sent" });
    }

    return NextResponse.json({ ok: true, sent: false });
  } catch (err) {
    console.error("Event notification error:", err);
    return NextResponse.json({ ok: false, sent: false }, { status: 200 });
  }
}
