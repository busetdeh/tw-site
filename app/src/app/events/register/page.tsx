"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, CheckCircle2, Loader2, Upload } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { uploadUserImage } from "@/lib/supabase/storage";
import { formatRupiah } from "@/lib/utils";
import type { EventItem, EventRegistrationForm } from "@/types/database";

const DEMO_EVENTS = [
  { id: "demo-1", title: "Jakarta Night Bando Jam (24 Jan)", fee: 0 },
  { id: "demo-2", title: "West Java Spec Cup Qualifier (08 Feb)", fee: 150000 },
  { id: "demo-3", title: "Surabaya Micro Whoop Open (22 Feb)", fee: 50000 },
];

const METHOD_LABEL: Record<string, string> = {
  transfer: "Transfer Bank",
  qris: "QRIS",
  va: "Virtual Account",
};

export default function EventRegisterPage() {
  const { user, profile } = useAuth();
  const [events, setEvents] = useState<{ id: string; title: string; fee: number; isLive?: boolean }[]>(DEMO_EVENTS);
  const [selectedEventId, setSelectedEventId] = useState(DEMO_EVENTS[0].id);
  const [assignedForm, setAssignedForm] = useState<EventRegistrationForm | null>(null);
  const [answers, setAnswers] = useState<Record<string, string | boolean>>({});
  const [paymentMethod, setPaymentMethod] = useState("transfer");
  const [proofFile, setProofFile] = useState<File | null>(null);

  // Default fields (used when event has no custom form assigned yet)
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
      .select("id, title, event_date, registration_fee")
      .eq("is_published", true)
      .order("event_date", { ascending: true })
      .then(({ data }) => {
        if (!data || data.length === 0) return;
        const mapped = (data as Pick<EventItem, "id" | "title" | "event_date" | "registration_fee">[]).map((e) => ({
          id: e.id,
          title: `${e.title} (${new Date(e.event_date).toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "short",
          })})`,
          fee: e.registration_fee || 0,
          isLive: true,
        }));
        setEvents(mapped);
        setSelectedEventId(mapped[0].id);
      });
  }, []);

  // Load the exclusive 1-to-1 registration form assigned to the selected event
  useEffect(() => {
    const chosen = events.find((e) => e.id === selectedEventId);
    setAssignedForm(null);
    setAnswers({});
    setProofFile(null);

    if (!chosen?.isLive || !isSupabaseConfigured()) return;
    const supabase = createClient();
    supabase
      .from("event_registration_forms")
      .select("*")
      .eq("event_id", chosen.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        const form = data as EventRegistrationForm;
        setAssignedForm(form);
        if (form.payment_methods?.length) {
          setPaymentMethod(form.payment_methods[0]);
        }
      });
  }, [selectedEventId, events]);

  const chosenEvent = events.find((ev) => ev.id === selectedEventId);
  const feeAmount =
    assignedForm && assignedForm.payment_enabled
      ? assignedForm.registration_fee
      : chosenEvent?.fee ?? 0;
  const requiresPayment = feeAmount > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!chosenEvent?.isLive || !user || !isSupabaseConfigured()) {
      setSubmittedQr(`TW-EVT-${Math.random().toString(36).slice(2, 10).toUpperCase()}`);
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      let proofUrl: string | null = null;
      if (proofFile && requiresPayment) {
        const uploaded = await uploadUserImage("gallery", user.id, proofFile, {
          maxWidth: 1024,
          quality: 0.85,
        });
        proofUrl = uploaded.publicUrl;
      }

      const customAnswers = assignedForm
        ? answers
        : { callsign, vtx_system: vtxSystem, whatsapp };

      const { data, error } = await supabase
        .from("event_registrations")
        .insert({
          event_id: chosenEvent.id,
          pilot_id: user.id,
          form_id: assignedForm?.id || null,
          vtx_system: assignedForm ? String(answers["f-vtx"] || vtxSystem) : vtxSystem,
          custom_answers: customAnswers,
          amount_paid: feeAmount,
          payment_method: requiresPayment ? paymentMethod : null,
          payment_status: requiresPayment ? "pending" : "free",
          payment_proof_url: proofUrl,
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

      const ticketCode = (data as { qr_code_ref: string }).qr_code_ref;
      setSubmittedQr(ticketCode);
      fetch("/api/notifications/event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: "event_registered",
          eventId: chosenEvent.id,
          ticketCode,
        }),
      }).catch(() => {});
    } catch {
      setErrorMsg("Gagal mendaftar event. Silakan coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <main className="flex-1 max-w-3xl w-full mx-auto px-3 sm:px-4 lg:px-6 py-6 sm:py-10 flex flex-col gap-5 sm:gap-6">
        <Link
          href="/events"
          className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Events
        </Link>

        <div className="rounded-md bg-surface-container border border-outline p-4 sm:p-8 flex flex-col gap-5 sm:gap-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                {requiresPayment
                  ? `Paid Event • ${formatRupiah(feeAmount)}`
                  : "Event RSVP • Free Pilot Slot"}
              </span>
              <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface mt-1">
                PILOT EVENT REGISTRATION
              </h1>
            </div>
            {assignedForm && (
              <span className="px-2.5 py-1 rounded-sm bg-surface border border-outline-strong text-[11px] font-semibold uppercase text-on-surface-muted">
                {assignedForm.name}
              </span>
            )}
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
            <div className="p-4 sm:p-6 rounded-md bg-surface border border-success/40 flex flex-col items-center text-center gap-3">
              <CheckCircle2 className="w-10 h-10 text-green-500" />
              <h2 className="font-headline text-headline-md uppercase">RSVP Confirmed</h2>
              <p className="text-sm text-on-surface-muted">
                {requiresPayment
                  ? "Pendaftaran diterima! Pembayaran kamu akan diverifikasi admin. Simpan kode QR check-in berikut."
                  : "Slot pilot kamu sudah diamankan. Tunjukkan kode QR check-in ini saat tiba di lokasi event."}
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
              <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                Pilih Event
                <select
                  value={selectedEventId}
                  onChange={(e) => setSelectedEventId(e.target.value)}
                  className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0"
                >
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title} {ev.fee > 0 ? `— ${formatRupiah(ev.fee)}` : "— Gratis"}
                    </option>
                  ))}
                </select>
              </label>

              {assignedForm && assignedForm.fields.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {assignedForm.fields.map((field) => {
                    const val = answers[field.id];
                    if (field.type === "textarea") {
                      return (
                        <label
                          key={field.id}
                          className="sm:col-span-2 flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted"
                        >
                          {field.label}
                          {field.required ? " *" : ""}
                          <textarea
                            required={field.required}
                            rows={3}
                            value={typeof val === "string" ? val : ""}
                            onChange={(e) =>
                              setAnswers((prev) => ({ ...prev, [field.id]: e.target.value }))
                            }
                            placeholder={field.placeholder || ""}
                            className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 normal-case"
                          />
                        </label>
                      );
                    }
                    if (field.type === "select") {
                      return (
                        <label
                          key={field.id}
                          className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted"
                        >
                          {field.label}
                          {field.required ? " *" : ""}
                          <select
                            required={field.required}
                            value={typeof val === "string" ? val : ""}
                            onChange={(e) =>
                              setAnswers((prev) => ({ ...prev, [field.id]: e.target.value }))
                            }
                            className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 normal-case"
                          >
                            <option value="">Pilih...</option>
                            {(field.options ?? []).map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </label>
                      );
                    }
                    if (field.type === "checkbox") {
                      return (
                        <label
                          key={field.id}
                          className="sm:col-span-2 inline-flex items-center gap-2 text-sm text-on-surface cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            required={field.required}
                            checked={Boolean(val)}
                            onChange={(e) =>
                              setAnswers((prev) => ({ ...prev, [field.id]: e.target.checked }))
                            }
                            className="rounded bg-surface border-outline text-primary focus:ring-0"
                          />
                          <span>
                            {field.label}
                            {field.required ? " *" : ""}
                          </span>
                        </label>
                      );
                    }
                    return (
                      <label
                        key={field.id}
                        className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted"
                      >
                        {field.label}
                        {field.required ? " *" : ""}
                        <input
                          type={field.type}
                          required={field.required}
                          value={typeof val === "string" ? val : ""}
                          onChange={(e) =>
                            setAnswers((prev) => ({ ...prev, [field.id]: e.target.value }))
                          }
                          placeholder={field.placeholder || ""}
                          className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 normal-case"
                        />
                      </label>
                    );
                  })}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                      Pilot Callsign
                      <input
                        required
                        type="text"
                        value={callsign}
                        onChange={(e) => setCallsign(e.target.value)}
                        placeholder="@YOUR_CALLSIGN"
                        className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                      VTX System
                      <select
                        value={vtxSystem}
                        onChange={(e) => setVtxSystem(e.target.value)}
                        className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5"
                      >
                        <option>DJI O3 / O4</option>
                        <option>HDZero</option>
                        <option>Walksnail Avatar</option>
                        <option>Analog 5.8GHz</option>
                      </select>
                    </label>
                  </div>
                  <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                    WhatsApp Number
                    <input
                      required
                      type="tel"
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="0812xxxxxxxx"
                      className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5"
                    />
                  </label>
                </>
              )}

              {/* Payment Block for Paid Events */}
              {requiresPayment && (
                <div className="rounded-md bg-surface border border-primary/50 p-4 flex flex-col gap-3 mt-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase text-primary">
                      Pembayaran Registrasi
                    </span>
                    <span className="font-headline text-headline-sm tabular-nums text-on-surface">
                      {formatRupiah(feeAmount)}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {(assignedForm?.payment_methods?.length
                      ? assignedForm.payment_methods
                      : ["transfer", "qris"]
                    ).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPaymentMethod(m)}
                        className={`px-3 py-1.5 rounded text-xs font-semibold uppercase cursor-pointer border ${
                          paymentMethod === m
                            ? "border-primary bg-primary text-on-primary"
                            : "border-outline bg-surface-container text-on-surface-muted"
                        }`}
                      >
                        {METHOD_LABEL[m] || m}
                      </button>
                    ))}
                  </div>

                  {assignedForm?.payment_instructions && (
                    <p className="text-xs text-on-surface-muted">
                      {assignedForm.payment_instructions}
                    </p>
                  )}

                  {paymentMethod === "qris" && assignedForm?.payment_qr_url && (
                    <div className="relative w-44 h-44 rounded overflow-hidden border border-outline bg-white">
                      <Image
                        src={assignedForm.payment_qr_url}
                        alt="QRIS Pembayaran Event"
                        fill
                        unoptimized
                        className="object-contain p-1"
                      />
                    </div>
                  )}

                  <label className="inline-flex items-center gap-2 px-3 py-2 rounded border border-outline-strong bg-surface-container text-xs text-on-surface cursor-pointer w-fit">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{proofFile ? proofFile.name : "Upload Bukti Pembayaran (Opsional)"}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
                      className="sr-only"
                    />
                  </label>
                </div>
              )}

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
                {requiresPayment
                  ? `Daftar & Bayar (${formatRupiah(feeAmount)})`
                  : "Complete Pilot Registration"}
              </button>
            </form>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
