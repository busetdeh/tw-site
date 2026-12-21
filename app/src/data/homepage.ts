export interface HeroSlide {
  id: string;
  headline: string;
  description: string;
  image: string;
  imageAlt: string;
  primaryCta: { label: string; href: string };
  secondaryCta: { label: string; href: string };
}

export interface CommunityStat {
  value: string;
  label: string;
  tabular?: boolean;
}

export interface FeaturedItem {
  id: string;
  title: string;
  seller: string;
  priceLabel: string;
  badge: "OFFICIAL" | "USED" | "RENTAL";
  image: string;
  imageAlt: string;
  ctaLabel: string;
  ctaVariant: "primary" | "outline";
  href: string;
}

export interface FeaturedPilot {
  callsign: string;
  location: string;
  specialty: string;
  rigTag: string;
  meta: string;
  avatar: string;
  avatarAlt: string;
  href: string;
}

export interface NewsItem {
  id: string;
  category: string;
  date: string;
  title: string;
  summary: string;
  image: string;
  imageAlt: string;
  ctaLabel: string;
  href: string;
}

export interface ServiceCardItem {
  id: string;
  badge: string;
  badgeVariant: "light" | "muted";
  title: string;
  description: string;
  meta: string;
  image: string;
  imageAlt: string;
  ctaLabel: string;
  ctaVariant: "primary" | "outline";
  href: string;
}

export interface UpcomingEvent {
  id: string;
  day: string;
  month: string;
  accent: "red" | "white" | "dark";
  title: string;
  details: string;
  ctaLabel: string;
  href: string;
}

export const HERO_SLIDES: HeroSlide[] = [
  {
    id: "squadron",
    headline: "FLY. BUILD. TRADE.",
    description:
      "Indonesia's free-to-join FPV drone squadron. Trade verified member spareparts, gear up with official merch, or rent race-ready livestreaming kits for your next event.",
    image: "/images/image_1.png",
    imageAlt: "Custom 5-inch FPV drone banking mid-air inside a dark industrial hangar",
    primaryCta: { label: "Explore Marketplace", href: "/shop" },
    secondaryCta: { label: "Join Free", href: "/register" },
  },
  {
    id: "night-series",
    headline: "TW NIGHT SERIES.",
    description:
      "48 pilots, 120 heats under the LED gates at PIK 2 Warehouse. Catch the Round 1 podium recap or register your quad for the West Java Spec Cup.",
    image: "/images/image_2.png",
    imageAlt: "TW Night Series Round 1 illuminated LED race gates in Jakarta",
    primaryCta: { label: "Read Event Recap", href: "/events" },
    secondaryCta: { label: "Register Pilot", href: "/events/register" },
  },
  {
    id: "streamer-gear",
    headline: "STREAM EVERY HEAT.",
    description:
      "Book our Pelican-cased Ground Station Streamer Pack from Rp 150.000 / day with Basecamp pickup or instant courier delivery.",
    image: "/images/image_3.png",
    imageAlt: "FPV ground station livestreaming desk with multi-feed monitors",
    primaryCta: { label: "Book Streamer Gear", href: "/rentals" },
    secondaryCta: { label: "Book Repair Bench", href: "/repair-booking" },
  },
];

export const COMMUNITY_STATS: CommunityStat[] = [
  { value: "150+", label: "Free Pilots", tabular: true },
  { value: "MERCH & SPAREPARTS", label: "Official & Member Lapak" },
  { value: "STREAMER GEAR", label: "Daily Event Rental" },
  { value: "40+", label: "Events", tabular: true },
];

export const FEATURED_ITEMS: FeaturedItem[] = [
  {
    id: "tw-carbon-pit-tee",
    title: "TW Carbon Pit Tee",
    seller: "Official TW • Jakarta",
    priceLabel: "Rp 225.000",
    badge: "OFFICIAL",
    image: "/images/image_4.png",
    imageAlt: "TW Carbon Pit Tee in matte black",
    ctaLabel: "Add +",
    ctaVariant: "primary",
    href: "/shop/tw-carbon-pit-tee",
  },
  {
    id: "t-motor-f60-pro-v",
    title: "T-Motor F60 Pro V 1950KV",
    seller: "@VortexFPV • Bandung",
    priceLabel: "Rp 450.000",
    badge: "USED",
    image: "/images/image_5.png",
    imageAlt: "T-Motor F60 Pro V 1950KV brushless FPV motor",
    ctaLabel: "View",
    ctaVariant: "outline",
    href: "/shop/t-motor-f60-pro-v-1950kv",
  },
  {
    id: "dji-o3-air-unit",
    title: "DJI O3 Air Unit (Like New)",
    seller: "@RyuSpeed • Surabaya",
    priceLabel: "Rp 2.850.000",
    badge: "USED",
    image: "/images/image_6.png",
    imageAlt: "DJI O3 Air Unit digital FPV transmitter and camera",
    ctaLabel: "View",
    ctaVariant: "outline",
    href: "/shop/dji-o3-air-unit",
  },
  {
    id: "ground-station-pack",
    title: "Ground Station Streamer Pack",
    seller: "TW Basecamp • Jakarta",
    priceLabel: "Rp 150k / day",
    badge: "RENTAL",
    image: "/images/image_7.png",
    imageAlt: "FPV Ground Station Streamer Pack in rugged hardcase",
    ctaLabel: "Book",
    ctaVariant: "outline",
    href: "/rentals",
  },
];

export const FEATURED_PILOTS: FeaturedPilot[] = [
  {
    callsign: "@VORTEXFPV",
    location: "Bandung",
    specialty: "Freestyle",
    rigTag: 'DJI O3 • Apex 5"',
    meta: "3 Items Listed",
    avatar: "/images/image_8.png",
    avatarAlt: "@VortexFPV pilot portrait",
    href: "/pilots/vortexfpv",
  },
  {
    callsign: "@KESTRELFPV",
    location: "Jakarta",
    specialty: "Cinelifter",
    rigTag: "Walksnail • Shendrones X8",
    meta: "2 Rigs Active",
    avatar: "/images/image_9.png",
    avatarAlt: "@KestrelFPV pilot portrait",
    href: "/pilots/kestrelfpv",
  },
  {
    callsign: "@RYUSPEED",
    location: "Surabaya",
    specialty: "Racing",
    rigTag: "HDZero • Five33 Switchback",
    meta: "5 Items Listed",
    avatar: "/images/image_10.png",
    avatarAlt: "@RyuSpeed pilot portrait",
    href: "/pilots/ryuspeed",
  },
];

export const HIGHLIGHT_EVENT = {
  dateLocation: "12 JAN 2026 • JAKARTA",
  title: "TW NIGHT SERIES ROUND 1: 48 PILOTS UNDER THE LIGHTS",
  summary:
    "Over 120 heats flown across the PIK 2 indoor circuit. @RyuSpeed claimed P1 in the 5-inch Pro bracket with a 18.4s fastest lap, streamed live via TW Basecamp ground station.",
  image: "/images/image_2.png",
  imageAlt: "FPV racing drones flying through crimson LED race gates at Throttle Warriors Night Series",
  stats: [
    { value: "48", label: "Pilots" },
    { value: "18.4s", label: "Best Lap" },
  ],
  ctaLabel: "Read Recap",
  href: "/events",
};

export const NEWS_ITEMS: NewsItem[] = [
  {
    id: "spec-rules-2026",
    category: "NEWS",
    date: "10 JAN 2026",
    title: "2026 West Java Spec Class Rules & Motor KV Cap",
    summary:
      "Standardized 6S 1950KV limits and mandatory VTX pit-mode checks ahead of February's Bandung qualifier.",
    image: "/images/image_11.png",
    imageAlt: "FPV pilots tuning 5-inch racing quads at a pit table in Bandung",
    ctaLabel: "Read News",
    href: "/events",
  },
  {
    id: "streamer-kits",
    category: "EVENT GEAR",
    date: "05 JAN 2026",
    title: "Streamer Ground Station Kits Open for Regional Organizers",
    summary:
      "Community chapters can now book multi-feed HDMI capture packs with Basecamp pickup or instant courier.",
    image: "/images/image_3.png",
    imageAlt: "Mobile FPV race livestreaming station with HDMI capture monitors",
    ctaLabel: "View Rental Pack",
    href: "/rentals",
  },
];

export const TRAINING_REPAIR_ITEMS: ServiceCardItem[] = [
  {
    id: "fpv-training",
    badge: "TRAINING",
    badgeVariant: "light",
    title: "1-on-1 Acro & Race Line Coaching",
    description:
      "Simulator-to-field progression, gate cornering, and throttle control with senior TW pilots.",
    meta: "From Rp 350.000 / session",
    image: "/images/image_12.png",
    imageAlt: "FPV drone instructor coaching a pilot in an indoor training bay",
    ctaLabel: "Book Training",
    ctaVariant: "primary",
    href: "/repair-booking",
  },
  {
    id: "repair-bench",
    badge: "REPAIR BENCH",
    badgeVariant: "muted",
    title: "Build, Soldering & Blackbox PID Tune",
    description:
      "ESC/FC replacement, ELRS binding, conformal coating, and full hover-test verification.",
    meta: "Est. 1–2 Days Turnaround",
    image: "/images/image_13.png",
    imageAlt: "FPV technician soldering a 5-inch flight controller on an ESD repair mat",
    ctaLabel: "Request Repair",
    ctaVariant: "outline",
    href: "/repair-booking",
  },
];

export const UPCOMING_EVENTS: UpcomingEvent[] = [
  {
    id: "jakarta-bando",
    day: "24",
    month: "JAN",
    accent: "red",
    title: "Jakarta Night Bando Jam",
    details: "PIK 2 Warehouse • Freestyle & Open Streamer Pit",
    ctaLabel: "RSVP Free",
    href: "/events/register",
  },
  {
    id: "west-java-spec",
    day: "08",
    month: "FEB",
    accent: "white",
    title: "West Java Spec Cup Qualifier",
    details: 'Bandung Sport Hub • 5" Spec Class • Live HDZero Feed',
    ctaLabel: "Register Pilot",
    href: "/events/register",
  },
  {
    id: "surabaya-whoop",
    day: "22",
    month: "FEB",
    accent: "dark",
    title: "Surabaya Micro Whoop Open",
    details: "Tunjungan Indoor Arena • 65mm & 75mm TinyWhoop",
    ctaLabel: "RSVP Free",
    href: "/events/register",
  },
];

export interface HomeGalleryCard {
  id: string;
  badge: string;
  badgeVariant: "muted" | "light" | "primary";
  title: string;
  subtitle: string;
  image: string;
  imageAlt: string;
  href: string;
}

export const HOME_GALLERY_HIGHLIGHTS: HomeGalleryCard[] = [
  {
    id: "pik2-gap-dive",
    badge: "BANDO FREESTYLE",
    badgeVariant: "muted",
    title: "PIK 2 Warehouse Gap Dive",
    subtitle: "@VortexFPV • Jakarta Utara",
    image: "/images/image_14.png",
    imageAlt: "PIK 2 Bando Dive Session",
    href: "/gallery",
  },
  {
    id: "pangrango-golden-hour",
    badge: "CINELIFTER",
    badgeVariant: "light",
    title: "Pangrango Ridge Golden Hour",
    subtitle: "@KestrelFPV • West Java",
    image: "/images/image_15.png",
    imageAlt: "West Java Ridge Cinelifter Run",
    href: "/gallery",
  },
  {
    id: "twilight-pit-check",
    badge: "SQUADRON MEET",
    badgeVariant: "primary",
    title: "Twilight Pit Check & Lipo Charge",
    subtitle: "TW Chapter • Bandung",
    image: "/images/image_16.png",
    imageAlt: "Twilight Squadron Pit Table",
    href: "/gallery",
  },
];

export interface HomeSpotCard {
  id: string;
  badge: string;
  badgeVariant: "muted" | "light" | "surface";
  title: string;
  subtitle: string;
  image: string;
  imageAlt: string;
  href: string;
}

export const HOME_FLY_SPOTS: HomeSpotCard[] = [
  {
    id: "pik2-warehouse-complex",
    badge: "BANDO • OPEN",
    badgeVariant: "muted",
    title: "PIK 2 Warehouse Complex",
    subtitle: 'Jakarta Utara • 5" Freestyle • 25mW–200mW',
    image: "/images/image_14.png",
    imageAlt: "PIK 2 Warehouse Bando",
    href: "/fly-spots",
  },
  {
    id: "tw-basecamp-indoor-arena",
    badge: "INDOOR TRACK",
    badgeVariant: "light",
    title: "TW Basecamp Indoor Arena",
    subtitle: 'Jakarta Selatan • Whoop & 5" LED Gates',
    image: "/images/image_2.png",
    imageAlt: "TW Basecamp Indoor Race Arena",
    href: "/fly-spots",
  },
  {
    id: "pangrango-ridge-trailhead",
    badge: "LONG RANGE",
    badgeVariant: "surface",
    title: "Pangrango Ridge Trailhead",
    subtitle: 'Bogor, West Java • Cinelifter & 7" LR',
    image: "/images/image_15.png",
    imageAlt: "Pangrango Ridge Trailhead",
    href: "/fly-spots",
  },
];
