import prisma from "@/lib/db";
import { ProblemsClientUI } from "./ProblemsClientUI";

export const dynamic = "force-dynamic";

export default async function ProblemsPage() {
  const problems = await prisma.problem.findMany({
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

  return <ProblemsClientUI initialProblems={problems} />;
}
