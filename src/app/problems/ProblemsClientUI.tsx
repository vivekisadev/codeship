"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Search, Sparkles, Zap, Users, ArrowRight, Code2 } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import styles from "./problems.module.css";

export interface ProblemSummary {
  id: string;
  titleSlug: string;
  title: string;
  difficulty: string;
  totalAccepted: number;
  topSolutions: {
    id: string;
    language: string;
    runtimeLabel: string | null;
    memoryLabel: string | null;
    performanceScore: number;
    similarityCount: number;
    authorName: string;
  }[];
}

const difficultyVariant = (diff: string) => {
  if (diff === "Easy") return "emerald" as const;
  if (diff === "Hard") return "rose" as const;
  return "amber" as const;
};

export function ProblemsClientUI({ initialProblems }: { initialProblems: ProblemSummary[] }) {
  const [query, setQuery] = useState("");
  const [difficulty, setDifficulty] = useState("All");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialProblems.filter((p) => {
      const matchDiff = difficulty === "All" || p.difficulty === difficulty;
      const matchQuery =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.titleSlug.toLowerCase().includes(q);
      return matchDiff && matchQuery;
    });
  }, [initialProblems, query, difficulty]);

  return (
    <div className={styles.pageShell}>
      <Navbar
        rightContent={
          <Link href="/dashboard" style={{ textDecoration: "none" }}>
            <Button>Dashboard</Button>
          </Link>
        }
      />

      <main className={styles.main}>
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className={styles.hero}
        >
          <span className={styles.eyebrow}>
            <Sparkles size={14} /> Top-3 Effective Solutions & Similarity Clustering
          </span>
          <h1 className={styles.title}>Community Problem Library</h1>
          <p className={styles.subtitle}>
            Explore problems synced across Codeship. Similar submissions are clustered
            automatically, and each problem retains only the top 3 highest-performing
            solutions ranked by runtime and memory efficiency.
          </p>
        </motion.div>

        <div className={styles.controls}>
          <div className={styles.searchWrap}>
            <Search size={16} className={styles.searchIcon} />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search problems by name or slug..."
              className={styles.searchInput}
            />
          </div>

          <div className={styles.filterRow}>
            {["All", "Easy", "Medium", "Hard"].map((level) => (
              <Button
                key={level}
                active={difficulty === level}
                onClick={() => setDifficulty(level)}
              >
                {level}
              </Button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <Card className={styles.emptyCard}>
            <Code2 size={34} style={{ color: "var(--text-tertiary)" }} />
            <h3 style={{ fontSize: "1.1rem", fontWeight: 700 }}>No problems found yet</h3>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", maxWidth: 420 }}>
              Once accepted LeetCode solutions are synced through Codeship, they will
              appear here with their Top 3 most effective implementations.
            </p>
          </Card>
        ) : (
          <div className={styles.grid}>
            {filtered.map((problem, index) => {
              const best = problem.topSolutions[0];
              const totalClusters = problem.topSolutions.reduce(
                (acc, s) => acc + s.similarityCount,
                0
              );

              return (
                <motion.div
                  key={problem.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.35,
                    delay: Math.min(index * 0.04, 0.3),
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  <Link href={`/problems/${problem.titleSlug}`} className={styles.cardLink}>
                    <Card interactive>
                      <CardHeader>
                        <div className={styles.cardTopRow}>
                          <CardTitle>{problem.title}</CardTitle>
                          <Badge variant={difficultyVariant(problem.difficulty)}>
                            {problem.difficulty}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className={styles.metaRow}>
                          <Badge variant="indigo">
                            Top {problem.topSolutions.length} Saved
                          </Badge>
                          {best?.runtimeLabel && (
                            <Badge variant="emerald">
                              <Zap size={11} /> {best.runtimeLabel}
                            </Badge>
                          )}
                          {best?.language && <Badge>{best.language}</Badge>}
                        </div>

                        <div className={styles.cardFooter}>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                            <Users size={13} /> {totalClusters || problem.totalAccepted} synced
                          </span>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 4,
                              color: "var(--text-primary)",
                              fontWeight: 600,
                            }}
                          >
                            View Top 3 <ArrowRight size={13} />
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
