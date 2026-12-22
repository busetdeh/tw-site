import { DEMO_NEWS_POSTS, type NewsPost } from "@/data/news";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function getPublishedNews(): Promise<NewsPost[]> {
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

export async function getPublishedNewsPost(slug: string): Promise<NewsPost | null> {
  if (!isSupabaseConfigured()) {
    return DEMO_NEWS_POSTS.find((post) => post.slug === slug) ?? null;
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("news_posts")
      .select("*")
      .eq("slug", slug)
      .eq("is_published", true)
      .maybeSingle();

    if (error || !data) return DEMO_NEWS_POSTS.find((post) => post.slug === slug) ?? null;

    return {
      id: data.id,
      slug: data.slug,
      title: data.title,
      category: data.category,
      categoryLabel: data.category_label,
      summary: data.summary,
      content: data.content,
      coverImage: data.cover_image,
      imageAlt: data.image_alt,
      location: data.location,
      publishedAt: data.published_at,
      authorName: data.author_name,
      authorAvatar: data.author_avatar,
      readMinutes: data.read_minutes,
      isFeatured: data.is_featured,
    } as NewsPost;
  } catch {
    return DEMO_NEWS_POSTS.find((post) => post.slug === slug) ?? null;
  }
}
