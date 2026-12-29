"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Clock, GraduationCap, Loader2, MapPin, Wrench } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn, formatRupiah } from "@/lib/utils";
import type { PilotRig, ServiceCategory, ServiceProgram } from "@/types/database";

const FALLBACK_PROGRAMS: ServiceProgram[] = [
  {
    id: "fallback-train-1",
    slug: "1-on-1-acro-coaching",
    category: "training",
    title: "1-on-1 Acro & Race Coaching",
    subtitle: "Latihan terbang FPV bareng pilot berpengalaman",
    description:
      "Sesi coaching privat mulai dari simulator, throttle control, acro basic hingga race line & cornering.",
    price: 250000,
    duration_label: "2 Jam",
    location: "TW Basecamp Jakarta Selatan",
    image_url: "/images/image_1.png",
    is_published: true,
    sort_order: 1,
    created_at: "",
    updated_at: "",
  },
  {
    id: "fallback-repair-1",
    slug: "esc-fc-soldering-repair",
    category: "repair",
    title: "ESC / FC Soldering & Repair",
    subtitle: "Perbaikan crash, motor, dan konektor",
    description:
      "Servis komponen FPV, penggantian arm/motor/VTX, soldering ulang XT60 & FC/ESC dengan pengecekan smoke stopper.",
    price: 150000,
    duration_label: "1–2 Hari",
    location: "TW Basecamp Jakarta Selatan",
    image_url: "/images/repair/image_1.png",
    is_published: true,
    sort_order: 2,
    created_at: "",
    updated_at: "",
  },
];

function RepairAndTrainingBookingInner() {
  const searchParams = useSearchParams();
  const initialCategory: ServiceCategory =
    searchParams.get("category") === "training" ? "training" : "repair";
  const initialServiceSlug = searchParams.get("service") || "";

  const { user, profile } = useAuth();
  const [programs, setPrograms] = useState<ServiceProgram[]>(FALLBACK_PROGRAMS);
  const [usingLive, setUsingLive] = useState(false);
  const [category, setCategory] = useState<ServiceCategory>(initialCategory);
  const [selectedId, setSelectedId] = useState<string>("");
  const [dropOffDate, setDropOffDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().slice(0, 10);
  });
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
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    supabase
      .from("service_programs")
      .select("*")
      .eq("is_published", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true })
      .then(({ data, error }) => {
        if (!error && data && data.length > 0) {
          const list = data as ServiceProgram[];
          setPrograms(list);
          setUsingLive(true);
          const bySlug = initialServiceSlug
            ? list.find((p) => p.slug === initialServiceSlug)
            : null;
          if (bySlug) {
            setCategory(bySlug.category);
            setSelectedId(bySlug.id);
          }
        }
      });
  }, [initialServiceSlug]);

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

  const categoryPrograms = useMemo(
    () => programs.filter((p) => p.category === category),
    [programs, category]
  );

  const selectedProgram = useMemo(() => {
    const found = categoryPrograms.find((p) => p.id === selectedId);
    return found || categoryPrograms[0] || programs[0] || null;
  }, [categoryPrograms, selectedId, programs]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!user || !isSupabaseConfigured()) {
      setErrorMsg("Silakan login terlebih dahulu agar pendaftaran tersimpan ke akunmu.");
      return;
    }

    const serviceLabel = selectedProgram?.title || (category === "training" ? "Training FPV" : "Repair FPV");
    const estimatedFee = selectedProgram?.price ?? 150000;

    setSubmitting(true);
    try {
      const supabase = createClient();
      const baseInsert = {
        pilot_id: user.id,
        rig_id: category === "repair" ? rigId || null : null,
        service_type: serviceLabel,
        issue_notes:
          [
            whatsapp.trim() ? `WA: ${whatsapp.trim()}` : "",
            notes.trim(),
          ]
            .filter(Boolean)
            .join(" • ") || null,
        scheduled_at: new Date(`${dropOffDate}T13:00:00+07:00`).toISOString(),
        estimated_fee: estimatedFee,
      };

      const fullInsert =
        usingLive && selectedProgram && !selectedProgram.id.startsWith("fallback-")
          ? {
              ...baseInsert,
              service_program_id: selectedProgram.id,
              service_category: category,
            }
          : baseInsert;

      let res = await supabase
        .from("repair_bookings")
        .insert(fullInsert)
        .select("booking_code")
        .single();

      // Graceful fallback if optional service columns aren't migrated yet
      if (res.error && fullInsert !== baseInsert) {
        res = await supabase
          .from("repair_bookings")
          .insert(baseInsert)
          .select("booking_code")
          .single();
      }

      if (res.error) {
        setErrorMsg(res.error.message);
        return;
      }

      const code = (res.data as { booking_code: string }).booking_code;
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
      setErrorMsg("Gagal mengirim pendaftaran. Silakan coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex-1 max-w-5xl w-full mx-auto px-3 sm:px-4 lg:px-6 py-6 sm:py-10 flex flex-col gap-6 sm:gap-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Selected Program Preview */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="relative aspect-square rounded-md overflow-hidden border border-outline bg-surface-deep">
            <Image
              src={
                selectedProgram?.image_url ||
                (category === "training" ? "/images/image_1.png" : "/images/repair/image_1.png")
              }
              alt={selectedProgram?.title || "TW Basecamp service"}
              fill
              priority
              sizes="400px"
              unoptimized={Boolean(selectedProgram?.image_url?.startsWith("http"))}
              className="object-cover"
            />
          </div>
          <div className="rounded-md bg-surface-container border border-outline p-4 flex flex-col gap-2 text-sm">
            <p className="inline-flex items-center gap-2 font-semibold text-on-surface">
              {category === "training" ? (
                <GraduationCap className="w-4 h-4 text-primary" />
              ) : (
                <Wrench className="w-4 h-4 text-primary" />
              )}
              {selectedProgram?.title || "TW Basecamp Service"}
            </p>
            <p className="text-on-surface-muted text-[13px] leading-5">
              {selectedProgram?.description ||
                "Sesi resmi di TW Basecamp Jakarta Selatan bersama pilot dan teknisi berpengalaman."}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-outline text-xs text-on-surface-muted">
              <span className="font-semibold text-on-surface tabular-nums">
                {selectedProgram && selectedProgram.price > 0
                  ? formatRupiah(selectedProgram.price)
                  : "Gratis"}
              </span>
              {selectedProgram?.duration_label && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {selectedProgram.duration_label}
                </span>
              )}
              {selectedProgram?.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {selectedProgram.location}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Registration Form */}
        <div className="lg:col-span-7 rounded-md bg-surface-container border border-outline p-4 sm:p-8 flex flex-col gap-5 sm:gap-6">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              Registration &amp; Booking
            </span>
            <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface mt-1">
              {category === "training" ? "TRAINING & LESSON REGISTER" : "FPV REPAIR BOOKING"}
            </h1>
          </div>

          {/* Category Switch */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setCategory("training");
                setSelectedId("");
              }}
              className={cn(
                "inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded border text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors",
                category === "training"
                  ? "bg-primary border-primary text-on-primary"
                  : "bg-surface border-outline text-on-surface-muted hover:text-on-surface"
              )}
            >
              <GraduationCap className="w-4 h-4" />
              Training / Lesson
            </button>
            <button
              type="button"
              onClick={() => {
                setCategory("repair");
                setSelectedId("");
              }}
              className={cn(
                "inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded border text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors",
                category === "repair"
                  ? "bg-primary border-primary text-on-primary"
                  : "bg-surface border-outline text-on-surface-muted hover:text-on-surface"
              )}
            >
              <Wrench className="w-4 h-4" />
              Repair &amp; Tuning
            </button>
          </div>

          {!user && isSupabaseConfigured() && !bookingCode && (
            <div className="p-3 rounded bg-surface border border-primary/50 text-xs text-on-surface flex items-center justify-between gap-2">
              <span>Login dulu agar pendaftaran tersimpan ke akun milikmu.</span>
              <Link
                href={`/login?next=${encodeURIComponent(
                  `/repair-booking?category=${category}`
                )}`}
                className="text-primary font-semibold uppercase shrink-0 hover:underline"
              >
                Login
              </Link>
            </div>
          )}

          {bookingCode ? (
            <div className="p-6 rounded-md bg-surface border border-success/40 flex flex-col items-center text-center gap-3">
              <CheckCircle2 className="w-10 h-10 text-green-500" />
              <h2 className="font-headline text-headline-md uppercase">
                {category === "training" ? "Pendaftaran Diterima" : "Booking Received"}
              </h2>
              <span className="px-4 py-1.5 rounded bg-surface-container border border-outline-strong font-mono text-sm text-on-surface tabular-nums">
                {bookingCode}
              </span>
              <p className="text-sm text-on-surface-muted">
                Tim TW Basecamp akan mengonfirmasi jadwal{" "}
                <strong>{selectedProgram?.title}</strong> melalui WhatsApp.
              </p>
              <Link
                href="/dashboard"
                className="mt-2 px-5 py-2.5 rounded bg-primary text-on-primary text-xs font-semibold uppercase tracking-wider"
              >
                Open Member Hub
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Pilih Program
                  <select
                    value={selectedProgram?.id || ""}
                    onChange={(e) => setSelectedId(e.target.value)}
                    className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0"
                  >
                    {categoryPrograms.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} {p.price > 0 ? `(${formatRupiah(p.price)})` : "(Gratis)"}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  {category === "training" ? "Tanggal Sesi" : "Tanggal Drop-Off"}
                  <input
                    required
                    type="date"
                    value={dropOffDate}
                    onChange={(e) => setDropOffDate(e.target.value)}
                    className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0 tabular-nums"
                  />
                </label>
              </div>

              {category === "repair" && rigs.length > 0 && (
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Select Registered Rig (Optional)
                  <select
                    value={rigId}
                    onChange={(e) => setRigId(e.target.value)}
                    className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0"
                  >
                    <option value="">-- Other / Custom Rig --</option>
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
                  Pilot Callsign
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
                  WhatsApp
                  <input
                    required
                    type="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0 tabular-nums"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                {category === "training" ? "Level Pengalaman / Catatan" : "Issue / Build Notes"}
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    category === "training"
                      ? "Sudah pernah pakai simulator? Punya radio/drone sendiri?"
                      : "Deskripsikan frame, VTX system, atau gejala kerusakan..."
                  }
                  className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0"
                />
              </label>

              {errorMsg && (
                <p role="alert" className="text-xs text-primary">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 inline-flex items-center justify-center gap-2 w-full px-6 py-3 rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary text-sm font-semibold uppercase tracking-wider cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {category === "training" ? "Daftar Training / Lesson" : "Request Booking Slot"}
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}

export default function RepairBookingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <Suspense
        fallback={
          <div className="flex-1 flex items-center justify-center py-20 text-sm text-on-surface-muted gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
            Memuat form registrasi...
          </div>
        }
      >
        <RepairAndTrainingBookingInner />
      </Suspense>
      <Footer />
    </div>
  );
}
