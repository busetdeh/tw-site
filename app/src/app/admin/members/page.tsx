"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Search } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { AdminSubNav } from "@/components/admin/admin-sub-nav";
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
  role: UserRole;
  isSellerVerified: boolean;
  isLive?: boolean;
}

const DEMO_MEMBERS: MemberRow[] = [
  { id: "u1", callsign: "vortexfpv", fullName: "Raka Pratama", city: "Jakarta Selatan", specialty: "Freestyle", role: "admin", isSellerVerified: true },
  { id: "u2", callsign: "kestrelfpv", fullName: "Dimas Arya", city: "Bandung", specialty: "Racing", role: "member", isSellerVerified: true },
  { id: "u3", callsign: "ryuspeed", fullName: "Bima Nugraha", city: "Surabaya", specialty: "Cinelifter", role: "member", isSellerVerified: false },
];

export default function AdminMembersPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const isAdmin = profile?.role === "admin";

  const [members, setMembers] = useState<MemberRow[]>(DEMO_MEMBERS);
  const [usingLiveData, setUsingLiveData] = useState(false);
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2500);
  };

  const fetchMembers = useCallback(async () => {
    if (!isAdmin || !isSupabaseConfigured()) return;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("profiles")
      .select("id, callsign, full_name, city_name, specialty, role, is_seller_verified")
      .order("created_at", { ascending: false });

    if (error || !data || data.length === 0) {
      setUsingLiveData(false);
      return;
    }

    setMembers(
      (data as Pick<Profile, "id" | "callsign" | "full_name" | "city_name" | "specialty" | "role" | "is_seller_verified">[]).map(
        (m) => ({
          id: m.id,
          callsign: m.callsign,
          fullName: m.full_name || m.callsign,
          city: m.city_name || "-",
          specialty: m.specialty || "Freestyle",
          role: m.role,
          isSellerVerified: m.is_seller_verified,
          isLive: true,
        })
      )
    );
    setUsingLiveData(true);
  }, [isAdmin]);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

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

  const handleToggleRole = async (m: MemberRow) => {
    if (user && m.id === user.id) {
      setErrorMsg("Tidak bisa menurunkan role akun admin milik sendiri.");
      return;
    }
    const nextRole: UserRole = m.role === "admin" ? "member" : "admin";
    if (!m.isLive || !isAdmin || !isSupabaseConfigured()) {
      setMembers((prev) =>
        prev.map((row) => (row.id === m.id ? { ...row, role: nextRole } : row))
      );
      showToast(`Role diubah ke ${nextRole} (Demo)`);
      return;
    }

    const supabase = createClient();
    const { error } = await supabase
      .from("profiles")
      .update({ role: nextRole })
      .eq("id", m.id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setMembers((prev) =>
      prev.map((row) => (row.id === m.id ? { ...row, role: nextRole } : row))
    );
    showToast(`Role diubah ke ${nextRole}`);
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
      <AdminSubNav />

      <main className="flex-1 py-8 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 flex flex-col gap-8">
          {!authLoading && !isAdmin && isSupabaseConfigured() && (
            <div className="rounded-md bg-surface-container border border-primary/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-on-surface">
                Mode preview aktif. Login sebagai <strong>admin</strong> untuk mengelola verifikasi seller &amp; role member di Supabase.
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
                Verifikasi seller komunitas serta kelola akses role admin Throttle Warriors.
              </p>
            </div>
            {toast && (
              <span className="px-3 py-1.5 rounded-sm bg-secondary text-on-secondary font-label text-label-sm uppercase">
                {toast}
              </span>
            )}
          </div>

          {errorMsg && (
            <div role="alert" className="p-3 rounded bg-surface-container border border-primary/60 text-xs text-primary">
              {errorMsg}
            </div>
          )}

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
                      <p className="text-xs text-on-surface-muted">{m.fullName}</p>
                    </td>
                    <td className="px-4 py-4 text-sm text-on-surface-muted">
                      {m.city} • {m.specialty}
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
                      <button
                        type="button"
                        onClick={() => handleToggleRole(m)}
                        className="px-3 py-1.5 rounded border border-outline-strong hover:border-primary text-on-surface font-label text-label-sm uppercase transition-colors cursor-pointer"
                      >
                        {m.role === "admin" ? "Demote to Member" : "Promote to Admin"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
