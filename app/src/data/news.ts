export type NewsCategory = "recap" | "rules" | "gear" | "chapter";

export interface NewsPost {
  id: string;
  slug: string;
  title: string;
  category: NewsCategory;
  categoryLabel: string;
  summary: string;
  content: string;
  coverImage: string;
  imageAlt: string;
  location: string;
  publishedAt: string;
  authorName: string;
  authorAvatar: string | null;
  readMinutes: number;
  isFeatured: boolean;
}

export const NEWS_CATEGORY_LABELS: Record<NewsCategory, string> = {
  recap: "Race Recaps",
  rules: "Rules & Tech",
  gear: "Event Gear",
  chapter: "Chapter Meets",
};

export const DEMO_NEWS_POSTS: NewsPost[] = [
  {
    id: "news-night-series-round-1",
    slug: "tw-night-series-round-1-48-pilots-under-the-lights",
    title: "TW Night Series Round 1: 48 Pilots Under the Lights",
    category: "recap",
    categoryLabel: NEWS_CATEGORY_LABELS.recap,
    summary: "Over 120 heats flew across the PIK 2 indoor circuit with a clean Pro bracket finish.",
    content:
      "Over 120 heats flew across the PIK 2 indoor circuit. @RyuSpeed claimed P1 in the 5-inch Pro bracket with an 18.4s fastest lap, streamed live via the TW Basecamp ground station.\n\nThe night was built around tight LED gates, fast turnarounds, and a pit lane full of pilots sharing setup notes between heats. Zero dropped frames meant every final lap was captured for the community recap.\n\nRound 2 registration opens soon. Bring a race-ready quad, a charged set of packs, and your best spotter callouts.",
    coverImage: "/images/events/image_1.png",
    imageAlt: "TW Night Series FPV race under LED gates",
    location: "Jakarta",
    publishedAt: "2026-01-12T08:00:00+07:00",
    authorName: "@RyuSpeed",
    authorAvatar: "/images/image_8.png",
    readMinutes: 4,
    isFeatured: true,
  },
  {
    id: "news-west-java-spec-rules",
    slug: "2026-west-java-spec-class-rules-motor-kv-cap",
    title: "2026 West Java Spec Class Rules & Motor KV Cap",
    category: "rules",
    categoryLabel: NEWS_CATEGORY_LABELS.rules,
    summary: "Standardized 6S 1950KV limits and mandatory VTX pit-mode checks ahead of the Bandung qualifier.",
    content:
      "The West Java Spec Class is standardizing its 6S motor KV cap at 1950KV for the 2026 qualifier series. The update keeps the class close, predictable, and easier for new pilots to enter.\n\nAll quads must also pass a VTX pit-mode check before entering the grid. Organizers will publish the full technical checklist before race day.",
    coverImage: "/images/events/image_2.png",
    imageAlt: "FPV race quad prepared for technical inspection",
    location: "Bandung",
    publishedAt: "2026-01-10T08:00:00+07:00",
    authorName: "TW Tech Desk",
    authorAvatar: null,
    readMinutes: 5,
    isFeatured: false,
  },
  {
    id: "news-streamer-ground-station",
    slug: "streamer-ground-station-kits-open-for-regional-organizers",
    title: "Streamer Ground Station Kits Open for Regional Organizers",
    category: "gear",
    categoryLabel: NEWS_CATEGORY_LABELS.gear,
    summary: "Community chapters can now book multi-feed HDMI capture packs with Basecamp pickup or courier delivery.",
    content:
      "Regional organizers can now reserve the TW Basecamp Streamer Pack for race days, chapter meets, and community broadcasts. Each kit includes multi-feed HDMI capture, a rugged Pelican case, and a setup checklist.\n\nBookings start at Rp 150.000 per day. Pickup is available from Basecamp, with instant courier delivery available in selected areas.",
    coverImage: "/images/rental/image_1.png",
    imageAlt: "FPV ground station streamer kit in a rugged case",
    location: "Jakarta",
    publishedAt: "2026-01-05T08:00:00+07:00",
    authorName: "TW Basecamp",
    authorAvatar: null,
    readMinutes: 3,
    isFeatured: false,
  },
  {
    id: "news-pik-2-bando-jam",
    slug: "pik-2-warehouse-bando-jam-safety-spotter-protocol",
    title: "PIK 2 Warehouse Bando Jam: Safety & Spotter Protocol",
    category: "chapter",
    categoryLabel: NEWS_CATEGORY_LABELS.chapter,
    summary: "Updated frequency allocation and LiPo fire-bag rules for Sunday morning freestyle sessions.",
    content:
      "The PIK 2 Warehouse Bando Jam is moving to a simple spotter rotation so every pilot gets clean air and a clear launch call. Frequency allocation will be posted at the pit table before the first pack.\n\nEvery pilot must bring a LiPo fire bag and keep batteries in the marked charging zone. The chapter crew will provide a safety briefing before open flight.",
    coverImage: "/images/spots/image_1.png",
    imageAlt: "Indoor FPV flying spot prepared for a chapter meet",
    location: "Jakarta Utara",
    publishedAt: "2026-01-02T08:00:00+07:00",
    authorName: "TW Jakarta Chapter",
    authorAvatar: null,
    readMinutes: 4,
    isFeatured: false,
  },
  {
    id: "news-blackbox-pid-guide",
    slug: "6s-5-inch-race-quad-blackbox-pid-filter-guide",
    title: "6S 5-Inch Race Quad: Blackbox PID & Filter Guide",
    category: "rules",
    categoryLabel: NEWS_CATEGORY_LABELS.rules,
    summary: "How TW Basecamp technicians dial out propwash and motor heat using RPM filtering and dynamic idle.",
    content:
      "A clean blackbox log turns tuning into a repeatable process. Start with a low-noise hover log, check motor heat, then use the propwash section of the log to guide your next PID change.\n\nThis guide covers the baseline filter stack, dynamic idle checks, and the signs that a motor is being pushed too hard for the frame and prop combination.",
    coverImage: "/images/repair/image_1.png",
    imageAlt: "FPV technician tuning a race quad at a repair bench",
    location: "TW Tech Bench",
    publishedAt: "2025-12-28T08:00:00+07:00",
    authorName: "TW Tech Desk",
    authorAvatar: null,
    readMinutes: 6,
    isFeatured: false,
  },
  {
    id: "news-pangrango-cinelifter",
    slug: "pangrango-ridge-cinelifter-expedition-recap",
    title: "Pangrango Ridge Cinelifter Expedition Recap",
    category: "recap",
    categoryLabel: NEWS_CATEGORY_LABELS.recap,
    summary: "Six long-range pilots captured 4K120 ridge dives at 2,100m elevation with zero failsafes.",
    content:
      "The Pangrango expedition combined careful route planning, long-range video links, and a small crew that knew when to pack up. Six pilots captured the ridge line in changing wind without a single failsafe.\n\nThe footage is now being cut into a community reel. Pilots interested in future long-range missions can join the next planning call through the Squadron roster.",
    coverImage: "/images/gallery/image_1.png",
    imageAlt: "Cinelifter FPV flight over a mountain ridge",
    location: "Bogor",
    publishedAt: "2025-12-21T08:00:00+07:00",
    authorName: "@KestrelFPV",
    authorAvatar: null,
    readMinutes: 4,
    isFeatured: false,
  },
];
