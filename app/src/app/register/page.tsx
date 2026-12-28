"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Store, User, UserPlus } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";
import type { SellerType } from "@/types/database";

const PILOT_SPECIALTIES = ["Freestyle", "Racing", "Cinelifter", "Whoop / Micro"];
const STORE_CATEGORIES = [
  "FPV Parts & Gear",
  "Drone & RTF Kit",
  "Accessories & Merch",
  "Repair & Custom Build",
];

export default function RegisterPage() {
  const router = useRouter();
  const [sellerType, setSellerType] = useState<SellerType>("pilot");
  const [storeName, setStoreName] = useState("");
  const [callsign, setCallsign] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [cityName, setCityName] = useState("");
  const [specialty, setSpecialty] = useState(PILOT_SPECIALTIES[0]);
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [submittedMode, setSubmittedMode] = useState<"none" | "confirm" | "ready">("none");

  const handleSelectSellerType = (nextType: SellerType) => {
    setSellerType(nextType);
    setSpecialty(nextType === "store" ? STORE_CATEGORIES[0] : PILOT_SPECIALTIES[0]);
    setError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const cleanCallsign = callsign.trim().replace(/^@/, "");
    if (cleanCallsign.length < 3) {
      setError(
        sellerType === "store"
          ? "Handle toko minimal 3 karakter."
          : "Callsign minimal 3 karakter."
      );
      return;
    }

    if (sellerType === "store" && storeName.trim().length < 2) {
      setError("Nama toko wajib diisi.");
      return;
    }

    if (password.length < 6) {
      setError("Password minimal 6 karakter.");
      return;
    }

    if (!isSupabaseConfigured()) {
      setSubmittedMode("ready");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const cleanStoreName = sellerType === "store" ? storeName.trim() : null;
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            callsign: cleanCallsign,
            full_name: fullName.trim(),
            seller_type: sellerType,
            store_name: cleanStoreName,
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (data.session && data.user) {
        const baseProfileUpdate = {
          callsign: cleanCallsign.toLowerCase(),
          full_name: fullName.trim(),
          whatsapp: whatsapp.trim(),
          city_name: cityName.trim(),
          specialty,
        };

        const { error: profileErr } = await supabase
          .from("profiles")
          .update({
            ...baseProfileUpdate,
            seller_type: sellerType,
            store_name: cleanStoreName,
          })
          .eq("id", data.user.id);

        if (profileErr) {
          await supabase
            .from("profiles")
            .update(baseProfileUpdate)
            .eq("id", data.user.id);
        }

        router.push("/dashboard");
        router.refresh();
        return;
      }

      setSubmittedMode("confirm");
    } catch {
      setError("Terjadi kendala koneksi. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <section className="w-full max-w-2xl rounded-md bg-surface-container border border-outline p-6 sm:p-8 flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              100% Free Community Membership
            </span>
            <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
              JOIN THROTTLE WARRIORS
            </h1>
            <p className="text-sm text-on-surface-muted">
              Claim your unique pilot callsign to showcase rigs, buy &amp; sell spareparts, and rent streamer gear.
            </p>
          </div>

          {submittedMode !== "none" ? (
            <div className="p-6 rounded-md bg-surface border border-success/40 flex flex-col items-center text-center gap-3">
              <CheckCircle2 className="w-10 h-10 text-green-500" />
              <h2 className="font-headline text-headline-md uppercase">
                Welcome to the Squadron
              </h2>
              <p className="text-sm text-on-surface-muted">
                {submittedMode === "confirm"
                  ? `Kami sudah mengirim link konfirmasi ke ${email}. Buka email tersebut untuk mengaktifkan akun @${callsign.replace(/^@/, "")}, lalu masuk ke Member Hub.`
                  : "Akun member gratis kamu sudah aktif. Buka Member Hub untuk melihat Digital Member Card."}
              </p>
              <Link
                href={submittedMode === "confirm" ? "/login" : "/dashboard"}
                className="mt-2 px-5 py-2.5 rounded bg-primary text-on-primary text-xs font-semibold uppercase tracking-wider"
              >
                {submittedMode === "confirm" ? "Go to Login" : "Open Member Hub"}
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {/* Account Type Switch: Pilot vs Store */}
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold uppercase text-on-surface-muted">
                  Daftar Sebagai
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleSelectSellerType("pilot")}
                    className={cn(
                      "flex items-start gap-3 p-3.5 rounded-md border text-left transition-colors cursor-pointer",
                      sellerType === "pilot"
                        ? "border-primary bg-primary/10 text-on-surface"
                        : "border-outline bg-surface text-on-surface-muted hover:border-outline-strong"
                    )}
                  >
                    <div
                      className={cn(
                        "w-9 h-9 rounded flex items-center justify-center shrink-0",
                        sellerType === "pilot"
                          ? "bg-primary text-on-primary"
                          : "bg-surface-container text-on-surface-muted"
                      )}
                    >
                      <User className="w-4 h-4" />
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-sm font-semibold uppercase tracking-wide text-on-surface">
                        Pilot
                      </span>
                      <span className="text-xs text-on-surface-muted leading-4">
                        Showcase rig FPV, ikut komunitas &amp; event, serta jual beli gear.
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectSellerType("store")}
                    className={cn(
                      "flex items-start gap-3 p-3.5 rounded-md border text-left transition-colors cursor-pointer",
                      sellerType === "store"
                        ? "border-primary bg-primary/10 text-on-surface"
                        : "border-outline bg-surface text-on-surface-muted hover:border-outline-strong"
                    )}
                  >
                    <div
                      className={cn(
                        "w-9 h-9 rounded flex items-center justify-center shrink-0",
                        sellerType === "store"
                          ? "bg-primary text-on-primary"
                          : "bg-surface-container text-on-surface-muted"
                      )}
                    >
                      <Store className="w-4 h-4" />
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-sm font-semibold uppercase tracking-wide text-on-surface">
                        Toko / Store
                      </span>
                      <span className="text-xs text-on-surface-muted leading-4">
                        Titip jual produk FPV &amp; miliki etalase toko di TW Marketplace.
                      </span>
                    </div>
                  </button>
                </div>
              </div>

              {sellerType === "store" && (
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Nama Toko
                  <input
                    required
                    type="text"
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    placeholder="Garuda FPV Shop"
                    className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0"
                  />
                </label>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  {sellerType === "store" ? "Handle / Username Toko" : "Unique Pilot Callsign"}
                  <input
                    required
                    type="text"
                    value={callsign}
                    onChange={(e) => setCallsign(e.target.value)}
                    placeholder={sellerType === "store" ? "garudafpv" : "VORTEXFPV"}
                    className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  {sellerType === "store" ? "Nama Pemilik / PIC" : "Full Name"}
                  <input
                    required
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Rama Pratama"
                    className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Email
                  <input
                    required
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="pilot@domain.com"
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Origin City (for Seller Shipping)
                  <input
                    required
                    type="text"
                    value={cityName}
                    onChange={(e) => setCityName(e.target.value)}
                    placeholder="Bandung"
                    className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  {sellerType === "store" ? "Kategori Toko" : "Flying Specialty"}
                  <select
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0"
                  >
                    {(sellerType === "store" ? STORE_CATEGORIES : PILOT_SPECIALTIES).map(
                      (opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      )
                    )}
                  </select>
                </label>
              </div>
              <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                Password
                <input
                  required
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password (min. 6 chars)"
                  className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0"
                />
              </label>

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded bg-surface border border-primary/60 text-sm text-primary"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="mt-2 w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary text-sm font-semibold uppercase tracking-wider cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating Account...
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    Create Free Account
                  </>
                )}
              </button>
            </form>
          )}

          <p className="text-center text-xs text-on-surface-muted">
            Already a member?{" "}
            <Link href="/login" className="text-on-surface font-semibold underline hover:text-primary">
              Login here
            </Link>
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
