"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { CheckCircle2, Loader2, Wrench } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { PilotRig } from "@/types/database";

const SERVICES = [
  "ESC / FC Soldering & Repair",
  "Custom Full Rig Build",
  "Blackbox PID & Filter Tune",
  "1-on-1 Acro & Race Coaching",
];

export default function RepairBookingPage() {
  const { user, profile } = useAuth();
  const [serviceType, setServiceType] = useState(SERVICES[0]);
  const [dropOffDate, setDropOffDate] = useState("2026-01-25");
  const [callsign, setCallsign] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [rigId, setRigId] = useState<string>("");
  const [rigs, setRigs] = useState<PilotRig[]>([]);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bookingCode, setBookingCode] = useState<string | null>(null);

  useEffect(() => {
    if (profile?.callsign) setCallsign(`@${profile.callsign}`);
    if (profile?.whatsapp) setWhatsapp(profile.whatsapp);
  }, [profile]);

  useEffect(() => {
    if (!user || !isSupabaseConfigured()) return;
    const supabase = createClient();
    supabase
      .from("pilot_rigs")
      .select("*")
      .eq("pilot_id", user.id)
      .then(({ data }) => {
        if (data && data.length > 0) {
          const list = data as PilotRig[];
          setRigs(list);
          setRigId(list[0].id);
        }
      });
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!user || !isSupabaseConfigured()) {
      setBookingCode(`REP-${Math.random().toString(36).slice(2, 8).toUpperCase()}`);
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("repair_bookings")
        .insert({
          pilot_id: user.id,
          rig_id: rigId || null,
          service_type: serviceType,
          issue_notes: notes.trim() || null,
          scheduled_at: new Date(`${dropOffDate}T13:00:00+07:00`).toISOString(),
          estimated_fee: 150000,
        })
        .select("booking_code")
        .single();

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      const code = (data as { booking_code: string }).booking_code;
      setBookingCode(code);
      fetch("/api/notifications/event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: "repair_booking",
          bookingCode: code,
          status: "booked",
        }),
      }).catch(() => {});
    } catch {
      setErrorMsg("Gagal mengirim booking repair. Silakan coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <main className="flex-1 max-w-5xl w-full mx-auto px-3 sm:px-4 lg:px-6 py-6 sm:py-10 flex flex-col gap-6 sm:gap-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="relative aspect-square rounded-md overflow-hidden border border-outline bg-surface-deep">
              <Image src="/images/repair/image_1.png" alt="TW Basecamp repair bench" fill priority sizes="400px" className="object-cover" />
            </div>
            <div className="rounded-md bg-surface-container border border-outline p-4 flex flex-col gap-1 text-sm">
              <p className="inline-flex items-center gap-2 font-semibold text-on-surface">
                <Wrench className="w-4 h-4 text-primary" />
                TW Basecamp Workshop
              </p>
              <p className="text-on-surface-muted text-[13px]">
                Jakarta Selatan • Est. 1–2 days turnaround for FC/ESC soldering, ELRS binding, and Blackbox PID tuning.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-md bg-surface-container border border-outline p-4 sm:p-8 flex flex-col gap-5 sm:gap-6">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                Service &amp; Coaching
              </span>
              <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface mt-1">
                FPV REPAIR &amp; TRAINING BOOKING
              </h1>
            </div>

            {!user && isSupabaseConfigured() && !bookingCode && (
              <div className="p-3 rounded bg-surface border border-primary/50 text-xs text-on-surface flex items-center justify-between gap-2">
                <span>Login dulu agar jadwal repair tersimpan ke akun &amp; rig milikmu.</span>
                <Link href="/login?next=/repair-booking" className="text-primary font-semibold uppercase shrink-0 hover:underline">
                  Login
                </Link>
              </div>
            )}

            {bookingCode ? (
              <div className="p-6 rounded-md bg-surface border border-success/40 flex flex-col items-center text-center gap-3">
                <CheckCircle2 className="w-10 h-10 text-green-500" />
                <h2 className="font-headline text-headline-md uppercase">Booking Received</h2>
                <span className="px-4 py-1.5 rounded bg-surface-container border border-outline-strong font-mono text-sm text-on-surface tabular-nums">
                  {bookingCode}
                </span>
                <p className="text-sm text-on-surface-muted">
                  Teknisi Basecamp akan mengonfirmasi jadwal drop-off kamu melalui WhatsApp.
                </p>
                <Link href="/dashboard" className="mt-2 px-5 py-2.5 rounded bg-primary text-on-primary text-xs font-semibold uppercase tracking-wider">
                  Open Member Hub
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                    Service Type
                    <select
                      value={serviceType}
                      onChange={(e) => setServiceType(e.target.value)}
                      className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0"
                    >
                      {SERVICES.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                    Preferred Drop-off Date
                    <input
                      type="date"
                      required
                      value={dropOffDate}
                      onChange={(e) => setDropOffDate(e.target.value)}
                      className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0"
                    />
                  </label>
                </div>

                {rigs.length > 0 && (
                  <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                    Select Registered Rig
                    <select
                      value={rigId}
                      onChange={(e) => setRigId(e.target.value)}
                      className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0"
                    >
                      {rigs.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({r.category})
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                    Pilot Callsign / Name
                    <input
                      required
                      type="text"
                      value={callsign}
                      onChange={(e) => setCallsign(e.target.value)}
                      placeholder="@VORTEXFPV"
                      className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0"
                    />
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
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Issue / Notes
                  <textarea
                    rows={4}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Describe frame size, VTX system, crash symptoms..."
                    className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0"
                  />
                </label>

                {errorMsg && (
                  <div role="alert" className="p-3 rounded bg-surface border border-primary/60 text-xs text-primary">
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary text-sm font-semibold uppercase tracking-wider cursor-pointer"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  Confirm Repair Booking
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
