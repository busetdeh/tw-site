"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  LayoutDashboard,
  ReceiptText,
  Store,
  UserCog,
} from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

interface PayoutAccount {
  id: string;
  bank: string;
  number: string;
  holder: string;
  isPrimary?: boolean;
}

interface DroneRig {
  id: string;
  name: string;
  classLabel: string;
  specs: string;
  isPrimary?: boolean;
}

const INITIAL_PAYOUTS: PayoutAccount[] = [
  {
    id: "pay-1",
    bank: "BCA (Bank Central Asia)",
    number: "5420 •••• 8821",
    holder: "Raka Pratama",
    isPrimary: true,
  },
  {
    id: "pay-2",
    bank: "Bank Mandiri",
    number: "1240 •••• 4410",
    holder: "Raka Pratama",
  },
];

const INITIAL_RIGS: DroneRig[] = [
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

export default function MemberProfileSettingsPage() {
  const [toast, setToast] = useState<string | null>(null);

  // Profile form state
  const [callsign, setCallsign] = useState("@VortexFPV");
  const [fullName, setFullName] = useState("Raka Pratama");
  const [city, setCity] = useState("Jakarta Selatan");
  const [social, setSocial] = useState("instagram.com/vortexfpv.id");
  const [bio, setBio] = useState(
    "5-inch Bando Freestyle & Spec Class Racer. Terbang di PIK 2 dan TW Basecamp Jaksel."
  );

  // Payout accounts state
  const [payouts, setPayouts] = useState<PayoutAccount[]>(INITIAL_PAYOUTS);
  const [payBank, setPayBank] = useState("BCA");
  const [payNum, setPayNum] = useState("");
  const [payHolder, setPayHolder] = useState("");

  // Rigs state
  const [rigs, setRigs] = useState<DroneRig[]>(INITIAL_RIGS);
  const [rigName, setRigName] = useState("");
  const [rigClass, setRigClass] = useState("FREESTYLE");
  const [rigSpecs, setRigSpecs] = useState("");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2400);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    showToast("Profil Pilot Tersimpan");
  };

  const handleAddPayout = (e: React.FormEvent) => {
    e.preventDefault();
    const num = payNum.trim();
    const holder = payHolder.trim();
    if (!num || !holder) return;
    const masked =
      num.length > 4 ? `${num.slice(0, 4)} •••• ${num.slice(-4)}` : num;
    setPayouts((prev) => [
      ...prev,
      {
        id: `pay-${Date.now()}`,
        bank: payBank,
        number: masked,
        holder,
      },
    ]);
    setPayNum("");
    setPayHolder("");
    showToast("Rekening Payout Ditambahkan");
  };

  const handleAddRig = (e: React.FormEvent) => {
    e.preventDefault();
    const name = rigName.trim();
    const specs = rigSpecs.trim();
    if (!name || !specs) return;
    setRigs((prev) => [
      ...prev,
      {
        id: `rig-${Date.now()}`,
        name,
        classLabel: rigClass,
        specs,
      },
    ]);
    setRigName("");
    setRigSpecs("");
    showToast("Rig FPV Ditambahkan");
  };

  const handleRemoveRig = (id: string) => {
    setRigs((prev) => prev.filter((r) => r.id !== id));
    showToast("Rig Dihapus");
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

            {/* 1. Edit Profil Pilot */}
            <section
              aria-label="Edit Profil Pilot"
              className="bg-surface-container border border-outline rounded-lg p-6 lg:p-8 flex flex-col gap-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-outline pb-4">
                <div className="flex items-center gap-4">
                  <div className="relative w-16 h-16 rounded-md overflow-hidden border border-outline-strong shrink-0 bg-surface-deep">
                    <Image
                      src="/images/profile/image_1.png"
                      alt="@VortexFPV"
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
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
                  TW-ID #0412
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
                    className="px-6 py-2 min-h-[40px] rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md uppercase tracking-wider transition-colors cursor-pointer"
                  >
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
                  KYC VERIFIED
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {payouts.map((acc) => (
                  <div
                    key={acc.id}
                    className={`bg-surface-deep rounded-md p-4 flex flex-col justify-between gap-2 border ${
                      acc.isPrimary ? "border-secondary" : "border-outline"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label text-label-md uppercase text-on-surface">
                        {acc.bank}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-sm font-label text-label-sm uppercase ${
                          acc.isPrimary
                            ? "bg-secondary text-on-secondary"
                            : "bg-tertiary text-on-tertiary border border-outline-strong"
                        }`}
                      >
                        {acc.isPrimary ? "UTAMA" : "CADANGAN"}
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="font-title text-title-lg text-on-surface tabular-nums">
                        {acc.number}
                      </span>
                      <span className="font-body text-body-sm text-on-surface-muted">
                        a.n. {acc.holder}
                      </span>
                    </div>
                  </div>
                ))}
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
