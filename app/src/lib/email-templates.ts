export interface TwEmailRenderOptions {
  badge?: string;
  title: string;
  greeting?: string;
  intro: string;
  details?: { label: string; value: string }[];
  note?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  accentColor?: string;
}

const DEFAULT_APP_URL = (
  process.env.NEXT_PUBLIC_APP_URL || "https://www.throttlewarriors.com"
).replace(/\/+$/, "");

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatIdr(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function renderTwEmail(opts: TwEmailRenderOptions): {
  html: string;
  text: string;
} {
  const accent = opts.accentColor || "#e11d48";
  const detailsRows = (opts.details || [])
    .map(
      (d) => `
      <tr>
        <td style="padding:8px 0;color:#9ca3af;font-size:12px;text-transform:uppercase;letter-spacing:0.04em;border-bottom:1px solid #26262a;">${escapeHtml(d.label)}</td>
        <td style="padding:8px 0;color:#f3f4f6;font-size:13px;font-weight:600;text-align:right;border-bottom:1px solid #26262a;">${escapeHtml(d.value)}</td>
      </tr>`
    )
    .join("");

  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(opts.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#0b0b0d;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#e5e7eb;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b0b0d;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#141417;border:1px solid #27272a;border-radius:10px;overflow:hidden;">
          <tr>
            <td style="padding:20px 24px;border-bottom:1px solid #27272a;background-color:#101012;">
              <span style="font-size:15px;font-weight:800;letter-spacing:0.08em;color:#ffffff;text-transform:uppercase;">
                THROTTLE <span style="color:${accent};">WARRIORS</span>
              </span>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 24px;">
              ${
                opts.badge
                  ? `<div style="display:inline-block;margin-bottom:12px;padding:4px 10px;border-radius:4px;background-color:${accent}22;border:1px solid ${accent}66;color:${accent};font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;">${escapeHtml(opts.badge)}</div>`
                  : ""
              }
              <h1 style="margin:0 0 12px 0;font-size:20px;line-height:1.3;color:#ffffff;font-weight:700;">${escapeHtml(opts.title)}</h1>
              ${
                opts.greeting
                  ? `<p style="margin:0 0 10px 0;font-size:14px;line-height:1.6;color:#d1d5db;">${escapeHtml(opts.greeting)}</p>`
                  : ""
              }
              <p style="margin:0 0 20px 0;font-size:14px;line-height:1.6;color:#d1d5db;">${escapeHtml(opts.intro)}</p>
              ${
                detailsRows
                  ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 20px 0;background-color:#0f0f12;border:1px solid #26262a;border-radius:8px;padding:8px 16px;">${detailsRows}</table>`
                  : ""
              }
              ${
                opts.note
                  ? `<div style="margin:0 0 20px 0;padding:12px 14px;border-radius:6px;background-color:#1c1917;border-left:3px solid ${accent};font-size:13px;line-height:1.5;color:#f3f4f6;">${escapeHtml(opts.note)}</div>`
                  : ""
              }
              ${
                opts.ctaLabel && opts.ctaUrl
                  ? `<div style="margin-top:8px;">
                      <a href="${escapeHtml(opts.ctaUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 22px;border-radius:6px;background-color:${accent};color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;">${escapeHtml(opts.ctaLabel)}</a>
                    </div>`
                  : ""
              }
            </td>
          </tr>
          <tr>
            <td style="padding:16px 24px;border-top:1px solid #27272a;background-color:#101012;font-size:11px;color:#71717a;line-height:1.5;">
              Email ini dikirim otomatis oleh sistem Throttle Warriors.<br />
              <a href="${DEFAULT_APP_URL}" style="color:#a1a1aa;text-decoration:underline;">${DEFAULT_APP_URL}</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textParts = [
    "THROTTLE WARRIORS",
    opts.badge ? `[${opts.badge}]` : "",
    opts.title,
    opts.greeting || "",
    opts.intro,
    ...(opts.details || []).map((d) => `${d.label}: ${d.value}`),
    opts.note || "",
    opts.ctaLabel && opts.ctaUrl ? `${opts.ctaLabel}: ${opts.ctaUrl}` : "",
  ].filter(Boolean);

  return { html, text: textParts.join("\n\n") };
}

export function orderCreatedBuyerEmail(params: {
  buyerName: string;
  orderNumber: string;
  totalAmount: number;
  paymentMethod: string;
  hasProof: boolean;
}) {
  const receiptUrl = `${DEFAULT_APP_URL}/orders/status/${encodeURIComponent(params.orderNumber)}`;
  return {
    subject: `Order #${params.orderNumber} Diterima — Menunggu Validasi Admin`,
    ...renderTwEmail({
      badge: "Order Diterima",
      title: `Terima Kasih, ${params.buyerName}!`,
      intro: params.hasProof
        ? "Pembayaran dan bukti transaksi Anda sudah kami terima dan sedang diproses untuk divalidasi oleh admin Throttle Warriors secepatnya."
        : "Pesanan Anda berhasil dibuat. Silakan selesaikan pembayaran dan unggah bukti transaksi melalui halaman Order Receipt.",
      details: [
        { label: "Nomor Order", value: `#${params.orderNumber}` },
        { label: "Metode Bayar", value: params.paymentMethod.toUpperCase() },
        { label: "Total Tagihan", value: formatIdr(params.totalAmount) },
        { label: "Status", value: params.hasProof ? "Menunggu Validasi" : "Menunggu Pembayaran" },
      ],
      ctaLabel: "Lihat Status Order",
      ctaUrl: receiptUrl,
      accentColor: "#f59e0b",
    }),
  };
}

export function orderCreatedAdminEmail(params: {
  buyerName: string;
  buyerWhatsapp: string;
  orderNumber: string;
  totalAmount: number;
  paymentMethod: string;
  hasProof: boolean;
}) {
  return {
    subject: `[Order Baru] #${params.orderNumber} — ${formatIdr(params.totalAmount)}`,
    ...renderTwEmail({
      badge: "Order Baru Masuk",
      title: `Pesanan Baru #${params.orderNumber}`,
      intro: params.hasProof
        ? "Ada pesanan baru lengkap dengan bukti pembayaran yang menunggu persetujuan admin."
        : "Ada pesanan baru masuk di Throttle Warriors.",
      details: [
        { label: "Pembeli", value: params.buyerName },
        { label: "WhatsApp", value: params.buyerWhatsapp || "—" },
        { label: "Metode Bayar", value: params.paymentMethod.toUpperCase() },
        { label: "Total", value: formatIdr(params.totalAmount) },
      ],
      ctaLabel: "Review di Admin Orders",
      ctaUrl: `${DEFAULT_APP_URL}/admin/orders`,
      accentColor: "#10b981",
    }),
  };
}

export function orderApprovedEmail(params: {
  buyerName: string;
  orderNumber: string;
  totalAmount: number;
  isSelfPickup: boolean;
}) {
  const receiptUrl = `${DEFAULT_APP_URL}/orders/status/${encodeURIComponent(params.orderNumber)}`;
  return {
    subject: `Pembayaran Disetujui — Order #${params.orderNumber}`,
    ...renderTwEmail({
      badge: "Pembayaran Lunas",
      title: `Pembayaran #${params.orderNumber} Telah Disetujui`,
      greeting: `Halo ${params.buyerName},`,
      intro: params.isSelfPickup
        ? "Pembayaran Anda sudah terverifikasi lunas. Pesanan Anda sedang disiapkan di Office / Basecamp Throttle Warriors. Tunjukkan QR Code pada halaman Order Receipt saat pengambilan barang."
        : "Pembayaran Anda sudah terverifikasi lunas. Pesanan Anda sedang kami proses dan segera dikirimkan ke alamat tujuan.",
      details: [
        { label: "Nomor Order", value: `#${params.orderNumber}` },
        { label: "Total Dibayar", value: formatIdr(params.totalAmount) },
        {
          label: "Metode Pengiriman",
          value: params.isSelfPickup ? "Self-Pickup (Office TW)" : "Pengiriman Kurir",
        },
      ],
      ctaLabel: params.isSelfPickup ? "Buka QR Code Pickup" : "Lacak Pesanan",
      ctaUrl: receiptUrl,
      accentColor: "#10b981",
    }),
  };
}

export function orderRejectedEmail(params: {
  buyerName: string;
  orderNumber: string;
  reason?: string | null;
}) {
  const receiptUrl = `${DEFAULT_APP_URL}/orders/status/${encodeURIComponent(params.orderNumber)}`;
  return {
    subject: `Pembayaran Ditolak — Order #${params.orderNumber}`,
    ...renderTwEmail({
      badge: "Pembayaran Ditolak",
      title: `Pembayaran #${params.orderNumber} Belum Dapat Diverifikasi`,
      greeting: `Halo ${params.buyerName},`,
      intro: "Mohon maaf, admin Throttle Warriors belum dapat menyetujui bukti transaksi Anda.",
      note:
        params.reason?.trim() ||
        "Alasan: Bukti transaksi tidak valid atau nominal tidak sesuai dengan total tagihan.",
      ctaLabel: "Lihat Detail Order",
      ctaUrl: receiptUrl,
      accentColor: "#e11d48",
    }),
  };
}

export function orderShippedEmail(params: {
  buyerName: string;
  orderNumber: string;
  courier: string;
  trackingNumber: string;
  trackingUrl?: string | null;
}) {
  const receiptUrl = `${DEFAULT_APP_URL}/orders/status/${encodeURIComponent(params.orderNumber)}`;
  return {
    subject: `Pesanan Dikirim — Order #${params.orderNumber} (${params.trackingNumber})`,
    ...renderTwEmail({
      badge: "Pesanan Dikirim",
      title: `Order #${params.orderNumber} Sudah Dalam Perjalanan`,
      greeting: `Halo ${params.buyerName},`,
      intro: "Pesanan Anda telah diserahkan ke jasa kurir. Anda dapat melacak posisi paket menggunakan nomor resi berikut.",
      details: [
        { label: "Nomor Order", value: `#${params.orderNumber}` },
        { label: "Kurir", value: params.courier },
        { label: "Nomor Resi", value: params.trackingNumber },
      ],
      ctaLabel: params.trackingUrl ? "Lacak Paket di Kurir" : "Lihat Status Order",
      ctaUrl: params.trackingUrl || receiptUrl,
      accentColor: "#3b82f6",
    }),
  };
}

export function orderCompletedEmail(params: {
  buyerName: string;
  orderNumber: string;
  isSelfPickup: boolean;
}) {
  const receiptUrl = `${DEFAULT_APP_URL}/orders/status/${encodeURIComponent(params.orderNumber)}`;
  return {
    subject: `Pesanan Selesai — Order #${params.orderNumber}`,
    ...renderTwEmail({
      badge: "Selesai",
      title: params.isSelfPickup
        ? `Pickup #${params.orderNumber} Selesai`
        : `Order #${params.orderNumber} Telah Selesai`,
      greeting: `Halo ${params.buyerName},`,
      intro: params.isSelfPickup
        ? "Pengambilan barang di Office / Basecamp Throttle Warriors telah dikonfirmasi selesai. Selamat terbang!"
        : "Pesanan Anda telah dikonfirmasi selesai. Terima kasih telah berbelanja di Throttle Warriors!",
      ctaLabel: "Lihat Receipt",
      ctaUrl: receiptUrl,
      accentColor: "#10b981",
    }),
  };
}

const RENTAL_STATUS_COPY: Record<
  string,
  { badge: string; title: string; intro: string; accent: string }
> = {
  picked_up: {
    badge: "Unit Diserahkan",
    title: "Serah Terima Unit Rental Berhasil",
    intro: "Unit sewa telah diserahkan kepada Anda. Mohon jaga kondisi unit dan kembalikan sesuai tanggal akhir sewa.",
    accent: "#10b981",
  },
  returned: {
    badge: "Unit Dikembalikan",
    title: "Pengembalian Unit Rental Diterima",
    intro: "Unit sewa telah kami terima kembali. Tim admin akan memeriksa kelengkapan unit sebelum memproses pengembalian deposit.",
    accent: "#3b82f6",
  },
  deposit_refunded: {
    badge: "Deposit Dikembalikan",
    title: "Deposit Rental Telah Direfund",
    intro: "Pemeriksaan unit selesai dan deposit jaminan Anda telah diproses untuk dikembalikan. Terima kasih telah menyewa di Throttle Warriors!",
    accent: "#10b981",
  },
  deposit_forfeited: {
    badge: "Info Deposit",
    title: "Pembaruan Status Deposit Rental",
    intro: "Terdapat potongan/penahanan pada deposit jaminan Anda terkait pemeriksaan unit. Silakan hubungi admin Throttle Warriors untuk detail lebih lanjut.",
    accent: "#e11d48",
  },
};

export function rentalStatusEmail(params: {
  renterName: string;
  gearName: string;
  startDate: string;
  endDate: string;
  status: string;
}) {
  const copy = RENTAL_STATUS_COPY[params.status] || {
    badge: "Update Rental",
    title: "Pembaruan Status Booking Rental",
    intro: `Status booking Anda telah diperbarui menjadi: ${params.status}.`,
    accent: "#f59e0b",
  };
  return {
    subject: `${copy.title} — ${params.gearName}`,
    ...renderTwEmail({
      badge: copy.badge,
      title: copy.title,
      greeting: `Halo ${params.renterName},`,
      intro: copy.intro,
      details: [
        { label: "Unit Gear", value: params.gearName },
        { label: "Periode Sewa", value: `${params.startDate} – ${params.endDate}` },
        { label: "Status Terbaru", value: params.status.replace(/_/g, " ").toUpperCase() },
      ],
      ctaLabel: "Lihat Jadwal Rental",
      ctaUrl: `${DEFAULT_APP_URL}/rentals`,
      accentColor: copy.accent,
    }),
  };
}

export function eventRegistrationEmail(params: {
  participantName: string;
  eventTitle: string;
  eventDate?: string | null;
  eventLocation?: string | null;
  ticketCode: string;
}) {
  return {
    subject: `Tiket Event Dikonfirmasi — ${params.eventTitle} (${params.ticketCode})`,
    ...renderTwEmail({
      badge: "Tiket Event",
      title: `Registrasi ${params.eventTitle} Berhasil!`,
      greeting: `Halo ${params.participantName},`,
      intro: "Pendaftaran event Anda telah kami terima. Simpan kode tiket di bawah untuk proses check-in QR di lokasi acara.",
      details: [
        { label: "Event", value: params.eventTitle },
        { label: "Kode Tiket", value: params.ticketCode },
        ...(params.eventDate ? [{ label: "Tanggal", value: params.eventDate }] : []),
        ...(params.eventLocation ? [{ label: "Lokasi", value: params.eventLocation }] : []),
      ],
      ctaLabel: "Lihat Event",
      ctaUrl: `${DEFAULT_APP_URL}/events`,
      accentColor: "#10b981",
    }),
  };
}

export function repairBookingEmail(params: {
  pilotName: string;
  bookingCode: string;
  serviceType: string;
  scheduledAt?: string | null;
  status: string;
  estimatedFee?: number;
}) {
  const isNew = params.status === "booked";
  const statusMap: Record<string, { badge: string; title: string; accent: string }> = {
    booked: { badge: "Booking Diterima", title: `Booking Repair #${params.bookingCode} Diterima`, accent: "#f59e0b" },
    in_progress: { badge: "Sedang Dikerjakan", title: `Rig Anda Sedang Ditangani (#${params.bookingCode})`, accent: "#3b82f6" },
    done: { badge: "Selesai", title: `Repair #${params.bookingCode} Selesai!`, accent: "#10b981" },
    cancelled: { badge: "Dibatalkan", title: `Booking Repair #${params.bookingCode} Dibatalkan`, accent: "#e11d48" },
  };
  const copy = statusMap[params.status] || {
    badge: "Update Repair",
    title: `Update Booking #${params.bookingCode}`,
    accent: "#f59e0b",
  };
  return {
    subject: copy.title,
    ...renderTwEmail({
      badge: copy.badge,
      title: copy.title,
      greeting: `Halo ${params.pilotName},`,
      intro: isNew
        ? "Permintaan servis / coaching FPV Anda telah masuk. Tim teknisi Throttle Warriors akan segera mengonfirmasi jadwal."
        : `Status booking servis Anda telah diperbarui menjadi: ${params.status.replace(/_/g, " ").toUpperCase()}.`,
      details: [
        { label: "Kode Booking", value: params.bookingCode },
        { label: "Layanan", value: params.serviceType },
        ...(params.scheduledAt ? [{ label: "Jadwal", value: params.scheduledAt }] : []),
        ...(params.estimatedFee ? [{ label: "Estimasi Biaya", value: formatIdr(params.estimatedFee) }] : []),
      ],
      ctaLabel: "Lihat Repair Booking",
      ctaUrl: `${DEFAULT_APP_URL}/repair-booking`,
      accentColor: copy.accent,
    }),
  };
}

export function productModerationEmail(params: {
  sellerName: string;
  productName: string;
  decision: "approved" | "rejected";
  note?: string | null;
}) {
  const approved = params.decision === "approved";
  return {
    subject: approved
      ? `Listing Disetujui — ${params.productName}`
      : `Listing Perlu Revisi — ${params.productName}`,
    ...renderTwEmail({
      badge: approved ? "Listing Live" : "Ditolak Moderasi",
      title: approved
        ? `${params.productName} Sudah Tayang!`
        : `${params.productName} Belum Dapat Ditayangkan`,
      greeting: `Halo ${params.sellerName},`,
      intro: approved
        ? "Kabar baik! Produk Anda telah disetujui oleh admin dan sekarang tampil live di marketplace Throttle Warriors."
        : "Listing produk Anda ditolak pada tahap moderasi admin. Silakan periksa catatan di bawah lalu perbarui listing Anda.",
      note: !approved ? params.note?.trim() || "Pastikan foto, deskripsi, dan harga sudah sesuai ketentuan." : undefined,
      ctaLabel: approved ? "Lihat Marketplace" : "Kelola Listing Saya",
      ctaUrl: approved ? `${DEFAULT_APP_URL}/shop` : `${DEFAULT_APP_URL}/dashboard/selling`,
      accentColor: approved ? "#10b981" : "#e11d48",
    }),
  };
}

export function sellerPayoutEmail(params: {
  sellerName: string;
  netAmount: number;
  grossAmount: number;
  platformFee: number;
  proofUrl?: string | null;
}) {
  return {
    subject: `Payout Ditransfer — ${formatIdr(params.netAmount)}`,
    ...renderTwEmail({
      badge: "Payout Selesai",
      title: `Dana Penjualan ${formatIdr(params.netAmount)} Telah Ditransfer`,
      greeting: `Halo ${params.sellerName},`,
      intro: "Admin Throttle Warriors telah menyelesaikan transfer pencairan dana penjualan ke rekening yang terdaftar di profil Anda.",
      details: [
        { label: "Total Penjualan", value: formatIdr(params.grossAmount) },
        { label: "Biaya Platform", value: formatIdr(params.platformFee) },
        { label: "Dana Diterima", value: formatIdr(params.netAmount) },
      ],
      ctaLabel: params.proofUrl ? "Lihat Bukti Transfer" : "Buka Dashboard Seller",
      ctaUrl: params.proofUrl || `${DEFAULT_APP_URL}/dashboard/selling`,
      accentColor: "#10b981",
    }),
  };
}

export function adminOrderCompletedPayoutEmail(params: {
  orderNumber: string;
  buyerName: string;
  totalAmount?: number;
  sellerSummary?: string;
  isReminder?: boolean;
}) {
  const reminder = Boolean(params.isReminder);
  return {
    subject: reminder
      ? `[Reminder 24 Jam] Proses Payout Seller — Order #${params.orderNumber}`
      : `[Pesanan Diterima] Siap Proses Payout — Order #${params.orderNumber}`,
    ...renderTwEmail({
      badge: reminder ? "Reminder Payout 24 Jam" : "Pesanan Selesai",
      title: reminder
        ? `Reminder: Payout #${params.orderNumber} Belum Diproses`
        : `Buyer Telah Menyelesaikan Order #${params.orderNumber}`,
      intro: reminder
        ? "Sudah lebih dari 1 x 24 jam sejak pesanan ini dikonfirmasi diterima oleh pembeli, namun payout ke seller belum dibuat/diproses. Mohon segera proses pencairan dana."
        : "Pembeli telah menekan konfirmasi Pesanan Diterima. Silakan tinjau order dan segera proses Generate & Transfer Payout ke seller.",
      details: [
        { label: "Nomor Order", value: `#${params.orderNumber}` },
        { label: "Pembeli", value: params.buyerName },
        ...(params.sellerSummary ? [{ label: "Seller / Sub-Order", value: params.sellerSummary }] : []),
        ...(params.totalAmount ? [{ label: "Nominal", value: formatIdr(params.totalAmount) }] : []),
      ],
      ctaLabel: "Proses Payout di Admin Orders",
      ctaUrl: `${DEFAULT_APP_URL}/admin/orders`,
      accentColor: reminder ? "#e11d48" : "#f59e0b",
    }),
  };
}

export function sellerNewPaidOrderEmail(params: {
  sellerName: string;
  orderNumber: string;
  buyerName: string;
  buyerCity: string;
  courier: string;
  subtotal: number;
  itemsSummary: string;
}) {
  return {
    subject: `[Pesanan Baru Lunas] Order #${params.orderNumber} — ${formatIdr(params.subtotal)}`,
    ...renderTwEmail({
      badge: "Pesanan Baru • Lunas",
      title: `Ada Pesanan Baru untuk Produk Anda!`,
      greeting: `Halo ${params.sellerName},`,
      intro: "Pembayaran pembeli telah diverifikasi LUNAS oleh admin Throttle Warriors. Mohon segera siapkan dan proses pesanan sesuai metode pengiriman di bawah.",
      details: [
        { label: "Nomor Order", value: `#${params.orderNumber}` },
        { label: "Produk", value: params.itemsSummary },
        { label: "Pembeli", value: `${params.buyerName} (${params.buyerCity})` },
        { label: "Pengiriman", value: params.courier },
        { label: "Subtotal Anda", value: formatIdr(params.subtotal) },
      ],
      note: "Mohon segera kirim pesanan secepatnya (target maksimal 12 jam setelah pembayaran disetujui). Jika melewati 12 jam belum ada nomor resi, sistem akan mengirim pengingat otomatis.",
      ctaLabel: "Proses di Dashboard Seller",
      ctaUrl: `${DEFAULT_APP_URL}/dashboard/selling`,
      accentColor: "#10b981",
    }),
  };
}

export function sellerShippingOverdueEmail(params: {
  sellerName: string;
  orderNumber: string;
  buyerName: string;
  buyerCity: string;
  courier: string;
  subtotal: number;
  itemsSummary: string;
  hoursElapsed: number;
}) {
  return {
    subject: `[URGENT >12 Jam] Segera Kirim Order #${params.orderNumber}`,
    ...renderTwEmail({
      badge: `Lewat 12 Jam • ${params.hoursElapsed}j Menunggu`,
      title: `Reminder: Pesanan #${params.orderNumber} Belum Dikirim`,
      greeting: `Halo ${params.sellerName},`,
      intro: `Sudah lebih dari ${params.hoursElapsed} jam sejak pembayaran pesanan ini diverifikasi LUNAS, namun nomor resi pengiriman belum diinput. Mohon segera proses dan kirim pesanan secepatnya agar pembeli tidak menunggu terlalu lama.`,
      details: [
        { label: "Nomor Order", value: `#${params.orderNumber}` },
        { label: "Produk", value: params.itemsSummary },
        { label: "Pembeli", value: `${params.buyerName} (${params.buyerCity})` },
        { label: "Pengiriman", value: params.courier },
        { label: "Subtotal Anda", value: formatIdr(params.subtotal) },
        { label: "Status", value: `Menunggu Pengiriman (${params.hoursElapsed} jam)` },
      ],
      ctaLabel: "Input Resi di Dashboard Seller",
      ctaUrl: `${DEFAULT_APP_URL}/dashboard/selling`,
      accentColor: "#e11d48",
    }),
  };
}
