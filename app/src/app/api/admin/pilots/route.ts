import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/lib/supabase/server";

const BAN_DURATION = "876000h";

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

  if (!user) {
    return { ok: false as const, status: 401, error: "Unauthorized" };
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    return { ok: false as const, status: 500, error: error.message };
  }

  if (profile?.role !== "admin") {
    return { ok: false as const, status: 403, error: "Forbidden: Admin only" };
  }

  return { ok: true as const, userId: user.id, supabase };
}

function cleanCallsign(value: unknown): string {
  return String(value ?? "")
    .trim()
    .replace(/^@/, "")
    .toLowerCase();
}

function isValidCallsign(value: string): boolean {
  return /^[a-z0-9_]{3,24}$/.test(value);
}

function dbErrorMessage(
  error: { code?: string | null; message?: string | null } | null,
  fallback: string
): string {
  if (!error) return fallback;
  if (error.code === "23505") return "Callsign sudah digunakan pilot/store lain.";
  if (error.code === "42703") {
    return "Kolom belum lengkap. Jalankan migration 20261227_pilot_management.sql dan 20261228_seller_store_type.sql di Supabase terlebih dahulu.";
  }
  return error.message || fallback;
}

export async function POST(request: Request) {
  try {
    const auth = await verifyCallerIsAdmin();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ error: "Format request tidak valid." }, { status: 400 });
    }

    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const callsign = cleanCallsign(body.callsign);
    const fullName = String(body.fullName || "").trim();
    const city = String(body.city || "").trim();
    const specialty = String(body.specialty || "Freestyle").trim();
    const whatsapp = String(body.whatsapp || "").trim();
    const bio = String(body.bio || "").trim();
    const avatarUrl = String(body.avatarUrl || "").trim();
    const role = body.role === "admin" ? "admin" : "member";
    const sellerType = body.sellerType === "store" ? "store" : "pilot";
    const storeName =
      sellerType === "store" ? String(body.storeName || "").trim() || null : null;
    const isSellerVerified = Boolean(body.isSellerVerified);

    if (!email.includes("@") || password.length < 6) {
      return NextResponse.json(
        { error: "Email valid dan password minimal 6 karakter wajib diisi." },
        { status: 400 }
      );
    }
    if (!isValidCallsign(callsign)) {
      return NextResponse.json(
        { error: "Callsign harus 3-24 karakter dan hanya boleh berisi huruf, angka, atau underscore." },
        { status: 400 }
      );
    }
    if (avatarUrl && !/^https?:\/\//i.test(avatarUrl) && !avatarUrl.startsWith("/")) {
      return NextResponse.json(
        { error: "Avatar URL harus diawali http(s):// atau /." },
        { status: 400 }
      );
    }

    const { data: existing, error: existingError } = await auth.supabase
      .from("profiles")
      .select("id")
      .ilike("callsign", callsign)
      .maybeSingle();

    if (existingError) {
      return NextResponse.json({ error: dbErrorMessage(existingError, "Gagal memeriksa callsign.") }, { status: 400 });
    }
    if (existing) {
      return NextResponse.json({ error: "Callsign sudah digunakan pilot lain." }, { status: 409 });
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
        { error: createErr?.message || "Gagal membuat akun pilot." },
        { status: 400 }
      );
    }

    const { error: profileErr } = await auth.supabase.from("profiles").upsert(
      {
        id: created.user.id,
        callsign,
        full_name: fullName || storeName || callsign,
        city_name: city || null,
        specialty: specialty || null,
        whatsapp: whatsapp || null,
        bio: bio || null,
        avatar_url: avatarUrl || null,
        role,
        seller_type: sellerType,
        store_name: storeName,
        is_seller_verified: isSellerVerified,
      },
      { onConflict: "id" }
    );

    if (profileErr) {
      await admin.auth.admin.deleteUser(created.user.id);
      return NextResponse.json(
        { error: dbErrorMessage(profileErr, "Gagal menyimpan profil pilot.") },
        { status: 400 }
      );
    }

    return NextResponse.json({ id: created.user.id, callsign }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await verifyCallerIsAdmin();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ error: "Format request tidak valid." }, { status: 400 });
    }

    const id = String(body.id || "").trim();
    const action = String(body.action || "update");
    if (!id) {
      return NextResponse.json({ error: "Parameter id wajib diisi." }, { status: 400 });
    }

    const { data: target, error: targetError } = await auth.supabase
      .from("profiles")
      .select("id, callsign, is_banned, deleted_at")
      .eq("id", id)
      .maybeSingle();

    if (targetError) {
      return NextResponse.json({ error: dbErrorMessage(targetError, "Gagal memuat pilot.") }, { status: 400 });
    }
    if (!target) {
      return NextResponse.json({ error: "Pilot tidak ditemukan." }, { status: 404 });
    }

    const admin = getAdminClient();

    if (action === "update") {
      const updates: Record<string, unknown> = {};

      if ("callsign" in body) {
        const callsign = cleanCallsign(body.callsign);
        if (!isValidCallsign(callsign)) {
          return NextResponse.json(
            { error: "Callsign harus 3-24 karakter dan hanya boleh berisi huruf, angka, atau underscore." },
            { status: 400 }
          );
        }
        const { data: duplicate, error: duplicateError } = await auth.supabase
          .from("profiles")
          .select("id")
          .ilike("callsign", callsign)
          .neq("id", id)
          .maybeSingle();
        if (duplicateError) {
          return NextResponse.json({ error: dbErrorMessage(duplicateError, "Gagal memeriksa callsign.") }, { status: 400 });
        }
        if (duplicate) {
          return NextResponse.json({ error: "Callsign sudah digunakan pilot lain." }, { status: 409 });
        }
        updates.callsign = callsign;
      }

      if ("fullName" in body) {
        updates.full_name = String(body.fullName || "").trim() || String(updates.callsign || target.callsign);
      }
      if ("city" in body) updates.city_name = String(body.city || "").trim() || null;
      if ("specialty" in body) updates.specialty = String(body.specialty || "").trim() || null;
      if ("whatsapp" in body) updates.whatsapp = String(body.whatsapp || "").trim() || null;
      if ("bio" in body) updates.bio = String(body.bio || "").trim() || null;

      if ("avatarUrl" in body) {
        const avatarUrl = String(body.avatarUrl || "").trim();
        if (avatarUrl && !/^https?:\/\//i.test(avatarUrl) && !avatarUrl.startsWith("/")) {
          return NextResponse.json(
            { error: "Avatar URL harus diawali http(s):// atau /." },
            { status: 400 }
          );
        }
        updates.avatar_url = avatarUrl || null;
      }

      if ("role" in body) {
        const role = body.role === "admin" ? "admin" : "member";
        if (id === auth.userId && role !== "admin") {
          return NextResponse.json(
            { error: "Tidak bisa menurunkan role akun admin milik sendiri." },
            { status: 400 }
          );
        }
        updates.role = role;
      }

      if ("isSellerVerified" in body) {
        updates.is_seller_verified = Boolean(body.isSellerVerified);
      }

      if ("sellerType" in body) {
        const nextType = body.sellerType === "store" ? "store" : "pilot";
        updates.seller_type = nextType;
        if (nextType === "pilot" && !("storeName" in body)) {
          updates.store_name = null;
        }
      }

      if ("storeName" in body) {
        updates.store_name = String(body.storeName || "").trim() || null;
      }

      if (Object.keys(updates).length === 0) {
        return NextResponse.json({ error: "Tidak ada perubahan yang dikirim." }, { status: 400 });
      }

      const { error } = await auth.supabase.from("profiles").update(updates).eq("id", id);
      if (error) {
        return NextResponse.json({ error: dbErrorMessage(error, "Gagal memperbarui pilot.") }, { status: 400 });
      }

      return NextResponse.json({ ok: true, id });
    }

    if (action === "ban") {
      if (id === auth.userId) {
        return NextResponse.json({ error: "Tidak bisa membanned akun admin milik sendiri." }, { status: 400 });
      }
      if (target.deleted_at) {
        return NextResponse.json({ error: "Pilot sudah dihapus. Pulihkan dulu sebelum membanned." }, { status: 400 });
      }
      if (target.is_banned) {
        return NextResponse.json({ error: "Pilot sudah dibanned." }, { status: 400 });
      }

      const reason = String(body.reason || "").trim().slice(0, 500) || null;
      const { error: authErr } = await admin.auth.admin.updateUserById(id, {
        ban_duration: BAN_DURATION,
      });
      if (authErr) {
        return NextResponse.json({ error: authErr.message || "Gagal membanned akun login pilot." }, { status: 400 });
      }

      const { error } = await auth.supabase
        .from("profiles")
        .update({
          is_banned: true,
          banned_at: new Date().toISOString(),
          banned_by: auth.userId,
          ban_reason: reason,
        })
        .eq("id", id);

      if (error) {
        await admin.auth.admin.updateUserById(id, { ban_duration: "none" });
        return NextResponse.json({ error: dbErrorMessage(error, "Gagal membanned pilot.") }, { status: 400 });
      }

      return NextResponse.json({ ok: true, id, status: "banned" });
    }

    if (action === "unban") {
      const { error } = await auth.supabase
        .from("profiles")
        .update({ is_banned: false, banned_at: null, banned_by: null, ban_reason: null })
        .eq("id", id);

      if (error) {
        return NextResponse.json({ error: dbErrorMessage(error, "Gagal mencabut ban pilot.") }, { status: 400 });
      }

      const { error: authErr } = await admin.auth.admin.updateUserById(id, {
        ban_duration: "none",
      });
      if (authErr) {
        return NextResponse.json(
          { error: `Status ban dicabut, tetapi login belum bisa diaktifkan: ${authErr.message}` },
          { status: 500 }
        );
      }

      return NextResponse.json({ ok: true, id, status: "active" });
    }

    if (action === "restore") {
      if (!target.deleted_at) {
        return NextResponse.json({ error: "Pilot tidak sedang dihapus." }, { status: 400 });
      }

      const { error } = await auth.supabase
        .from("profiles")
        .update({
          deleted_at: null,
          deleted_by: null,
          is_banned: false,
          banned_at: null,
          banned_by: null,
          ban_reason: null,
        })
        .eq("id", id);

      if (error) {
        return NextResponse.json({ error: dbErrorMessage(error, "Gagal memulihkan pilot.") }, { status: 400 });
      }

      const { error: authErr } = await admin.auth.admin.updateUserById(id, {
        ban_duration: "none",
      });
      if (authErr) {
        return NextResponse.json(
          { error: `Pilot dipulihkan, tetapi login belum bisa diaktifkan: ${authErr.message}` },
          { status: 500 }
        );
      }

      return NextResponse.json({ ok: true, id, status: "active" });
    }

    return NextResponse.json({ error: "Aksi tidak dikenal." }, { status: 400 });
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

    const { data: target, error: targetError } = await auth.supabase
      .from("profiles")
      .select("id, deleted_at")
      .eq("id", id)
      .maybeSingle();

    if (targetError) {
      return NextResponse.json({ error: dbErrorMessage(targetError, "Gagal memuat pilot.") }, { status: 400 });
    }
    if (!target) {
      return NextResponse.json({ error: "Pilot tidak ditemukan." }, { status: 404 });
    }

    const admin = getAdminClient();
    const { error: authErr } = await admin.auth.admin.updateUserById(id, {
      ban_duration: BAN_DURATION,
    });
    if (authErr) {
      return NextResponse.json({ error: authErr.message || "Gagal menonaktifkan akun login pilot." }, { status: 400 });
    }

    const { error } = await auth.supabase
      .from("profiles")
      .update({ deleted_at: new Date().toISOString(), deleted_by: auth.userId })
      .eq("id", id);

    if (error) {
      await admin.auth.admin.updateUserById(id, { ban_duration: "none" });
      return NextResponse.json({ error: dbErrorMessage(error, "Gagal menghapus pilot.") }, { status: 400 });
    }

    return NextResponse.json({ deleted: true, id, status: "deleted" });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
