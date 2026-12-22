import Link from "next/link";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

export const metadata = {
  title: "Syarat & Ketentuan — Throttle Warriors",
  description:
    "Syarat dan ketentuan penggunaan platform komunitas, marketplace C2C, dan penyewaan gear Throttle Warriors.",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 lg:px-6 py-10 lg:py-16 flex flex-col gap-8">
        <div className="border-b border-outline pb-6 flex flex-col gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            Legal • Throttle Warriors
          </span>
          <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
            Syarat &amp; Ketentuan
          </h1>
          <p className="text-xs text-on-surface-muted">Terakhir diperbarui: 23 Desember 2026</p>
        </div>

        <article className="space-y-6 text-sm leading-7 text-on-surface-muted">
          <section className="space-y-2">
            <h2 className="font-headline text-headline-sm uppercase text-on-surface">
              1. Keanggotaan Gratis &amp; Akun Pilot
            </h2>
            <p>
              Keanggotaan di Throttle Warriors 100% gratis. Setiap member wajib menjaga kerahasiaan akun serta menggunakan callsign yang sopan dan tidak melanggar hak pihak lain.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-headline text-headline-sm uppercase text-on-surface">
              2. Ketentuan Marketplace &amp; Moderasi Listing
            </h2>
            <p>
              Setiap barang baru maupun bekas yang diunggah oleh member akan melalui proses moderasi admin sebelum tampil publik. Penjual wajib melengkapi nomor WhatsApp aktif, kota asal pengiriman, dan rekening pencairan dana.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-headline text-headline-sm uppercase text-on-surface">
              3. Sistem Escrow, Biaya Layanan &amp; Pencairan Dana
            </h2>
            <p>
              Pembayaran pembeli ditahan sementara oleh platform hingga barang diterima dan transaksi selesai (konfirmasi manual pembeli atau otomatis H+3 setelah status <em>delivered</em>). Biaya layanan platform dipotong sesuai pengaturan aktif di dashboard admin sebelum dana bersih dicairkan ke penjual.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-headline text-headline-sm uppercase text-on-surface">
              4. Sengketa &amp; Pembatalan Order
            </h2>
            <p>
              Jika barang yang diterima tidak sesuai deskripsi, pembeli berhak mengajukan sengketa sebelum dana dilepaskan ke penjual. Pesanan yang belum dibayar lebih dari 24 jam akan otomatis kedaluwarsa.
            </p>
          </section>
        </article>

        <div className="pt-6 border-t border-outline flex flex-wrap gap-4 text-xs uppercase font-semibold tracking-wider">
          <Link href="/privacy" className="text-on-surface-muted hover:text-primary">
            Kebijakan Privasi →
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
