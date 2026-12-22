import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { NewsBlog } from "@/components/news/news-blog";
import { DEMO_NEWS_POSTS, type NewsPost } from "@/data/news";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

async function getPublishedNews(): Promise<NewsPost[]> {
  if (!isSupabaseConfigured()) return DEMO_NEWS_POSTS;

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("news_posts")
      .select("*")
      .eq("is_published", true)
      .order("published_at", { ascending: false });

    if (error || !data || data.length === 0) return DEMO_NEWS_POSTS;

    return data.map((post) => ({
      id: post.id,
      slug: post.slug,
      title: post.title,
      category: post.category,
      categoryLabel: post.category_label,
      summary: post.summary,
      content: post.content,
      coverImage: post.cover_image,
      imageAlt: post.image_alt,
      location: post.location,
      publishedAt: post.published_at,
      authorName: post.author_name,
      authorAvatar: post.author_avatar,
      readMinutes: post.read_minutes,
      isFeatured: post.is_featured,
    })) as NewsPost[];
  } catch {
    return DEMO_NEWS_POSTS;
  }
}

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
