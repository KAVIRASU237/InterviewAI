import { getSiteUrl } from "@/lib/brand";
import type { MetadataRoute } from "next";

const siteUrl = getSiteUrl();

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/about", "/contact", "/security", "/privacy", "/terms", "/cookies", "/refund", "/docs", "/blog"],
        disallow: ["/api/", "/i/", "/login", "/register", "/settings", "/projects", "/interviews", "/candidates", "/questions", "/org"],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
