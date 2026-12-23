import type { Metadata } from "next";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { CommunityFeedClient } from "@/components/community/community-feed-client";

export const metadata: Metadata = {
  title: "Community Feed",
  description:
    "Diskusi ala Threads antar pilot FPV Throttle Warriors: ajakan fly day, tanya tuning & repair, info WTB, dan update harian.",
};

export default function CommunityPage() {
  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <main className="flex-1">
        <CommunityFeedClient />
      </main>
      <Footer />
    </div>
  );
}
