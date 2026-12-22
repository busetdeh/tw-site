"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { EventItem } from "@/types/database";

const DEMO_EVENTS = [
  { id: "demo-1", title: "Jakarta Night Bando Jam (24 Jan)" },
  { id: "demo-2", title: "West Java Spec Cup Qualifier (08 Feb)" },
  { id: "demo-3", title: "Surabaya Micro Whoop Open (22 Feb)" },
];

export default function EventRegisterPage() {
  const { user, profile } = useAuth();
  const [events, setEvents] = useState<{ id: string; title: string; isLive?: boolean }[]>(DEMO_EVENTS);
  const [selectedEventId, setSelectedEventId] = useState(DEMO_EVENTS[0].id);
  const [callsign, setCallsign] = useState("");
  const [vtxSystem, setVtxSystem] = useState("DJI O3 / O4");
  const [whatsapp, setWhatsapp] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedQr, setSubmittedQr] = useState<string | null>(null);

  useEffect(() => {
    if (profile?.callsign) setCallsign(`@${profile.callsign}`);
    if (profile?.whatsapp) setWhatsapp(profile.whatsapp);
  }, [profile]);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    supabase
      .from("events")
      .select("id, title, event_date")
      .eq("is_published", true)
      .order("event_date", { ascending: true })
      .then(({ data }) => {
        if (!data || data.length === 0) return;
        const mapped = (data as Pick<EventItem, "id" | "title" | "event_date">[]).map((e) => ({
          id: e.id,
          title: `${e.title} (${new Date(e.event_date).toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "short",
          })})`,
          isLive: true,
        }));
        setEvents(mapped);
        setSelectedEventId(mapped[0].id);
      });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const chosen = events.find((ev) => ev.id === selectedEventId);

    if (!chosen?.isLive || !user || !isSupabaseConfigured()) {
      setSubmittedQr(`TW-EVT-${Math.random().toString(36).slice(2, 10).toUpperCase()}`);
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("event_registrations")
        .insert({
          event_id: chosen.id,
          pilot_id: user.id,
          vtx_system: vtxSystem,
        })
        .select("qr_code_ref")
        .single();

      if (error) {
        if (error.code === "23505") {
          setErrorMsg("Kamu sudah terdaftar di event ini.");
        } else {
          setErrorMsg(error.message);
        }
        return;
      }

      setSubmittedQr((data as { qr_code_ref: string }).qr_code_ref);
    } catch {
      setErrorMsg("Gagal mendaftar event. Silakan coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 lg:px-6 py-10 flex flex-col gap-6">
        <Link
          href="/events"
          className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Events
        </Link>

        <div className="rounded-md bg-surface-container border border-outline p-6 sm:p-8 flex flex-col gap-6">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              Event RSVP • Free Pilot Slot
            </span>
            <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface mt-1">
              PILOT EVENT REGISTRATION
            </h1>
          </div>

          {!user && isSupabaseConfigured() && !submittedQr && (
            <div className="p-3 rounded bg-surface border border-primary/50 text-xs text-on-surface flex items-center justify-between gap-2">
              <span>Login dulu agar RSVP tersimpan ke akun &amp; menghasilkan QR check-in resmi.</span>
              <Link href="/login?next=/events/register" className="text-primary font-semibold uppercase shrink-0 hover:underline">
                Login
              </Link>
            </div>
          )}

          {submittedQr ? (
            <div className="p-6 rounded-md bg-surface border border-success/40 flex flex-col items-center text-center gap-3">
              <CheckCircle2 className="w-10 h-10 text-green-500" />
              <h2 className="font-headline text-headline-md uppercase">RSVP Confirmed</h2>
              <p className="text-sm text-on-surface-muted">
                Slot pilot kamu sudah diamankan. Tunjukkan kode QR check-in ini saat tiba di lokasi event.
              </p>
              <span className="px-4 py-1.5 rounded bg-surface-container border border-outline-strong font-mono text-sm text-on-surface tabular-nums">
                {submittedQr}
              </span>
              <Link href="/dashboard" className="mt-2 px-5 py-2.5 rounded bg-primary text-on-primary text-xs font-semibold uppercase tracking-wider">
                Open Member Hub
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Event
                  <select
                    value={selectedEventId}
                    onChange={(e) => setSelectedEventId(e.target.value)}
                    className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0"
                  >
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Pilot Callsign
                  <input
                    required
                    type="text"
                    value={callsign}
                    onChange={(e) => setCallsign(e.target.value)}
                    placeholder="@YOUR_CALLSIGN"
                    className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  VTX System
                  <select
                    value={vtxSystem}
                    onChange={(e) => setVtxSystem(e.target.value)}
                    className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0"
                  >
                    <option>DJI O3 / O4</option>
                    <option>HDZero</option>
                    <option>Walksnail Avatar</option>
                    <option>Analog 5.8GHz</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  WhatsApp Number
                  <input
                    required
                    type="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0"
                  />
                </label>
              </div>
              {errorMsg && (
                <div role="alert" className="p-3 rounded bg-surface border border-primary/60 text-xs text-primary">
                  {errorMsg}
                </div>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="mt-2 w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary text-sm font-semibold uppercase tracking-wider cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Complete Pilot Registration
              </button>
            </form>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
