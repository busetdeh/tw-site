"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Plus,
  Save,
  ShieldCheck,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  DEFAULT_BLOCKED_WORDS,
  DEFAULT_MODERATION_RULES,
  findBlockedWords,
  PRESET_PROFANITY_WORDS,
  PRESET_SARA_WORDS,
  PRESET_SPAM_SCAM_WORDS,
} from "@/lib/moderation-filter";
import type {
  CommunityModerationRules,
  ModerationActionMode,
} from "@/types/database";
import { cn } from "@/lib/utils";

const QUICK_PRESETS = [
  "adu domba",
  "rasis",
  "ujaran kebencian",
  "provokasi sara",
  "slot gacor",
  "judi online",
  "togel",
  "scam",
  "penipu",
];

const BULK_PRESETS = [
  { label: "+ Preset Anti-SARA", words: PRESET_SARA_WORDS },
  { label: "+ Preset Kata Kotor", words: PRESET_PROFANITY_WORDS },
  { label: "+ Preset Spam & Judol", words: PRESET_SPAM_SCAM_WORDS },
];

export function CommunityWordFilter() {
  const { user } = useAuth();
  const supabaseReady = isSupabaseConfigured();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [usingDemo, setUsingDemo] = useState(false);
  const [isEnabled, setIsEnabled] = useState(DEFAULT_MODERATION_RULES.is_enabled);
  const [actionMode, setActionMode] = useState<ModerationActionMode>(
    DEFAULT_MODERATION_RULES.action_mode
  );
  const [blockedWords, setBlockedWords] = useState<string[]>(DEFAULT_BLOCKED_WORDS);
  const [warningMessage, setWarningMessage] = useState(
    DEFAULT_MODERATION_RULES.warning_message
  );

  const [newWordInput, setNewWordInput] = useState("");
  const [testText, setTestText] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2500);
  };

  const loadRules = useCallback(async () => {
    if (!supabaseReady) {
      setUsingDemo(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("community_moderation_rules")
        .select("*")
        .eq("id", "global")
        .maybeSingle();

      if (error || !data) {
        setUsingDemo(Boolean(error));
        return;
      }

      const row = data as CommunityModerationRules;
      setUsingDemo(false);
      setIsEnabled(Boolean(row.is_enabled));
      setActionMode(row.action_mode === "block" ? "block" : "flag_warning");
      setBlockedWords(Array.isArray(row.blocked_words) ? row.blocked_words : []);
      setWarningMessage(
        row.warning_message || DEFAULT_MODERATION_RULES.warning_message
      );
    } finally {
      setLoading(false);
    }
  }, [supabaseReady]);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const addWords = (raw: string) => {
    const tokens = raw
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (tokens.length === 0) return;

    setBlockedWords((prev) => {
      const existing = new Set(prev.map((w) => w.toLowerCase()));
      const additions = tokens.filter((t) => !existing.has(t));
      return additions.length > 0 ? [...prev, ...additions] : prev;
    });
    setNewWordInput("");
  };

  const removeWord = (word: string) => {
    setBlockedWords((prev) => prev.filter((w) => w !== word));
  };

  const testMatches = useMemo(() => {
    if (!testText.trim()) return [];
    return findBlockedWords(testText, blockedWords);
  }, [testText, blockedWords]);

  const handleSave = async () => {
    if (!supabaseReady || usingDemo) {
      showToast(
        usingDemo
          ? "Jalankan migration 20261223_community_moderation_rules.sql dulu."
          : "Pengaturan Filter Tersimpan (Demo)"
      );
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("community_moderation_rules")
        .upsert({
          id: "global",
          is_enabled: isEnabled,
          action_mode: actionMode,
          blocked_words: blockedWords,
          warning_message:
            warningMessage.trim() || DEFAULT_MODERATION_RULES.warning_message,
          updated_by: user?.id ?? null,
          updated_at: new Date().toISOString(),
        });

      if (error) throw error;
      showToast("Filter Anti-SARA & Blacklisted Words tersimpan!");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal menyimpan aturan filter."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-12 flex items-center justify-center gap-2 text-sm text-on-surface-muted">
        <Loader2 className="w-4 h-4 animate-spin" />
        Memuat pengaturan filter kata...
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {toast && (
        <div className="px-4 py-2 rounded bg-secondary text-on-secondary text-xs font-semibold uppercase tracking-wider w-fit">
          {toast}
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded bg-surface-container border border-primary/60 text-sm text-primary">
          {errorMsg}
        </div>
      )}
      {usingDemo && (
        <div className="p-3 rounded bg-amber-500/10 border border-amber-500/40 text-xs text-amber-300 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Mode preview: jalankan migration{" "}
            <code className="font-mono">20261223_community_moderation_rules.sql</code>{" "}
            di Supabase SQL Editor agar aturan tersimpan permanen.
          </span>
        </div>
      )}

      {/* Status & Action Mode */}
      <section className="p-5 lg:p-6 rounded-lg bg-surface-container border border-outline flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-outline pb-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-headline-sm uppercase text-on-surface flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-primary" />
              Filter Anti-SARA &amp; Ujaran Kebencian
            </h2>
            <p className="text-xs text-on-surface-muted">
              Mendeteksi kata/frasa terlarang pada thread baru &amp; balasan, termasuk variasi huruf/angka (mis. 0/o, 4/a, 1/i).
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={isEnabled}
            onClick={() => setIsEnabled((prev) => !prev)}
            className={cn(
              "inline-flex items-center gap-2 px-4 py-2 rounded border text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors w-fit",
              isEnabled
                ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-400"
                : "bg-surface-deep border-outline text-on-surface-muted"
            )}
          >
            <span
              className={cn(
                "w-2 h-2 rounded-full",
                isEnabled ? "bg-emerald-400" : "bg-on-surface-muted"
              )}
            />
            {isEnabled ? "Filter Aktif" : "Filter Nonaktif"}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setActionMode("flag_warning")}
            className={cn(
              "p-4 rounded-md border text-left flex flex-col gap-1 transition-colors cursor-pointer",
              actionMode === "flag_warning"
                ? "bg-amber-500/10 border-amber-500/60"
                : "bg-surface-deep border-outline hover:border-outline-strong"
            )}
          >
            <span className="text-xs font-semibold uppercase tracking-wider text-on-surface">
              Auto Flag Warning (Rekomendasi)
            </span>
            <span className="text-xs text-on-surface-muted leading-5">
              Postingan tetap masuk ke daftar moderasi dengan badge Warning otomatis agar admin dapat meninjau sebelum menghapus.
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActionMode("block")}
            className={cn(
              "p-4 rounded-md border text-left flex flex-col gap-1 transition-colors cursor-pointer",
              actionMode === "block"
                ? "bg-primary/10 border-primary/60"
                : "bg-surface-deep border-outline hover:border-outline-strong"
            )}
          >
            <span className="text-xs font-semibold uppercase tracking-wider text-on-surface">
              Blokir Otomatis (Reject)
            </span>
            <span className="text-xs text-on-surface-muted leading-5">
              Postingan atau balasan langsung ditolak sebelum tayang di feed dan user diminta memperbaiki bahasanya.
            </span>
          </button>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="filter-warning-msg"
            className="font-label text-label-sm uppercase text-on-surface-muted"
          >
            Pesan Peringatan ke Pengguna
          </label>
          <textarea
            id="filter-warning-msg"
            rows={2}
            value={warningMessage}
            onChange={(e) => setWarningMessage(e.target.value)}
            className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
          />
        </div>
      </section>

      {/* Blacklisted Words */}
      <section className="p-5 lg:p-6 rounded-lg bg-surface-container border border-outline flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2 border-b border-outline pb-3">
          <h3 className="font-headline text-headline-sm uppercase text-on-surface">
            Blacklisted Words ({blockedWords.length})
          </h3>
          <span className="text-[11px] text-on-surface-muted">
            Pisahkan dengan koma untuk tambah banyak sekaligus
          </span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            addWords(newWordInput);
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            value={newWordInput}
            onChange={(e) => setNewWordInput(e.target.value)}
            placeholder="cth: adu domba, slot gacor, ujaran kebencian"
            className="flex-1 rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-secondary text-on-secondary hover:opacity-90 text-xs font-semibold uppercase tracking-wider cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Kata
          </button>
        </form>

        {/* Bulk Category Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-on-surface-muted mr-1">Tambah massal:</span>
          {BULK_PRESETS.map((bp) => (
            <button
              key={bp.label}
              type="button"
              onClick={() => addWords(bp.words.join(","))}
              className="px-2.5 py-1 rounded-sm bg-surface-deep border border-outline-strong hover:border-secondary text-[11px] font-semibold text-on-surface cursor-pointer transition-colors"
            >
              {bp.label} ({bp.words.length})
            </button>
          ))}
        </div>

        {/* Quick Presets */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-on-surface-muted mr-1">Preset cepat:</span>
          {QUICK_PRESETS.filter(
            (p) => !blockedWords.some((w) => w.toLowerCase() === p)
          ).map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => addWords(preset)}
              className="px-2 py-0.5 rounded-sm bg-surface-deep border border-outline hover:border-secondary text-[11px] text-on-surface-muted hover:text-on-surface cursor-pointer transition-colors"
            >
              + {preset}
            </button>
          ))}
        </div>

        {/* Active Words */}
        {blockedWords.length === 0 ? (
          <p className="text-xs text-on-surface-muted py-4 text-center border border-dashed border-outline rounded">
            Belum ada kata dalam daftar blacklist.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2 pt-1">
            {blockedWords.map((word) => (
              <span
                key={word}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-primary/10 border border-primary/40 text-xs font-medium text-on-surface"
              >
                {word}
                <button
                  type="button"
                  onClick={() => removeWord(word)}
                  aria-label={`Hapus ${word}`}
                  className="text-on-surface-muted hover:text-primary cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Live Tester */}
      <section className="p-5 lg:p-6 rounded-lg bg-surface-container border border-outline flex flex-col gap-3">
        <h3 className="font-headline text-headline-sm uppercase text-on-surface">
          Uji Filter Langsung
        </h3>
        <input
          type="text"
          value={testText}
          onChange={(e) => setTestText(e.target.value)}
          placeholder="Ketik contoh kalimat untuk mengecek apakah terdeteksi filter..."
          className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
        />
        {testText.trim() && (
          <div
            className={cn(
              "p-3 rounded text-xs flex items-center gap-2 border",
              testMatches.length > 0
                ? "bg-primary/10 border-primary/40 text-primary"
                : "bg-emerald-500/10 border-emerald-500/40 text-emerald-400"
            )}
          >
            {testMatches.length > 0 ? (
              <>
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  Terdeteksi kata terlarang:{" "}
                  <strong>{testMatches.join(", ")}</strong> (Aksi:{" "}
                  {actionMode === "block" ? "Blokir" : "Auto Flag Warning"})
                </span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Aman — tidak ada kata terlarang yang terdeteksi.</span>
              </>
            )}
          </div>
        )}
      </section>

      <div className="flex justify-end">
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors"
        >
          {saving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          Simpan Pengaturan Filter
        </button>
      </div>
    </div>
  );
}
