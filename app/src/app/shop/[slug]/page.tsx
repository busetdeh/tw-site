import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { ProductDetailClient } from "@/components/shop/product-detail-client";
import { MARKETPLACE_ITEMS } from "@/data/mock-data";

export function generateStaticParams() {
  return MARKETPLACE_ITEMS.filter((i) => i.listingType !== "rental").map((i) => ({
    slug: i.slug,
  }));
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = MARKETPLACE_ITEMS.find((i) => i.slug === slug);
  if (!item) notFound();

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-6 py-8 lg:py-12 flex flex-col gap-6">
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/shop"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Marketplace
          </Link>
          <span className="text-xs text-on-surface-muted uppercase tracking-wider">
            {item.category}
          </span>
        </div>
        <ProductDetailClient item={item} />
      </main>
      <Footer />
    </div>
  );
}
