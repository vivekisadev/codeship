import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import { findSeedProblem } from "@/lib/seedProblems";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const dbProblem = await prisma.problem.findUnique({
      where: { titleSlug: slug },
      include: {
        topSolutions: {
          orderBy: { performanceScore: "desc" },
          take: 3,
        },
      },
    });

    const problem = dbProblem ?? findSeedProblem(slug);

    if (!problem) {
      return NextResponse.json({ error: "Problem not found" }, { status: 404 });
    }

    return NextResponse.json({ problem });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load problem";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
