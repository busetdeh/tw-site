"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  AlertTriangle,
  BadgeCheck,
  Clock,
  EyeOff,
  Flag,
  Flame,
  Heart,
  ImagePlus,
  Link2,
  Loader2,
  MessageCircle,
  Pin,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { deleteStorageRecord, uploadUserImage } from "@/lib/supabase/storage";
import {
  COMMUNITY_TAGS,
  COMMUNITY_TAG_LABELS,
  DEMO_COMMUNITY_POSTS,
  formatRelativeTime,
  type FeedAuthor,
  type FeedPostView,
} from "@/lib/community";
import {
  DEFAULT_MODERATION_RULES,
  findBlockedWords,
} from "@/lib/moderation-filter";
import {
  extractTwLinksFromText,
  findDisallowedUrlsInText,
  normalizeTwLink,
  TW_LINK_ERROR_MSG,
  type ParsedTwLink,
} from "@/lib/community-links";
import { TwLinkCard } from "@/components/community/tw-link-card";
import type {
  CommunityModerationRules,
  CommunityModerationStatus,
  CommunityPost,
  CommunityTag,
} from "@/types/database";
import { cn } from "@/lib/utils";
import { Pagination } from "@/components/ui/pagination";

const MAX_IMAGES = 4;
const MAX_CHARS = 1000;
const POSTS_PER_PAGE = 10;

async function uploadCommunityPhoto(
  userId: string,
  file: File
): Promise<string> {
  try {
    const { publicUrl } = await uploadUserImage("community", userId, file, {
      maxWidth: 1280,
      quality: 0.82,
    });
    return publicUrl;
  } catch {
    // Fallback to gallery bucket if community bucket hasn't been created yet
    const { publicUrl } = await uploadUserImage("gallery", userId, file, {
      maxWidth: 1280,
      quality: 0.82,
    });
    return publicUrl;
  }
}

export function CommunityFeedClient() {
  const { user, profile } = useAuth();
  const isAdmin = profile?.role === "admin";
  const supabaseReady = isSupabaseConfigured();

  const [posts, setPosts] = useState<FeedPostView[]>([]);
  const [loading, setLoading] = useState(true);
  const [usingDemo, setUsingDemo] = useState(false);
  const [activeTag, setActiveTag] = useState<"all" | CommunityTag>("all");
  const [sortMode, setSortMode] = useState<
    "latest" | "pinned" | "trending" | "most_replied" | "most_liked" | "warning"
  >("latest");
  const [currentPage, setCurrentPage] = useState(1);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Composer state
  const [content, setContent] = useState("");
  const [tag, setTag] = useState<CommunityTag>("general");
  const [images, setImages] = useState<string[]>([]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [posting, setPosting] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);

  // TW-only Link attachment state
  const [linkPanelOpen, setLinkPanelOpen] = useState(false);
  const [linkTab, setLinkTab] = useState<"paste" | "marketplace" | "news" | "event">("paste");
  const [linkInput, setLinkInput] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [attachedLink, setAttachedLink] = useState<ParsedTwLink | null>(null);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [pickerItems, setPickerItems] = useState<{
    marketplace: ParsedTwLink[];
    news: ParsedTwLink[];
    event: ParsedTwLink[];
  } | null>(null);

  // Replies state
  const [openReplies, setOpenReplies] = useState<Record<string, boolean>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyingId, setReplyingId] = useState<string | null>(null);

  // Admin inline moderation modal
  const [modTarget, setModTarget] = useState<{
    post: FeedPostView;
    action: "warning" | "removed";
  } | null>(null);
  const [modNote, setModNote] = useState("");
  const [modSaving, setModSaving] = useState(false);

  // Auto-moderation anti-SARA rules
  const [modRules, setModRules] = useState<CommunityModerationRules>(
    DEFAULT_MODERATION_RULES
  );

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2500);
  };

  const fetchFeed = useCallback(async () => {
    if (!supabaseReady) {
      setPosts(DEMO_COMMUNITY_POSTS);
      setUsingDemo(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data: rawPosts, error } = await supabase
        .from("community_posts")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);

      if (error) {
        // Table not migrated yet -> show demo preview gracefully
        setPosts(DEMO_COMMUNITY_POSTS);
        setUsingDemo(true);
        setLoading(false);
        return;
      }

      const rows = (rawPosts ?? []) as CommunityPost[];
      setUsingDemo(false);

      if (rows.length === 0) {
        setPosts([]);
        setLoading(false);
        return;
      }

      const authorIds = Array.from(new Set(rows.map((r) => r.author_id)));
      const postIds = rows.map((r) => r.id);

      const [profilesRes, likesRes] = await Promise.all([
        supabase
          .from("public_pilots")
          .select("id, callsign, full_name, city_name, avatar_url, is_seller_verified")
          .in("id", authorIds),
        supabase.from("community_likes").select("post_id, user_id").in("post_id", postIds),
      ]);

      const authorMap = new Map<string, FeedAuthor>();
      for (const p of (profilesRes.data ?? []) as FeedAuthor[]) {
        authorMap.set(p.id, p);
      }

      // public_pilots only contains active (not banned / not deleted) pilots.
      // Filter on the client too so admins on this feed also stop seeing
      // content from banned or deleted authors. If the author lookup itself
      // failed, keep the rows rather than blanking the whole feed.
      const visibleRows = profilesRes.error
        ? rows
        : rows.filter((r) => authorMap.has(r.author_id));
      if (visibleRows.length === 0) {
        setPosts([]);
        setLoading(false);
        return;
      }

      const likeCountMap = new Map<string, number>();
      const myLikes = new Set<string>();
      for (const l of (likesRes.data ?? []) as { post_id: string; user_id: string }[]) {
        likeCountMap.set(l.post_id, (likeCountMap.get(l.post_id) ?? 0) + 1);
        if (user && l.user_id === user.id) myLikes.add(l.post_id);
      }

      const views = new Map<string, FeedPostView>();
      for (const r of visibleRows) {
        views.set(r.id, {
          id: r.id,
          author_id: r.author_id,
          parent_id: r.parent_id,
          content: r.content,
          tag: r.tag,
          images: Array.isArray(r.images) ? r.images : [],
          is_pinned: Boolean(r.is_pinned),
          moderation_status: r.moderation_status,
          moderation_note: r.moderation_note,
          created_at: r.created_at,
          author: authorMap.get(r.author_id) ?? {
            id: r.author_id,
            callsign: "pilot",
            full_name: "TW Pilot",
            city_name: null,
            avatar_url: null,
          },
          likeCount: likeCountMap.get(r.id) ?? 0,
          likedByMe: myLikes.has(r.id),
          replies: [],
        });
      }

      const topLevel: FeedPostView[] = [];
      for (const r of visibleRows) {
        const view = views.get(r.id)!;
        if (r.parent_id && views.has(r.parent_id)) {
          views.get(r.parent_id)!.replies.push(view);
        } else if (!r.parent_id) {
          topLevel.push(view);
        }
      }

      // Sort replies chronologically (oldest first, natural conversation order)
      for (const post of topLevel) {
        post.replies.sort(
          (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );
      }

      setPosts(topLevel);
    } catch {
      setPosts(DEMO_COMMUNITY_POSTS);
      setUsingDemo(true);
    } finally {
      setLoading(false);
    }
  }, [supabaseReady, user]);

  useEffect(() => {
    fetchFeed();
  }, [fetchFeed]);

  useEffect(() => {
    if (!supabaseReady) return;

    const supabase = createClient();
    const channel = supabase
      .channel("community-feed-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "community_posts" },
        () => {
          void fetchFeed();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "community_likes" },
        () => {
          void fetchFeed();
        }
      )
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setErrorMsg("Realtime feed belum aktif. Jalankan migration community realtime di Supabase.");
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [fetchFeed, supabaseReady]);

  useEffect(() => {
    if (!supabaseReady) return;
    const supabase = createClient();
    supabase
      .from("community_moderation_rules")
      .select("*")
      .eq("id", "global")
      .maybeSingle()
      .then(({ data }) => {
        if (data) setModRules(data as CommunityModerationRules);
      });
  }, [supabaseReady]);

  const evaluateContentFilter = (
    text: string
  ): {
    blocked: boolean;
    status: CommunityModerationStatus;
    note: string | null;
    matchedWords: string[];
  } => {
    if (!modRules.is_enabled) {
      return { blocked: false, status: "active", note: null, matchedWords: [] };
    }
    const matchedWords = findBlockedWords(text, modRules.blocked_words);
    if (matchedWords.length === 0) {
      return { blocked: false, status: "active", note: null, matchedWords: [] };
    }
    if (modRules.action_mode === "block") {
      return {
        blocked: true,
        status: "active",
        note: `${modRules.warning_message} (Kata terdeteksi: ${matchedWords.join(", ")})`,
        matchedWords,
      };
    }
    return {
      blocked: false,
      status: "warning",
      note: `Auto-Filter: ${modRules.warning_message} (Kata: ${matchedWords.join(", ")})`,
      matchedWords,
    };
  };

  const tagCounts = useMemo(() => {
    const map = new Map<CommunityTag, number>();
    for (const p of posts) {
      map.set(p.tag, (map.get(p.tag) ?? 0) + 1);
    }
    return map;
  }, [posts]);

  const feedCounts = useMemo(() => {
    let totalReplies = 0;
    let pinned = 0;
    let warning = 0;
    for (const p of posts) {
      totalReplies += p.replies.length;
      if (p.is_pinned) pinned += 1;
      if (p.moderation_status === "warning") warning += 1;
    }
    return { total: posts.length, totalReplies, pinned, warning };
  }, [posts]);

  const filteredPosts = useMemo(() => {
    let list = activeTag === "all" ? [...posts] : posts.filter((p) => p.tag === activeTag);

    if (sortMode === "pinned") {
      list = list.filter((p) => p.is_pinned);
    } else if (sortMode === "warning") {
      list = list.filter((p) => p.moderation_status === "warning");
    }

    list.sort((a, b) => {
      if (sortMode === "trending") {
        const scoreA = a.likeCount * 2 + a.replies.length * 3;
        const scoreB = b.likeCount * 2 + b.replies.length * 3;
        if (scoreB !== scoreA) return scoreB - scoreA;
      } else if (sortMode === "most_replied") {
        if (b.replies.length !== a.replies.length) {
          return b.replies.length - a.replies.length;
        }
      } else if (sortMode === "most_liked") {
        if (b.likeCount !== a.likeCount) return b.likeCount - a.likeCount;
      } else {
        // latest: keep pinned posts on top
        if (Boolean(a.is_pinned) !== Boolean(b.is_pinned)) {
          return a.is_pinned ? -1 : 1;
        }
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    return list;
  }, [posts, activeTag, sortMode]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!files.length) return;

    const remaining = MAX_IMAGES - images.length;
    if (remaining <= 0) return;

    const selected = files.slice(0, remaining);
    if (!user || !supabaseReady || usingDemo) {
      setImages((prev) => [...prev, ...selected.map((f) => URL.createObjectURL(f))]);
      return;
    }

    setUploadingImage(true);
    setErrorMsg(null);
    try {
      const urls: string[] = [];
      for (const file of selected) {
        const url = await uploadCommunityPhoto(user.id, file);
        urls.push(url);
      }
      setImages((prev) => [...prev, ...urls]);
      showToast(`${urls.length} foto siap diposting (WebP)`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal mengunggah foto.");
    } finally {
      setUploadingImage(false);
    }
  };

  const loadPickerItems = useCallback(async () => {
    if (pickerItems || !supabaseReady) return;
    setPickerLoading(true);
    try {
      const supabase = createClient();
      const [prodsRes, newsRes, eventsRes] = await Promise.all([
        supabase
          .from("products")
          .select("slug, name, listing_type")
          .eq("moderation_status", "approved")
          .eq("is_active", true)
          .order("created_at", { ascending: false })
          .limit(20),
        supabase
          .from("news_posts")
          .select("slug, title")
          .eq("is_published", true)
          .order("published_at", { ascending: false })
          .limit(20),
        supabase
          .from("events")
          .select("slug, title, city")
          .eq("is_published", true)
          .order("event_date", { ascending: false })
          .limit(20),
      ]);

      const marketplace: ParsedTwLink[] = (
        (prodsRes.data ?? []) as {
          slug: string;
          name: string;
          listing_type: string;
        }[]
      ).map((p) => ({
        href: p.listing_type === "rental" ? `/rentals/${p.slug}` : `/shop/${p.slug}`,
        category: "marketplace",
        label: p.name,
        sublabel:
          p.listing_type === "rental"
            ? "Unit Rental di TW Marketplace"
            : p.listing_type === "official_merch"
              ? "Official Merch di TW Marketplace"
              : "Produk di TW Marketplace",
        slug: p.slug,
      }));

      const news: ParsedTwLink[] = (
        (newsRes.data ?? []) as { slug: string; title: string }[]
      ).map((n) => ({
        href: `/news/${n.slug}`,
        category: "news",
        label: n.title,
        sublabel: "Berita di Throttle Warriors",
        slug: n.slug,
      }));

      const event: ParsedTwLink[] = (
        (eventsRes.data ?? []) as {
          slug: string;
          title: string;
          city: string | null;
        }[]
      ).map((ev) => ({
        href: `/events/register?event=${encodeURIComponent(ev.slug)}`,
        category: "event",
        label: ev.title,
        sublabel: ev.city ? `Event TW • ${ev.city}` : "Event Resmi Throttle Warriors",
        slug: ev.slug,
      }));

      setPickerItems({ marketplace, news, event });
    } catch {
      setPickerItems({ marketplace: [], news: [], event: [] });
    } finally {
      setPickerLoading(false);
    }
  }, [pickerItems, supabaseReady]);

  const handleApplyPastedLink = () => {
    const res = normalizeTwLink(linkInput);
    if (!res.ok) {
      setLinkError(res.error);
      return;
    }
    setAttachedLink(res.link);
    setLinkInput("");
    setLinkError(null);
    setLinkPanelOpen(false);
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawText = content.trim();
    if (!rawText && !attachedLink) return;

    const badUrls = findDisallowedUrlsInText(rawText);
    if (badUrls.length > 0) {
      setErrorMsg(`${TW_LINK_ERROR_MSG} (${badUrls[0]})`);
      return;
    }

    const text =
      attachedLink && !rawText.includes(attachedLink.href)
        ? rawText
          ? `${rawText}\n${attachedLink.href}`
          : attachedLink.href
        : rawText;

    if (text.length > MAX_CHARS) {
      setErrorMsg(`Panjang postingan termasuk link melebihi ${MAX_CHARS} karakter.`);
      return;
    }

    const filterResult = evaluateContentFilter(text);
    if (filterResult.blocked) {
      setErrorMsg(filterResult.note || modRules.warning_message);
      return;
    }

    if (!user || !supabaseReady || usingDemo) {
      const demoNew: FeedPostView = {
        id: `demo-${Date.now()}`,
        author_id: user?.id || "demo-me",
        parent_id: null,
        content: text,
        tag,
        images,
        moderation_status: filterResult.status,
        moderation_note: filterResult.note,
        created_at: new Date().toISOString(),
        author: {
          id: user?.id || "demo-me",
          callsign: profile?.callsign || "vortexfpv",
          full_name: profile?.full_name || "Raka Pratama",
          city_name: profile?.city_name || "Jakarta",
          avatar_url: profile?.avatar_url || "/images/pilots/image_1.png",
          is_seller_verified: profile?.is_seller_verified,
        },
        likeCount: 0,
        likedByMe: false,
        replies: [],
      };
      setPosts((prev) => [demoNew, ...prev]);
      setContent("");
      setImages([]);
      setAttachedLink(null);
      setLinkPanelOpen(false);
      setComposerOpen(false);
      showToast(
        filterResult.status === "warning"
          ? "Thread diposting dengan flag Warning (Demo)"
          : "Thread diposting (Demo)"
      );
      return;
    }

    setPosting(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("community_posts").insert({
        author_id: user.id,
        parent_id: null,
        content: text,
        tag,
        images,
        moderation_status: filterResult.status,
        moderation_note: filterResult.note,
      });
      if (error) throw error;
      setContent("");
      setImages([]);
      setAttachedLink(null);
      setLinkPanelOpen(false);
      setComposerOpen(false);
      showToast(
        filterResult.status === "warning"
          ? "Thread tayang dengan flag Warning (ditinjau admin)."
          : "Thread berhasil diposting!"
      );
      await fetchFeed();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal membuat thread.");
    } finally {
      setPosting(false);
    }
  };

  const handleReplySubmit = async (parentId: string, parentTag: CommunityTag) => {
    const text = (replyDrafts[parentId] || "").trim();
    if (!text) return;

    const badUrls = findDisallowedUrlsInText(text);
    if (badUrls.length > 0) {
      setErrorMsg(`${TW_LINK_ERROR_MSG} (${badUrls[0]})`);
      return;
    }

    const filterResult = evaluateContentFilter(text);
    if (filterResult.blocked) {
      setErrorMsg(filterResult.note || modRules.warning_message);
      return;
    }

    if (!user || !supabaseReady || usingDemo) {
      const demoReply: FeedPostView = {
        id: `demo-reply-${Date.now()}`,
        author_id: user?.id || "demo-me",
        parent_id: parentId,
        content: text,
        tag: parentTag,
        images: [],
        moderation_status: filterResult.status,
        moderation_note: filterResult.note,
        created_at: new Date().toISOString(),
        author: {
          id: user?.id || "demo-me",
          callsign: profile?.callsign || "vortexfpv",
          full_name: profile?.full_name || "Pilot",
          city_name: profile?.city_name || "Indonesia",
          avatar_url: profile?.avatar_url || "/images/pilots/image_1.png",
        },
        likeCount: 0,
        likedByMe: false,
        replies: [],
      };
      setPosts((prev) =>
        prev.map((p) =>
          p.id === parentId ? { ...p, replies: [...p.replies, demoReply] } : p
        )
      );
      setReplyDrafts((prev) => ({ ...prev, [parentId]: "" }));
      showToast("Balasan terkirim (Demo)");
      return;
    }

    setReplyingId(parentId);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("community_posts").insert({
        author_id: user.id,
        parent_id: parentId,
        content: text,
        tag: parentTag,
        images: [],
        moderation_status: filterResult.status,
        moderation_note: filterResult.note,
      });
      if (error) throw error;
      setReplyDrafts((prev) => ({ ...prev, [parentId]: "" }));
      showToast(
        filterResult.status === "warning"
          ? "Balasan tayang dengan flag Warning."
          : "Balasan terkirim"
      );
      await fetchFeed();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal mengirim balasan.");
    } finally {
      setReplyingId(null);
    }
  };

  const handleToggleLike = async (target: FeedPostView) => {
    if (!user) {
      showToast("Silakan login untuk menyukai postingan.");
      return;
    }

    const applyLocal = (list: FeedPostView[]): FeedPostView[] =>
      list.map((p) => {
        if (p.id === target.id) {
          return {
            ...p,
            likedByMe: !p.likedByMe,
            likeCount: Math.max(0, p.likeCount + (p.likedByMe ? -1 : 1)),
          };
        }
        return { ...p, replies: applyLocal(p.replies) };
      });

    setPosts((prev) => applyLocal(prev));
    if (!supabaseReady || usingDemo) return;

    const supabase = createClient();
    if (target.likedByMe) {
      await supabase
        .from("community_likes")
        .delete()
        .eq("post_id", target.id)
        .eq("user_id", user.id);
    } else {
      await supabase
        .from("community_likes")
        .insert({ post_id: target.id, user_id: user.id });
    }
  };

  const handleDeleteOwn = async (postId: string) => {
    if (!confirm("Hapus postingan ini secara permanen?")) return;
    if (!supabaseReady || usingDemo) {
      setPosts((prev) =>
        prev
          .filter((p) => p.id !== postId)
          .map((p) => ({ ...p, replies: p.replies.filter((r) => r.id !== postId) }))
      );
      showToast("Postingan dihapus (Demo)");
      return;
    }
    try {
      const result = await deleteStorageRecord("community_posts", postId);
      showToast(result.warning || "Postingan dihapus");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus postingan.");
      return;
    }
    await fetchFeed();
  };

  const handleTogglePin = async (post: FeedPostView) => {
    const nextPin = !post.is_pinned;
    if (!supabaseReady || usingDemo) {
      setPosts((prev) =>
        prev.map((p) => (p.id === post.id ? { ...p, is_pinned: nextPin } : p))
      );
      showToast(nextPin ? "Thread di-pin (Demo)" : "Pin dilepas (Demo)");
      return;
    }

    setErrorMsg(null);
    const supabase = createClient();
    const { error } = await supabase
      .from("community_posts")
      .update({ is_pinned: nextPin })
      .eq("id", post.id);
    if (error) {
      setErrorMsg(
        error.message.toLowerCase().includes("is_pinned")
          ? "Jalankan migration 20261223_community_feed_pin.sql di Supabase SQL Editor untuk mengaktifkan fitur Pin."
          : error.message
      );
      return;
    }
    showToast(nextPin ? "Thread di-pin oleh Admin" : "Pin dilepas");
    await fetchFeed();
  };

  const handleModerationUpdate = async (
    postId: string,
    status: CommunityModerationStatus,
    note: string | null
  ) => {
    if (!supabaseReady || usingDemo) {
      const applyMod = (list: FeedPostView[]): FeedPostView[] =>
        list.map((p) =>
          p.id === postId
            ? { ...p, moderation_status: status, moderation_note: note }
            : { ...p, replies: applyMod(p.replies) }
        );
      setPosts((prev) => applyMod(prev));
      setModTarget(null);
      setModNote("");
      showToast("Status moderasi diperbarui (Demo)");
      return;
    }

    setModSaving(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("community_posts")
        .update({
          moderation_status: status,
          moderation_note: note,
          moderated_by: user?.id ?? null,
          moderated_at: new Date().toISOString(),
        })
        .eq("id", postId);
      if (error) throw error;
      setModTarget(null);
      setModNote("");
      showToast(
        status === "warning"
          ? "Flag Warning diberikan"
          : status === "removed"
          ? "Postingan disembunyikan (removed)"
          : "Postingan dipulihkan"
      );
      await fetchFeed();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memoderasi postingan.");
    } finally {
      setModSaving(false);
    }
  };

  const renderPost = (post: FeedPostView, isReply = false) => {
    const canDelete = Boolean(user && (user.id === post.author_id || isAdmin));
    const isWarning = post.moderation_status === "warning";
    const isRemoved = post.moderation_status === "removed";
    const avatarSrc = post.author.avatar_url || "/images/pilots/image_1.png";

    return (
      <article
        key={post.id}
        className={cn(
          "flex flex-col gap-3",
          isReply
            ? "pt-3 border-t border-outline/70"
            : "p-5 rounded-lg bg-surface-container border border-outline",
          post.is_pinned && !isReply && "border-secondary/60",
          isWarning && !isReply && "border-amber-500/60",
          isRemoved && !isReply && "border-primary/50 opacity-75"
        )}
      >
        {/* Pinned Badge */}
        {!isReply && post.is_pinned && (
          <div className="inline-flex items-center gap-1.5 text-[11px] font-label uppercase tracking-wider text-secondary">
            <Pin className="w-3 h-3 fill-current" />
            Pinned by Admin
          </div>
        )}

        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <Link
            href={`/pilots/${post.author.callsign}`}
            className="flex items-center gap-3 min-w-0 group"
          >
            <div className="relative w-10 h-10 rounded-full overflow-hidden border border-outline-strong bg-surface-deep shrink-0">
              <Image
                src={avatarSrc}
                alt={post.author.callsign}
                fill
                sizes="40px"
                unoptimized={avatarSrc.startsWith("http")}
                className="object-cover"
              />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-title text-sm font-semibold text-on-surface group-hover:text-primary transition-colors truncate">
                  @{post.author.callsign}
                </span>
                {post.author.is_seller_verified && (
                  <BadgeCheck className="w-3.5 h-3.5 text-primary shrink-0" />
                )}
              </div>
              <span className="text-xs text-on-surface-muted truncate">
                {[post.author.city_name, formatRelativeTime(post.created_at)]
                  .filter(Boolean)
                  .join(" • ")}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            {!isReply && (
              <span className="px-2 py-0.5 rounded-sm bg-surface-deep border border-outline text-[11px] font-label uppercase tracking-wider text-on-surface-muted">
                #{COMMUNITY_TAG_LABELS[post.tag] || post.tag}
              </span>
            )}
            {isWarning && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-amber-500/15 border border-amber-500/50 text-amber-400 text-[11px] font-semibold uppercase">
                <AlertTriangle className="w-3 h-3" />
                Warning
              </span>
            )}
            {isRemoved && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-primary/15 border border-primary/50 text-primary text-[11px] font-semibold uppercase">
                <EyeOff className="w-3 h-3" />
                Removed
              </span>
            )}
          </div>
        </div>

        {/* Warning / Removal Banner */}
        {(isWarning || isRemoved) && (
          <div
            className={cn(
              "rounded px-3 py-2 text-xs flex items-start gap-2",
              isRemoved
                ? "bg-primary/10 border border-primary/40 text-primary"
                : "bg-amber-500/10 border border-amber-500/40 text-amber-300"
            )}
          >
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex flex-col gap-0.5">
              <span className="font-semibold uppercase tracking-wider text-[11px]">
                {isRemoved
                  ? "Postingan Disembunyikan oleh Admin"
                  : "Catatan / Peringatan Admin"}
              </span>
              {post.moderation_note && (
                <span className="text-on-surface/90">{post.moderation_note}</span>
              )}
            </div>
          </div>
        )}

        {/* Body */}
        {isRemoved && !isAdmin && user?.id !== post.author_id ? (
          <p className="text-sm italic text-on-surface-muted">
            Konten ini telah dihapus oleh moderator komunitas.
          </p>
        ) : (
          (() => {
            const { body, links } = extractTwLinksFromText(post.content);
            return (
              <>
                {body && (
                  <p className="font-body text-sm sm:text-[15px] leading-6 text-on-surface whitespace-pre-wrap break-words">
                    {body}
                  </p>
                )}

                {links.length > 0 && (
                  <div className="flex flex-col gap-2">
                    {links.map((lk) => (
                      <TwLinkCard key={`${post.id}-lk-${lk.href}`} link={lk} />
                    ))}
                  </div>
                )}

                {post.images.length > 0 && (
                  <div
                    className={cn(
                      "grid gap-2",
                      post.images.length === 1 ? "grid-cols-1" : "grid-cols-2"
                    )}
                  >
                    {post.images.map((src, idx) => (
                      <div
                        key={`${post.id}-img-${idx}`}
                        className={cn(
                          "relative rounded-md overflow-hidden border border-outline bg-surface-deep",
                          post.images.length === 1 ? "aspect-video" : "aspect-square"
                        )}
                      >
                        <Image
                          src={src}
                          alt={`Lampiran ${idx + 1} oleh @${post.author.callsign}`}
                          fill
                          sizes="(max-width: 672px) 100vw, 600px"
                          unoptimized={src.startsWith("http") || src.startsWith("blob:")}
                          className="object-cover"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </>
            );
          })()
        )}

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => handleToggleLike(post)}
              className={cn(
                "inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer",
                post.likedByMe
                  ? "text-primary"
                  : "text-on-surface-muted hover:text-on-surface"
              )}
            >
              <Heart
                className={cn("w-4 h-4", post.likedByMe && "fill-current")}
              />
              <span className="tabular-nums">{post.likeCount}</span>
            </button>

            {!isReply && (
              <button
                type="button"
                onClick={() =>
                  setOpenReplies((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                }
                className="inline-flex items-center gap-1.5 text-xs font-medium text-on-surface-muted hover:text-on-surface transition-colors cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span className="tabular-nums">{post.replies.length} Balasan</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Quick Admin Moderation Controls */}
            {isAdmin && (
              <>
                {!isReply && (
                  <button
                    type="button"
                    onClick={() => handleTogglePin(post)}
                    title={post.is_pinned ? "Lepas Pin" : "Pin Thread"}
                    className={cn(
                      "inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-semibold uppercase cursor-pointer transition-colors",
                      post.is_pinned
                        ? "border-secondary bg-secondary/15 text-secondary"
                        : "border-outline-strong text-on-surface-muted hover:text-on-surface hover:border-secondary"
                    )}
                  >
                    <Pin className={cn("w-3 h-3", post.is_pinned && "fill-current")} />
                    {post.is_pinned ? "Unpin" : "Pin"}
                  </button>
                )}
                {post.moderation_status === "active" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setModTarget({ post, action: "warning" });
                        setModNote(post.moderation_note || "");
                      }}
                      title="Beri Flag Warning"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-amber-500/40 text-amber-400 hover:bg-amber-500/15 text-[11px] font-semibold uppercase cursor-pointer transition-colors"
                    >
                      <Flag className="w-3 h-3" />
                      Warn
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setModTarget({ post, action: "removed" });
                        setModNote(post.moderation_note || "");
                      }}
                      title="Sembunyikan / Remove"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-primary/40 text-primary hover:bg-primary/15 text-[11px] font-semibold uppercase cursor-pointer transition-colors"
                    >
                      <EyeOff className="w-3 h-3" />
                      Remove
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleModerationUpdate(post.id, "active", null)}
                    title="Pulihkan Postingan"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/15 text-[11px] font-semibold uppercase cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Restore
                  </button>
                )}
              </>
            )}

            {canDelete && (
              <button
                type="button"
                onClick={() => handleDeleteOwn(post.id)}
                title="Hapus Permanen"
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-outline hover:border-primary text-on-surface-muted hover:text-primary text-[11px] uppercase cursor-pointer transition-colors"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Thread Replies */}
        {!isReply && openReplies[post.id] && (
          <div className="mt-1 pl-4 sm:pl-6 border-l-2 border-outline flex flex-col gap-3">
            {post.replies.map((reply) => renderPost(reply, true))}

            {user ? (
              <div className="pt-2 flex items-center gap-2">
                <input
                  type="text"
                  value={replyDrafts[post.id] || ""}
                  onChange={(e) =>
                    setReplyDrafts((prev) => ({
                      ...prev,
                      [post.id]: e.target.value,
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleReplySubmit(post.id, post.tag);
                    }
                  }}
                  placeholder={`Balas @${post.author.callsign}...`}
                  className="flex-1 rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
                />
                <button
                  type="button"
                  disabled={replyingId === post.id || !(replyDrafts[post.id] || "").trim()}
                  onClick={() => handleReplySubmit(post.id, post.tag)}
                  className="inline-flex items-center justify-center w-9 h-9 rounded bg-primary hover:bg-primary-hover disabled:opacity-50 text-on-primary cursor-pointer shrink-0"
                >
                  {replyingId === post.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </button>
              </div>
            ) : (
              <p className="text-xs text-on-surface-muted pt-1">
                <Link
                  href="/login?next=/community"
                  className="text-primary hover:underline font-semibold"
                >
                  Login
                </Link>{" "}
                untuk ikut membalas thread ini.
              </p>
            )}
          </div>
        )}
      </article>
    );
  };

  const sortItems: {
    key: "latest" | "pinned" | "trending" | "most_replied" | "most_liked" | "warning";
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
    adminOnly?: boolean;
  }[] = [
    { key: "latest", label: "Terbaru", icon: Clock, count: feedCounts.total },
    { key: "pinned", label: "Pinned by Admin", icon: Pin, count: feedCounts.pinned },
    { key: "trending", label: "Trending", icon: Flame },
    { key: "most_replied", label: "Most Replied", icon: MessageCircle },
    { key: "most_liked", label: "Most Liked", icon: Heart },
    {
      key: "warning",
      label: "Warning Flag",
      icon: AlertTriangle,
      count: feedCounts.warning,
      adminOnly: true,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-6 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left Sidebar */}
      <aside
        aria-label="Filter dan statistik community feed"
        className="order-2 lg:order-1 lg:col-span-3 flex flex-col gap-4 lg:sticky lg:top-24"
      >
        {/* Feed Discovery */}
        <nav className="bg-surface-container border border-outline rounded-lg p-3 flex flex-col gap-1">
          <div className="px-3 pb-2 mb-1 border-b border-outline">
            <span className="font-label text-label-sm uppercase tracking-wider text-on-surface">
              Feed Filter
            </span>
          </div>
          {sortItems
            .filter((item) => !item.adminOnly || isAdmin)
            .map((item) => {
              const Icon = item.icon;
              const active = sortMode === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setSortMode(item.key)}
                  className={cn(
                    "w-full flex items-center justify-between gap-2 px-3 py-2 rounded text-left transition-colors cursor-pointer",
                    active
                      ? "bg-surface-container-high border border-outline text-on-surface"
                      : "hover:bg-surface-container-high text-on-surface-muted hover:text-on-surface border border-transparent"
                  )}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {active && (
                      <span
                        className="w-1 h-4 bg-primary rounded-sm shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="font-label text-xs uppercase tracking-wider truncate">
                      {item.label}
                    </span>
                  </span>
                  {item.count !== undefined && (
                    <span
                      className={cn(
                        "text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded-sm",
                        item.key === "warning" && item.count > 0
                          ? "bg-amber-500/20 text-amber-400"
                          : "bg-surface-deep text-on-surface-muted"
                      )}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
        </nav>

        {/* Topics Sidebar */}
        <div className="bg-surface-container border border-outline rounded-lg p-3 flex flex-col gap-1">
          <div className="px-3 pb-2 mb-1 border-b border-outline">
            <span className="font-label text-label-sm uppercase tracking-wider text-on-surface">
              Topik
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTag("all")}
            className={cn(
              "w-full flex items-center justify-between px-3 py-1.5 rounded text-xs transition-colors cursor-pointer",
              activeTag === "all"
                ? "bg-secondary text-on-secondary font-semibold"
                : "text-on-surface-muted hover:text-on-surface hover:bg-surface-container-high"
            )}
          >
            <span>Semua Topik</span>
            <span className="tabular-nums text-[11px] opacity-80">{feedCounts.total}</span>
          </button>
          {COMMUNITY_TAGS.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setActiveTag(t.value)}
              className={cn(
                "w-full flex items-center justify-between px-3 py-1.5 rounded text-xs transition-colors cursor-pointer",
                activeTag === t.value
                  ? "bg-primary text-on-primary font-semibold"
                  : "text-on-surface-muted hover:text-on-surface hover:bg-surface-container-high"
              )}
            >
              <span>#{t.label}</span>
              <span className="tabular-nums text-[11px] opacity-80">
                {tagCounts.get(t.value) ?? 0}
              </span>
            </button>
          ))}
        </div>

        {/* Mini Stats */}
        <div className="bg-surface-container border border-outline rounded-lg p-4 grid grid-cols-3 gap-2 text-center">
          <div>
            <div className="font-headline text-xl text-on-surface tabular-nums">
              {feedCounts.total}
            </div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-on-surface-muted">
              Threads
            </div>
          </div>
          <div>
            <div className="font-headline text-xl text-on-surface tabular-nums">
              {feedCounts.totalReplies}
            </div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-on-surface-muted">
              Replies
            </div>
          </div>
          <div>
            <div className="font-headline text-xl text-on-surface tabular-nums">
              {feedCounts.pinned}
            </div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-on-surface-muted">
              Pinned
            </div>
          </div>
        </div>
      </aside>

      {/* Main Feed Column */}
      <div className="order-1 lg:order-2 lg:col-span-9 min-w-0 w-full flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-outline pb-5">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
              COMMUNITY FEED
            </h1>
            <span className="px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-[10px] font-semibold uppercase tracking-wider text-on-surface-muted">
              {usingDemo ? "Demo Preview" : "Live"}
            </span>
          </div>
          <p className="text-sm text-on-surface-muted">
            Ruang diskusi, ajakan fly day, tanya tuning &amp; info WTB antar pilot Throttle Warriors.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isAdmin && (
            <Link
              href="/admin/community"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-primary/60 text-primary hover:bg-primary hover:text-on-primary text-xs font-semibold uppercase tracking-wider transition-colors"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Moderasi
            </Link>
          )}
          <button
            type="button"
            onClick={fetchFeed}
            aria-label="Refresh feed"
            className="inline-flex items-center justify-center w-9 h-9 rounded border border-outline bg-surface-container hover:border-outline-strong text-on-surface-muted hover:text-on-surface cursor-pointer"
          >
            <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
          </button>
        </div>
      </div>

      {toast && (
        <div className="px-4 py-2 rounded bg-secondary text-on-secondary text-xs font-semibold uppercase tracking-wider w-fit">
          {toast}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-3 rounded bg-surface-container border border-primary/60 text-sm text-primary"
        >
          {errorMsg}
        </div>
      )}

      {/* Composer */}
      {user ? (
        <>
          {!composerOpen && (
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              className="lg:hidden flex items-center gap-3 p-3 rounded-lg bg-surface-container border border-outline text-left cursor-pointer hover:border-outline-strong transition-colors"
            >
              <div className="relative w-9 h-9 rounded-full overflow-hidden border border-outline-strong bg-surface-deep shrink-0">
                <Image
                  src={profile?.avatar_url || "/images/pilots/image_1.png"}
                  alt={profile?.callsign || "Pilot"}
                  fill
                  sizes="36px"
                  unoptimized={Boolean(profile?.avatar_url?.startsWith("http"))}
                  className="object-cover"
                />
              </div>
              <span className="text-base text-on-surface-muted">What&apos;s new?</span>
            </button>
          )}

          <form
            id="community-composer"
          onSubmit={handleCreatePost}
            className={cn(
              "p-4 sm:p-5 rounded-lg bg-surface-container border border-outline flex-col gap-3",
              composerOpen ? "flex" : "hidden lg:flex"
            )}
          >
            <div className="flex items-center justify-between lg:hidden">
              <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-muted">
                New thread
              </span>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                aria-label="Tutup composer"
                className="inline-flex items-center justify-center w-8 h-8 rounded-full text-on-surface-muted hover:text-on-surface hover:bg-surface-container-high cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-start gap-3">
            <div className="relative w-10 h-10 rounded-full overflow-hidden border border-outline-strong bg-surface-deep shrink-0">
              <Image
                src={profile?.avatar_url || "/images/pilots/image_1.png"}
                alt={profile?.callsign || "Pilot"}
                fill
                sizes="40px"
                unoptimized={Boolean(profile?.avatar_url?.startsWith("http"))}
                className="object-cover"
              />
            </div>
            <div className="flex-1 flex flex-col gap-2 min-w-0">
              <textarea
                rows={3}
                maxLength={MAX_CHARS}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Apa update terbangmu hari ini? Tanya PID, ajak fly day, atau cari part..."
                className="w-full rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2.5 resize-none"
              />

              {images.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {images.map((src, idx) => (
                    <div
                      key={`draft-img-${idx}`}
                      className="relative aspect-square rounded overflow-hidden border border-outline bg-surface-deep"
                    >
                      <Image
                        src={src}
                        alt={`Draft foto ${idx + 1}`}
                        fill
                        sizes="120px"
                        unoptimized={src.startsWith("http") || src.startsWith("blob:")}
                        className="object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setImages((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="Hapus foto"
                        className="absolute top-1 right-1 p-0.5 rounded-full bg-black/75 text-white hover:bg-primary cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {attachedLink && (
                <TwLinkCard
                  link={attachedLink}
                  compact
                  onRemove={() => setAttachedLink(null)}
                />
              )}

              {linkPanelOpen && (
                <div className="rounded-md bg-surface-deep border border-outline p-3 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          ["paste", "Paste Link TW"],
                          ["marketplace", "Marketplace"],
                          ["news", "News"],
                          ["event", "Event"],
                        ] as const
                      ).map(([tabKey, tabLabel]) => (
                        <button
                          key={tabKey}
                          type="button"
                          onClick={() => {
                            setLinkTab(tabKey);
                            setLinkError(null);
                            if (tabKey !== "paste") {
                              loadPickerItems();
                            }
                          }}
                          className={cn(
                            "px-2.5 py-1 rounded-sm text-[11px] font-semibold uppercase tracking-wider cursor-pointer transition-colors",
                            linkTab === tabKey
                              ? "bg-primary text-on-primary"
                              : "bg-surface-container border border-outline text-on-surface-muted hover:text-on-surface"
                          )}
                        >
                          {tabLabel}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setLinkPanelOpen(false);
                        setLinkError(null);
                      }}
                      aria-label="Tutup panel link TW"
                      className="p-1 text-on-surface-muted hover:text-on-surface cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {linkTab === "paste" ? (
                    <div className="flex flex-col gap-2">
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={linkInput}
                          onChange={(e) => {
                            setLinkInput(e.target.value);
                            if (linkError) setLinkError(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleApplyPastedLink();
                            }
                          }}
                          placeholder="Tempel link TW (/shop, /news, /events) atau YouTube, Facebook, Instagram..."
                          className="flex-1 rounded bg-surface-container border border-outline focus:border-secondary focus:ring-0 text-xs text-on-surface px-3 py-2"
                        />
                        <button
                          type="button"
                          onClick={handleApplyPastedLink}
                          className="px-3.5 py-2 rounded bg-secondary text-on-secondary text-xs font-semibold uppercase tracking-wider cursor-pointer shrink-0"
                        >
                          Tempel
                        </button>
                      </div>
                      <p className="text-[11px] text-on-surface-muted">
                        Diizinkan: halaman Throttle Warriors (Marketplace, News, Event) serta YouTube, Facebook, dan Instagram. Link eksternal lain akan ditolak.
                      </p>
                      {linkError && (
                        <p className="text-xs text-primary">{linkError}</p>
                      )}
                    </div>
                  ) : pickerLoading ? (
                    <div className="py-4 flex items-center justify-center gap-2 text-xs text-on-surface-muted">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                      Memuat daftar {linkTab}...
                    </div>
                  ) : !pickerItems || pickerItems[linkTab].length === 0 ? (
                    <p className="py-3 text-center text-xs text-on-surface-muted">
                      Belum ada item {linkTab} yang tersedia saat ini.
                    </p>
                  ) : (
                    <div className="max-h-48 overflow-y-auto divide-y divide-outline rounded border border-outline bg-surface-container">
                      {pickerItems[linkTab].map((item) => (
                        <button
                          key={item.href}
                          type="button"
                          onClick={() => {
                            setAttachedLink(item);
                            setLinkPanelOpen(false);
                            setLinkError(null);
                          }}
                          className="w-full px-3 py-2 text-left hover:bg-surface-container-high flex items-center justify-between gap-2 cursor-pointer transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-on-surface truncate">
                              {item.label}
                            </p>
                            <p className="text-[10px] font-mono text-on-surface-muted truncate">
                              {item.href}
                            </p>
                          </div>
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-secondary shrink-0">
                            Pilih
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Pilih topik"
                    value={tag}
                    onChange={(e) => setTag(e.target.value as CommunityTag)}
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-xs font-medium text-on-surface px-2.5 py-1.5"
                  >
                    {COMMUNITY_TAGS.map((t) => (
                      <option key={t.value} value={t.value}>
                        #{t.label}
                      </option>
                    ))}
                  </select>

                  {images.length < MAX_IMAGES && (
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-outline-strong hover:border-secondary text-xs text-on-surface-muted hover:text-on-surface cursor-pointer transition-colors">
                      {uploadingImage ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ImagePlus className="w-3.5 h-3.5" />
                      )}
                      <span>Foto ({images.length}/{MAX_IMAGES})</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        multiple
                        onChange={handleImageUpload}
                        disabled={uploadingImage}
                        className="sr-only"
                      />
                    </label>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setLinkPanelOpen((prev) => !prev);
                      setLinkError(null);
                    }}
                    className={cn(
                      "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border text-xs cursor-pointer transition-colors",
                      linkPanelOpen || attachedLink
                        ? "border-secondary text-secondary bg-secondary/10"
                        : "border-outline-strong hover:border-secondary text-on-surface-muted hover:text-on-surface"
                    )}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>{attachedLink ? "Ganti Link TW" : "Link TW"}</span>
                  </button>

                  <span className="text-[11px] text-on-surface-muted tabular-nums">
                    {content.length}/{MAX_CHARS}
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={posting || uploadingImage || (!content.trim() && !attachedLink)}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded bg-primary hover:bg-primary-hover disabled:opacity-50 text-on-primary text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  {posting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Post
                </button>
              </div>
            </div>
            </div>
          </form>
        </>
      ) : (
        <div className="p-4 rounded-lg bg-surface-container border border-outline flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-on-surface-muted">
            Gabung gratis &amp; login untuk membuat thread, like, atau berdiskusi dengan pilot lainnya.
          </p>
          <Link
            href="/login?next=/community"
            className="px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider shrink-0 w-fit"
          >
            Login / Join
          </Link>
        </div>
      )}

      {user && (
        <button
          type="button"
          onClick={() => {
            setComposerOpen(true);
            window.requestAnimationFrame(() => {
              document.getElementById("community-composer")?.scrollIntoView({
                behavior: "smooth",
                block: "center",
              });
            });
          }}
          aria-label="Buat thread baru"
          className="lg:hidden fixed bottom-5 right-5 z-30 inline-flex items-center justify-center w-14 h-14 rounded-full bg-secondary text-on-secondary shadow-[0_8px_30px_rgba(0,0,0,0.35)] hover:bg-on-surface cursor-pointer transition-transform active:scale-95"
        >
          <Plus className="w-7 h-7" strokeWidth={2.5} />
        </button>
      )}

      {/* Tag Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTag("all")}
          className={cn(
            "px-3 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider whitespace-nowrap transition-colors cursor-pointer",
            activeTag === "all"
              ? "bg-secondary text-on-secondary"
              : "bg-surface-container border border-outline text-on-surface-muted hover:text-on-surface"
          )}
        >
          Semua
        </button>
        {COMMUNITY_TAGS.map((t) => (
          <button
            key={t.value}
            type="button"
            onClick={() => setActiveTag(t.value)}
            className={cn(
              "px-3 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider whitespace-nowrap transition-colors cursor-pointer",
              activeTag === t.value
                ? "bg-primary text-on-primary"
                : "bg-surface-container border border-outline text-on-surface-muted hover:text-on-surface"
            )}
          >
            #{t.label}
          </button>
        ))}
      </div>

      {/* Feed List */}
      {loading ? (
        <div className="py-12 flex items-center justify-center text-on-surface-muted gap-2 text-sm">
          <Loader2 className="w-4 h-4 animate-spin" />
          Memuat community feed...
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="py-12 text-center rounded-lg bg-surface-container border border-outline text-sm text-on-surface-muted">
          Belum ada thread di topik ini. Jadilah yang pertama berbagi!
        </div>
      ) : (
        <>
        <div className="flex flex-col gap-4">
          {filteredPosts
            .slice(
              (Math.min(currentPage, Math.max(1, Math.ceil(filteredPosts.length / POSTS_PER_PAGE))) - 1) *
                POSTS_PER_PAGE,
              Math.min(currentPage, Math.max(1, Math.ceil(filteredPosts.length / POSTS_PER_PAGE))) *
                POSTS_PER_PAGE
            )
            .map((post) => renderPost(post))}
        </div>
        <Pagination
          currentPage={Math.min(
            currentPage,
            Math.max(1, Math.ceil(filteredPosts.length / POSTS_PER_PAGE))
          )}
          totalItems={filteredPosts.length}
          pageSize={POSTS_PER_PAGE}
          onPageChange={setCurrentPage}
          className="pt-2"
        />
        </>
      )}

      {/* Admin Moderation Modal */}
      {modTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-lg bg-surface-container border border-outline p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-headline-sm uppercase text-on-surface">
                {modTarget.action === "warning"
                  ? "Beri Flag Warning"
                  : "Sembunyikan Postingan"}
              </h2>
              <button
                type="button"
                onClick={() => setModTarget(null)}
                className="text-on-surface-muted hover:text-on-surface cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-on-surface-muted line-clamp-2 border-l-2 border-outline pl-3">
              @{modTarget.post.author.callsign}: &ldquo;{modTarget.post.content}&rdquo;
            </p>
            <div className="flex flex-col gap-1">
              <label
                htmlFor="mod-note"
                className="font-label text-label-sm uppercase text-on-surface-muted"
              >
                Alasan / Catatan Moderasi
              </label>
              <textarea
                id="mod-note"
                rows={3}
                value={modNote}
                onChange={(e) => setModNote(e.target.value)}
                placeholder={
                  modTarget.action === "warning"
                    ? "cth: Mohon gunakan bahasa sopan / sertakan detail teknis..."
                    : "cth: Melanggar aturan komunitas / spam promosi..."
                }
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setModTarget(null)}
                className="px-4 py-2 rounded border border-outline-strong text-xs font-semibold uppercase text-on-surface-muted hover:text-on-surface cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={modSaving}
                onClick={() =>
                  handleModerationUpdate(
                    modTarget.post.id,
                    modTarget.action,
                    modNote.trim() || null
                  )
                }
                className={cn(
                  "inline-flex items-center gap-1.5 px-4 py-2 rounded text-xs font-semibold uppercase cursor-pointer",
                  modTarget.action === "warning"
                    ? "bg-amber-500 text-black hover:bg-amber-400"
                    : "bg-primary text-on-primary hover:bg-primary-hover"
                )}
              >
                {modSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {modTarget.action === "warning" ? "Pasang Warning" : "Remove Post"}
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
