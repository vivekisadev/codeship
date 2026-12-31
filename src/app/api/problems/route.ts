import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import { SEED_PROBLEMS } from "@/lib/seedProblems";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const difficulty = searchParams.get("difficulty") || "All";

    const dbProblems = await prisma.problem.findMany({
      where: {
        ...(difficulty !== "All" ? { difficulty } : {}),
        ...(q
          ? {
              OR: [
                { title: { contains: q, mode: "insensitive" } },
                { titleSlug: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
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

    const filteredSeed = SEED_PROBLEMS.filter((p) => {
      const matchDiff = difficulty === "All" || p.difficulty === difficulty;
      const matchQ =
        !q || p.title.toLowerCase().includes(q) || p.titleSlug.toLowerCase().includes(q);
      return matchDiff && matchQ;
    });

    return NextResponse.json({
      problems: dbProblems.length > 0 ? dbProblems : filteredSeed,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load problems";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
