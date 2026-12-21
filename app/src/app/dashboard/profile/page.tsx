"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Camera,
  LayoutDashboard,
  Loader2,
  ReceiptText,
  Store,
  UserCog,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { uploadUserImage } from "@/lib/supabase/storage";
import type { PayoutBankAccount, PilotRig } from "@/types/database";

interface DisplayRig {
  id: string;
  name: string;
  classLabel: string;
  specs: string;
  isPrimary?: boolean;
}

const DEMO_PAYOUTS: PayoutBankAccount[] = [
  {
    id: "pay-1",
    bank: "BCA (Bank Central Asia)",
    account_number: "5420 •••• 8821",
    account_holder: "Raka Pratama",
    is_primary: true,
  },
  {
    id: "pay-2",
    bank: "Bank Mandiri",
    account_number: "1240 •••• 4410",
    account_holder: "Raka Pratama",
  },
];

const DEMO_RIGS: DisplayRig[] = [
  {
    id: "rig-1",
    name: 'ImpulseRC Apex 5" Freestyle',
    classLabel: "PRIMARY",
    specs: "6S 1950KV • DJI O3 Air Unit • ELRS 2.4GHz • 685g AUW",
    isPrimary: true,
  },
  {
    id: "rig-2",
    name: 'Five33 Switchback Pro 5"',
    classLabel: "RACE SPEC",
    specs: "6S 1950KV • HDZero Race V2 • ELRS 2.4GHz • 520g AUW",
  },
  {
    id: "rig-3",
    name: "GEPRC CineLog35 V2",
    classLabel: "CINEWHOOP",
    specs: "4S 2150KV • DJI O3 Air Unit • Crossfire • 410g AUW",
  },
];

function maskAccountNumber(num: string): string {
  const clean = num.trim();
  return clean.length > 4
    ? `${clean.slice(0, 4)} •••• ${clean.slice(-4)}`
    : clean;
}

export default function MemberProfileSettingsPage() {
  const { user, profile, loading, refreshProfile } = useAuth();
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Profile form state
  const [callsign, setCallsign] = useState("@VortexFPV");
  const [fullName, setFullName] = useState("Raka Pratama");
  const [city, setCity] = useState("Jakarta Selatan");
  const [whatsapp, setWhatsapp] = useState("");
  const [social, setSocial] = useState("instagram.com/vortexfpv.id");
  const [bio, setBio] = useState(
    "5-inch Bando Freestyle & Spec Class Racer. Terbang di PIK 2 dan TW Basecamp Jaksel."
  );
  const [avatarUrl, setAvatarUrl] = useState("/images/profile/image_1.png");

  // Payout accounts state
  const [payouts, setPayouts] = useState<PayoutBankAccount[]>(DEMO_PAYOUTS);
  const [payBank, setPayBank] = useState("BCA");
  const [payNum, setPayNum] = useState("");
  const [payHolder, setPayHolder] = useState("");

  // Rigs state
  const [rigs, setRigs] = useState<DisplayRig[]>(DEMO_RIGS);
  const [rigName, setRigName] = useState("");
  const [rigClass, setRigClass] = useState("FREESTYLE");
  const [rigSpecs, setRigSpecs] = useState("");

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2500);
  };

  // Load live profile & rigs from Supabase when logged in
  useEffect(() => {
    if (!user || !profile || !isSupabaseConfigured()) return;
    setCallsign(`@${profile.callsign}`);
    setFullName(profile.full_name || "");
    setCity(profile.city_name || "Jakarta Selatan");
    setWhatsapp(profile.whatsapp || "");
    setSocial(profile.socials?.instagram || "");
    setBio(profile.bio || "");
    if (profile.avatar_url) setAvatarUrl(profile.avatar_url);
    setPayouts(
      Array.isArray(profile.payout_bank_info) ? profile.payout_bank_info : []
    );

    const supabase = createClient();
    supabase
      .from("pilot_rigs")
      .select("*")
      .eq("pilot_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (!data) return;
        setRigs(
          (data as PilotRig[]).map((r) => ({
            id: r.id,
            name: r.name,
            classLabel: r.category.toUpperCase(),
            specs:
              r.specs_summary ||
              [r.motors, r.vtx_system, r.fc_esc].filter(Boolean).join(" • ") ||
              "-",
            isPrimary: r.is_primary,
          }))
        );
      });
  }, [user, profile]);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user || !isSupabaseConfigured()) return;
    setUploadingAvatar(true);
    setErrorMsg(null);
    try {
      const { publicUrl } = await uploadUserImage("avatars", user.id, file, {
        maxWidth: 512,
        quality: 0.85,
      });
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({ avatar_url: publicUrl })
        .eq("id", user.id);
      if (error) throw error;
      setAvatarUrl(publicUrl);
      await refreshProfile();
      showToast("Foto Profil Diperbarui");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal mengunggah foto.");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isSupabaseConfigured()) {
      showToast("Profil Pilot Tersimpan (Demo)");
      return;
    }

    setSavingProfile(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const cleanCallsign = callsign.trim().replace(/^@/, "").toLowerCase();
      const { error } = await supabase
        .from("profiles")
        .update({
          callsign: cleanCallsign,
          full_name: fullName.trim(),
          city_name: city,
          whatsapp: whatsapp.trim() || null,
          bio: bio.trim() || null,
          socials: { ...(profile?.socials ?? {}), instagram: social.trim() },
        })
        .eq("id", user.id);

      if (error) throw error;
      await refreshProfile();
      showToast("Profil Pilot Tersimpan");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan profil.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = payNum.trim();
    const holder = payHolder.trim();
    if (!num || !holder) return;

    const newAcc: PayoutBankAccount = {
      id: `pay-${Date.now()}`,
      bank: payBank,
      account_number: maskAccountNumber(num),
      account_holder: holder,
      is_primary: payouts.length === 0,
    };
    const nextList = [...payouts, newAcc];

    if (!user || !isSupabaseConfigured()) {
      setPayouts(nextList);
      setPayNum("");
      setPayHolder("");
      showToast("Rekening Payout Ditambahkan (Demo)");
      return;
    }

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({ payout_bank_info: nextList })
        .eq("id", user.id);
      if (error) throw error;
      setPayouts(nextList);
      setPayNum("");
      setPayHolder("");
      await refreshProfile();
      showToast("Rekening Payout Tersimpan");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menambah rekening.");
    }
  };

  const handleAddRig = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = rigName.trim();
    const specs = rigSpecs.trim();
    if (!name || !specs) return;

    if (!user || !isSupabaseConfigured()) {
      setRigs((prev) => [
        ...prev,
        { id: `rig-${Date.now()}`, name, classLabel: rigClass, specs },
      ]);
      setRigName("");
      setRigSpecs("");
      showToast("Rig FPV Ditambahkan (Demo)");
      return;
    }

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("pilot_rigs")
        .insert({
          pilot_id: user.id,
          name,
          category: rigClass,
          specs_summary: specs,
          is_primary: rigs.length === 0,
        })
        .select("*")
        .single();
      if (error) throw error;

      const created = data as PilotRig;
      setRigs((prev) => [
        {
          id: created.id,
          name: created.name,
          classLabel: created.category.toUpperCase(),
          specs: created.specs_summary || specs,
          isPrimary: created.is_primary,
        },
        ...prev,
      ]);
      setRigName("");
      setRigSpecs("");
      showToast("Rig FPV Tersimpan");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menambah rig.");
    }
  };

  const handleRemoveRig = async (id: string) => {
    if (!user || !isSupabaseConfigured()) {
      setRigs((prev) => prev.filter((r) => r.id !== id));
      showToast("Rig Dihapus (Demo)");
      return;
    }

    try {
      const supabase = createClient();
      const { error } = await supabase.from("pilot_rigs").delete().eq("id", id);
      if (error) throw error;
      setRigs((prev) => prev.filter((r) => r.id !== id));
      showToast("Rig Dihapus");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus rig.");
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />

      <main className="flex-1 py-8 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Sidebar */}
          <aside
            aria-label="Member navigation"
            className="lg:col-span-3 bg-surface-container border border-outline rounded-lg p-4 flex flex-col gap-1"
          >
            <Link
              href="/dashboard"
              className="flex items-center gap-2 px-4 py-2 rounded hover:bg-surface-container-high text-on-surface-muted hover:text-on-surface transition-colors"
            >
              <LayoutDashboard className="w-4 h-4" />
              <span className="font-label text-label-md uppercase tracking-wider">
                Overview &amp; Orders
              </span>
            </Link>

            <Link
              href="/orders/status/TW-2026-0891"
              className="flex items-center gap-2 px-4 py-2 rounded hover:bg-surface-container-high text-on-surface-muted hover:text-on-surface transition-colors"
            >
              <ReceiptText className="w-4 h-4" />
              <span className="font-label text-label-md uppercase tracking-wider">
                Order Receipts
              </span>
            </Link>

            <Link
              href="/dashboard/profile"
              className="flex items-center gap-2 px-4 py-2 rounded bg-surface-container-high border border-outline text-on-surface"
            >
              <span className="w-1 h-5 bg-primary rounded-sm shrink-0" aria-hidden="true" />
              <UserCog className="w-4 h-4" />
              <span className="font-label text-label-md uppercase tracking-wider">
                Profil, Payout &amp; Rigs
              </span>
            </Link>

            <Link
              href="/dashboard/selling"
              className="flex items-center gap-2 px-4 py-2 rounded hover:bg-surface-container-high text-on-surface-muted hover:text-on-surface transition-colors"
            >
              <Store className="w-4 h-4" />
              <span className="font-label text-label-md uppercase tracking-wider">
                Seller Hub
              </span>
            </Link>
          </aside>

          {/* Right 9 Columns */}
          <div className="lg:col-span-9 flex flex-col gap-8">
            {!loading && !user && isSupabaseConfigured() && (
              <div className="rounded-md bg-surface-container border border-primary/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-sm text-on-surface">
                  Masuk dulu untuk menyimpan perubahan profil, rekening payout, dan daftar rig langsung ke Supabase.
                </p>
                <Link
                  href="/login?next=/dashboard/profile"
                  className="px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider shrink-0 w-fit"
                >
                  Login
                </Link>
              </div>
            )}

            {/* Page Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-outline pb-6">
              <div className="flex flex-col gap-1">
                <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
                  PROFIL, PAYOUT &amp; KELOLA RIGS
                </h1>
                <p className="font-body text-body-md text-on-surface-muted">
                  Kelola identitas pilot, rekening pencairan penjualan sparepart,
                  dan daftar rig FPV Anda.
                </p>
              </div>
              {toast && (
                <span className="px-4 py-1.5 rounded-sm bg-secondary text-on-secondary font-label text-label-sm uppercase tracking-wider w-fit">
                  {toast}
                </span>
              )}
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3 rounded bg-surface-container border border-primary/60 text-sm text-primary"
              >
                {errorMsg}
              </div>
            )}

            {/* 1. Edit Profil Pilot */}
            <section
              aria-label="Edit Profil Pilot"
              className="bg-surface-container border border-outline rounded-lg p-6 lg:p-8 flex flex-col gap-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-outline pb-4">
                <div className="flex items-center gap-4">
                  <div className="relative w-16 h-16 rounded-md overflow-hidden border border-outline-strong shrink-0 bg-surface-deep group">
                    <Image
                      src={avatarUrl}
                      alt={callsign}
                      fill
                      sizes="64px"
                      unoptimized={avatarUrl.startsWith("http")}
                      className="object-cover"
                    />
                    {user && (
                      <label
                        title="Upload avatar (auto WebP)"
                        className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-pointer transition-opacity"
                      >
                        {uploadingAvatar ? (
                          <Loader2 className="w-4 h-4 animate-spin text-white" />
                        ) : (
                          <Camera className="w-4 h-4 text-white" />
                        )}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleAvatarChange}
                          className="sr-only"
                        />
                      </label>
                    )}
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <h2 className="font-headline text-headline-md uppercase text-on-surface">
                      EDIT PROFIL PILOT
                    </h2>
                    <p className="font-body text-body-sm text-on-surface-muted">
                      Ditampilkan di Squadron Roster &amp; halaman profil publik.
                    </p>
                  </div>
                </div>
                <span className="px-2 py-1 rounded-sm bg-surface border border-outline-strong text-on-surface font-label text-label-sm uppercase w-fit tabular-nums">
                  {user ? `TW-${user.id.slice(0, 6).toUpperCase()}` : "TW-ID #0412"}
                </span>
              </div>

              <form
                onSubmit={handleSaveProfile}
                className="grid grid-cols-1 md:grid-cols-2 gap-4"
              >
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="prof-callsign"
                    className="font-label text-label-sm uppercase tracking-wider text-on-surface-muted"
                  >
                    Callsign / Handle
                  </label>
                  <input
                    id="prof-callsign"
                    type="text"
                    value={callsign}
                    onChange={(e) => setCallsign(e.target.value)}
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-md px-3 py-2"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="prof-name"
                    className="font-label text-label-sm uppercase tracking-wider text-on-surface-muted"
                  >
                    Nama Lengkap
                  </label>
                  <input
                    id="prof-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-md px-3 py-2"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="prof-city"
                    className="font-label text-label-sm uppercase tracking-wider text-on-surface-muted"
                  >
                    Chapter / Kota
                  </label>
                  <select
                    id="prof-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-md px-3 py-2"
                  >
                    <option value="Jakarta Selatan">Jakarta Selatan</option>
                    <option value="Jakarta Utara">Jakarta Utara</option>
                    <option value="Bandung">Bandung</option>
                    <option value="Surabaya">Surabaya</option>
                    <option value="Yogyakarta">Yogyakarta</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="prof-social"
                    className="font-label text-label-sm uppercase tracking-wider text-on-surface-muted"
                  >
                    Instagram / YouTube
                  </label>
                  <input
                    id="prof-social"
                    type="text"
                    value={social}
                    onChange={(e) => setSocial(e.target.value)}
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-md px-3 py-2"
                  />
                </div>

                <div className="md:col-span-2 flex flex-col gap-1">
                  <label
                    htmlFor="prof-wa"
                    className="font-label text-label-sm uppercase tracking-wider text-on-surface-muted"
                  >
                    Nomor WhatsApp Aktif (Wajib untuk Penjual)
                  </label>
                  <input
                    id="prof-wa"
                    type="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-md px-3 py-2 tabular-nums"
                  />
                </div>

                <div className="md:col-span-2 flex flex-col gap-1">
                  <label
                    htmlFor="prof-bio"
                    className="font-label text-label-sm uppercase tracking-wider text-on-surface-muted"
                  >
                    Bio &amp; Gaya Terbang
                  </label>
                  <textarea
                    id="prof-bio"
                    rows={2}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-md px-3 py-2"
                  />
                </div>

                <div className="md:col-span-2 flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="inline-flex items-center gap-2 px-6 py-2 min-h-[40px] rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary font-label text-label-md uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    {savingProfile && <Loader2 className="w-4 h-4 animate-spin" />}
                    Simpan Profil
                  </button>
                </div>
              </form>
            </section>

            {/* 2. Rekening Payout */}
            <section
              aria-label="Rekening Payout"
              className="bg-surface-container border border-outline rounded-lg p-6 lg:p-8 flex flex-col gap-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-outline pb-4">
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-headline text-headline-md uppercase text-on-surface">
                    REKENING PAYOUT
                  </h2>
                  <p className="font-body text-body-sm text-on-surface-muted">
                    Rekening tujuan pencairan dana hasil penjualan sparepart member.
                  </p>
                </div>
                <span className="px-2 py-1 rounded-sm bg-secondary text-on-secondary font-label text-label-sm uppercase w-fit">
                  {profile?.is_seller_verified ? "KYC VERIFIED" : "READY"}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {payouts.length === 0 ? (
                  <p className="md:col-span-2 text-body-sm text-on-surface-muted">
                    Belum ada rekening payout tersimpan. Tambahkan di bawah.
                  </p>
                ) : (
                  payouts.map((acc) => (
                    <div
                      key={acc.id}
                      className={`bg-surface-deep rounded-md p-4 flex flex-col justify-between gap-2 border ${
                        acc.is_primary ? "border-secondary" : "border-outline"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-label-md uppercase text-on-surface">
                          {acc.bank}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded-sm font-label text-label-sm uppercase ${
                            acc.is_primary
                              ? "bg-secondary text-on-secondary"
                              : "bg-tertiary text-on-tertiary border border-outline-strong"
                          }`}
                        >
                          {acc.is_primary ? "UTAMA" : "CADANGAN"}
                        </span>
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-title text-title-lg text-on-surface tabular-nums">
                          {acc.account_number}
                        </span>
                        <span className="font-body text-body-sm text-on-surface-muted">
                          a.n. {acc.account_holder}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleAddPayout}
                className="border-t border-outline pt-4 grid grid-cols-1 md:grid-cols-4 gap-2 items-end"
              >
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="pay-bank"
                    className="font-label text-label-sm uppercase text-on-surface-muted"
                  >
                    Bank / E-Wallet
                  </label>
                  <select
                    id="pay-bank"
                    value={payBank}
                    onChange={(e) => setPayBank(e.target.value)}
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-sm px-3 py-2"
                  >
                    <option value="BCA">BCA</option>
                    <option value="Mandiri">Mandiri</option>
                    <option value="BNI">BNI</option>
                    <option value="GoPay">GoPay</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="pay-num"
                    className="font-label text-label-sm uppercase text-on-surface-muted"
                  >
                    Nomor Rekening
                  </label>
                  <input
                    id="pay-num"
                    type="text"
                    required
                    value={payNum}
                    onChange={(e) => setPayNum(e.target.value)}
                    placeholder="cth: 8810293844"
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-sm px-3 py-2 tabular-nums"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="pay-holder"
                    className="font-label text-label-sm uppercase text-on-surface-muted"
                  >
                    Nama Pemilik
                  </label>
                  <input
                    id="pay-holder"
                    type="text"
                    required
                    value={payHolder}
                    onChange={(e) => setPayHolder(e.target.value)}
                    placeholder="Sesuai KTP"
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-sm px-3 py-2"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 min-h-[40px] rounded border border-secondary bg-transparent hover:bg-secondary hover:text-on-secondary text-on-surface font-label text-label-md uppercase tracking-wider transition-colors cursor-pointer"
                >
                  + Tambah Rekening
                </button>
              </form>
            </section>

            {/* 3. Kelola Rigs */}
            <section
              aria-label="Kelola Rigs FPV"
              className="bg-surface-container border border-outline rounded-lg p-6 lg:p-8 flex flex-col gap-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-outline pb-4">
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-headline text-headline-md uppercase text-on-surface">
                    KELOLA RIGS FPV
                  </h2>
                  <p className="font-body text-body-sm text-on-surface-muted">
                    Daftar drone yang terhubung ke booking repair bench &amp;
                    registrasi event.
                  </p>
                </div>
                <span className="px-2 py-1 rounded-sm bg-tertiary text-on-tertiary border border-outline-strong font-label text-label-sm uppercase tabular-nums w-fit">
                  {rigs.length} RIGS TERDAFTAR
                </span>
              </div>

              <div className="divide-y divide-outline border border-outline rounded-md bg-surface-deep">
                {rigs.length === 0 ? (
                  <p className="p-6 text-center text-body-sm text-on-surface-muted">
                    Belum ada rig terdaftar. Tambahkan drone pertamamu di bawah.
                  </p>
                ) : (
                  rigs.map((rig) => (
                    <div
                      key={rig.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-title text-title-md text-on-surface">
                            {rig.name}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded-sm font-label text-label-sm uppercase ${
                              rig.isPrimary
                                ? "bg-secondary text-on-secondary"
                                : "bg-tertiary text-on-tertiary border border-outline-strong"
                            }`}
                          >
                            {rig.classLabel}
                          </span>
                        </div>
                        <p className="font-body text-body-sm text-on-surface-muted tabular-nums">
                          {rig.specs}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveRig(rig.id)}
                        className="px-3 py-1.5 rounded border border-outline-strong hover:border-primary text-on-surface-muted hover:text-on-surface font-label text-label-sm uppercase transition-colors cursor-pointer w-fit"
                      >
                        Hapus
                      </button>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleAddRig}
                className="border-t border-outline pt-4 grid grid-cols-1 md:grid-cols-4 gap-2 items-end"
              >
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="rig-name"
                    className="font-label text-label-sm uppercase text-on-surface-muted"
                  >
                    Nama Frame / Rig
                  </label>
                  <input
                    id="rig-name"
                    type="text"
                    required
                    value={rigName}
                    onChange={(e) => setRigName(e.target.value)}
                    placeholder="cth: TBS Source One V5"
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-sm px-3 py-2"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="rig-class"
                    className="font-label text-label-sm uppercase text-on-surface-muted"
                  >
                    Kelas
                  </label>
                  <select
                    id="rig-class"
                    value={rigClass}
                    onChange={(e) => setRigClass(e.target.value)}
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-sm px-3 py-2"
                  >
                    <option value="FREESTYLE">5&quot; Freestyle</option>
                    <option value="RACE SPEC">5&quot; Race Spec</option>
                    <option value="CINEWHOOP">Cinewhoop</option>
                    <option value="LONG RANGE">7&quot; Long Range</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="rig-specs"
                    className="font-label text-label-sm uppercase text-on-surface-muted"
                  >
                    Motor / VTX / RX
                  </label>
                  <input
                    id="rig-specs"
                    type="text"
                    required
                    value={rigSpecs}
                    onChange={(e) => setRigSpecs(e.target.value)}
                    placeholder="6S 1950KV • O3 • ELRS"
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-sm px-3 py-2"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 min-h-[40px] rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md uppercase tracking-wider transition-colors cursor-pointer"
                >
                  + Tambah Rig
                </button>
              </form>
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
