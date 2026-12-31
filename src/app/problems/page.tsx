import type { Metadata } from "next";
import prisma from "@/lib/db";
import { SEED_PROBLEMS } from "@/lib/seedProblems";
import { ProblemsClientUI } from "./ProblemsClientUI";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Community Problem Library & Top-3 Optimal Solutions",
  description:
    "Browse LeetCode problems synced via Codeship with automated similarity clustering and the Top 3 highest-performing solutions per problem.",
  alternates: {
    canonical: "/problems",
  },
  openGraph: {
    title: "Community Problem Library & Top-3 Optimal Solutions | Codeship",
    description:
      "Browse LeetCode problems synced via Codeship with similarity clustering and Top-3 runtime/memory ranked solutions.",
    url: "/problems",
    type: "website",
  },
};

export default async function ProblemsPage() {
  const dbProblems = await prisma.problem.findMany({
    include: {
      topSolutions: {
        orderBy: { performanceScore: "desc" },
        take: 3,
        select: {
          id: true,
          language: true,
          runtimeLabel: true,
          memoryLabel: true,
          performanceScore: true,
          similarityCount: true,
          authorName: true,
        },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  const initialProblems = dbProblems.length > 0 ? dbProblems : SEED_PROBLEMS;

  return <ProblemsClientUI initialProblems={initialProblems} />;
}
