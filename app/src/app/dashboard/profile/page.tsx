"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Camera,
  ChevronDown,
  ImagePlus,
  LayoutDashboard,
  Loader2,
  Pencil,
  ReceiptText,
  Search,
  Store,
  UserCog,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { deleteStorageRecord, uploadUserImage } from "@/lib/supabase/storage";
import type { PayoutBankAccount, PilotRig } from "@/types/database";

interface DisplayRig {
  id: string;
  name: string;
  classLabel: string;
  motor?: string;
  vtx?: string;
  rx?: string;
  shortDesc?: string;
  photoUrl?: string;
  specs?: string;
  isPrimary?: boolean;
}

interface RajaOngkirLocation {
  id: string | number;
  name: string;
  zip_code?: string;
}

interface SearchableLocationSelectProps {
  id: string;
  label: string;
  value: string;
  options: RajaOngkirLocation[];
  placeholder: string;
  disabled?: boolean;
  onChange: (option: RajaOngkirLocation) => void;
}

function SearchableLocationSelect({
  id,
  label,
  value,
  options,
  placeholder,
  disabled = false,
  onChange,
}: SearchableLocationSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value);
  const containerRef = useRef<HTMLDivElement>(null);
  const filtered = options.filter((option) =>
    option.name.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    setQuery(value);
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [open]);

  return (
    <div ref={containerRef} className="flex flex-col gap-1 relative">
      <label
        htmlFor={id}
        className="font-label text-label-sm uppercase tracking-wider text-on-surface-muted"
      >
        {label}
      </label>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-muted pointer-events-none" />
        <input
          id={id}
          type="search"
          value={query}
          disabled={disabled}
          onFocus={() => !disabled && setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          placeholder={disabled ? "Pilih wilayah sebelumnya" : placeholder}
          className="w-full rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-md pl-9 pr-9 py-2 disabled:opacity-50"
        />
        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-muted pointer-events-none" />
      </div>
      {open && !disabled && (
        <div className="absolute z-20 top-full left-0 right-0 mt-1 max-h-56 overflow-auto rounded border border-outline bg-surface-deep shadow-xl">
          {filtered.length === 0 ? (
            <p className="px-3 py-2 text-xs text-on-surface-muted">Data tidak ditemukan.</p>
          ) : (
            filtered.slice(0, 80).map((option) => (
              <button
                key={String(option.id)}
                type="button"
                onClick={() => {
                  onChange(option);
                  setQuery(option.name);
                  setOpen(false);
                }}
                className="w-full text-left px-3 py-2 border-b border-outline last:border-0 hover:bg-surface-container-high text-sm text-on-surface cursor-pointer"
              >
                {option.name}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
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
    motor: "6S 1950KV",
    vtx: "DJI O3 Air Unit",
    rx: "ELRS 2.4GHz",
    shortDesc: "Daily bando freestyle build • 685g AUW.",
    isPrimary: true,
  },
  {
    id: "rig-2",
    name: 'Five33 Switchback Pro 5"',
    classLabel: "RACE SPEC",
    motor: "6S 1950KV",
    vtx: "HDZero Race V2",
    rx: "ELRS 2.4GHz",
    shortDesc: "TW Spec Class race rig • 520g AUW.",
  },
  {
    id: "rig-3",
    name: "GEPRC CineLog35 V2",
    classLabel: "CINEWHOOP",
    motor: "4S 2150KV",
    vtx: "DJI O3 Air Unit",
    rx: "TBS Crossfire",
    shortDesc: "Indoor & proximity cinewhoop • 410g AUW.",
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
  const [streetAddress, setStreetAddress] = useState("");
  const [kelurahan, setKelurahan] = useState("");
  const [kecamatan, setKecamatan] = useState("");
  const [provinceId, setProvinceId] = useState("");
  const [cityRegionId, setCityRegionId] = useState("");
  const [districtId, setDistrictId] = useState("");
  const [subdistrictId, setSubdistrictId] = useState("");
  const [provinceName, setProvinceName] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [destinationId, setDestinationId] = useState("");
  const [provinceOptions, setProvinceOptions] = useState<RajaOngkirLocation[]>([]);
  const [cityOptions, setCityOptions] = useState<RajaOngkirLocation[]>([]);
  const [districtOptions, setDistrictOptions] = useState<RajaOngkirLocation[]>([]);
  const [subdistrictOptions, setSubdistrictOptions] = useState<RajaOngkirLocation[]>([]);
  const [whatsapp, setWhatsapp] = useState("");
  const [social, setSocial] = useState("instagram.com/vortexfpv.id");
  const [bio, setBio] = useState(
    "5-inch Bando Freestyle & Spec Class Racer. Terbang di PIK 2 dan TW Basecamp Jaksel."
  );
  const [avatarUrl, setAvatarUrl] = useState("/images/profile/image_1.png");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  // Payout accounts state
  const [payouts, setPayouts] = useState<PayoutBankAccount[]>(DEMO_PAYOUTS);
  const [payBank, setPayBank] = useState("BCA");
  const [payNum, setPayNum] = useState("");
  const [payHolder, setPayHolder] = useState("");

  // Rigs state
  const [rigs, setRigs] = useState<DisplayRig[]>(DEMO_RIGS);
  const [editingRigId, setEditingRigId] = useState<string | null>(null);
  const [rigName, setRigName] = useState("");
  const [rigClass, setRigClass] = useState("FREESTYLE");
  const [rigMotor, setRigMotor] = useState("");
  const [rigVtx, setRigVtx] = useState("");
  const [rigRx, setRigRx] = useState("");
  const [rigShortDesc, setRigShortDesc] = useState("");
  const [rigPhotoUrl, setRigPhotoUrl] = useState("");
  const [uploadingRigPhoto, setUploadingRigPhoto] = useState(false);
  const [savingRig, setSavingRig] = useState(false);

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
    setStreetAddress(profile.street_address || "");
    setKelurahan(profile.kelurahan || "");
    setKecamatan(profile.kecamatan || "");
    setProvinceId(profile.province_id || "");
    setCityRegionId(profile.city_id || "");
    setDistrictId(profile.district_id || "");
    setSubdistrictId(profile.subdistrict_id || "");
    setProvinceName(profile.province_name || "");
    setPostalCode(profile.postal_code || "");
    setDestinationId(profile.rajaongkir_destination_id || "");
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
            motor: r.motors || undefined,
            vtx: r.vtx_system || undefined,
            rx: r.rx_system || undefined,
            shortDesc: r.specs_summary || undefined,
            photoUrl: r.photo_url || undefined,
            isPrimary: r.is_primary,
          }))
        );
      });
  }, [user, profile]);

  const loadLocationOptions = async (
    level: "province" | "city" | "district" | "subdistrict",
    parentId?: string
  ) => {
    const query = new URLSearchParams({ level });
    if (parentId) query.set("parentId", parentId);
    const response = await fetch(`/api/shipping/locations?${query.toString()}`);
    const payload = (await response.json().catch(() => null)) as {
      data?: RajaOngkirLocation[];
      error?: string;
    } | null;
    if (!response.ok) throw new Error(payload?.error || "Gagal memuat wilayah.");
    return Array.isArray(payload?.data) ? payload.data : [];
  };

  useEffect(() => {
    loadLocationOptions("province")
      .then(setProvinceOptions)
      .catch(() => setProvinceOptions([]));
  }, []);

  useEffect(() => {
    if (!provinceId) {
      setCityOptions([]);
      return;
    }
    loadLocationOptions("city", provinceId)
      .then(setCityOptions)
      .catch(() => setCityOptions([]));
  }, [provinceId]);

  useEffect(() => {
    if (!cityRegionId) {
      setDistrictOptions([]);
      return;
    }
    loadLocationOptions("district", cityRegionId)
      .then(setDistrictOptions)
      .catch(() => setDistrictOptions([]));
  }, [cityRegionId]);

  useEffect(() => {
    if (!districtId) {
      setSubdistrictOptions([]);
      return;
    }
    loadLocationOptions("subdistrict", districtId)
      .then(setSubdistrictOptions)
      .catch(() => setSubdistrictOptions([]));
  }, [districtId]);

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
          city_id: cityRegionId.trim() || null,
          city_name: city,
          province_id: provinceId.trim() || null,
          street_address: streetAddress.trim() || null,
          kelurahan: kelurahan.trim() || null,
          kecamatan: kecamatan.trim() || null,
          district_id: districtId.trim() || null,
          subdistrict_id: subdistrictId.trim() || null,
          province_name: provinceName.trim() || null,
          rajaongkir_destination_id: destinationId.trim() || null,
          postal_code: postalCode.trim() || null,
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

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isSupabaseConfigured()) {
      setErrorMsg("Silakan login untuk mengubah password.");
      return;
    }
    if (newPassword.length < 8) {
      setErrorMsg("Password baru minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("Konfirmasi password tidak sama.");
      return;
    }

    setSavingPassword(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword("");
      setConfirmPassword("");
      showToast("Password berhasil diperbarui");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memperbarui password.");
    } finally {
      setSavingPassword(false);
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

  const resetRigForm = () => {
    setEditingRigId(null);
    setRigName("");
    setRigClass("FREESTYLE");
    setRigMotor("");
    setRigVtx("");
    setRigRx("");
    setRigShortDesc("");
    setRigPhotoUrl("");
  };

  const handleStartEditRig = (rig: DisplayRig) => {
    setEditingRigId(rig.id);
    setRigName(rig.name);
    setRigClass(
      ["FREESTYLE", "RACE SPEC", "CINEWHOOP", "LONG RANGE"].includes(
        rig.classLabel
      )
        ? rig.classLabel
        : "FREESTYLE"
    );
    setRigMotor(rig.motor || "");
    setRigVtx(rig.vtx || "");
    setRigRx(rig.rx || "");
    setRigShortDesc(rig.shortDesc || rig.specs || "");
    setRigPhotoUrl(rig.photoUrl || "");
  };

  const handleRigPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!user || !isSupabaseConfigured()) {
      setRigPhotoUrl(URL.createObjectURL(file));
      showToast("Preview Foto Rig Dipasang (Demo)");
      return;
    }
    setUploadingRigPhoto(true);
    setErrorMsg(null);
    try {
      const { publicUrl } = await uploadUserImage("rigs", user.id, file, {
        maxWidth: 1280,
        quality: 0.82,
      });
      setRigPhotoUrl(publicUrl);
      showToast("Foto Rig Diunggah (WebP)");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal mengunggah foto rig."
      );
    } finally {
      setUploadingRigPhoto(false);
    }
  };

  const handleSubmitRig = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = rigName.trim();
    const motor = rigMotor.trim();
    const vtx = rigVtx.trim();
    const rx = rigRx.trim();
    const shortDesc = rigShortDesc.trim();
    const photoUrl = rigPhotoUrl.trim();
    if (!name || (!motor && !vtx && !rx)) return;

    if (!user || !isSupabaseConfigured()) {
      if (editingRigId) {
        setRigs((prev) =>
          prev.map((r) =>
            r.id === editingRigId
              ? {
                  ...r,
                  name,
                  classLabel: rigClass,
                  motor: motor || undefined,
                  vtx: vtx || undefined,
                  rx: rx || undefined,
                  shortDesc: shortDesc || undefined,
                  photoUrl: photoUrl || undefined,
                  specs: undefined,
                }
              : r
          )
        );
        showToast("Rig FPV Diperbarui (Demo)");
      } else {
        setRigs((prev) => [
          {
            id: `rig-${Date.now()}`,
            name,
            classLabel: rigClass,
            motor: motor || undefined,
            vtx: vtx || undefined,
            rx: rx || undefined,
            shortDesc: shortDesc || undefined,
            photoUrl: photoUrl || undefined,
          },
          ...prev,
        ]);
        showToast("Rig FPV Ditambahkan (Demo)");
      }
      resetRigForm();
      return;
    }

    setSavingRig(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const basePayload = {
        name,
        category: rigClass,
        motors: motor || null,
        vtx_system: vtx || null,
        specs_summary: shortDesc || null,
        photo_url: photoUrl || null,
      };

      if (editingRigId) {
        let { data, error } = await supabase
          .from("pilot_rigs")
          .update({ ...basePayload, rx_system: rx || null })
          .eq("id", editingRigId)
          .select("*")
          .single();

        if (error && error.message.toLowerCase().includes("rx_system")) {
          const retryDesc = [shortDesc, rx ? `RX: ${rx}` : ""]
            .filter(Boolean)
            .join(" • ");
          const retry = await supabase
            .from("pilot_rigs")
            .update({ ...basePayload, specs_summary: retryDesc || null })
            .eq("id", editingRigId)
            .select("*")
            .single();
          data = retry.data;
          error = retry.error;
        }

        if (error) throw error;
        const updated = data as PilotRig;
        setRigs((prev) =>
          prev.map((r) =>
            r.id === editingRigId
              ? {
                  id: updated.id,
                  name: updated.name,
                  classLabel: updated.category.toUpperCase(),
                  motor: updated.motors || motor || undefined,
                  vtx: updated.vtx_system || vtx || undefined,
                  rx: updated.rx_system || rx || undefined,
                  shortDesc: updated.specs_summary || shortDesc || undefined,
                  photoUrl: updated.photo_url || photoUrl || undefined,
                  isPrimary: updated.is_primary,
                }
              : r
          )
        );
        resetRigForm();
        showToast("Rig FPV Diperbarui");
      } else {
        let { data, error } = await supabase
          .from("pilot_rigs")
          .insert({
            ...basePayload,
            pilot_id: user.id,
            rx_system: rx || null,
            is_primary: rigs.length === 0,
          })
          .select("*")
          .single();

        // Fallback gracefully if migration 20261223_pilot_rigs_rx_system.sql hasn't been run yet
        if (error && error.message.toLowerCase().includes("rx_system")) {
          const retryDesc = [shortDesc, rx ? `RX: ${rx}` : ""]
            .filter(Boolean)
            .join(" • ");
          const retry = await supabase
            .from("pilot_rigs")
            .insert({
              ...basePayload,
              pilot_id: user.id,
              specs_summary: retryDesc || null,
              is_primary: rigs.length === 0,
            })
            .select("*")
            .single();
          data = retry.data;
          error = retry.error;
        }

        if (error) throw error;

        const created = data as PilotRig;
        setRigs((prev) => [
          {
            id: created.id,
            name: created.name,
            classLabel: created.category.toUpperCase(),
            motor: created.motors || motor || undefined,
            vtx: created.vtx_system || vtx || undefined,
            rx: created.rx_system || rx || undefined,
            shortDesc: created.specs_summary || shortDesc || undefined,
            photoUrl: created.photo_url || photoUrl || undefined,
            isPrimary: created.is_primary,
          },
          ...prev,
        ]);
        resetRigForm();
        showToast("Rig FPV Tersimpan");
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal menyimpan data rig."
      );
    } finally {
      setSavingRig(false);
    }
  };

  const handleRemoveRig = async (id: string) => {
    if (!user || !isSupabaseConfigured()) {
      setRigs((prev) => prev.filter((r) => r.id !== id));
      showToast("Rig Dihapus (Demo)");
      return;
    }

    try {
      const result = await deleteStorageRecord("pilot_rigs", id);
      setRigs((prev) => prev.filter((r) => r.id !== id));
      showToast(result.warning || "Rig Dihapus");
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
              href="/dashboard#purchases"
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
                      Ditampilkan di Squadron Roster &amp; halaman profil publik. Foto profil rekomendasi: <strong className="text-on-surface">500 × 500 px</strong> (1:1).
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

                <SearchableLocationSelect
                  id="prof-province"
                  label="Provinsi"
                  value={provinceName}
                  options={provinceOptions}
                  placeholder="Cari provinsi..."
                  onChange={(option) => {
                    setProvinceId(String(option.id));
                    setProvinceName(option.name);
                    setCityRegionId("");
                    setCity("");
                    setDistrictId("");
                    setKecamatan("");
                    setSubdistrictId("");
                    setKelurahan("");
                    setPostalCode("");
                    setDestinationId("");
                  }}
                />

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="prof-postal-code"
                    className="font-label text-label-sm uppercase tracking-wider text-on-surface-muted"
                  >
                    Kode Pos
                  </label>
                  <input
                    id="prof-postal-code"
                    type="text"
                    inputMode="numeric"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, "").slice(0, 5))}
                    placeholder="Contoh: 42435"
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-md px-3 py-2 tabular-nums"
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

                <SearchableLocationSelect
                  id="prof-city"
                  label="Kota / Kabupaten"
                  value={city}
                  options={cityOptions}
                  disabled={!provinceId}
                  placeholder="Cari kota atau kabupaten..."
                  onChange={(option) => {
                    setCityRegionId(String(option.id));
                    setCity(option.name);
                    setDistrictId("");
                    setKecamatan("");
                    setSubdistrictId("");
                    setKelurahan("");
                    setPostalCode("");
                    setDestinationId("");
                  }}
                />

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
                    htmlFor="prof-street-address"
                    className="font-label text-label-sm uppercase tracking-wider text-on-surface-muted"
                  >
                    Nama Jalan / Alamat Lengkap
                  </label>
                  <input
                    id="prof-street-address"
                    type="text"
                    value={streetAddress}
                    onChange={(e) => setStreetAddress(e.target.value)}
                    placeholder="Nama jalan, nomor rumah, RT/RW"
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-md px-3 py-2"
                  />
                </div>

                <SearchableLocationSelect
                  id="prof-kecamatan"
                  label="Kecamatan"
                  value={kecamatan}
                  options={districtOptions}
                  disabled={!cityRegionId}
                  placeholder="Cari kecamatan..."
                  onChange={(option) => {
                    setDistrictId(String(option.id));
                    setKecamatan(option.name);
                    setSubdistrictId("");
                    setKelurahan("");
                    setPostalCode("");
                    setDestinationId("");
                  }}
                />

                <SearchableLocationSelect
                  id="prof-kelurahan"
                  label="Kelurahan / Desa"
                  value={kelurahan}
                  options={subdistrictOptions}
                  disabled={!districtId}
                  placeholder="Cari kelurahan atau desa..."
                  onChange={(option) => {
                    setSubdistrictId(String(option.id));
                    setKelurahan(option.name);
                    setPostalCode(option.zip_code || "");
                    setDestinationId(String(option.id));
                  }}
                />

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

            {/* 2. Update Password */}
            <section
              aria-label="Update Password"
              className="bg-surface-container border border-outline rounded-lg p-6 lg:p-8 flex flex-col gap-6"
            >
              <div className="border-b border-outline pb-4">
                <h2 className="font-headline text-headline-md uppercase text-on-surface">
                  UPDATE PASSWORD
                </h2>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Gunakan minimal 8 karakter untuk menjaga keamanan akun pilot.
                </p>
              </div>

              <form
                onSubmit={handleUpdatePassword}
                className="grid grid-cols-1 md:grid-cols-2 gap-4"
              >
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="new-password"
                    className="font-label text-label-sm uppercase tracking-wider text-on-surface-muted"
                  >
                    Password Baru
                  </label>
                  <input
                    id="new-password"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Minimal 8 karakter"
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-md px-3 py-2"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="confirm-password"
                    className="font-label text-label-sm uppercase tracking-wider text-on-surface-muted"
                  >
                    Konfirmasi Password
                  </label>
                  <input
                    id="confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Ulangi password baru"
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-md px-3 py-2"
                  />
                </div>
                <div className="md:col-span-2 flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={savingPassword}
                    className="inline-flex items-center gap-2 px-6 py-2 min-h-[40px] rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary font-label text-label-md uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    {savingPassword && <Loader2 className="w-4 h-4 animate-spin" />}
                    Update Password
                  </button>
                </div>
              </form>
            </section>

            {/* 3. Rekening Payout */}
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
                      className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                        editingRigId === rig.id
                          ? "bg-surface-container/70 border-l-2 border-l-primary"
                          : ""
                      }`}
                    >
                      <div className="flex items-start sm:items-center gap-4 min-w-0">
                        <div className="relative w-24 sm:w-28 aspect-video rounded overflow-hidden border border-outline bg-surface shrink-0 flex items-center justify-center">
                          {rig.photoUrl ? (
                            <Image
                              src={rig.photoUrl}
                              alt={rig.name}
                              fill
                              sizes="112px"
                              unoptimized={
                                rig.photoUrl.startsWith("http") ||
                                rig.photoUrl.startsWith("blob:")
                              }
                              className="object-cover"
                            />
                          ) : (
                            <ImagePlus className="w-5 h-5 text-on-surface-muted/40" />
                          )}
                        </div>

                        <div className="flex flex-col gap-1 min-w-0">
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
                          {(rig.motor || rig.vtx || rig.rx) && (
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              {rig.motor && (
                                <span className="px-2 py-0.5 rounded-sm bg-surface border border-outline text-on-surface-muted font-body text-xs tabular-nums">
                                  <span className="text-on-surface font-medium">
                                    Motor:
                                  </span>{" "}
                                  {rig.motor}
                                </span>
                              )}
                              {rig.vtx && (
                                <span className="px-2 py-0.5 rounded-sm bg-surface border border-outline text-on-surface-muted font-body text-xs">
                                  <span className="text-on-surface font-medium">
                                    VTX:
                                  </span>{" "}
                                  {rig.vtx}
                                </span>
                              )}
                              {rig.rx && (
                                <span className="px-2 py-0.5 rounded-sm bg-surface border border-outline text-on-surface-muted font-body text-xs">
                                  <span className="text-on-surface font-medium">
                                    RX:
                                  </span>{" "}
                                  {rig.rx}
                                </span>
                              )}
                            </div>
                          )}
                          {(rig.shortDesc || rig.specs) && (
                            <p className="font-body text-body-sm text-on-surface-muted tabular-nums">
                              {rig.shortDesc || rig.specs}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEditRig(rig)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-outline-strong hover:border-secondary text-on-surface-muted hover:text-on-surface font-label text-label-sm uppercase transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (editingRigId === rig.id) resetRigForm();
                            handleRemoveRig(rig.id);
                          }}
                          className="px-3 py-1.5 rounded border border-outline-strong hover:border-primary text-on-surface-muted hover:text-on-surface font-label text-label-sm uppercase transition-colors cursor-pointer"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleSubmitRig}
                className="border-t border-outline pt-4 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-sm uppercase tracking-wider text-on-surface">
                    {editingRigId ? "Edit Rig FPV" : "Tambah Rig Baru"}
                  </span>
                  {editingRigId && (
                    <button
                      type="button"
                      onClick={resetRigForm}
                      className="text-xs font-label uppercase tracking-wider text-on-surface-muted hover:text-on-surface cursor-pointer"
                    >
                      Batal Edit
                    </button>
                  )}
                </div>

                {/* Upload Foto Rig */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-md bg-surface-deep border border-outline">
                  <div className="relative w-32 aspect-video rounded overflow-hidden border border-outline-strong bg-surface shrink-0 flex items-center justify-center">
                    {rigPhotoUrl ? (
                      <>
                        <Image
                          src={rigPhotoUrl}
                          alt="Preview foto rig"
                          fill
                          sizes="128px"
                          unoptimized={
                            rigPhotoUrl.startsWith("http") ||
                            rigPhotoUrl.startsWith("blob:")
                          }
                          className="object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setRigPhotoUrl("")}
                          aria-label="Hapus foto rig"
                          className="absolute top-1 right-1 p-0.5 rounded-full bg-black/75 text-white hover:bg-primary cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : (
                      <ImagePlus className="w-6 h-6 text-on-surface-muted/50" />
                    )}
                  </div>
                  <div className="flex flex-col gap-1.5 min-w-0">
                    <span className="font-label text-label-sm uppercase text-on-surface-muted">
                      Foto Rig (Opsional — Auto Compress WebP)
                    </span>
                    <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded border border-outline-strong hover:border-secondary text-on-surface font-label text-label-sm uppercase tracking-wider w-fit cursor-pointer transition-colors">
                      {uploadingRigPhoto ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Camera className="w-3.5 h-3.5" />
                      )}
                      {uploadingRigPhoto
                        ? "Mengunggah..."
                        : rigPhotoUrl
                        ? "Ganti Foto"
                        : "Upload Foto Rig"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleRigPhotoChange}
                        disabled={uploadingRigPhoto}
                        className="sr-only"
                      />
                    </label>
                    <span className="text-[11px] text-on-surface-muted">
                      Rekomendasi: <strong className="text-on-surface">1200 × 800 px</strong> (rasio 3:2 / 16:9 landscape)
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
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
                      htmlFor="rig-motor"
                      className="font-label text-label-sm uppercase text-on-surface-muted"
                    >
                      Motor
                    </label>
                    <input
                      id="rig-motor"
                      type="text"
                      required
                      value={rigMotor}
                      onChange={(e) => setRigMotor(e.target.value)}
                      placeholder="cth: 6S 1950KV"
                      className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-sm px-3 py-2"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="rig-vtx"
                      className="font-label text-label-sm uppercase text-on-surface-muted"
                    >
                      VTX
                    </label>
                    <input
                      id="rig-vtx"
                      type="text"
                      required
                      value={rigVtx}
                      onChange={(e) => setRigVtx(e.target.value)}
                      placeholder="cth: DJI O3 Air Unit"
                      className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-sm px-3 py-2"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="rig-rx"
                      className="font-label text-label-sm uppercase text-on-surface-muted"
                    >
                      RX
                    </label>
                    <input
                      id="rig-rx"
                      type="text"
                      required
                      value={rigRx}
                      onChange={(e) => setRigRx(e.target.value)}
                      placeholder="cth: ELRS 2.4GHz"
                      className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-sm px-3 py-2"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-2 items-end">
                  <div className="md:col-span-3 flex flex-col gap-1">
                    <label
                      htmlFor="rig-short-desc"
                      className="font-label text-label-sm uppercase text-on-surface-muted"
                    >
                      Short Desc
                    </label>
                    <input
                      id="rig-short-desc"
                      type="text"
                      value={rigShortDesc}
                      onChange={(e) => setRigShortDesc(e.target.value)}
                      placeholder="Deskripsi singkat setup, bobot AUW, tuning, atau catatan rig..."
                      className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-sm px-3 py-2"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingRig || uploadingRigPhoto}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary font-label text-label-md uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    {savingRig && <Loader2 className="w-4 h-4 animate-spin" />}
                    {editingRigId ? "Simpan Perubahan" : "+ Tambah Rig"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
