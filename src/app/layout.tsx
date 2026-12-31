import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { ReportIssue } from "@/components/ReportIssue";
import { Preloader } from "@/components/Preloader";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-space" });

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://codeship-bay.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Codeship | Auto Push LeetCode to GitHub & Top-3 Solutions",
    template: "%s | Codeship",
  },
  description:
    "The ultimate Manifest V3 Chrome extension to auto push LeetCode to GitHub, share themed code snapshots to LinkedIn, and explore Top-3 optimal solutions.",
  alternates: {
    canonical: "/",
  },
  keywords: [
    "auto push leetcode to github",
    "leetcode to github extension",
    "leetcode github sync",
    "automate leetcode",
    "codeship",
    "leetcode portfolio",
    "top leetcode solutions",
    "leetcode linkedin automation",
  ],
  authors: [{ name: "Vivek Kumar Verma", url: "https://thisisvivek.in" }],
  creator: "Vivek Kumar Verma",
  openGraph: {
    title: "Codeship | Auto Push LeetCode to GitHub & Top-3 Solutions",
    description:
      "Auto push accepted LeetCode solutions to GitHub, broadcast snapshots to LinkedIn, and explore Top-3 optimal solutions.",
    url: SITE_URL,
    siteName: "Codeship",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Codeship | Auto Push LeetCode to GitHub",
    description:
      "Auto push accepted LeetCode solutions to GitHub, broadcast snapshots to LinkedIn, and explore Top-3 optimal solutions.",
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
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        name: "Codeship",
        url: SITE_URL,
        potentialAction: {
          "@type": "SearchAction",
          target: `${SITE_URL}/problems?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "SoftwareApplication",
        name: "Codeship",
        applicationCategory: "DeveloperApplication",
        operatingSystem: "Chrome, Web",
        url: SITE_URL,
        description:
          "Automated LeetCode-to-GitHub synchronization, LinkedIn snapshot broadcasting, and Top-3 optimal solution ranking.",
        author: {
          "@type": "Person",
          name: "Vivek Kumar Verma",
          url: "https://thisisvivek.in",
        },
      },
    ],
  };

  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} ${spaceGrotesk.variable}`} suppressHydrationWarning>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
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
