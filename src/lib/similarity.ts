import crypto from "crypto";
import type { PrismaClient } from "@prisma/client";

/**
 * Strips comments and normalizes whitespace so structurally identical
 * solutions hash to the same canonical pattern signature.
 */
export function normalizeCode(code: string): string {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "")
    .replace(/#.*$/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function computeNormalizedHash(code: string, language: string): string {
  const normalized = `${language.toLowerCase()}:${normalizeCode(code)}`;
  return crypto.createHash("sha256").update(normalized).digest("hex");
}

function tokenize(code: string): string[] {
  return normalizeCode(code)
    .split(/[^a-zA-Z0-9_]+/)
    .filter((t) => t.length > 0);
}

/**
 * Computes 3-shingle Jaccard similarity in [0, 1] between two code snippets.
 */
export function computeCodeSimilarity(codeA: string, codeB: string): number {
  const normA = normalizeCode(codeA);
  const normB = normalizeCode(codeB);
  if (normA === normB) return 1;

  const tokA = tokenize(normA);
  const tokB = tokenize(normB);
  if (tokA.length < 3 || tokB.length < 3) {
    const setA = new Set(tokA);
    const setB = new Set(tokB);
    const inter = [...setA].filter((x) => setB.has(x)).length;
    const union = new Set([...setA, ...setB]).size;
    return union === 0 ? 0 : inter / union;
  }

  const shinglesA = new Set<string>();
  for (let i = 0; i <= tokA.length - 3; i++) {
    shinglesA.add(`${tokA[i]}|${tokA[i + 1]}|${tokA[i + 2]}`);
  }
  const shinglesB = new Set<string>();
  for (let i = 0; i <= tokB.length - 3; i++) {
    shinglesB.add(`${tokB[i]}|${tokB[i + 1]}|${tokB[i + 2]}`);
  }

  let intersection = 0;
  for (const s of shinglesA) {
    if (shinglesB.has(s)) intersection++;
  }
  const union = shinglesA.size + shinglesB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function parseMetricValue(raw: string | null | undefined, fallback = 9999): number {
  if (!raw) return fallback;
  const match = String(raw).match(/[\d.]+/);
  if (!match) return fallback;
  const val = parseFloat(match[0]);
  return Number.isFinite(val) && val >= 0 ? val : fallback;
}

/**
 * Higher score = more effective solution (lower runtime & lower memory).
 */
export function computePerformanceScore(runtimeMs: number, memoryMb: number): number {
  const runtimeComponent = 10000 / (runtimeMs + 5);
  const memoryComponent = 1000 / (memoryMb + 1);
  return Number((runtimeComponent + memoryComponent).toFixed(2));
}

export interface UpsertTopSolutionInput {
  titleSlug: string;
  title: string;
  difficulty?: string;
  userId?: string;
  authorName?: string;
  language: string;
  code: string;
  runtime?: string | null;
  memory?: string | null;
}

const SIMILARITY_THRESHOLD = 0.85;
const MAX_TOP_SOLUTIONS = 3;

/**
 * Updates the Problem ledger and maintains the Top 3 most effective solutions,
 * clustering identical/highly similar submissions and replacing lower-scoring entries.
 */
export async function upsertTopThreeSolution(
  prisma: PrismaClient,
  input: UpsertTopSolutionInput
) {
  const runtimeMs = parseMetricValue(input.runtime);
  const memoryMb = parseMetricValue(input.memory);
  const performanceScore = computePerformanceScore(runtimeMs, memoryMb);
  const normalizedHash = computeNormalizedHash(input.code, input.language);

  const problem = await prisma.problem.upsert({
    where: { titleSlug: input.titleSlug },
    create: {
      titleSlug: input.titleSlug,
      title: input.title,
      difficulty: input.difficulty || "Medium",
      totalAccepted: 1,
    },
    update: {
      title: input.title,
      ...(input.difficulty ? { difficulty: input.difficulty } : {}),
      totalAccepted: { increment: 1 },
    },
  });

  const existingSolutions = await prisma.topSolution.findMany({
    where: { problemId: problem.id },
    orderBy: { performanceScore: "desc" },
  });

  // 1. Check if an identical or highly similar pattern already exists
  const matched = existingSolutions.find(
    (sol) =>
      sol.normalizedHash === normalizedHash ||
      (sol.language.toLowerCase() === input.language.toLowerCase() &&
        computeCodeSimilarity(sol.code, input.code) >= SIMILARITY_THRESHOLD)
  );

  if (matched) {
    const isBetter = performanceScore > matched.performanceScore;
    await prisma.topSolution.update({
      where: { id: matched.id },
      data: {
        similarityCount: { increment: 1 },
        ...(isBetter
          ? {
              userId: input.userId,
              authorName: input.authorName || "Codeship User",
              code: input.code,
              runtimeMs,
              memoryMb,
              runtimeLabel: input.runtime || null,
              memoryLabel: input.memory || null,
              performanceScore,
            }
          : {}),
      },
    });
    return { problemId: problem.id, action: isBetter ? "clustered_and_upgraded" : "clustered" };
  }

  // 2. Distinct solution pattern: insert if < 3, or replace #3 if score is higher
  if (existingSolutions.length < MAX_TOP_SOLUTIONS) {
    await prisma.topSolution.create({
      data: {
        problemId: problem.id,
        userId: input.userId,
        authorName: input.authorName || "Codeship User",
        language: input.language,
        code: input.code,
        normalizedHash,
        similarityCount: 1,
        runtimeMs,
        memoryMb,
        runtimeLabel: input.runtime || null,
        memoryLabel: input.memory || null,
        performanceScore,
      },
    });
    return { problemId: problem.id, action: "inserted" };
  }

  const lowest = existingSolutions[existingSolutions.length - 1];
  if (performanceScore > lowest.performanceScore) {
    await prisma.$transaction([
      prisma.topSolution.delete({ where: { id: lowest.id } }),
      prisma.topSolution.create({
        data: {
          problemId: problem.id,
          userId: input.userId,
          authorName: input.authorName || "Codeship User",
          language: input.language,
          code: input.code,
          normalizedHash,
          similarityCount: 1,
          runtimeMs,
          memoryMb,
          runtimeLabel: input.runtime || null,
          memoryLabel: input.memory || null,
          performanceScore,
        },
      }),
    ]);
    return { problemId: problem.id, action: "replaced_lowest" };
  }

  return { problemId: problem.id, action: "kept_existing_top3" };
}
