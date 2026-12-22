import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { NewsBlog } from "@/components/news/news-blog";
import { getPublishedNews } from "@/lib/news";

export const dynamic = "force-dynamic";

export default async function NewsPage() {
  const posts = await getPublishedNews();

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <NewsBlog posts={posts} />
      <Footer />
    </div>
  );
}
