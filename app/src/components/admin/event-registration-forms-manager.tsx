"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Loader2, Plus, Trash2, Upload } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { deleteStorageRecord, uploadUserImage } from "@/lib/supabase/storage";
import { cn, formatRupiah } from "@/lib/utils";
import type {
  EventRegistrationForm,
  FormFieldType,
  RegistrationFormField,
} from "@/types/database";

export interface SimpleEventOption {
  id: string;
  title: string;
  isLive?: boolean;
}

interface FormRecord {
  id: string;
  name: string;
  eventId: string | null;
  fields: RegistrationFormField[];
  registrationFee: number;
  paymentEnabled: boolean;
  paymentMethods: string[];
  paymentInstructions: string;
  paymentQrUrl: string | null;
  isLive?: boolean;
}

const DEFAULT_FIELDS: RegistrationFormField[] = [
  { id: "f-callsign", label: "Pilot Callsign", type: "text", required: true, placeholder: "@YOUR_CALLSIGN" },
  { id: "f-vtx", label: "VTX System", type: "select", required: true, options: ["DJI O3 / O4", "HDZero", "Walksnail Avatar", "Analog 5.8GHz"] },
  { id: "f-wa", label: "Nomor WhatsApp", type: "tel", required: true, placeholder: "0812xxxxxxxx" },
];

const DEMO_FORMS: FormRecord[] = [
  {
    id: "form-demo-1",
    name: "Form Race Night Series Round 2",
    eventId: "evt-1",
    fields: [
      ...DEFAULT_FIELDS,
      { id: "f-class", label: "Kelas Lomba", type: "select", required: true, options: ['5" Spec Class', "Micro Whoop Open"] },
    ],
    registrationFee: 150000,
    paymentEnabled: true,
    paymentMethods: ["transfer", "qris"],
    paymentInstructions: "Transfer ke BCA 5420-8821-00 a.n. Throttle Warriors ID",
    paymentQrUrl: null,
  },
];

const PAYMENT_OPTIONS = [
  { id: "transfer", label: "Transfer Bank" },
  { id: "qris", label: "QRIS" },
  { id: "va", label: "Virtual Account" },
];

const FIELD_TYPES: { value: FormFieldType; label: string }[] = [
  { value: "text", label: "Text Singkat" },
  { value: "textarea", label: "Paragraf" },
  { value: "number", label: "Angka" },
  { value: "tel", label: "WhatsApp / HP" },
  { value: "email", label: "Email" },
  { value: "select", label: "Pilihan (Dropdown)" },
  { value: "checkbox", label: "Checkbox Setuju" },
];

export function EventRegistrationFormsManager({
  events,
  onSynced,
}: {
  events: SimpleEventOption[];
  onSynced?: () => void;
}) {
  const { user, profile } = useAuth();
  const isAdmin = profile?.role === "admin";

  const [forms, setForms] = useState<FormRecord[]>(DEMO_FORMS);
  const [usingLiveData, setUsingLiveData] = useState(false);

  // Builder state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [eventId, setEventId] = useState<string>("");
  const [fields, setFields] = useState<RegistrationFormField[]>(DEFAULT_FIELDS);
  const [paymentEnabled, setPaymentEnabled] = useState(false);
  const [registrationFee, setRegistrationFee] = useState("0");
  const [paymentMethods, setPaymentMethods] = useState<string[]>(["transfer", "qris"]);
  const [paymentInstructions, setPaymentInstructions] = useState("");
  const [qrFile, setQrFile] = useState<File | null>(null);
  const [existingQrUrl, setExistingQrUrl] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2500);
  };

  const fetchForms = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("event_registration_forms")
      .select("*")
      .order("created_at", { ascending: false });

    if (error || !data) {
      if (error) setUsingLiveData(false);
      return;
    }

    setForms(
      (data as EventRegistrationForm[]).map((f) => ({
        id: f.id,
        name: f.name,
        eventId: f.event_id,
        fields: Array.isArray(f.fields) ? f.fields : [],
        registrationFee: f.registration_fee,
        paymentEnabled: f.payment_enabled,
        paymentMethods: Array.isArray(f.payment_methods) ? f.payment_methods : ["transfer"],
        paymentInstructions: f.payment_instructions || "",
        paymentQrUrl: f.payment_qr_url,
        isLive: true,
      }))
    );
    setUsingLiveData(true);
  }, []);

  useEffect(() => {
    if (isAdmin) {
      fetchForms();
    }
  }, [isAdmin, fetchForms]);

  const resetBuilder = () => {
    setEditingId(null);
    setName("");
    setEventId("");
    setFields(DEFAULT_FIELDS.map((f) => ({ ...f })));
    setPaymentEnabled(false);
    setRegistrationFee("0");
    setPaymentMethods(["transfer", "qris"]);
    setPaymentInstructions("");
    setQrFile(null);
    setExistingQrUrl(null);
  };

  const handleEdit = (form: FormRecord) => {
    setEditingId(form.id);
    setName(form.name);
    setEventId(form.eventId || "");
    setFields(form.fields.length ? form.fields.map((f) => ({ ...f })) : DEFAULT_FIELDS.map((f) => ({ ...f })));
    setPaymentEnabled(form.paymentEnabled);
    setRegistrationFee(String(form.registrationFee));
    setPaymentMethods(form.paymentMethods);
    setPaymentInstructions(form.paymentInstructions);
    setExistingQrUrl(form.paymentQrUrl);
    setQrFile(null);
  };

  const handleAddField = () => {
    setFields((prev) => [
      ...prev,
      {
        id: `f-${Date.now()}`,
        label: "Pertanyaan Baru",
        type: "text",
        required: false,
        placeholder: "",
        options: [],
      },
    ]);
  };

  const handleUpdateField = (
    idx: number,
    patch: Partial<RegistrationFormField>
  ) => {
    setFields((prev) => prev.map((f, i) => (i === idx ? { ...f, ...patch } : f)));
  };

  const handleMoveField = (idx: number, dir: -1 | 1) => {
    setFields((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const handleRemoveField = (idx: number) => {
    setFields((prev) => prev.filter((_, i) => i !== idx));
  };

  const togglePaymentMethod = (id: string) => {
    setPaymentMethods((prev) =>
      prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setErrorMsg("Nama form registrasi wajib diisi.");
      return;
    }

    const chosenEventId = eventId || null;

    // 1-to-1 exclusivity check on client side as well
    if (chosenEventId) {
      const conflict = forms.find(
        (f) => f.eventId === chosenEventId && f.id !== editingId
      );
      if (conflict) {
        setErrorMsg(
          `Event tersebut sudah menggunakan form "${conflict.name}". Lepas atau pilih event lain.`
        );
        return;
      }
    }

    const feeVal = paymentEnabled ? Math.max(0, Number(registrationFee) || 0) : 0;
    const cleanedFields = fields
      .map((f) => ({
        ...f,
        label: f.label.trim() || "Pertanyaan",
        options:
          f.type === "select"
            ? (f.options ?? []).map((o) => o.trim()).filter(Boolean)
            : undefined,
      }));

    if (!user || !isAdmin || !isSupabaseConfigured()) {
      if (editingId) {
        setForms((prev) =>
          prev.map((f) =>
            f.id === editingId
              ? {
                  ...f,
                  name: cleanName,
                  eventId: chosenEventId,
                  fields: cleanedFields,
                  paymentEnabled,
                  registrationFee: feeVal,
                  paymentMethods,
                  paymentInstructions: paymentInstructions.trim(),
                }
              : f
          )
        );
        showToast("Form registrasi diperbarui (Demo)");
      } else {
        setForms((prev) => [
          {
            id: `form-${Date.now()}`,
            name: cleanName,
            eventId: chosenEventId,
            fields: cleanedFields,
            paymentEnabled,
            registrationFee: feeVal,
            paymentMethods,
            paymentInstructions: paymentInstructions.trim(),
            paymentQrUrl: null,
          },
          ...prev,
        ]);
        showToast("Form registrasi dibuat (Demo)");
      }
      resetBuilder();
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      let qrUrl = existingQrUrl;

      if (qrFile) {
        const uploaded = await uploadUserImage("gallery", user.id, qrFile, {
          maxWidth: 800,
          quality: 0.85,
        });
        qrUrl = uploaded.publicUrl;
      }

      const payload = {
        name: cleanName,
        event_id: chosenEventId,
        fields: cleanedFields,
        registration_fee: feeVal,
        payment_enabled: paymentEnabled,
        payment_methods: paymentMethods.length > 0 ? paymentMethods : ["transfer"],
        payment_instructions: paymentInstructions.trim() || null,
        payment_qr_url: qrUrl,
      };

      const existing = forms.find((f) => f.id === editingId);
      if (editingId && existing?.isLive) {
        const { error } = await supabase
          .from("event_registration_forms")
          .update(payload)
          .eq("id", editingId);
        if (error) throw error;
        showToast("Form registrasi diperbarui");
      } else {
        const { error } = await supabase
          .from("event_registration_forms")
          .insert(payload);
        if (error) throw error;
        showToast("Form registrasi dibuat");
      }

      // Sync registration_fee back to the linked event so /events displays the same price
      if (chosenEventId) {
        await supabase
          .from("events")
          .update({ registration_fee: feeVal })
          .eq("id", chosenEventId);
        onSynced?.();
      }

      resetBuilder();
      await fetchForms();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal menyimpan form registrasi.";
      setErrorMsg(
        msg.includes("duplicate key") || msg.includes("unique")
          ? "Event ini sudah memiliki form registrasi lain (1 form = 1 event)."
          : msg
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (form: FormRecord) => {
    if (!form.isLive || !isAdmin || !isSupabaseConfigured()) {
      setForms((prev) => prev.filter((f) => f.id !== form.id));
      if (editingId === form.id) resetBuilder();
      showToast("Form dihapus (Demo)");
      return;
    }

    try {
      const result = await deleteStorageRecord("event_registration_forms", form.id);
      setForms((prev) => prev.filter((f) => f.id !== form.id));
      if (editingId === form.id) resetBuilder();
      showToast(result.warning || "Form dihapus");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus form.");
    }
  };

  const getEventTitle = (id: string | null) => {
    if (!id) return null;
    return events.find((e) => e.id === id)?.title || "Event";
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Builder Card */}
      <section className="bg-surface-container border border-outline-strong rounded-lg p-6 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline pb-3">
          <div>
            <h2 className="font-headline text-headline-sm uppercase text-on-surface">
              {editingId ? "EDIT FORM REGISTRASI" : "BUAT FORM REGISTRASI EVENT"}
            </h2>
            <p className="text-xs text-on-surface-muted">
              1 Form hanya bisa dipasang pada 1 Event. Setelah dipilih, form tersebut tidak dapat dipakai ulang oleh event lain.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-sm bg-surface border border-outline text-[10px] font-semibold uppercase text-on-surface-muted">
              {usingLiveData ? "Supabase Live" : "Demo / Run Migration"}
            </span>
            {toast && (
              <span className="px-2.5 py-1 rounded-sm bg-secondary text-on-secondary font-label text-label-sm uppercase">
                {toast}
              </span>
            )}
          </div>
        </div>

        {errorMsg && (
          <div role="alert" className="p-3 rounded bg-surface border border-primary/60 text-xs text-primary">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSave} className="flex flex-col gap-6">
          {/* Basic Info & Exclusive Event Assignment */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1 font-label text-label-sm uppercase text-on-surface-muted">
              Nama Form Registrasi
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="cth: Form TW Night Series Round 3"
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2 normal-case"
              />
            </label>

            <label className="flex flex-col gap-1 font-label text-label-sm uppercase text-on-surface-muted">
              Assign ke Event (Eksklusif 1-to-1)
              <select
                value={eventId}
                onChange={(e) => setEventId(e.target.value)}
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2 normal-case"
              >
                <option value="">— Belum dipasang (Draft / Tersedia) —</option>
                {events.map((ev) => {
                  const usedBy = forms.find(
                    (f) => f.eventId === ev.id && f.id !== editingId
                  );
                  return (
                    <option key={ev.id} value={ev.id} disabled={Boolean(usedBy)}>
                      {ev.title}
                      {usedBy ? ` (Sudah pakai: ${usedBy.name})` : ""}
                    </option>
                  );
                })}
              </select>
            </label>
          </div>

          {/* Dynamic Field Builder */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-sm uppercase text-on-surface">
                Custom Fields ({fields.length})
              </span>
              <button
                type="button"
                onClick={handleAddField}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-secondary text-on-surface hover:bg-secondary hover:text-on-secondary text-xs font-semibold uppercase cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Field
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {fields.map((field, idx) => (
                <div
                  key={field.id}
                  className="rounded-md bg-surface-deep border border-outline p-3 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
                >
                  <div className="md:col-span-4">
                    <input
                      type="text"
                      value={field.label}
                      onChange={(e) => handleUpdateField(idx, { label: e.target.value })}
                      placeholder="Label pertanyaan"
                      className="w-full rounded bg-surface border border-outline text-xs text-on-surface px-2.5 py-2"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <select
                      value={field.type}
                      onChange={(e) =>
                        handleUpdateField(idx, { type: e.target.value as FormFieldType })
                      }
                      className="w-full rounded bg-surface border border-outline text-xs text-on-surface px-2.5 py-2"
                    >
                      {FIELD_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-3">
                    {field.type === "select" ? (
                      <input
                        type="text"
                        value={(field.options ?? []).join(", ")}
                        onChange={(e) =>
                          handleUpdateField(idx, {
                            options: e.target.value.split(","),
                          })
                        }
                        placeholder="Opsi pisah koma: A, B, C"
                        className="w-full rounded bg-surface border border-outline text-xs text-on-surface px-2.5 py-2"
                      />
                    ) : (
                      <label className="inline-flex items-center gap-2 text-xs text-on-surface-muted cursor-pointer">
                        <input
                          type="checkbox"
                          checked={field.required}
                          onChange={(e) =>
                            handleUpdateField(idx, { required: e.target.checked })
                          }
                          className="rounded bg-surface border-outline text-primary focus:ring-0"
                        />
                        Wajib diisi
                      </label>
                    )}
                  </div>
                  <div className="md:col-span-2 flex items-center justify-end gap-1">
                    {field.type === "select" && (
                      <label
                        title="Wajib diisi"
                        className="inline-flex items-center gap-1 text-[11px] text-on-surface-muted mr-1 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={field.required}
                          onChange={(e) =>
                            handleUpdateField(idx, { required: e.target.checked })
                          }
                          className="rounded bg-surface border-outline text-primary focus:ring-0"
                        />
                        Req
                      </label>
                    )}
                    <button
                      type="button"
                      onClick={() => handleMoveField(idx, -1)}
                      aria-label="Move up"
                      className="p-1.5 rounded border border-outline text-on-surface-muted hover:text-on-surface cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveField(idx, 1)}
                      aria-label="Move down"
                      className="p-1.5 rounded border border-outline text-on-surface-muted hover:text-on-surface cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveField(idx)}
                      aria-label="Remove field"
                      className="p-1.5 rounded border border-outline text-primary hover:bg-primary hover:text-on-primary cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Pricing & Payment Section */}
          <div className="rounded-md bg-surface-deep border border-outline p-4 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase text-on-surface">
                Biaya Registrasi &amp; Pembayaran
              </span>
              <label className="inline-flex items-center gap-2 text-xs text-on-surface cursor-pointer">
                <input
                  type="checkbox"
                  checked={paymentEnabled}
                  onChange={(e) => setPaymentEnabled(e.target.checked)}
                  className="rounded bg-surface border-outline text-primary focus:ring-0"
                />
                <span>Event Berbayar (Aktifkan Pembayaran)</span>
              </label>
            </div>

            {paymentEnabled && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                <label className="flex flex-col gap-1 font-label text-label-sm uppercase text-on-surface-muted">
                  Harga Registrasi (Rp)
                  <input
                    type="number"
                    min={0}
                    required
                    value={registrationFee}
                    onChange={(e) => setRegistrationFee(e.target.value)}
                    placeholder="150000"
                    className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2 tabular-nums"
                  />
                </label>

                <div className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm uppercase text-on-surface-muted">
                    Metode Pembayaran Aktif
                  </span>
                  <div className="flex flex-wrap gap-3 pt-1">
                    {PAYMENT_OPTIONS.map((opt) => (
                      <label key={opt.id} className="inline-flex items-center gap-1.5 text-xs text-on-surface cursor-pointer">
                        <input
                          type="checkbox"
                          checked={paymentMethods.includes(opt.id)}
                          onChange={() => togglePaymentMethod(opt.id)}
                          className="rounded bg-surface border-outline text-primary focus:ring-0"
                        />
                        {opt.label}
                      </label>
                    ))}
                  </div>
                </div>

                <label className="md:col-span-2 flex flex-col gap-1 font-label text-label-sm uppercase text-on-surface-muted">
                  Instruksi Pembayaran (No. Rekening / Info Konfirmasi)
                  <textarea
                    rows={2}
                    value={paymentInstructions}
                    onChange={(e) => setPaymentInstructions(e.target.value)}
                    placeholder="cth: Transfer ke BCA 5420-8821-00 a.n. Throttle Warriors ID lalu upload bukti bayar."
                    className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2 normal-case"
                  />
                </label>

                {isAdmin && (
                  <div className="md:col-span-2 flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded border border-outline-strong bg-surface hover:border-secondary text-xs text-on-surface cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{qrFile ? qrFile.name : existingQrUrl ? "Ganti Gambar QRIS" : "Upload Gambar QRIS (WebP)"}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => setQrFile(e.target.files?.[0] ?? null)}
                        className="sr-only"
                      />
                    </label>
                    <span className="text-[11px] text-on-surface-muted">
                      Rekomendasi: <strong className="text-on-surface">800 × 800 px</strong> (1:1, jelas &amp; mudah discan)
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={resetBuilder}
              className="px-4 py-2 rounded border border-outline-strong text-xs font-semibold uppercase text-on-surface-muted hover:text-on-surface cursor-pointer"
            >
              Reset
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-6 py-2 rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {editingId ? "Update Form" : "Simpan Form Registrasi"}
            </button>
          </div>
        </form>
      </section>

      {/* Saved Forms Table */}
      <div className="bg-surface-container border border-outline rounded-lg overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-outline bg-surface-container-high">
              <th className="px-6 py-4 font-label text-label-sm uppercase text-on-surface-muted">Nama Form</th>
              <th className="px-4 py-4 font-label text-label-sm uppercase text-on-surface-muted">Status Event (1-to-1)</th>
              <th className="px-4 py-4 font-label text-label-sm uppercase text-on-surface-muted">Biaya &amp; Field</th>
              <th className="px-6 py-4 font-label text-label-sm uppercase text-on-surface-muted text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline">
            {forms.map((form) => {
              const eventTitle = getEventTitle(form.eventId);
              return (
                <tr key={form.id} className="hover:bg-surface-container-high/50">
                  <td className="px-6 py-4 font-title text-title-md text-on-surface">
                    {form.name}
                  </td>
                  <td className="px-4 py-4">
                    <span
                      className={cn(
                        "px-2 py-1 rounded-sm text-xs font-semibold uppercase whitespace-nowrap",
                        eventTitle
                          ? "bg-primary/20 border border-primary/50 text-primary"
                          : "bg-tertiary border border-outline-strong text-on-surface-muted"
                      )}
                    >
                      {eventTitle ? `Terkunci: ${eventTitle}` : "Tersedia"}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-sm tabular-nums whitespace-nowrap">
                    <span className="text-on-surface font-medium">
                      {form.paymentEnabled && form.registrationFee > 0
                        ? formatRupiah(form.registrationFee)
                        : "Gratis"}
                    </span>
                    <span className="text-on-surface-muted text-xs ml-2">
                      • {form.fields.length} field
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleEdit(form)}
                        className="px-3 py-1.5 rounded border border-outline-strong hover:border-secondary text-on-surface font-label text-label-sm uppercase cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(form)}
                        className="px-3 py-1.5 rounded border border-outline-strong hover:border-primary text-on-surface-muted hover:text-on-surface font-label text-label-sm uppercase cursor-pointer"
                      >
                        Hapus
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
