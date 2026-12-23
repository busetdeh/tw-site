import type { CommunityModerationStatus, CommunityTag } from "@/types/database";

export interface CommunityTagMeta {
  value: CommunityTag;
  label: string;
}

export const COMMUNITY_TAGS: CommunityTagMeta[] = [
  { value: "general", label: "Umum" },
  { value: "freestyle", label: "Freestyle" },
  { value: "race", label: "Race" },
  { value: "repair", label: "Repair / Tanya" },
  { value: "flyday", label: "Fly Day" },
  { value: "wtb", label: "WTB / Cari Part" },
];

export const COMMUNITY_TAG_LABELS: Record<CommunityTag, string> = {
  general: "Umum",
  freestyle: "Freestyle",
  race: "Race",
  repair: "Repair / Tanya",
  flyday: "Fly Day",
  wtb: "WTB / Cari Part",
};

export const MODERATION_STATUS_LABELS: Record<CommunityModerationStatus, string> = {
  active: "Aktif",
  warning: "Warning",
  removed: "Dihapus Admin",
};

export interface FeedAuthor {
  id: string;
  callsign: string;
  full_name: string | null;
  city_name: string | null;
  avatar_url: string | null;
  is_seller_verified?: boolean;
  role?: string;
}

export interface FeedPostView {
  id: string;
  author_id: string;
  parent_id: string | null;
  content: string;
  tag: CommunityTag;
  images: string[];
  is_pinned?: boolean;
  moderation_status: CommunityModerationStatus;
  moderation_note: string | null;
  created_at: string;
  author: FeedAuthor;
  likeCount: number;
  likedByMe: boolean;
  replies: FeedPostView[];
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const sec = Math.max(0, Math.floor(diffMs / 1000));
  if (sec < 60) return "baru saja";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m lalu`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}j lalu`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}h lalu`;
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export const DEMO_COMMUNITY_POSTS: FeedPostView[] = [
  {
    id: "demo-post-1",
    author_id: "demo-vortex",
    parent_id: null,
    content:
      "Sabtu pagi jam 06.30 ada sesi Fly Day santai di PIK 2. Yang mau test rig baru atau bawa cinewhoop buat chasing bareng, gas merapat!",
    tag: "flyday",
    images: ["/images/image_1.png"],
    is_pinned: true,
    moderation_status: "active",
    moderation_note: null,
    created_at: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
    author: {
      id: "demo-vortex",
      callsign: "vortexfpv",
      full_name: "Raka Pratama",
      city_name: "Jakarta Selatan",
      avatar_url: "/images/pilots/image_1.png",
      is_seller_verified: true,
    },
    likeCount: 14,
    likedByMe: false,
    replies: [
      {
        id: "demo-reply-1",
        author_id: "demo-kaze",
        parent_id: "demo-post-1",
        content: "Ikut om! Bawa 5 inch O3 sama 3 pack 6S.",
        tag: "flyday",
        images: [],
        moderation_status: "active",
        moderation_note: null,
        created_at: new Date(Date.now() - 65 * 60 * 1000).toISOString(),
        author: {
          id: "demo-kaze",
          callsign: "kazefpv",
          full_name: "Bima Sakti",
          city_name: "Tangerang",
          avatar_url: "/images/pilots/image_2.png",
          is_seller_verified: false,
        },
        likeCount: 3,
        likedByMe: false,
        replies: [],
      },
    ],
  },
  {
    id: "demo-post-2",
    author_id: "demo-kaze",
    parent_id: null,
    content:
      "Ada rekomendasi tuning PID Betaflight 4.5 buat frame 5 inch heavy freestyle + GoPro Hero 12? Masih agak propwash pas turun dive cepat.",
    tag: "repair",
    images: [],
    moderation_status: "warning",
    moderation_note:
      "Pengingat Admin: Mohon sertakan log blackbox atau detail motor/prop agar diskusi teknis lebih akurat.",
    created_at: new Date(Date.now() - 8 * 3600 * 1000).toISOString(),
    author: {
      id: "demo-kaze",
      callsign: "kazefpv",
      full_name: "Bima Sakti",
      city_name: "Bandung",
      avatar_url: "/images/pilots/image_2.png",
      is_seller_verified: false,
    },
    likeCount: 6,
    likedByMe: false,
    replies: [],
  },
  {
    id: "demo-post-3",
    author_id: "demo-nitro",
    parent_id: null,
    content:
      "WTB bekas normal: Radiomaster Boxer ELRS 2.4GHz. Prefer COD Jakarta / rekber TW Marketplace. Drop harga & kondisi di reply ya!",
    tag: "wtb",
    images: [],
    moderation_status: "active",
    moderation_note: null,
    created_at: new Date(Date.now() - 26 * 3600 * 1000).toISOString(),
    author: {
      id: "demo-nitro",
      callsign: "nitro_quad",
      full_name: "Dimas Aditya",
      city_name: "Jakarta Barat",
      avatar_url: "/images/pilots/image_3.png",
      is_seller_verified: true,
    },
    likeCount: 4,
    likedByMe: false,
    replies: [],
  },
];
