import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/lib/supabase/server";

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

async function verifyCallerIsAdmin() {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, status: 401, error: "Unauthorized" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin") {
    return { ok: false as const, status: 403, error: "Forbidden: Admin only" };
  }
  return { ok: true as const, userId: user.id };
}

export async function POST(request: Request) {
  try {
    const auth = await verifyCallerIsAdmin();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const callsign = String(body.callsign || "")
      .trim()
      .replace(/^@/, "")
      .toLowerCase();
    const fullName = String(body.fullName || "").trim();
    const city = String(body.city || "").trim();
    const specialty = String(body.specialty || "Freestyle").trim();
    const whatsapp = String(body.whatsapp || "").trim();
    const role = body.role === "admin" ? "admin" : "member";
    const isSellerVerified = Boolean(body.isSellerVerified);

    if (!email.includes("@") || password.length < 6 || callsign.length < 3) {
      return NextResponse.json(
        { error: "Email valid, password min. 6 karakter, dan callsign min. 3 karakter wajib diisi." },
        { status: 400 }
      );
    }

    const admin = getAdminClient();
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { callsign, full_name: fullName },
    });

    if (createErr || !created.user) {
      return NextResponse.json(
        { error: createErr?.message || "Gagal membuat akun member." },
        { status: 400 }
      );
    }

    const supabase = await createServerClient();
    const { error: profileErr } = await supabase
      .from("profiles")
      .upsert({
        id: created.user.id,
        callsign,
        full_name: fullName,
        city_name: city || null,
        specialty,
        whatsapp: whatsapp || null,
        role,
        is_seller_verified: isSellerVerified,
      }, { onConflict: "id" });

    if (profileErr) {
      await admin.auth.admin.deleteUser(created.user.id);
      return NextResponse.json({ error: profileErr.message }, { status: 400 });
    }

    return NextResponse.json({
      id: created.user.id,
      callsign,
      fullName: fullName || callsign,
      city: city || "-",
      specialty,
      whatsapp,
      role,
      isSellerVerified,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await verifyCallerIsAdmin();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Parameter id wajib diisi." }, { status: 400 });
    }
    if (id === auth.userId) {
      return NextResponse.json(
        { error: "Tidak bisa menghapus akun admin milik sendiri." },
        { status: 400 }
      );
    }

    const admin = getAdminClient();
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
