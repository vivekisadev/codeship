import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://codeship-bay.vercel.app";

const AI_CRAWLERS = [
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "ClaudeBot",
  "anthropic-ai",
  "PerplexityBot",
  "Google-Extended",
  "CCBot",
];

const DISALLOW_PRIVATE = [
  "/api/auth/",
  "/api/debug",
  "/api/dump-accounts",
  "/api/settings",
  "/api/submissions",
  "/api/report",
  "/api/test-env",
  "/dashboard",
  "/settings",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/problems", "/problems/", "/docs", "/llms.txt", "/llms-full.txt"],
        disallow: DISALLOW_PRIVATE,
      },
      ...AI_CRAWLERS.map((bot) => ({
        userAgent: bot,
        allow: ["/", "/problems", "/problems/", "/docs", "/llms.txt", "/llms-full.txt"],
        disallow: DISALLOW_PRIVATE,
      })),
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
