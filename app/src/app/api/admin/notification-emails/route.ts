import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const runtime = "nodejs";

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createSupabaseAdmin(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function requireAdmin() {
  if (!isSupabaseConfigured()) {
    return { error: NextResponse.json({ error: "Supabase belum dikonfigurasi." }, { status: 503 }) };
  }
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if ((profile as { role?: string } | null)?.role !== "admin") {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  const admin = getAdminClient();
  if (!admin) {
    return { error: NextResponse.json({ error: "Service key belum dikonfigurasi." }, { status: 500 }) };
  }
  return { user, admin };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeEmails(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of input) {
    if (typeof item !== "string") continue;
    const cleaned = item.trim().toLowerCase();
    if (!EMAIL_RE.test(cleaned) || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
  }
  return out;
}

/**
 * Returns ONLY dashboard-managed additional admin emails stored in DB.
 * Server env `ADMIN_NOTIFICATION_EMAIL` is intentionally never returned here.
 */
export async function GET() {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const { data, error } = await auth.admin
    .from("platform_settings")
    .select("admin_notification_emails")
    .eq("id", "global")
    .maybeSingle();

  if (error) {
    if (error.message?.includes("column")) {
      return NextResponse.json({
        emails: [],
        migrationMissing: true,
      });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const emails = sanitizeEmails(
    (data as { admin_notification_emails?: unknown } | null)?.admin_notification_emails
  );
  return NextResponse.json({ emails });
}

export async function PUT(req: Request) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const body = (await req.json().catch(() => null)) as {
    emails?: unknown;
  } | null;

  if (!Array.isArray(body?.emails)) {
    return NextResponse.json({ error: "Format emails harus berupa array." }, { status: 400 });
  }

  const rawList = body.emails.filter((e): e is string => typeof e === "string");
  for (const raw of rawList) {
    const cleaned = raw.trim();
    if (cleaned && !EMAIL_RE.test(cleaned)) {
      return NextResponse.json(
        { error: `Format email tidak valid: ${cleaned}` },
        { status: 400 }
      );
    }
  }

  const emails = sanitizeEmails(rawList);

  const { error } = await auth.admin
    .from("platform_settings")
    .update({
      admin_notification_emails: emails,
      updated_by: auth.user.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", "global");

  if (error) {
    if (error.message?.includes("column")) {
      return NextResponse.json(
        {
          error:
            "Kolom admin_notification_emails belum ada di Supabase. Jalankan migrasi 20261228_admin_notification_emails.sql terlebih dahulu.",
        },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, emails });
}
