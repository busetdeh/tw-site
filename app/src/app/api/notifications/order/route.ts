import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { queueNotification } from "@/lib/notifications";
import {
  orderApprovedEmail,
  orderCompletedEmail,
  orderRejectedEmail,
  orderShippedEmail,
  rentalStatusEmail,
} from "@/lib/email-templates";

export const runtime = "nodejs";

type OrderEmailEvent =
  | "approved"
  | "rejected"
  | "shipped"
  | "completed"
  | "rental_status";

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
  userId: string | null | undefined,
  fallback?: string | null
): Promise<string | null> {
  if (fallback && fallback.includes("@")) return fallback.trim();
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
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if ((profile as { role?: string } | null)?.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await req.json().catch(() => null)) as {
    event?: OrderEmailEvent;
    orderId?: string;
    bookingId?: string;
    reason?: string;
    courier?: string;
    trackingNumber?: string;
    trackingUrl?: string;
    isSelfPickup?: boolean;
    rentalStatus?: string;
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
    if (event === "rental_status" && body?.bookingId) {
      const { data: booking } = await admin
        .from("rental_bookings")
        .select("id, renter_id, start_date, end_date, rental_status, products(name)")
        .eq("id", body.bookingId)
        .maybeSingle();
      if (!booking) {
        return NextResponse.json({ ok: true, sent: false });
      }

      const b = booking as {
        renter_id: string;
        start_date: string;
        end_date: string;
        rental_status: string;
        products?: { name?: string } | null;
      };
      const email = await resolveUserEmail(admin, b.renter_id);
      if (!email) {
        return NextResponse.json({ ok: true, sent: false, reason: "Renter email not found" });
      }

      const { data: renterProfile } = await admin
        .from("profiles")
        .select("full_name, callsign")
        .eq("id", b.renter_id)
        .maybeSingle();
      const renterName =
        (renterProfile as { full_name?: string; callsign?: string } | null)?.full_name ||
        (renterProfile as { callsign?: string } | null)?.callsign ||
        "Pilot";

      const msg = rentalStatusEmail({
        renterName,
        gearName: b.products?.name || "Unit Rental",
        startDate: b.start_date,
        endDate: b.end_date,
        status: body.rentalStatus || b.rental_status,
      });
      const res = await queueNotification({
        recipientId: b.renter_id,
        channel: "email",
        eventType: `rental_${body.rentalStatus || b.rental_status}`,
        target: email,
        title: msg.subject,
        body: msg.text,
        html: msg.html,
      });
      return NextResponse.json({ ok: true, sent: res.status === "sent", status: res.status });
    }

    if (!body?.orderId) {
      return NextResponse.json({ error: "Missing orderId" }, { status: 400 });
    }

    const { data: orderRaw } = await admin
      .from("orders")
      .select("id, order_number, buyer_id, total_amount, shipping_address, rejection_reason")
      .eq("id", body.orderId)
      .maybeSingle();
    if (!orderRaw) {
      return NextResponse.json({ ok: true, sent: false });
    }

    const order = orderRaw as {
      id: string;
      order_number: string;
      buyer_id: string;
      total_amount: number;
      shipping_address?: { full_name?: string; email?: string };
      rejection_reason?: string | null;
    };

    const buyerEmail = await resolveUserEmail(
      admin,
      order.buyer_id,
      order.shipping_address?.email
    );
    if (!buyerEmail) {
      return NextResponse.json({ ok: true, sent: false, reason: "Buyer email not found" });
    }

    const buyerName = order.shipping_address?.full_name || "Pilot";
    let msg: { subject: string; html: string; text: string };

    if (event === "approved") {
      msg = orderApprovedEmail({
        buyerName,
        orderNumber: order.order_number,
        totalAmount: order.total_amount,
        isSelfPickup: Boolean(body.isSelfPickup),
      });
    } else if (event === "rejected") {
      msg = orderRejectedEmail({
        buyerName,
        orderNumber: order.order_number,
        reason: body.reason ?? order.rejection_reason,
      });
    } else if (event === "shipped") {
      msg = orderShippedEmail({
        buyerName,
        orderNumber: order.order_number,
        courier: body.courier || "Kurir",
        trackingNumber: body.trackingNumber || "-",
        trackingUrl: body.trackingUrl,
      });
    } else {
      msg = orderCompletedEmail({
        buyerName,
        orderNumber: order.order_number,
        isSelfPickup: Boolean(body.isSelfPickup),
      });
    }

    const res = await queueNotification({
      recipientId: order.buyer_id,
      channel: "email",
      eventType: `order_${event}`,
      target: buyerEmail,
      title: msg.subject,
      body: msg.text,
      html: msg.html,
    });

    return NextResponse.json({ ok: true, sent: res.status === "sent", status: res.status });
  } catch (err) {
    console.error("Order email notification error:", err);
    return NextResponse.json({ ok: false, sent: false }, { status: 200 });
  }
}
