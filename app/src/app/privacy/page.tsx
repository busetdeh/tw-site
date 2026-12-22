import Link from "next/link";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

export const metadata = {
  title: "Kebijakan Privasi — Throttle Warriors",
  description:
    "Bagaimana Throttle Warriors mengumpulkan, menggunakan, dan melindungi data akun, profil pilot, serta transaksi member.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 lg:px-6 py-10 lg:py-16 flex flex-col gap-8">
        <div className="border-b border-outline pb-6 flex flex-col gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            Legal • Throttle Warriors
          </span>
          <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
            Kebijakan Privasi
          </h1>
          <p className="text-xs text-on-surface-muted">Terakhir diperbarui: 23 Desember 2026</p>
        </div>

        <article className="space-y-6 text-sm leading-7 text-on-surface-muted">
          <section className="space-y-2">
            <h2 className="font-headline text-headline-sm uppercase text-on-surface">
              1. Data yang Kami Kumpulkan
            </h2>
            <p>
              Kami menyimpan email akun, callsign, nama lengkap, kota domisili, nomor WhatsApp (opsional untuk pembeli, wajib untuk penjual), data rig publik, serta informasi rekening pencairan bagi penjual terverifikasi.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-headline text-headline-sm uppercase text-on-surface">
              2. Keamanan &amp; Pembatasan Akses Data
            </h2>
            <p>
              Data sensitif seperti nomor WhatsApp, email, alamat pengiriman, dan rekening bank dilindungi dengan <strong>Row Level Security (RLS)</strong> di PostgreSQL/Supabase. Publik hanya dapat melihat profil pilot aman (callsign, kota, spesialisasi, dan rigs).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-headline text-headline-sm uppercase text-on-surface">
              3. Penggunaan Data Transaksi
            </h2>
            <p>
              Data transaksi digunakan untuk memproses pesanan, pengiriman barang, reservasi sewa alat streamer, verifikasi event check-in, dan pencairan dana penjual. Kami tidak menjual data pribadi member kepada pihak ketiga.
            </p>
          </section>
        </article>

        <div className="pt-6 border-t border-outline flex flex-wrap gap-4 text-xs uppercase font-semibold tracking-wider">
          <Link href="/terms" className="text-on-surface-muted hover:text-primary">
            Syarat &amp; Ketentuan →
          </Link>
          <Link href="/rental-policy" className="text-on-surface-muted hover:text-primary">
            Kebijakan Sewa &amp; Deposit →
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
