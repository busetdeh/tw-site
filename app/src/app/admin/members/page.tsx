"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Loader2, Plus, Search } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { AdminShell } from "@/components/admin/admin-sub-nav";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";
import type { Profile, UserRole } from "@/types/database";

interface MemberRow {
  id: string;
  callsign: string;
  fullName: string;
  city: string;
  specialty: string;
  whatsapp: string;
  role: UserRole;
  isSellerVerified: boolean;
  isLive?: boolean;
}

const DEMO_MEMBERS: MemberRow[] = [
  { id: "u1", callsign: "vortexfpv", fullName: "Raka Pratama", city: "Jakarta Selatan", specialty: "Freestyle", whatsapp: "081234567890", role: "admin", isSellerVerified: true },
  { id: "u2", callsign: "kestrelfpv", fullName: "Dimas Arya", city: "Bandung", specialty: "Racing", whatsapp: "081298765432", role: "member", isSellerVerified: true },
  { id: "u3", callsign: "ryuspeed", fullName: "Bima Nugraha", city: "Surabaya", specialty: "Cinelifter", whatsapp: "", role: "member", isSellerVerified: false },
];

export default function AdminMembersPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const isAdmin = profile?.role === "admin";

  const [members, setMembers] = useState<MemberRow[]>(DEMO_MEMBERS);
  const [usingLiveData, setUsingLiveData] = useState(false);
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Create / Edit Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [callsign, setCallsign] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [city, setCity] = useState("Jakarta Selatan");
  const [specialty, setSpecialty] = useState("Freestyle");
  const [whatsapp, setWhatsapp] = useState("");
  const [role, setRole] = useState<UserRole>("member");
  const [isSellerVerified, setIsSellerVerified] = useState(false);
  const [saving, setSaving] = useState(false);

  const callsignRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2500);
  };

  const resetForm = () => {
    setEditingId(null);
    setCallsign("");
    setFullName("");
    setEmail("");
    setPassword("");
    setCity("Jakarta Selatan");
    setSpecialty("Freestyle");
    setWhatsapp("");
    setRole("member");
    setIsSellerVerified(false);
  };

  const fetchMembers = useCallback(async () => {
    if (!isAdmin || !isSupabaseConfigured()) return;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("profiles")
      .select("id, callsign, full_name, city_name, specialty, whatsapp, role, is_seller_verified")
      .order("created_at", { ascending: false });

    if (error || !data || data.length === 0) {
      setUsingLiveData(false);
      return;
    }

    setMembers(
      (
        data as Pick<
          Profile,
          "id" | "callsign" | "full_name" | "city_name" | "specialty" | "whatsapp" | "role" | "is_seller_verified"
        >[]
      ).map((m) => ({
        id: m.id,
        callsign: m.callsign,
        fullName: m.full_name || m.callsign,
        city: m.city_name || "",
        specialty: m.specialty || "Freestyle",
        whatsapp: m.whatsapp || "",
        role: m.role,
        isSellerVerified: m.is_seller_verified,
        isLive: true,
      }))
    );
    setUsingLiveData(true);
  }, [isAdmin]);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  const handleEdit = (m: MemberRow) => {
    setEditingId(m.id);
    setCallsign(m.callsign);
    setFullName(m.fullName);
    setCity(m.city || "Jakarta Selatan");
    setSpecialty(m.specialty || "Freestyle");
    setWhatsapp(m.whatsapp || "");
    setRole(m.role);
    setIsSellerVerified(m.isSellerVerified);
    setEmail("");
    setPassword("");
    callsignRef.current?.focus();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCallsign = callsign.trim().replace(/^@/, "").toLowerCase();
    if (cleanCallsign.length < 3) {
      setErrorMsg("Callsign minimal 3 karakter.");
      return;
    }

    if (!isAdmin || !isSupabaseConfigured()) {
      if (editingId) {
        setMembers((prev) =>
          prev.map((m) =>
            m.id === editingId
              ? { ...m, callsign: cleanCallsign, fullName: fullName.trim() || cleanCallsign, city, specialty, whatsapp, role, isSellerVerified }
              : m
          )
        );
        showToast("Member diperbarui (Demo)");
      } else {
        setMembers((prev) => [
          {
            id: `u-${Date.now()}`,
            callsign: cleanCallsign,
            fullName: fullName.trim() || cleanCallsign,
            city,
            specialty,
            whatsapp,
            role,
            isSellerVerified,
          },
          ...prev,
        ]);
        showToast("Member ditambahkan (Demo)");
      }
      resetForm();
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      if (editingId) {
        if (user && editingId === user.id && role !== "admin") {
          setErrorMsg("Tidak bisa menurunkan role akun admin milik sendiri.");
          return;
        }
        const supabase = createClient();
        const { error } = await supabase
          .from("profiles")
          .update({
            callsign: cleanCallsign,
            full_name: fullName.trim() || cleanCallsign,
            city_name: city.trim() || null,
            specialty,
            whatsapp: whatsapp.trim() || null,
            role,
            is_seller_verified: isSellerVerified,
          })
          .eq("id", editingId);
        if (error) throw error;
        showToast("Data member diperbarui");
      } else {
        const res = await fetch("/api/admin/members", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            password,
            callsign: cleanCallsign,
            fullName: fullName.trim(),
            city: city.trim(),
            specialty,
            whatsapp: whatsapp.trim(),
            role,
            isSellerVerified,
          }),
        });
        const payload = await res.json();
        if (!res.ok) throw new Error(payload.error || "Gagal menambah member.");
        showToast("Member baru berhasil dibuat");
      }
      resetForm();
      await fetchMembers();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan member.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (m: MemberRow) => {
    if (user && m.id === user.id) {
      setErrorMsg("Tidak bisa menghapus akun admin milik sendiri.");
      return;
    }
    if (!window.confirm(`Hapus akun @${m.callsign.toUpperCase()}? Tindakan ini tidak bisa dibatalkan.`)) {
      return;
    }

    if (!m.isLive || !isAdmin || !isSupabaseConfigured()) {
      setMembers((prev) => prev.filter((row) => row.id !== m.id));
      if (editingId === m.id) resetForm();
      showToast("Member dihapus (Demo)");
      return;
    }

    const res = await fetch(`/api/admin/members?id=${encodeURIComponent(m.id)}`, {
      method: "DELETE",
    });
    const payload = await res.json();
    if (!res.ok) {
      setErrorMsg(payload.error || "Gagal menghapus member.");
      return;
    }
    setMembers((prev) => prev.filter((row) => row.id !== m.id));
    if (editingId === m.id) resetForm();
    showToast("Member berhasil dihapus");
  };

  const handleToggleVerified = async (m: MemberRow) => {
    const nextVal = !m.isSellerVerified;
    if (!m.isLive || !isAdmin || !isSupabaseConfigured()) {
      setMembers((prev) =>
        prev.map((row) => (row.id === m.id ? { ...row, isSellerVerified: nextVal } : row))
      );
      showToast(nextVal ? "Seller diverifikasi (Demo)" : "Verifikasi dicabut (Demo)");
      return;
    }

    const supabase = createClient();
    const { error } = await supabase
      .from("profiles")
      .update({ is_seller_verified: nextVal })
      .eq("id", m.id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setMembers((prev) =>
      prev.map((row) => (row.id === m.id ? { ...row, isSellerVerified: nextVal } : row))
    );
    showToast(nextVal ? "Seller diverifikasi" : "Verifikasi dicabut");
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.callsign.toLowerCase().includes(q) ||
        m.fullName.toLowerCase().includes(q) ||
        m.city.toLowerCase().includes(q)
    );
  }, [members, query]);

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <AdminShell>
        {!authLoading && !isAdmin && isSupabaseConfigured() && (
          <div className="rounded-md bg-surface-container border border-primary/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-on-surface">
              Mode preview aktif. Login sebagai <strong>admin</strong> untuk mengelola member &amp; role di Supabase.
            </p>
            <Link href="/login?next=/admin/members" className="px-4 py-2 rounded bg-primary text-on-primary text-xs font-semibold uppercase tracking-wider shrink-0 w-fit">
              Login Admin
            </Link>
          </div>
        )}

        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-outline pb-6">
          <div className="flex flex-col gap-1">
            <span className="px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted w-fit">
              {usingLiveData ? "Supabase Live" : "Demo Data"}
            </span>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
              MEMBER &amp; ROLE MANAGEMENT
            </h1>
            <p className="font-body text-body-md text-on-surface-muted">
              Tambah akun pilot baru, ubah data profil/role, verifikasi seller, atau hapus member.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              resetForm();
              callsignRef.current?.focus();
            }}
            className="inline-flex items-center gap-1.5 px-5 py-2 min-h-[40px] rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md uppercase tracking-wider cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Member
          </button>
        </div>

        {/* Create / Edit Form Panel */}
        <section className="bg-surface-container border border-outline-strong rounded-lg p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2 border-b border-outline pb-2">
            <h2 className="font-headline text-headline-sm uppercase text-on-surface">
              {editingId ? "EDIT MEMBER" : "TAMBAH MEMBER BARU"}
            </h2>
            {toast && (
              <span className="px-2.5 py-1 rounded-sm bg-secondary text-on-secondary font-label text-label-sm uppercase">
                {toast}
              </span>
            )}
          </div>

          {errorMsg && (
            <div role="alert" className="p-3 rounded bg-surface border border-primary/60 text-xs text-primary">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-6 gap-4 items-end">
            <div className="md:col-span-2 flex flex-col gap-1">
              <label htmlFor="m-callsign" className="font-label text-label-sm uppercase text-on-surface-muted">
                Callsign
              </label>
              <input
                ref={callsignRef}
                id="m-callsign"
                type="text"
                required
                value={callsign}
                onChange={(e) => setCallsign(e.target.value)}
                placeholder="vortexfpv"
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2"
              />
            </div>

            <div className="md:col-span-2 flex flex-col gap-1">
              <label htmlFor="m-fullname" className="font-label text-label-sm uppercase text-on-surface-muted">
                Nama Lengkap
              </label>
              <input
                id="m-fullname"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Raka Pratama"
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="m-role" className="font-label text-label-sm uppercase text-on-surface-muted">
                Role
              </label>
              <select
                id="m-role"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2"
              >
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="m-spec" className="font-label text-label-sm uppercase text-on-surface-muted">
                Spesialisasi
              </label>
              <select
                id="m-spec"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2"
              >
                <option>Freestyle</option>
                <option>Racing</option>
                <option>Cinelifter</option>
                <option>Whoop / Micro</option>
              </select>
            </div>

            {!editingId && (
              <>
                <div className="md:col-span-2 flex flex-col gap-1">
                  <label htmlFor="m-email" className="font-label text-label-sm uppercase text-on-surface-muted">
                    Email Login
                  </label>
                  <input
                    id="m-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="pilot@domain.com"
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2"
                  />
                </div>
                <div className="md:col-span-2 flex flex-col gap-1">
                  <label htmlFor="m-pass" className="font-label text-label-sm uppercase text-on-surface-muted">
                    Password Awal (min. 6)
                  </label>
                  <input
                    id="m-pass"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2"
                  />
                </div>
              </>
            )}

            <div className="flex flex-col gap-1">
              <label htmlFor="m-city" className="font-label text-label-sm uppercase text-on-surface-muted">
                Kota
              </label>
              <input
                id="m-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Jakarta Selatan"
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="m-wa" className="font-label text-label-sm uppercase text-on-surface-muted">
                WhatsApp
              </label>
              <input
                id="m-wa"
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="0812xxxx"
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2 tabular-nums"
              />
            </div>

            <div className="md:col-span-4 flex items-center gap-4">
              <label className="inline-flex items-center gap-2 text-xs text-on-surface cursor-pointer">
                <input
                  type="checkbox"
                  checked={isSellerVerified}
                  onChange={(e) => setIsSellerVerified(e.target.checked)}
                  className="rounded bg-surface-deep border-outline text-primary focus:ring-0"
                />
                <span>Verified Seller Badge</span>
              </label>
            </div>

            <div className="md:col-span-2 flex items-center gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[38px] rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary font-label text-label-md uppercase tracking-wider cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {editingId ? "Update" : "Simpan"}
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="px-3 py-2 min-h-[38px] rounded border border-outline-strong hover:border-secondary text-on-surface-muted hover:text-on-surface font-label text-label-sm uppercase cursor-pointer"
              >
                Reset
              </button>
            </div>
          </form>
        </section>

        {/* Search & Count */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari callsign, nama, kota..."
              className="w-full rounded bg-surface-container border border-outline text-sm text-on-surface placeholder:text-on-surface-muted pl-9 pr-3 py-2 focus:border-secondary focus:ring-0"
            />
          </div>
          <span className="text-xs text-on-surface-muted tabular-nums">
            {filtered.length} member • {members.filter((m) => m.role === "admin").length} admin
          </span>
        </div>

        {/* Members Table */}
        <div className="bg-surface-container border border-outline rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-outline bg-surface-container-high">
                <th className="px-6 py-4 font-label text-label-sm uppercase text-on-surface-muted">Pilot</th>
                <th className="px-4 py-4 font-label text-label-sm uppercase text-on-surface-muted">Kota &amp; Spesialisasi</th>
                <th className="px-4 py-4 font-label text-label-sm uppercase text-on-surface-muted">Verified Seller</th>
                <th className="px-4 py-4 font-label text-label-sm uppercase text-on-surface-muted">Role</th>
                <th className="px-6 py-4 font-label text-label-sm uppercase text-on-surface-muted text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline">
              {filtered.map((m) => (
                <tr key={m.id} className="hover:bg-surface-container-high/50">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-1.5">
                      <span className="font-title text-title-md text-on-surface">
                        @{m.callsign.toUpperCase()}
                      </span>
                      {m.isSellerVerified && <BadgeCheck className="w-4 h-4 text-primary" />}
                    </div>
                    <p className="text-xs text-on-surface-muted">
                      {m.fullName}
                      {m.whatsapp ? ` • ${m.whatsapp}` : ""}
                    </p>
                  </td>
                  <td className="px-4 py-4 text-sm text-on-surface-muted">
                    {m.city || "-"} • {m.specialty}
                  </td>
                  <td className="px-4 py-4">
                    <button
                      type="button"
                      onClick={() => handleToggleVerified(m)}
                      className={cn(
                        "px-2.5 py-1 rounded-sm text-xs font-semibold uppercase cursor-pointer",
                        m.isSellerVerified
                          ? "bg-secondary text-on-secondary"
                          : "bg-tertiary text-on-surface-muted border border-outline-strong"
                      )}
                    >
                      {m.isSellerVerified ? "Verified" : "Unverified"}
                    </button>
                  </td>
                  <td className="px-4 py-4">
                    <span
                      className={cn(
                        "px-2.5 py-1 rounded-sm text-xs font-semibold uppercase",
                        m.role === "admin"
                          ? "bg-primary text-on-primary"
                          : "bg-surface border border-outline text-on-surface-muted"
                      )}
                    >
                      {m.role}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleEdit(m)}
                        className="px-3 py-1.5 rounded border border-outline-strong hover:border-secondary text-on-surface font-label text-label-sm uppercase transition-colors cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(m)}
                        className="px-3 py-1.5 rounded border border-outline-strong hover:border-primary text-on-surface-muted hover:text-on-surface font-label text-label-sm uppercase transition-colors cursor-pointer"
                      >
                        Hapus
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AdminShell>

      <Footer />
    </div>
  );
}
