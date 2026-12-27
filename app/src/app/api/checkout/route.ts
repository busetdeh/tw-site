import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { getAllAdminNotificationEmails, queueNotification } from "@/lib/notifications";
import {
  orderCreatedAdminEmail,
  orderCreatedBuyerEmail,
} from "@/lib/email-templates";
import type { Product } from "@/types/database";

interface IncomingCartItem {
  id: string;
  slug?: string;
  title?: string;
  seller?: string;
  quantity: number;
  variant?: string;
  isRental?: boolean;
  rentalDays?: number;
  startDate?: string;
  endDate?: string;
}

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

function extractSlug(item: IncomingCartItem): string {
  if (item.slug && item.slug.trim()) return item.slug.trim();
  const id = String(item.id || "");
  // Strip trailing -YYYY-MM-DD-YYYY-MM-DD for older rental cart items
  const withoutDates = id.replace(/-\d{4}-\d{2}-\d{2}-\d{4}-\d{2}-\d{2}$/, "");
  return withoutDates;
}

function extractRentalDates(item: IncomingCartItem): {
  startDate: string;
  endDate: string;
} {
  if (item.startDate && item.endDate) {
    return { startDate: item.startDate, endDate: item.endDate };
  }
  const sellerStr = String(item.seller || "");
  const match = sellerStr.match(/(\d{4}-\d{2}-\d{2})\s*→\s*(\d{4}-\d{2}-\d{2})/);
  if (match) {
    return { startDate: match[1], endDate: match[2] };
  }
  const idMatch = String(item.id || "").match(/(\d{4}-\d{2}-\d{2})-(\d{4}-\d{2}-\d{2})$/);
  if (idMatch) {
    return { startDate: idMatch[1], endDate: idMatch[2] };
  }
  const today = new Date();
  const tomorrow = new Date(today.getTime() + 86_400_000);
  return {
    startDate: today.toISOString().slice(0, 10),
    endDate: tomorrow.toISOString().slice(0, 10),
  };
}

function calcDays(startDate: string, endDate: string): number {
  const s = new Date(startDate).getTime();
  const e = new Date(endDate).getTime();
  if (Number.isNaN(s) || Number.isNaN(e) || e <= s) return 1;
  return Math.max(1, Math.ceil((e - s) / 86_400_000));
}

function makeOrderNumber(): string {
  const year = new Date().getFullYear();
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `TW-${year}-${rand}`;
}

export async function POST(request: Request) {
  try {
    const supabase = await createServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Silakan login terlebih dahulu untuk menyelesaikan checkout." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const items: IncomingCartItem[] = Array.isArray(body.items) ? body.items : [];
    const paymentMethod = ["qris", "va", "ewallet"].includes(body.paymentMethod)
      ? String(body.paymentMethod)
      : "qris";
    const rawProofUrl =
      typeof body.paymentProofUrl === "string"
        ? body.paymentProofUrl.trim()
        : "";
    const paymentProofUrl =
      rawProofUrl && /^https?:\/\//i.test(rawProofUrl) ? rawProofUrl : null;

    const shippingAddress = {
      full_name: String(body.fullName || "").trim(),
      whatsapp: String(body.whatsapp || "").trim(),
      email: String(body.email || user.email || "").trim(),
      address: String(body.address || "").trim(),
      city: String(body.city || "").trim(),
      postal_code: String(body.postalCode || "").trim(),
      rajaongkir_destination_id: body.destinationId
        ? String(body.destinationId).trim()
        : null,
    };

    const sellerCouriers: Record<string, { label?: string; cost?: number }> =
      body.sellerCouriers && typeof body.sellerCouriers === "object"
        ? body.sellerCouriers
        : {};
    const rentalHandovers: Record<string, number> =
      body.rentalHandovers && typeof body.rentalHandovers === "object"
        ? body.rentalHandovers
        : {};

    if (items.length === 0) {
      return NextResponse.json(
        { error: "Keranjang belanja kosong." },
        { status: 400 }
      );
    }

    if (!shippingAddress.full_name || !shippingAddress.whatsapp) {
      return NextResponse.json(
        { error: "Nama lengkap dan nomor WhatsApp wajib diisi." },
        { status: 400 }
      );
    }

    const admin = getAdminClient();

    // Load all approved active products matching cart slugs (server-side price authority)
    const candidateSlugs = Array.from(
      new Set(items.map(extractSlug).filter(Boolean))
    );
    const { data: dbProducts, error: prodErr } = await admin
      .from("products")
      .select("*")
      .in("slug", candidateSlugs);

    if (prodErr) {
      return NextResponse.json({ error: prodErr.message }, { status: 500 });
    }

    const productBySlug = new Map<string, Product>();
    for (const p of (dbProducts ?? []) as Product[]) {
      productBySlug.set(p.slug, p);
    }

    // Validate all items exist in Supabase
    const missing: string[] = [];
    for (const item of items) {
      const slug = extractSlug(item);
      if (!productBySlug.has(slug)) {
        missing.push(item.title || slug);
      }
    }

    if (missing.length > 0) {
      return NextResponse.json(
        {
          error: `Produk berikut belum tersedia di database live: ${missing.join(", ")}. Pastikan produk berasal dari katalog Supabase.`,
        },
        { status: 400 }
      );
    }

    // Separate regular products grouped by seller_id vs rental items
    const sellerGroups = new Map<
      string,
      { sellerLabel: string; items: { product: Product; raw: IncomingCartItem; qty: number }[] }
    >();
    const rentalLines: {
      product: Product;
      raw: IncomingCartItem;
      qty: number;
      startDate: string;
      endDate: string;
      days: number;
      handoverFee: number;
    }[] = [];

    let subtotal = 0;
    let depositTotal = 0;
    let shippingTotal = 0;

    for (const raw of items) {
      const product = productBySlug.get(extractSlug(raw))!;
      const qty = Math.max(1, Math.min(99, Number(raw.quantity) || 1));

      if (raw.isRental || product.listing_type === "rental") {
        const { startDate, endDate } = extractRentalDates(raw);
        const todayStr = new Date().toISOString().slice(0, 10);
        if (startDate < todayStr) {
          return NextResponse.json(
            {
              error: `Tanggal mulai sewa untuk "${product.name}" (${startDate}) sudah lewat. Pilih tanggal hari ini atau setelahnya.`,
            },
            { status: 400 }
          );
        }
        const days = calcDays(startDate, endDate);
        const handoverFee = Number(rentalHandovers[raw.id] ?? 0) === 35000 ? 35000 : 0;
        const unitDeposit = product.deposit_amount > 0 ? product.deposit_amount : 200000;

        subtotal += product.base_price * days * qty;
        depositTotal += unitDeposit * qty;
        shippingTotal += handoverFee;

        rentalLines.push({
          product,
          raw,
          qty,
          startDate,
          endDate,
          days,
          handoverFee,
        });
      } else {
        const sellerId = product.seller_id;
        const group = sellerGroups.get(sellerId) ?? {
          sellerLabel: raw.seller || "Official TW",
          items: [],
        };
        group.items.push({ product, raw, qty });
        sellerGroups.set(sellerId, group);
        subtotal += product.base_price * qty;
      }
    }

    for (const group of sellerGroups.values()) {
      const chosen = sellerCouriers[group.sellerLabel];
      const wantsSelfPickup =
        typeof chosen?.label === "string" &&
        /self[- ]?pickup/i.test(chosen.label);
      const isOfficialMerchOnly =
        group.items.length > 0 &&
        group.items.every((entry) => entry.product.listing_type === "official_merch");
      const cost =
        wantsSelfPickup && isOfficialMerchOnly
          ? 0
          : Math.max(0, Number(chosen?.cost ?? 18000));
      shippingTotal += cost;
    }

    const totalAmount = subtotal + shippingTotal + depositTotal;
    const orderNumber = makeOrderNumber();

    // 1. Insert master order
    const { data: orderRow, error: orderErr } = await admin
      .from("orders")
      .insert({
        order_number: orderNumber,
        buyer_id: user.id,
        payment_status: "pending",
        subtotal,
        shipping_total: shippingTotal,
        deposit_total: depositTotal,
        total_amount: totalAmount,
        shipping_address: shippingAddress,
        payment_gateway: null,
        payment_method: paymentMethod,
        payment_ref: paymentProofUrl,
      })
      .select("id, order_number")
      .single();

    if (orderErr || !orderRow) {
      return NextResponse.json(
        { error: orderErr?.message || "Gagal membuat order." },
        { status: 500 }
      );
    }

    // 2. Insert sub_orders & order_items per regular seller
    for (const [sellerId, group] of sellerGroups.entries()) {
      const chosen = sellerCouriers[group.sellerLabel];
      const wantsSelfPickup =
        typeof chosen?.label === "string" &&
        /self[- ]?pickup/i.test(chosen.label);
      const isOfficialMerchOnly =
        group.items.length > 0 &&
        group.items.every((entry) => entry.product.listing_type === "official_merch");
      const useSelfPickup = wantsSelfPickup && isOfficialMerchOnly;
      const shipCost = useSelfPickup
        ? 0
        : Math.max(0, Number(chosen?.cost ?? 18000));
      const courierName = useSelfPickup
        ? "Self-Pickup (Office / Basecamp TW)"
        : chosen?.label || "JNE Reguler (2–3 days)";
      const groupSubtotal = group.items.reduce(
        (sum, entry) => sum + entry.product.base_price * entry.qty,
        0
      );

      const { data: subRow, error: subErr } = await admin
        .from("sub_orders")
        .insert({
          order_id: orderRow.id,
          seller_id: sellerId,
          fulfillment_status: "waiting_payment",
          courier: courierName,
          shipping_cost: shipCost,
          subtotal: groupSubtotal,
        })
        .select("id")
        .single();

      if (subErr || !subRow) {
        return NextResponse.json(
          { error: subErr?.message || "Gagal membuat sub-order penjual." },
          { status: 500 }
        );
      }

      const itemRows = group.items.map((entry) => ({
        sub_order_id: subRow.id,
        product_id: entry.product.id,
        variant_id: null,
        quantity: entry.qty,
        unit_price: entry.product.base_price,
        custom_notes: entry.raw.variant || null,
      }));

      const { error: itemsErr } = await admin.from("order_items").insert(itemRows);
      if (itemsErr) {
        return NextResponse.json({ error: itemsErr.message }, { status: 500 });
      }
    }

    // 3. Insert sub_orders, order_items, and rental_bookings for rentals
    for (const r of rentalLines) {
      const unitDeposit = r.product.deposit_amount > 0 ? r.product.deposit_amount : 200000;
      const lineRentalSubtotal = r.product.base_price * r.days * r.qty;

      const { data: rentalSub, error: rSubErr } = await admin
        .from("sub_orders")
        .insert({
          order_id: orderRow.id,
          seller_id: r.product.seller_id,
          fulfillment_status: "waiting_payment",
          courier:
            r.handoverFee > 0
              ? "Instant Courier"
              : "Self-Pickup (Office / Basecamp TW)",
          shipping_cost: r.handoverFee,
          subtotal: lineRentalSubtotal,
        })
        .select("id")
        .single();

      if (rSubErr || !rentalSub) {
        return NextResponse.json(
          { error: rSubErr?.message || "Gagal membuat sub-order rental." },
          { status: 500 }
        );
      }

      await admin.from("order_items").insert({
        sub_order_id: rentalSub.id,
        product_id: r.product.id,
        variant_id: null,
        quantity: r.qty,
        unit_price: r.product.base_price * r.days,
        custom_notes: `${r.startDate} → ${r.endDate} (${r.days} hari) • Deposit ${unitDeposit}`,
      });

      const { error: bookErr } = await admin.from("rental_bookings").insert({
        product_id: r.product.id,
        renter_id: user.id,
        sub_order_id: rentalSub.id,
        start_date: r.startDate,
        end_date: r.endDate,
        daily_rate: r.product.base_price,
        deposit_amount: unitDeposit,
        rental_status: "reserved",
        notes: `Order ${orderNumber}`,
      });

      if (bookErr) {
        return NextResponse.json(
          {
            error: `Unit "${r.product.name}" tidak tersedia pada tanggal ${r.startDate} – ${r.endDate}: ${bookErr.message}`,
          },
          { status: 409 }
        );
      }
    }

    // Fire branded email notifications (non-blocking)
    const emailTasks: Promise<unknown>[] = [];
    if (shippingAddress.email && shippingAddress.email.includes("@")) {
      const buyerMsg = orderCreatedBuyerEmail({
        buyerName: shippingAddress.full_name,
        orderNumber: orderRow.order_number,
        totalAmount,
        paymentMethod,
        hasProof: Boolean(paymentProofUrl),
      });
      emailTasks.push(
        queueNotification({
          recipientId: user.id,
          channel: "email",
          eventType: "order_created",
          target: shippingAddress.email,
          title: buyerMsg.subject,
          body: buyerMsg.text,
          html: buyerMsg.html,
        })
      );
    }
    const adminEmails = await getAllAdminNotificationEmails();
    if (adminEmails.length > 0) {
      const adminMsg = orderCreatedAdminEmail({
        buyerName: shippingAddress.full_name,
        buyerWhatsapp: shippingAddress.whatsapp,
        orderNumber: orderRow.order_number,
        totalAmount,
        paymentMethod,
        hasProof: Boolean(paymentProofUrl),
      });
      emailTasks.push(
        queueNotification({
          channel: "email",
          eventType: "order_created_admin",
          target: adminEmails.join(", "),
          title: adminMsg.subject,
          body: adminMsg.text,
          html: adminMsg.html,
        })
      );
    }
    if (emailTasks.length > 0) {
      await Promise.allSettled(emailTasks);
    }

    return NextResponse.json({
      ok: true,
      orderId: orderRow.id,
      orderNumber: orderRow.order_number,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Terjadi kesalahan server." },
      { status: 500 }
    );
  }
}
