import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { OrderReceiptClient } from "@/components/orders/order-receipt-client";

export default async function OrderStatusPage({
  params,
  searchParams,
}: {
  params: Promise<{ order_number: string }>;
  searchParams: Promise<{ method?: string }>;
}) {
  const { order_number } = await params;
  const { method } = await searchParams;

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <main className="flex-1">
        <OrderReceiptClient orderNumber={order_number} paymentMethod={method} />
      </main>
      <Footer />
    </div>
  );
}
