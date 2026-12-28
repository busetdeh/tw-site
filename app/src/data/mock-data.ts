export type ListingType = "official_merch" | "sparepart" | "rental";

export interface MarketplaceItem {
  slug: string;
  title: string;
  listingType: ListingType;
  category: string;
  condition: "New" | "Used";
  sellerName: string;
  sellerCallsign?: string;
  sellerType?: "pilot" | "store";
  storeName?: string;
  originCity: string;
  price: number;
  depositAmount?: number;
  stock: number;
  weightGrams: number;
  image: string;
  gallery: string[];
  description: string;
  variants?: string[];
  specs: { label: string; value: string }[];
  includedItems?: string[];
}

export interface PilotRecord {
  callsign: string;
  slug: string;
  fullName: string;
  city: string;
  specialty: "Freestyle" | "Racing" | "Cinelifter" | "Whoop";
  sellerType?: "pilot" | "store";
  storeName?: string;
  verified: boolean;
  avatar: string;
  bio: string;
  rigsCount: number;
  itemsForSale: number;
  primaryRig: string;
  rigs: {
    name: string;
    category: string;
    image: string;
    specs: { label: string; value: string }[];
  }[];
}

export interface FlySpot {
  id: string;
  name: string;
  city: string;
  type: "Bando" | "Open Field" | "Indoor Arena" | "Mountain Ridge";
  difficulty: "Beginner" | "Intermediate" | "Pro";
  access: "Public" | "Permit Required" | "Basecamp";
  description: string;
  image: string;
  bestTime: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  pilot: string;
  category: "Freestyle" | "Racing" | "Cinelifter" | "Events";
  mediaType: "Photo" | "Reel";
  image: string;
  location: string;
}

export const MARKETPLACE_ITEMS: MarketplaceItem[] = [
  {
    slug: "tw-carbon-pit-tee",
    title: "TW Carbon Pit Tee",
    listingType: "official_merch",
    category: "Official Merch",
    condition: "New",
    sellerName: "Official TW",
    originCity: "Jakarta",
    price: 225000,
    stock: 24,
    weightGrams: 260,
    image: "/images/shop/image_1.png",
    gallery: [
      "/images/shop/image_1.png",
      "/images/product/image_1.png",
      "/images/product/image_2.png",
      "/images/product/image_4.png",
    ],
    description:
      "Heavyweight 240gsm combed cotton tee finished in matte obsidian black with crisp white Throttle Warriors stencil branding and crimson slash.",
    variants: ["S", "M", "L", "XL"],
    specs: [
      { label: "Material", value: "100% Combed Cotton 240gsm" },
      { label: "Fit", value: "Relaxed Boxy Fit" },
      { label: "Print", value: "High-Density Matte Plastisol" },
      { label: "Weight", value: "260g" },
    ],
  },
  {
    slug: "t-motor-f60-pro-v-1950kv",
    title: "T-Motor F60 Pro V 2207.5",
    listingType: "sparepart",
    category: "FPV Spareparts",
    condition: "Used",
    sellerName: "@VortexFPV",
    sellerCallsign: "vortexfpv",
    originCity: "Bandung",
    price: 450000,
    stock: 2,
    weightGrams: 120,
    image: "/images/product/image_1.png",
    gallery: [
      "/images/product/image_1.png",
      "/images/product/image_2.png",
      "/images/product/image_3.png",
      "/images/product/image_4.png",
    ],
    description:
      "Single spare motor pulled from a lightly flown 5-inch freestyle backup rig. Smooth N52H arc magnets, zero shaft play, and uncut 150mm 20AWG silicone leads.",
    variants: ["1750KV (6S Cinematic)", "1950KV (6S Freestyle)", "2550KV (4S / Racing)"],
    specs: [
      { label: "Brand / Model", value: "T-Motor F60 Pro V" },
      { label: "Stator Size", value: "2207.5" },
      { label: "Input Voltage", value: "4S–6S LiPo" },
      { label: "Shaft & Mount", value: "M5 Prop • 16×16mm" },
      { label: "Lead Wire", value: "20AWG • 150mm" },
    ],
  },
  {
    slug: "dji-o3-air-unit",
    title: "DJI O3 Air Unit (Like New)",
    listingType: "sparepart",
    category: "FPV Spareparts",
    condition: "Used",
    sellerName: "@RyuSpeed",
    sellerCallsign: "ryuspeed",
    originCity: "Surabaya",
    price: 2850000,
    stock: 1,
    weightGrams: 180,
    image: "/images/shop/image_2.png",
    gallery: [
      "/images/shop/image_2.png",
      "/images/product/image_3.png",
      "/images/product/image_2.png",
      "/images/product/image_4.png",
    ],
    description:
      "Verified DJI O3 Air Unit with scratch-free lens and original coaxial cable. Tested at TW Basecamp bench before listing.",
    variants: ["Full Kit (Cam + VTX)", "VTX Module Only"],
    specs: [
      { label: "Video Link", value: "DJI O3 1080p/100fps" },
      { label: "Onboard Storage", value: "20GB Internal" },
      { label: "FOV", value: "155° Ultra-Wide" },
      { label: "Weight", value: "38g (unit + cam)" },
    ],
  },
  {
    slug: "tw-lipo-strap-pack",
    title: "TW Kevlar LiPo Strap (3-Pack)",
    listingType: "official_merch",
    category: "Official Merch",
    condition: "New",
    sellerName: "Official TW",
    originCity: "Jakarta",
    price: 115000,
    stock: 40,
    weightGrams: 80,
    image: "/images/shop/image_3.png",
    gallery: ["/images/shop/image_3.png", "/images/shop/image_1.png"],
    description:
      "Rubberized non-slip Kevlar battery straps with crimson aluminum buckle built for hard bando crashes.",
    variants: ["20×250mm", "20×300mm"],
    specs: [
      { label: "Material", value: "Kevlar Weave + Silicone Grip" },
      { label: "Buckle", value: "Anodized Steel" },
      { label: "Pack Size", value: "3 Straps" },
    ],
  },
  {
    slug: "speedybee-f405-v4-stack",
    title: "SpeedyBee F405 V4 BLS 55A Stack",
    listingType: "sparepart",
    category: "FPV Spareparts",
    condition: "New",
    sellerName: "@KazeFPV",
    sellerCallsign: "kazefpv",
    originCity: "Bandung",
    price: 1050000,
    stock: 3,
    weightGrams: 160,
    image: "/images/shop/image_4.png",
    gallery: ["/images/shop/image_4.png", "/images/product/image_2.png"],
    description:
      "Brand new sealed 30.5×30.5mm FC/ESC stack with built-in Bluetooth tuning via SpeedyBee App.",
    variants: ["55A Stack", "60A Stack"],
    specs: [
      { label: "MCU", value: "STM32F405" },
      { label: "Mounting", value: "30.5×30.5mm" },
      { label: "ESC Current", value: "55A Continuous" },
      { label: "BEC", value: "5V / 9V Dual" },
    ],
  },
  {
    slug: "fpv-ground-station-streamer-pack",
    title: "FPV Ground Station Streamer Pack",
    listingType: "rental",
    category: "Streamer Gear Rental",
    condition: "New",
    sellerName: "TW Basecamp",
    originCity: "Jakarta",
    price: 150000,
    depositAmount: 200000,
    stock: 2,
    weightGrams: 4200,
    image: "/images/rental/image_1.png",
    gallery: ["/images/rental/image_1.png", "/images/shop/image_5.png"],
    description:
      "Pelican-cased livestreaming station engineered for regional FPV races, bando jams, and indoor whoop qualifiers. Includes multi-feed HDMI capture and zero-latency monitoring.",
    specs: [
      { label: "Daily Rate", value: "Rp 150.000 / day" },
      { label: "Security Deposit", value: "Rp 200.000 (Mandatory)" },
      { label: "Pickup Location", value: "TW Basecamp Jakarta Selatan" },
      { label: "Inputs", value: "4× HDMI 1080p60 Capture" },
    ],
    includedItems: [
      "4-Channel HDMI USB-C Capture Interface",
      "Dual 1080p Field Monitors w/ Hoods",
      "HDZero / Analog Diversity Feed Splitter",
      "4× Braided HDMI 2.1 Cables + Power Strip",
      "Weatherproof Pelican Hardcase",
    ],
  },
];

export const PILOTS: PilotRecord[] = [
  {
    callsign: "@VORTEXFPV",
    slug: "vortexfpv",
    fullName: "Rama Pratama",
    city: "Bandung",
    specialty: "Freestyle",
    verified: true,
    avatar: "/images/pilots/image_1.png",
    bio: "Bando freestyle pilot & custom 5-inch builder based in Bandung. Building clean, durable rigs and sharing verified spares with the squadron.",
    rigsCount: 2,
    itemsForSale: 3,
    primaryRig: 'DJI O3 • Apex 5"',
    rigs: [
      {
        name: "Apex 5 Freestyle",
        category: "Freestyle",
        image: "/images/pilot-profile/image_2.png",
        specs: [
          { label: "Frame", value: 'ImpulseRC Apex 5" EVO' },
          { label: "Motors", value: "T-Motor F60 Pro V 1950KV" },
          { label: "FC / ESC", value: "SpeedyBee F405 V4 55A" },
          { label: "VTX System", value: "DJI O3 Air Unit" },
          { label: "Radio", value: "ELRS 2.4GHz" },
        ],
      },
      {
        name: "CineLog 35 V2",
        category: "Cinelifter",
        image: "/images/pilot-profile/image_3.png",
        specs: [
          { label: "Frame", value: 'GEPRC CineLog 35 V2 3.5"' },
          { label: "Motors", value: "SPEEDX2 2105.5 2650KV" },
          { label: "FC / ESC", value: "TAKER F405 45A AIO" },
          { label: "VTX System", value: "DJI O3 Air Unit" },
          { label: "Radio", value: "ELRS 2.4GHz" },
        ],
      },
    ],
  },
  {
    callsign: "@KESTRELFPV",
    slug: "kestrelfpv",
    fullName: "Dimas Wibowo",
    city: "Jakarta",
    specialty: "Cinelifter",
    verified: true,
    avatar: "/images/pilots/image_2.png",
    bio: "Commercial cinelifter operator flying heavy-lift X8 setups for automotive and live sports broadcasts.",
    rigsCount: 3,
    itemsForSale: 1,
    primaryRig: "Walksnail • Shendrones X8",
    rigs: [
      {
        name: "Shendrones Siccario X8",
        category: "Cinelifter",
        image: "/images/pilot-profile/image_4.png",
        specs: [
          { label: "Frame", value: 'Shendrones Siccario X8 7.5"' },
          { label: "Motors", value: "T-Motor Velox V2812 925KV" },
          { label: "FC / ESC", value: "Holybro Kakute H7 HDV" },
          { label: "VTX System", value: "Walksnail Avatar HD Pro" },
          { label: "Camera", value: "BMPCC 6K / FX3" },
        ],
      },
    ],
  },
  {
    callsign: "@RYUSPEED",
    slug: "ryuspeed",
    fullName: "Kenji Hartono",
    city: "Surabaya",
    specialty: "Racing",
    verified: true,
    avatar: "/images/pilots/image_3.png",
    bio: "TW Night Series Round 1 P1 finisher. Obsessed with ultralight 5-inch racing builds and low-latency HDZero feeds.",
    rigsCount: 4,
    itemsForSale: 5,
    primaryRig: "HDZero • Five33 Switchback",
    rigs: [
      {
        name: "Five33 Switchback Pro",
        category: "Racing",
        image: "/images/pilot-profile/image_5.png",
        specs: [
          { label: "Frame", value: 'Five33 Switchback Pro 5"' },
          { label: "Motors", value: "Five33 Headsup 2020KV" },
          { label: "FC / ESC", value: "Foxeer F722 V4 Mini" },
          { label: "VTX System", value: "HDZero Race V3" },
          { label: "Radio", value: "ELRS 2.4GHz 500Hz" },
        ],
      },
    ],
  },
  {
    callsign: "@GARUDAWHOOP",
    slug: "garudawhoop",
    fullName: "Bima Nugroho",
    city: "Jakarta",
    specialty: "Whoop",
    verified: true,
    avatar: "/images/pilots/image_4.png",
    bio: "Indoor tinywhoop track designer and micro-class organizer for Jakarta warehouse nights.",
    rigsCount: 5,
    itemsForSale: 2,
    primaryRig: "Analog • 65mm Meteor",
    rigs: [],
  },
  {
    callsign: "@NEBULA7",
    slug: "nebula7",
    fullName: "Sari Wijaya",
    city: "Yogyakarta",
    specialty: "Freestyle",
    verified: true,
    avatar: "/images/pilots/image_5.png",
    bio: "Long-range mountain surfer and freestyle pilot exploring Central Java ridges and sunrise valleys.",
    rigsCount: 2,
    itemsForSale: 4,
    primaryRig: 'DJI O3 • Chimera 7"',
    rigs: [],
  },
];

export const FLY_SPOTS: FlySpot[] = [
  {
    id: "pik2-warehouse",
    name: "PIK 2 Indoor Warehouse",
    city: "Jakarta",
    type: "Indoor Arena",
    difficulty: "Intermediate",
    access: "Basecamp",
    description: "Home circuit for TW Night Series LED gate races and weekend open streamer pits.",
    image: "/images/spots/image_1.png",
    bestTime: "Fri–Sat 19:00–23:00 WIB",
  },
  {
    id: "cikole-ridge",
    name: "Cikole Pine Ridge",
    city: "Bandung",
    type: "Mountain Ridge",
    difficulty: "Pro",
    access: "Public",
    description: "High-elevation long-range diving line with crisp morning visibility and zero RF congestion.",
    image: "/images/spots/image_2.png",
    bestTime: "06:00–09:00 WIB",
  },
  {
    id: "sentul-bando",
    name: "Sentul Concrete Structure",
    city: "Bogor",
    type: "Bando",
    difficulty: "Pro",
    access: "Permit Required",
    description: "Multi-level open concrete pillars ideal for technical matty flips and inverted yaw spins.",
    image: "/images/spots/image_3.png",
    bestTime: "07:00–11:00 WIB",
  },
  {
    id: "kenjeran-field",
    name: "Kenjeran Coastal Park",
    city: "Surabaya",
    type: "Open Field",
    difficulty: "Beginner",
    access: "Public",
    description: "Wide coastal grass field great for maiden flights, PID hover tests, and spec gate practice.",
    image: "/images/spots/image_4.png",
    bestTime: "15:30–17:30 WIB",
  },
  {
    id: "kaliurang-valley",
    name: "Kaliurang Volcanic Valley",
    city: "Yogyakarta",
    type: "Mountain Ridge",
    difficulty: "Intermediate",
    access: "Public",
    description: "Scenic mountain-surfing corridor overlooking Merapi slopes with clean GPS return lines.",
    image: "/images/spots/image_5.png",
    bestTime: "06:00–08:30 WIB",
  },
  {
    id: "kemang-whoop-lounge",
    name: "TW Basecamp Whoop Bay",
    city: "Jakarta",
    type: "Indoor Arena",
    difficulty: "Beginner",
    access: "Basecamp",
    description: "Dedicated 65mm/75mm micro-whoop track right next to the TW repair bench and streamer studio.",
    image: "/images/spots/image_6.png",
    bestTime: "Daily 10:00–20:00 WIB",
  },
];

export const GALLERY_ITEMS: GalleryItem[] = [
  { id: "g1", title: "LED Gate Tunnel Run", pilot: "@RyuSpeed", category: "Racing", mediaType: "Reel", image: "/images/gallery/image_1.png", location: "Jakarta" },
  { id: "g2", title: "Inverted Drop Through Steel", pilot: "@VortexFPV", category: "Freestyle", mediaType: "Reel", image: "/images/gallery/image_2.png", location: "Bandung" },
  { id: "g3", title: "Midnight Bando Session", pilot: "@VortexFPV", category: "Freestyle", mediaType: "Photo", image: "/images/gallery/image_3.png", location: "Bogor" },
  { id: "g4", title: "X8 Track Car Chase", pilot: "@KestrelFPV", category: "Cinelifter", mediaType: "Reel", image: "/images/gallery/image_4.png", location: "Sentul" },
  { id: "g5", title: "Round 1 Podium Finish", pilot: "Official TW", category: "Events", mediaType: "Photo", image: "/images/gallery/image_5.png", location: "Jakarta" },
  { id: "g6", title: "Ridge Line Sunset Surf", pilot: "@Nebula7", category: "Cinelifter", mediaType: "Photo", image: "/images/gallery/image_6.png", location: "Yogyakarta" },
  { id: "g7", title: "HDZero Pit Wall Setup", pilot: "TW Basecamp", category: "Events", mediaType: "Photo", image: "/images/gallery/image_7.png", location: "Jakarta" },
  { id: "g8", title: "5-Inch Spec Qualifier Heat 4", pilot: "@KazeFPV", category: "Racing", mediaType: "Reel", image: "/images/gallery/image_8.png", location: "Bandung" },
  { id: "g9", title: "TinyWhoop Night Heats", pilot: "@GarudaWhoop", category: "Racing", mediaType: "Photo", image: "/images/gallery/image_9.png", location: "Jakarta" },
];
