import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { queueNotification, type NotificationChannel } from "@/lib/notifications";
import { renderTwEmail } from "@/lib/email-templates";

export const runtime = "nodejs";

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

  const body = (await req.json().catch(() => null)) as { id?: string } | null;
  const id = body?.id?.trim();
  if (!id) {
    return NextResponse.json({ error: "Log ID wajib diisi." }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi." },
      { status: 500 }
    );
  }

  const admin = createSupabaseAdmin(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: row, error } = await admin
    .from("notification_logs")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !row) {
    return NextResponse.json(
      { error: error?.message || "Log notifikasi tidak ditemukan." },
      { status: 404 }
    );
  }

  const log = row as {
    id: string;
    recipient_id: string | null;
    channel: NotificationChannel;
    event_type: string;
    target: string | null;
    title: string;
    body: string;
  };

  if (log.channel === "in_app" || !log.target) {
    return NextResponse.json(
      { error: "Log ini tidak memiliki target email/WhatsApp untuk dikirim ulang." },
      { status: 400 }
    );
  }

  const rendered =
    log.channel === "email"
      ? renderTwEmail({
          badge: log.event_type.replace(/_/g, " "),
          title: log.title,
          intro: log.body,
        })
      : null;

  const result = await queueNotification({
    recipientId: log.recipient_id,
    channel: log.channel,
    eventType: `${log.event_type}_resend`,
    target: log.target,
    title: log.title,
    body: log.body,
    html: rendered?.html,
  });

  return NextResponse.json({
    ok: true,
    status: result.status,
  });
}
