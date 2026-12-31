"use client";

import { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Trophy,
  Zap,
  HardDrive,
  Users,
  Copy,
  Check,
  ExternalLink,
  Code2,
  BookOpen,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import styles from "../problems.module.css";

export interface TopSolutionDTO {
  id: string;
  authorName: string;
  language: string;
  code: string;
  similarityCount: number;
  runtimeLabel: string | null;
  memoryLabel: string | null;
  performanceScore: number;
}

export interface ProblemDetailDTO {
  id: string;
  titleSlug: string;
  title: string;
  difficulty: string;
  totalAccepted: number;
  topSolutions: TopSolutionDTO[];
  statement?: string;
  examples?: { input: string; output: string; explanation?: string }[];
  constraints?: string[];
  tags?: string[];
}

const rankLabels = ["Rank #1 • Optimal", "Rank #2 • Runner-Up", "Rank #3 • Alternative"];

export function ProblemDetailClientUI({ problem }: { problem: ProblemDetailDTO }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [copied, setCopied] = useState(false);

  const activeSolution = problem.topSolutions[activeIndex];

  const handleCopy = async () => {
    if (!activeSolution) return;
    await navigator.clipboard.writeText(activeSolution.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const diffVariant =
    problem.difficulty === "Easy"
      ? "emerald"
      : problem.difficulty === "Hard"
        ? "rose"
        : "amber";

  return (
    <div className={styles.pageShell}>
      <Navbar
        rightContent={
          <Link href="/dashboard" style={{ textDecoration: "none" }}>
            <Button>Dashboard</Button>
          </Link>
        }
      />

      <main className={styles.main} style={{ maxWidth: "1260px" }}>
        <Link href="/problems" className={styles.backLink}>
          <ArrowLeft size={15} /> Back to Problem Library
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className={styles.detailHeader}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <h1 className={styles.title}>{problem.title}</h1>
              <Badge variant={diffVariant}>{problem.difficulty}</Badge>
              {problem.tags?.map((tag) => (
                <Badge key={tag}>{tag}</Badge>
              ))}
            </div>
            <p className={styles.subtitle} style={{ marginTop: 6 }}>
              {problem.totalAccepted} accepted submissions analyzed · Retaining the top{" "}
              {problem.topSolutions.length} most effective distinct patterns.
            </p>
          </div>

          <a
            href={`https://leetcode.com/problems/${problem.titleSlug}/`}
            target="_blank"
            rel="noreferrer"
            style={{ textDecoration: "none" }}
          >
            <Button>
              Open on LeetCode <ExternalLink size={14} />
            </Button>
          </a>
        </motion.div>

        <div className={styles.splitWorkspace}>
          {/* Left Pane: LeetCode / TakeUForward-style Problem Statement */}
          <Card>
            <CardHeader>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <BookOpen size={17} style={{ color: "var(--accent-secondary)" }} />
                <CardTitle>Problem Description</CardTitle>
              </div>
              <CardDescription>Statement, examples, and constraints</CardDescription>
            </CardHeader>
            <CardContent>
              <div className={styles.statementBox}>
                <p>
                  {problem.statement ||
                    `Solve ${problem.title} optimally and compare your approach against the Top 3 highest-performing distinct patterns captured by Codeship.`}
                </p>

                {problem.examples && problem.examples.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <strong style={{ color: "var(--text-primary)", fontSize: "0.86rem" }}>
                      Examples
                    </strong>
                    {problem.examples.map((ex, i) => (
                      <div key={i} className={styles.exampleCard}>
                        <div>
                          <strong>Input:</strong> {ex.input}
                        </div>
                        <div>
                          <strong>Output:</strong> {ex.output}
                        </div>
                        {ex.explanation && (
                          <div style={{ color: "var(--text-secondary)", marginTop: 4 }}>
                            <strong>Explanation:</strong> {ex.explanation}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {problem.constraints && problem.constraints.length > 0 && (
                  <div>
                    <strong
                      style={{
                        color: "var(--text-primary)",
                        fontSize: "0.86rem",
                        display: "block",
                        marginBottom: 8,
                      }}
                    >
                      Constraints
                    </strong>
                    <ul className={styles.constraintList}>
                      {problem.constraints.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Right Pane: Top-3 Solutions & Code Workspace */}
          <div>
            {problem.topSolutions.length === 0 ? (
              <Card className={styles.emptyCard}>
                <Code2 size={32} style={{ color: "var(--text-tertiary)" }} />
                <h3>No ranked solutions yet</h3>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
                  Submit an accepted solution on LeetCode to populate the Top 3 leaderboard.
                </p>
              </Card>
            ) : (
              <>
                <div style={{ marginBottom: 14 }}>
                  <TabsList>
                    {problem.topSolutions.map((sol, idx) => (
                      <TabsTrigger
                        key={sol.id}
                        active={activeIndex === idx}
                        onClick={() => setActiveIndex(idx)}
                      >
                        <Trophy
                          size={14}
                          style={{
                            color:
                              idx === 0
                                ? "#f59e0b"
                                : idx === 1
                                  ? "#94a3b8"
                                  : "#d97706",
                          }}
                        />
                        {rankLabels[idx] || `Rank #${idx + 1}`}
                        <Badge>{sol.language}</Badge>
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </div>

                <AnimatePresence mode="wait">
                  {activeSolution && (
                    <motion.div
                      key={activeSolution.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.22 }}
                    >
                      <Card>
                        <CardHeader>
                          <div
                            style={{
                              display: "flex",
                              flexWrap: "wrap",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: 10,
                            }}
                          >
                            <div>
                              <CardTitle>
                                {rankLabels[activeIndex] || `Solution #${activeIndex + 1}`}
                              </CardTitle>
                              <CardDescription>
                                Best implementation contributed by {activeSolution.authorName}
                              </CardDescription>
                            </div>

                            <Badge variant="indigo">
                              <Users size={12} /> {activeSolution.similarityCount}{" "}
                              {activeSolution.similarityCount === 1
                                ? "submission matched"
                                : "similar submissions matched"}
                            </Badge>
                          </div>
                        </CardHeader>

                        <CardContent>
                          <div className={styles.metricsStrip}>
                            <div className={styles.metricBox}>
                              <span className={styles.metricLabel}>
                                <Trophy size={12} /> Effectiveness Score
                              </span>
                              <span className={styles.metricValue}>
                                {activeSolution.performanceScore.toFixed(1)} pts
                              </span>
                            </div>
                            <div className={styles.metricBox}>
                              <span className={styles.metricLabel}>
                                <Zap size={12} /> Runtime
                              </span>
                              <span className={styles.metricValue}>
                                {activeSolution.runtimeLabel || "N/A"}
                              </span>
                            </div>
                            <div className={styles.metricBox}>
                              <span className={styles.metricLabel}>
                                <HardDrive size={12} /> Memory
                              </span>
                              <span className={styles.metricValue}>
                                {activeSolution.memoryLabel || "N/A"}
                              </span>
                            </div>
                            <div className={styles.metricBox}>
                              <span className={styles.metricLabel}>
                                <Code2 size={12} /> Language
                              </span>
                              <span className={styles.metricValue}>{activeSolution.language}</span>
                            </div>
                          </div>

                          <div className={styles.codeFrame}>
                            <div className={styles.codeToolbar}>
                              <div className={styles.dots}>
                                <span className={styles.dot} style={{ background: "#ff5f56" }} />
                                <span className={styles.dot} style={{ background: "#ffbd2e" }} />
                                <span className={styles.dot} style={{ background: "#27c93f" }} />
                                <span
                                  style={{
                                    marginLeft: 10,
                                    fontSize: "0.78rem",
                                    color: "#8b949e",
                                    fontFamily: "monospace",
                                  }}
                                >
                                  {problem.titleSlug} · {activeSolution.language}
                                </span>
                              </div>

                              <Button onClick={handleCopy}>
                                {copied ? (
                                  <>
                                    <Check size={13} style={{ color: "#10b981" }} /> Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy size={13} /> Copy Code
                                  </>
                                )}
                              </Button>
                            </div>

                            <pre className={styles.codePre}>
                              <code>{activeSolution.code}</code>
                            </pre>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  )}
                </AnimatePresence>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
