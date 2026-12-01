import { notFound } from "next/navigation";
import prisma from "@/lib/db";
import { ProblemDetailClientUI } from "./ProblemDetailClientUI";

export const dynamic = "force-dynamic";

export default async function ProblemDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const problem = await prisma.problem.findUnique({
    where: { titleSlug: slug },
    include: {
      topSolutions: {
        orderBy: { performanceScore: "desc" },
        take: 3,
      },
    },
  });

  if (!problem) {
    notFound();
  }

  return <ProblemDetailClientUI problem={problem} />;
}
