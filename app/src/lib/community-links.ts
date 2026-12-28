export type CommunityLinkCategory =
  | "marketplace"
  | "news"
  | "event"
  | "youtube"
  | "facebook"
  | "instagram";

export interface ParsedTwLink {
  href: string;
  category: CommunityLinkCategory;
  label: string;
  sublabel: string;
  slug?: string;
  isExternal?: boolean;
}

const KNOWN_TW_HOSTS = new Set([
  "throttlewarriors.id",
  "www.throttlewarriors.id",
  "throttlewarriors.com",
  "www.throttlewarriors.com",
  "tw-site.vercel.app",
]);

const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
  "music.youtube.com",
]);

const FACEBOOK_HOSTS = new Set([
  "facebook.com",
  "www.facebook.com",
  "m.facebook.com",
  "fb.watch",
  "fb.com",
  "www.fb.com",
]);

const INSTAGRAM_HOSTS = new Set([
  "instagram.com",
  "www.instagram.com",
  "instagr.am",
]);

function getAllowedHosts(): Set<string> {
  const hosts = new Set(KNOWN_TW_HOSTS);
  if (typeof window !== "undefined" && window.location?.hostname) {
    hosts.add(window.location.hostname.toLowerCase());
  }
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (siteUrl) {
    try {
      hosts.add(new URL(siteUrl).hostname.toLowerCase());
    } catch {
      // ignore invalid env url
    }
  }
  return hosts;
}

function humanizeSlug(slug: string): string {
  const decoded = (() => {
    try {
      return decodeURIComponent(slug);
    } catch {
      return slug;
    }
  })();
  return decoded
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function classifyTwPath(pathname: string, search = ""): ParsedTwLink | null {
  const cleanPath = pathname.replace(/\/+$/, "") || "/";
  const fullHref = `${cleanPath}${search}`;

  if (cleanPath === "/shop") {
    return {
      href: fullHref,
      category: "marketplace",
      label: "TW Marketplace",
      sublabel: "Jelajahi semua produk resmi, sparepart & gear FPV",
    };
  }
  const shopMatch = cleanPath.match(/^\/shop\/([^/]+)$/);
  if (shopMatch) {
    return {
      href: fullHref,
      category: "marketplace",
      label: humanizeSlug(shopMatch[1]),
      sublabel: "Produk di TW Marketplace",
      slug: shopMatch[1],
    };
  }

  if (cleanPath === "/rentals") {
    return {
      href: fullHref,
      category: "marketplace",
      label: "TW Gear Rental",
      sublabel: "Sewa unit & ground station Throttle Warriors",
    };
  }
  const rentalMatch = cleanPath.match(/^\/rentals\/([^/]+)$/);
  if (rentalMatch) {
    return {
      href: fullHref,
      category: "marketplace",
      label: humanizeSlug(rentalMatch[1]),
      sublabel: "Unit Rental di TW Marketplace",
      slug: rentalMatch[1],
    };
  }

  const sellerMatch = cleanPath.match(/^\/seller\/([^/]+)$/);
  if (sellerMatch) {
    return {
      href: fullHref,
      category: "marketplace",
      label: `Katalog @${sellerMatch[1]}`,
      sublabel: "Etalase Seller / Toko di TW Marketplace",
      slug: sellerMatch[1],
    };
  }

  if (cleanPath === "/news") {
    return {
      href: fullHref,
      category: "news",
      label: "TW News & Updates",
      sublabel: "Artikel, liputan & kabar terbaru Throttle Warriors",
    };
  }
  const newsMatch = cleanPath.match(/^\/news\/([^/]+)$/);
  if (newsMatch) {
    return {
      href: fullHref,
      category: "news",
      label: humanizeSlug(newsMatch[1]),
      sublabel: "Berita di Throttle Warriors",
      slug: newsMatch[1],
    };
  }

  if (cleanPath === "/events") {
    return {
      href: fullHref,
      category: "event",
      label: "TW Events",
      sublabel: "Jadwal race, meetup & fly day resmi Throttle Warriors",
    };
  }
  if (cleanPath === "/events/register") {
    return {
      href: fullHref,
      category: "event",
      label: "Registrasi Event TW",
      sublabel: "Pendaftaran resmi event Throttle Warriors",
    };
  }

  return null;
}

export const TW_LINK_ERROR_MSG =
  "Hanya link dari website Throttle Warriors (Marketplace, News, Event) serta YouTube, Facebook, dan Instagram yang diizinkan.";

function classifySocialUrl(url: URL): ParsedTwLink | null {
  const host = url.hostname.toLowerCase();
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const normalizedHref = url.toString();

  if (YOUTUBE_HOSTS.has(host)) {
    const isShort = path.startsWith("/shorts/");
    const isChannel = path.startsWith("/@") || path.startsWith("/channel/") || path.startsWith("/c/");
    const label = isShort
      ? "YouTube Shorts"
      : isChannel
        ? `YouTube ${path.replace(/^\//, "")}`
        : host === "youtu.be" || url.searchParams.has("v")
          ? "Video YouTube"
          : "YouTube";
    return {
      href: normalizedHref,
      category: "youtube",
      label,
      sublabel: "Tonton di YouTube",
      isExternal: true,
    };
  }

  if (FACEBOOK_HOSTS.has(host)) {
    const isVideo = host === "fb.watch" || path.includes("/videos") || path.includes("/reel");
    return {
      href: normalizedHref,
      category: "facebook",
      label: isVideo ? "Video Facebook" : "Postingan Facebook",
      sublabel: "Buka di Facebook",
      isExternal: true,
    };
  }

  if (INSTAGRAM_HOSTS.has(host)) {
    const isReel = path.startsWith("/reel/") || path.startsWith("/reels/");
    const isPost = path.startsWith("/p/");
    const handleMatch = path.match(/^\/([a-zA-Z0-9._-]+)$/);
    const label = isReel
      ? "Instagram Reel"
      : isPost
        ? "Postingan Instagram"
        : handleMatch
          ? `Instagram @${handleMatch[1]}`
          : "Instagram";
    return {
      href: normalizedHref,
      category: "instagram",
      label,
      sublabel: "Buka di Instagram",
      isExternal: true,
    };
  }

  return null;
}

export function normalizeTwLink(
  rawInput: string
): { ok: true; link: ParsedTwLink } | { ok: false; error: string } {
  const raw = rawInput.trim().replace(/[),.;!?]+$/, "");
  if (!raw) {
    return { ok: false, error: "Masukkan link terlebih dahulu." };
  }

  if (raw.startsWith("/")) {
    const [pathPart, queryPart] = raw.split("?", 2);
    const parsed = classifyTwPath(pathPart, queryPart ? `?${queryPart}` : "");
    if (!parsed) {
      return { ok: false, error: TW_LINK_ERROR_MSG };
    }
    return { ok: true, link: parsed };
  }

  const candidate = /^www\./i.test(raw) ? `https://${raw}` : raw;
  if (/^https?:\/\//i.test(candidate)) {
    try {
      const url = new URL(candidate);
      const allowed = getAllowedHosts();
      if (allowed.has(url.hostname.toLowerCase())) {
        const parsed = classifyTwPath(url.pathname, url.search);
        if (!parsed) {
          return { ok: false, error: TW_LINK_ERROR_MSG };
        }
        return { ok: true, link: parsed };
      }

      const social = classifySocialUrl(url);
      if (social) {
        return { ok: true, link: social };
      }

      return { ok: false, error: TW_LINK_ERROR_MSG };
    } catch {
      return { ok: false, error: TW_LINK_ERROR_MSG };
    }
  }

  return { ok: false, error: TW_LINK_ERROR_MSG };
}

const URL_IN_TEXT_REGEX = /\b(?:https?:\/\/[^\s<>'"]+|www\.[^\s<>'"]+)/gi;
const RELATIVE_TW_PATH_REGEX =
  /(?:^|\s)(\/(?:shop|rentals|seller|news|events)(?:\/[a-zA-Z0-9._-]+)*(?:\?[a-zA-Z0-9=&._%-]+)?)(?=$|\s|[),.;!?])/g;

export function findDisallowedUrlsInText(text: string): string[] {
  const bad: string[] = [];
  const matches = text.match(URL_IN_TEXT_REGEX) ?? [];
  for (const m of matches) {
    const candidate = /^www\./i.test(m) ? `https://${m}` : m;
    const result = normalizeTwLink(candidate);
    if (!result.ok) {
      bad.push(m);
    }
  }
  return Array.from(new Set(bad));
}

export function extractTwLinksFromText(text: string): {
  body: string;
  links: ParsedTwLink[];
} {
  const found = new Map<string, ParsedTwLink>();
  const lines = text.split("\n");
  const keptLines: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed) {
      const standalone = normalizeTwLink(trimmed);
      if (standalone.ok) {
        found.set(standalone.link.href, standalone.link);
        continue;
      }
    }

    // Check inline full TW URLs
    const urlMatches = line.match(URL_IN_TEXT_REGEX) ?? [];
    for (const u of urlMatches) {
      const res = normalizeTwLink(u);
      if (res.ok) found.set(res.link.href, res.link);
    }

    // Check inline relative TW paths
    let match: RegExpExecArray | null;
    RELATIVE_TW_PATH_REGEX.lastIndex = 0;
    while ((match = RELATIVE_TW_PATH_REGEX.exec(line)) !== null) {
      const res = normalizeTwLink(match[1]);
      if (res.ok) found.set(res.link.href, res.link);
    }

    keptLines.push(line);
  }

  return {
    body: keptLines.join("\n").trim(),
    links: Array.from(found.values()),
  };
}
