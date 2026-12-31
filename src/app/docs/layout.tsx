import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Documentation & Architecture",
  description:
    "Learn how Codeship intercepts LeetCode submissions at the network layer, generates offscreen snapshots, syncs to GitHub, and ranks Top-3 solutions.",
  alternates: {
    canonical: "/docs",
  },
};

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
