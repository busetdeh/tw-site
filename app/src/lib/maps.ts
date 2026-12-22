/**
 * Safely extract a Google Maps embed iframe src URL from either a full
 * `<iframe src="...">` snippet or a direct URL. Rejects non-Google hosts.
 */
export function extractGoogleMapEmbedUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const iframeMatch = trimmed.match(/src\s*=\s*["']([^"']+)["']/i);
  const candidate = iframeMatch ? iframeMatch[1].trim() : trimmed;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:") return null;
    const isGoogleMaps =
      parsed.hostname === "www.google.com" ||
      parsed.hostname === "google.com" ||
      parsed.hostname === "maps.google.com";
    if (!isGoogleMaps) return null;
    if (!parsed.pathname.startsWith("/maps")) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Resolve embed URL: prefer explicit `mapEmbedUrl`, fall back to `coordinates`,
 * or query by `name + city`.
 */
export function resolveFlySpotMapEmbed(spot: {
  mapEmbedUrl?: string | null;
  coordinates?: string | null;
  name: string;
  city: string;
}): string {
  const safeCustom = extractGoogleMapEmbedUrl(spot.mapEmbedUrl);
  if (safeCustom) return safeCustom;

  if (spot.coordinates?.trim()) {
    return `https://maps.google.com/maps?q=${encodeURIComponent(spot.coordinates.trim())}&z=14&output=embed`;
  }

  return `https://maps.google.com/maps?q=${encodeURIComponent(`${spot.name} ${spot.city}`)}&z=14&output=embed`;
}

export function resolveFlySpotExternalMapUrl(spot: {
  coordinates?: string | null;
  name: string;
  city: string;
}): string {
  const query = spot.coordinates?.trim() || `${spot.name} ${spot.city}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
