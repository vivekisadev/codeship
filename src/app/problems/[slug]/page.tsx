import type { Metadata } from "next";
import { notFound } from "next/navigation";
import prisma from "@/lib/db";
import { findSeedProblem } from "@/lib/seedProblems";
import { ProblemDetailClientUI } from "./ProblemDetailClientUI";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const dbProblem = await prisma.problem.findUnique({
    where: { titleSlug: slug },
    select: { title: true, difficulty: true, totalAccepted: true },
  });
  const problem = dbProblem ?? findSeedProblem(slug);

  if (!problem) {
    return { title: "Problem Not Found" };
  }

  const description = `Explore the Top 3 most effective ${problem.difficulty} solutions for ${problem.title} (${problem.totalAccepted} accepted submissions analyzed on Codeship).`;

  return {
    title: `${problem.title} — Top 3 Solutions`,
    description,
    alternates: {
      canonical: `/problems/${slug}`,
    },
    openGraph: {
      title: `${problem.title} — Top 3 Solutions | Codeship`,
      description,
      url: `/problems/${slug}`,
      type: "article",
    },
  };
}

export default async function ProblemDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const dbProblem = await prisma.problem.findUnique({
    where: { titleSlug: slug },
    include: {
      topSolutions: {
        orderBy: { performanceScore: "desc" },
        take: 3,
      },
    },
  });

  const seed = findSeedProblem(slug);
  const problem = dbProblem ?? seed;

  if (!problem) {
    notFound();
  }

  return (
    <ProblemDetailClientUI
      problem={{
        ...problem,
        statement: seed?.statement,
        examples: seed?.examples,
        constraints: seed?.constraints,
        tags: seed?.tags,
      }}
    />
  );
}
