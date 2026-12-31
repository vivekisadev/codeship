import type { MetadataRoute } from "next";
import prisma from "@/lib/db";
import { SEED_PROBLEMS } from "@/lib/seedProblems";

export const dynamic = "force-dynamic";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://codeship-bay.vercel.app";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/problems`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/docs`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/login`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];

  try {
    const problems = await prisma.problem.findMany({
      select: { titleSlug: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
      take: 1000,
    });

    const slugs =
      problems.length > 0
        ? problems.map((p) => ({ titleSlug: p.titleSlug, updatedAt: p.updatedAt }))
        : SEED_PROBLEMS.map((p) => ({ titleSlug: p.titleSlug, updatedAt: new Date() }));

    const problemRoutes: MetadataRoute.Sitemap = slugs.map((p) => ({
      url: `${SITE_URL}/problems/${p.titleSlug}`,
      lastModified: p.updatedAt,
      changeFrequency: "weekly",
      priority: 0.8,
    }));

    return [...staticRoutes, ...problemRoutes];
  } catch {
    return staticRoutes;
  }
}
