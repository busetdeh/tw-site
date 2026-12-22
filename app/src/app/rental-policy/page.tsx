import Link from "next/link";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

export const metadata = {
  title: "Kebijakan Sewa & Deposit — Throttle Warriors",
  description:
    "Aturan penyewaan alat streamer Throttle Warriors, deposit jaminan wajib, keterlambatan, dan prosedur refund.",
};

export default function RentalPolicyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 lg:px-6 py-10 lg:py-16 flex flex-col gap-8">
        <div className="border-b border-outline pb-6 flex flex-col gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            Rental Policy • Throttle Warriors
          </span>
          <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
            Kebijakan Sewa &amp; Deposit
          </h1>
          <p className="text-xs text-on-surface-muted">Terakhir diperbarui: 23 Desember 2026</p>
        </div>

        <article className="space-y-6 text-sm leading-7 text-on-surface-muted">
          <section className="space-y-2">
            <h2 className="font-headline text-headline-sm uppercase text-on-surface">
              1. Deposit Jaminan Wajib
            </h2>
            <p>
              Setiap penyewaan alat streamer Throttle Warriors wajib menyertakan deposit jaminan di awal transaksi bersamaan dengan biaya sewa harian. Total biaya dihitung dengan rumus: <strong>(Jumlah Hari × Tarif Harian) + Deposit Wajib</strong>.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-headline text-headline-sm uppercase text-on-surface">
              2. Anti-Double Booking &amp; Serah Terima
            </h2>
            <p>
              Slot tanggal yang sudah dibayar akan otomatis dikunci oleh sistem agar tidak dapat dipesan ulang oleh penyewa lain. Pengambilan dan pengembalian dapat dilakukan di Basecamp Throttle Warriors atau melalui kurir instan sesuai kesepakatan.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-headline text-headline-sm uppercase text-on-surface">
              3. Pengembalian Deposit (100% Refundable)
            </h2>
            <p>
              Deposit dikembalikan penuh dalam 1×24 jam kerja setelah admin memeriksa seluruh kelengkapan kabel, receiver, monitor, dan hardcase dalam kondisi baik tanpa kerusakan akibat kelalaian pemakaian.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-headline text-headline-sm uppercase text-on-surface">
              4. Keterlambatan &amp; Kerusakan
            </h2>
            <p>
              Keterlambatan pengembalian tanpa konfirmasi dikenakan denda sesuai tarif harian yang berlaku. Kerusakan fisik atau kehilangan komponen akan dipotong dari nominal deposit sesuai biaya perbaikan atau penggantian aktual.
            </p>
          </section>
        </article>

        <div className="pt-6 border-t border-outline flex flex-wrap gap-4 text-xs uppercase font-semibold tracking-wider">
          <Link href="/rentals" className="text-primary hover:underline">
            Lihat Unit Sewa →
          </Link>
          <Link href="/terms" className="text-on-surface-muted hover:text-primary">
            Syarat &amp; Ketentuan →
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
