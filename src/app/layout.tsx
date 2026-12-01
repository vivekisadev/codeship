import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { ReportIssue } from "@/components/ReportIssue";
import { Preloader } from "@/components/Preloader";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-space" });

export const metadata: Metadata = {
  title: "Codeship | Auto Push LeetCode to GitHub",
  description: "The ultimate browser extension to auto push LeetCode to GitHub. Automatically sync your LeetCode solutions to your GitHub repository and broadcast to LinkedIn.",
  keywords: [
    "auto push leetcode to github",
    "leetcode to github extension",
    "leetcode github sync",
    "automate leetcode",
    "codeship",
    "leetcode portfolio"
  ],
  authors: [{ name: "Codeship" }],
  openGraph: {
    title: "Codeship | Auto Push LeetCode to GitHub",
    description: "The ultimate browser extension to auto push LeetCode to GitHub. Sync your solutions and build your engineering portfolio.",
    url: "https://codeship-bay.vercel.app",
    siteName: "Codeship",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Codeship | Auto Push LeetCode to GitHub",
    description: "The ultimate browser extension to auto push LeetCode to GitHub. Sync your solutions and build your engineering portfolio.",
    creator: "@codeship",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} ${spaceGrotesk.variable}`} suppressHydrationWarning>
        <div className="noise-overlay"></div>
        <div className="mesh-bg">
          <div className="orb orb-1"></div>
          <div className="orb orb-2"></div>
          <div className="orb orb-3"></div>
        </div>
        <Providers>
          <Preloader>
            {children}
            <ReportIssue />
          </Preloader>
        </Providers>
      </body>
    </html>
  );
}
