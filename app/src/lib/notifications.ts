import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

export type NotificationChannel = "whatsapp" | "email" | "in_app";

export interface SendNotificationPayload {
  recipientId?: string | null;
  channel: NotificationChannel;
  eventType: string;
  target?: string | null;
  title: string;
  body: string;
  html?: string;
}

/**
 * Parse `ADMIN_NOTIFICATION_EMAIL` yang bisa berisi 1 atau beberapa email
 * dipisahkan koma (`,`) atau titik koma (`;`).
 */
export function getAdminNotificationEmails(): string[] {
  const raw = process.env.ADMIN_NOTIFICATION_EMAIL || "";
  return Array.from(
    new Set(
      raw
        .split(/[,;\s]+/)
        .map((e) => e.trim())
        .filter((e) => e.includes("@"))
    )
  );
}

/**
 * Gabungkan email admin dari env config (`ADMIN_NOTIFICATION_EMAIL`, tersembunyi)
 * dengan email admin tambahan yang dikelola dari Dashboard (`platform_settings.admin_notification_emails`).
 */
export async function getAllAdminNotificationEmails(): Promise<string[]> {
  const envEmails = getAdminNotificationEmails();
  let dbEmails: string[] = [];

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && serviceKey) {
    try {
      const admin = createSupabaseAdmin(url, serviceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { data } = await admin
        .from("platform_settings")
        .select("admin_notification_emails")
        .eq("id", "global")
        .maybeSingle();
      const rawList = (data as { admin_notification_emails?: unknown } | null)
        ?.admin_notification_emails;
      if (Array.isArray(rawList)) {
        dbEmails = rawList
          .filter((e): e is string => typeof e === "string")
          .map((e) => e.trim())
          .filter((e) => e.includes("@"));
      }
    } catch {
      // Ignore if migration hasn't been executed yet
    }
  }

  const seen = new Set<string>();
  const combined: string[] = [];
  for (const email of [...envEmails, ...dbEmails]) {
    const key = email.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    combined.push(email);
  }
  return combined;
}

/**
 * Helper notifikasi terpusat untuk Throttle Warriors:
 * - Selalu mencatat log ke tabel `notification_logs` (jika service key tersedia).
 * - Jika `FONNTE_TOKEN` diset, otomatis mengirim pesan WhatsApp via Fonnte.
 * - Jika `RESEND_API_KEY` diset, otomatis mengirim Email via Resend.
 */
export async function queueNotification(payload: SendNotificationPayload) {
  let status: "queued" | "sent" | "failed" = "queued";

  try {
    if (
      payload.channel === "whatsapp" &&
      payload.target &&
      process.env.FONNTE_TOKEN
    ) {
      const res = await fetch("https://api.fonnte.com/send", {
        method: "POST",
        headers: {
          Authorization: process.env.FONNTE_TOKEN,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          target: payload.target,
          message: `*${payload.title}*\n\n${payload.body}`,
        }),
      });
      status = res.ok ? "sent" : "failed";
    } else if (
      payload.channel === "email" &&
      payload.target &&
      process.env.RESEND_API_KEY
    ) {
      const recipients = payload.target
        .split(/[,;]+/)
        .map((e) => e.trim())
        .filter((e) => e.includes("@"));
      if (recipients.length === 0) {
        status = "failed";
      } else {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: process.env.RESEND_FROM_EMAIL || "Throttle Warriors <noreply@throttlewarriors.com>",
            to: recipients,
            subject: payload.title,
            text: payload.body,
            ...(payload.html ? { html: payload.html } : {}),
          }),
        });
        status = res.ok ? "sent" : "failed";
      }
    }
  } catch {
    status = "failed";
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && serviceKey) {
    try {
      const admin = createSupabaseAdmin(url, serviceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      await admin.from("notification_logs").insert({
        recipient_id: payload.recipientId ?? null,
        channel: payload.channel,
        event_type: payload.eventType,
        target: payload.target ?? null,
        title: payload.title,
        body: payload.body,
        status,
      });
    } catch {
      // Ignore if migration hasn't been executed yet
    }
  }

  return { status };
}
