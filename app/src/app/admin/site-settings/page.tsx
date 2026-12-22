"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, RefreshCw, Save } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { AdminShell } from "@/components/admin/admin-sub-nav";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";
import type { SiteSettings } from "@/types/database";

const DEFAULT_SETTINGS = {
  short_description:
    "Free-to-join Indonesian FPV drone community, member marketplace, and streamer gear rental.",
  address: "Jakarta Selatan",
  operating_hours: "Mon–Sun 10:00–20:00 WIB",
  contact_whatsapp: "",
  contact_email: "",
  instagram_url: "",
  youtube_url: "",
  tiktok_url: "",
  discord_url: "",
  coming_soon_mode: true,
};

export default function AdminSiteSettingsPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const isAdmin = profile?.role === "admin";

  const [form, setForm] = useState(DEFAULT_SETTINGS);
  const [usingLiveData, setUsingLiveData] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3000);
  };

  const fetchSettings = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    setRefreshing(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("site_settings")
        .select("*")
        .eq("id", "global")
        .maybeSingle();

      if (error) {
        setUsingLiveData(false);
        return;
      }

      if (data) {
        const s = data as SiteSettings;
        setForm({
          short_description: s.short_description || DEFAULT_SETTINGS.short_description,
          address: s.address || DEFAULT_SETTINGS.address,
          operating_hours: s.operating_hours || DEFAULT_SETTINGS.operating_hours,
          contact_whatsapp: s.contact_whatsapp || "",
          contact_email: s.contact_email || "",
          instagram_url: s.instagram_url || "",
          youtube_url: s.youtube_url || "",
          tiktok_url: s.tiktok_url || "",
          discord_url: s.discord_url || "",
          coming_soon_mode: s.coming_soon_mode ?? true,
        });
      }
      setUsingLiveData(true);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const handleChange = (
    key: keyof typeof DEFAULT_SETTINGS,
    value: string | boolean
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !user || !isSupabaseConfigured() || !usingLiveData) {
      showToast("Perubahan disimpan (Demo — jalankan migration site_settings)");
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("site_settings").upsert({
        id: "global",
        short_description: form.short_description.trim() || DEFAULT_SETTINGS.short_description,
        address: form.address.trim() || DEFAULT_SETTINGS.address,
        operating_hours: form.operating_hours.trim() || DEFAULT_SETTINGS.operating_hours,
        contact_whatsapp: form.contact_whatsapp.trim() || null,
        contact_email: form.contact_email.trim() || null,
        instagram_url: form.instagram_url.trim() || null,
        youtube_url: form.youtube_url.trim() || null,
        tiktok_url: form.tiktok_url.trim() || null,
        discord_url: form.discord_url.trim() || null,
        coming_soon_mode: form.coming_soon_mode,
        updated_by: user.id,
      });

      if (error) throw error;
      showToast("Informasi website & social media berhasil disimpan");
      window.dispatchEvent(new Event("tw:site-settings-updated"));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal menyimpan pengaturan website."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <AdminShell>
        {!authLoading && !isAdmin && isSupabaseConfigured() && (
          <div className="rounded-md bg-surface-container border border-primary/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-on-surface">
              Mode preview aktif. Masuk dengan akun ber-role <strong>admin</strong> untuk menyimpan perubahan informasi website langsung ke Supabase.
            </p>
            <Link
              href="/login?next=/admin/site-settings"
              className="px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider shrink-0 w-fit"
            >
              Login Admin
            </Link>
          </div>
        )}

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-outline pb-6">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted">
                <span
                  className={cn(
                    "w-1.5 h-1.5 rounded-full",
                    usingLiveData ? "bg-green-500 animate-pulse" : "bg-primary"
                  )}
                />
                {usingLiveData ? "Supabase Live" : "Demo Data"}
              </span>
              {isSupabaseConfigured() && (
                <button
                  type="button"
                  onClick={fetchSettings}
                  disabled={refreshing}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm bg-surface-container border border-outline hover:border-outline-strong text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface cursor-pointer"
                >
                  <RefreshCw className={cn("w-3 h-3", refreshing && "animate-spin")} />
                  Refresh
                </button>
              )}
            </div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
              SITE INFO &amp; SOCIAL MEDIA
            </h1>
            <p className="font-body text-body-md text-on-surface-muted">
              Atur deskripsi singkat website, link social media resmi Throttle Warriors, kontak, dan alamat basecamp yang tampil di footer.
            </p>
          </div>
        </div>

        {toast && (
          <div className="rounded bg-success/15 border border-success/40 px-4 py-2.5 text-sm text-green-400">
            {toast}
          </div>
        )}
        {errorMsg && (
          <div className="rounded bg-primary/15 border border-primary/40 px-4 py-2.5 text-sm text-primary">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Form Fields */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            <section className="bg-surface-container border border-primary/50 rounded-lg p-5 sm:p-6 flex items-center justify-between gap-4">
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-headline-sm uppercase text-on-surface">
                  Coming Soon Mode (Homepage Gate)
                </h2>
                <p className="text-xs text-on-surface-muted">
                  Jika aktif, pengunjung non-admin melihat halaman Coming Soon di homepage. Admin yang login tetap melihat homepage penuh.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={form.coming_soon_mode}
                onClick={() => handleChange("coming_soon_mode", !form.coming_soon_mode)}
                className={cn(
                  "px-4 py-2 rounded text-xs font-semibold uppercase tracking-wider shrink-0 cursor-pointer transition-colors",
                  form.coming_soon_mode
                    ? "bg-primary text-on-primary"
                    : "bg-success/20 border border-success/40 text-green-400"
                )}
              >
                {form.coming_soon_mode ? "Aktif (Locked)" : "Nonaktif (Live)"}
              </button>
            </section>

            <section className="bg-surface-container border border-outline rounded-lg p-5 sm:p-6 flex flex-col gap-4">
              <h2 className="font-headline text-headline-sm uppercase text-on-surface border-b border-outline pb-2">
                Web Short Description &amp; Alamat
              </h2>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm uppercase text-on-surface-muted">
                  Short Description (Footer)
                </span>
                <textarea
                  rows={3}
                  value={form.short_description}
                  onChange={(e) => handleChange("short_description", e.target.value)}
                  className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm uppercase text-on-surface-muted">
                  Alamat Basecamp
                </span>
                <textarea
                  rows={2}
                  value={form.address}
                  onChange={(e) => handleChange("address", e.target.value)}
                  placeholder="cth: Jl. Kemang Raya No. 12, Jakarta Selatan"
                  className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm uppercase text-on-surface-muted">
                  Jam Operasional
                </span>
                <input
                  type="text"
                  value={form.operating_hours}
                  onChange={(e) => handleChange("operating_hours", e.target.value)}
                  placeholder="Mon–Sun 10:00–20:00 WIB"
                  className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm uppercase text-on-surface-muted">
                    WhatsApp Kontak
                  </span>
                  <input
                    type="text"
                    value={form.contact_whatsapp}
                    onChange={(e) => handleChange("contact_whatsapp", e.target.value)}
                    placeholder="0812-xxxx-xxxx"
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm uppercase text-on-surface-muted">
                    Email Kontak
                  </span>
                  <input
                    type="email"
                    value={form.contact_email}
                    onChange={(e) => handleChange("contact_email", e.target.value)}
                    placeholder="hello@throttlewarriors.id"
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
                  />
                </label>
              </div>
            </section>

            <section className="bg-surface-container border border-outline rounded-lg p-5 sm:p-6 flex flex-col gap-4">
              <h2 className="font-headline text-headline-sm uppercase text-on-surface border-b border-outline pb-2">
                Social Media Throttle Warriors
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm uppercase text-on-surface-muted">
                    Instagram URL
                  </span>
                  <input
                    type="url"
                    value={form.instagram_url}
                    onChange={(e) => handleChange("instagram_url", e.target.value)}
                    placeholder="https://instagram.com/throttlewarriors"
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm uppercase text-on-surface-muted">
                    YouTube URL
                  </span>
                  <input
                    type="url"
                    value={form.youtube_url}
                    onChange={(e) => handleChange("youtube_url", e.target.value)}
                    placeholder="https://youtube.com/@throttlewarriors"
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm uppercase text-on-surface-muted">
                    TikTok URL
                  </span>
                  <input
                    type="url"
                    value={form.tiktok_url}
                    onChange={(e) => handleChange("tiktok_url", e.target.value)}
                    placeholder="https://tiktok.com/@throttlewarriors"
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm uppercase text-on-surface-muted">
                    Discord / Community Link
                  </span>
                  <input
                    type="url"
                    value={form.discord_url}
                    onChange={(e) => handleChange("discord_url", e.target.value)}
                    placeholder="https://discord.gg/..."
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="mt-2 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer w-fit disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                Simpan Pengaturan
              </button>
            </section>
          </div>

          {/* Live Preview */}
          <aside className="lg:col-span-5 bg-surface-deep border border-outline-strong rounded-lg p-5 flex flex-col gap-4 lg:sticky lg:top-24">
            <span className="font-label text-label-sm uppercase tracking-wider text-primary">
              Preview Footer
            </span>
            <p className="text-[13px] leading-5 text-on-surface-muted">
              {form.short_description}
            </p>
            <div className="pt-3 border-t border-outline flex flex-col gap-1.5 text-[13px] text-on-surface-muted">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-on-surface">
                Basecamp
              </h4>
              <p>
                {form.address}
                {form.operating_hours ? ` • ${form.operating_hours}` : ""}
              </p>
              {form.contact_whatsapp && <p>WA: {form.contact_whatsapp}</p>}
              {form.contact_email && <p>{form.contact_email}</p>}
            </div>
            {(form.instagram_url ||
              form.youtube_url ||
              form.tiktok_url ||
              form.discord_url) && (
              <div className="pt-3 border-t border-outline flex flex-wrap gap-2 text-xs uppercase tracking-wider">
                {form.instagram_url && (
                  <span className="px-2 py-1 rounded bg-surface-container border border-outline text-on-surface">
                    Instagram
                  </span>
                )}
                {form.youtube_url && (
                  <span className="px-2 py-1 rounded bg-surface-container border border-outline text-on-surface">
                    YouTube
                  </span>
                )}
                {form.tiktok_url && (
                  <span className="px-2 py-1 rounded bg-surface-container border border-outline text-on-surface">
                    TikTok
                  </span>
                )}
                {form.discord_url && (
                  <span className="px-2 py-1 rounded bg-surface-container border border-outline text-on-surface">
                    Discord
                  </span>
                )}
              </div>
            )}
          </aside>
        </form>
      </AdminShell>
      <Footer />
    </div>
  );
}
