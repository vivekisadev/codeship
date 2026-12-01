import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import prisma from "@/lib/db";
import { DashboardClientUI } from "./DashboardClientUI";

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  const reqHeaders = await headers();
  const host = reqHeaders.get("host") || "";
  const isLocalhost =
    process.env.NODE_ENV !== "production" &&
    (host.startsWith("localhost") || host.startsWith("127.0.0.1"));

  if (!session?.user?.email && !isLocalhost) {
    redirect("/login");
  }

  let user = session?.user?.email
    ? await prisma.user.findUnique({
        where: { email: session.user.email },
        include: {
          submissions: {
            orderBy: { createdAt: "desc" },
          },
        },
      })
    : await prisma.user.findFirst({
        include: {
          submissions: {
            orderBy: { createdAt: "desc" },
          },
        },
      });

  if (!user && !isLocalhost) {
    redirect("/login");
  }

  if (!user) {
    user = {
      id: "local-dev",
      name: "Vivek",
      email: "local@localhost",
      emailVerified: null,
      image: null,
      githubPat: null,
      targetRepo: null,
      autoTweet: false,
      autoLinkedIn: false,
      isPaused: false,
      submissions: [],
    };
  }

  const effectiveSession = session ?? {
    user: {
      name: user.name || "Vivek",
      email: user.email || "local@localhost",
      image: user.image,
    },
    expires: new Date(Date.now() + 86400000).toISOString(),
  };

  const submissions = user.submissions || [];

  const featuredTopSolutions =
    user.id !== "local-dev"
      ? await prisma.topSolution.findMany({
          where: { userId: user.id },
          include: {
            problem: {
              select: { title: true, titleSlug: true, difficulty: true },
            },
          },
          orderBy: { performanceScore: "desc" },
          take: 5,
        })
      : [];

  return (
    <DashboardClientUI
      session={effectiveSession}
      user={user}
      submissions={submissions}
      featuredTopSolutions={featuredTopSolutions}
    />
  );
}
