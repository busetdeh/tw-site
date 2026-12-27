import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  deleteObjectsFromR2,
  getR2ObjectKeyFromPublicUrl,
  isR2Configured,
} from "@/lib/r2";
import { getAllAdminNotificationEmails, queueNotification } from "@/lib/notifications";
import { orderCreatedAdminEmail } from "@/lib/email-templates";

export const runtime = "nodejs";

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi di server.");
  }
  return createSupabaseAdmin(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi." },
      { status: 503 }
    );
  }

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { error: "Silakan login terlebih dahulu." },
      { status: 401 }
    );
  }

  const body = (await req.json().catch(() => null)) as {
    orderId?: string;
    paymentProofUrl?: string;
  } | null;

  const orderId = body?.orderId?.trim() || "";
  const paymentProofUrl = body?.paymentProofUrl?.trim() || "";

  if (!orderId || !/^https?:\/\//i.test(paymentProofUrl)) {
    return NextResponse.json(
      { error: "Order ID dan URL bukti transaksi yang valid wajib diisi." },
      { status: 400 }
    );
  }

  try {
    const admin = getAdminClient();
    const { data: orderRaw, error: fetchErr } = await admin
      .from("orders")
      .select(
        "id, order_number, buyer_id, payment_status, payment_method, payment_ref, total_amount, shipping_address"
      )
      .eq("id", orderId)
      .maybeSingle();

    if (fetchErr) {
      return NextResponse.json({ error: fetchErr.message }, { status: 500 });
    }
    if (!orderRaw) {
      return NextResponse.json(
        { error: "Order tidak ditemukan." },
        { status: 404 }
      );
    }

    const order = orderRaw as {
      id: string;
      order_number: string;
      buyer_id: string;
      payment_status: string;
      payment_method: string | null;
      payment_ref: string | null;
      total_amount: number;
      shipping_address?: { full_name?: string; whatsapp?: string };
    };

    if (order.buyer_id !== user.id) {
      return NextResponse.json(
        { error: "Anda tidak memiliki akses untuk mengubah order ini." },
        { status: 403 }
      );
    }

    if (order.payment_status !== "failed" && order.payment_status !== "pending") {
      return NextResponse.json(
        { error: "Bukti transaksi tidak dapat diubah pada status order saat ini." },
        { status: 400 }
      );
    }

    const oldProofUrl = order.payment_ref || "";

    let { error: updateErr } = await admin
      .from("orders")
      .update({
        payment_status: "pending",
        payment_ref: paymentProofUrl,
        rejection_reason: null,
      })
      .eq("id", order.id);

    if (updateErr?.message?.includes("column")) {
      const retry = await admin
        .from("orders")
        .update({
          payment_status: "pending",
          payment_ref: paymentProofUrl,
        })
        .eq("id", order.id);
      updateErr = retry.error;
    }

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    await admin
      .from("sub_orders")
      .update({ fulfillment_status: "waiting_payment" })
      .eq("order_id", order.id)
      .eq("fulfillment_status", "cancelled");

    // Clean up replaced buyer proof in R2 if owned by this user
    if (
      isR2Configured() &&
      oldProofUrl &&
      oldProofUrl !== paymentProofUrl &&
      oldProofUrl.startsWith("http")
    ) {
      const oldKey = getR2ObjectKeyFromPublicUrl(oldProofUrl);
      if (oldKey && oldKey.startsWith(`payment-proofs/${user.id}/`)) {
        deleteObjectsFromR2([oldKey]).catch(() => {});
      }
    }

    // Notify admin(s) of revised proof (non-blocking)
    const adminEmails = await getAllAdminNotificationEmails();
    if (adminEmails.length > 0) {
      const msg = orderCreatedAdminEmail({
        buyerName: order.shipping_address?.full_name || "Buyer",
        buyerWhatsapp: order.shipping_address?.whatsapp || "—",
        orderNumber: order.order_number,
        totalAmount: order.total_amount,
        paymentMethod: order.payment_method || "qris",
        hasProof: true,
      });
      await queueNotification({
        channel: "email",
        eventType: "order_proof_reuploaded",
        target: adminEmails.join(", "),
        title: `[Revisi Bukti] Order #${order.order_number}`,
        body: msg.text,
        html: msg.html,
      }).catch(() => {});
    }

    return NextResponse.json({
      ok: true,
      paymentStatus: "pending",
      paymentRef: paymentProofUrl,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memperbarui bukti transaksi." },
      { status: 500 }
    );
  }
}
