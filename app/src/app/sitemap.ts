import type { MetadataRoute } from "next";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.throttlewarriors.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    "",
    "/community",
    "/pilots",
    "/fly-spots",
    "/gallery",
    "/events",
    "/events/register",
    "/news",
    "/shop",
    "/rentals",
    "/repair-booking",
    "/terms",
    "/privacy",
    "/rental-policy",
  ];

  return routes.map((route) => ({
    url: `${SITE_URL}${route}`,
    lastModified: new Date(),
    changeFrequency: route === "" || route === "/shop" ? "daily" : "weekly",
    priority: route === "" ? 1 : route === "/shop" || route === "/rentals" ? 0.9 : 0.7,
  }));
}
