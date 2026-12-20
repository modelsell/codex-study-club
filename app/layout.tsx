import type { Metadata } from "next";
import { editorial } from "@/lib/editorial";
import { Suspense } from "react";
import { GoogleAnalytics } from "@/components/google-analytics";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Agent 实践室 · AI 办公与并行开发工作手册 | Codex Study Club",
    template: "%s | Agent 实践室",
  },
  description: editorial.identity.description,
  icons: {
    icon: "/favicon.svg",
    apple: "/apple-icon.png",
  },
  keywords: [
    "Codex 教程",
    "Codex 中文",
    "OpenAI Codex",
    "Codex 实战",
    "AGENTS.md",
    "Codex Skill",
    "Claude Code 教程",
    "AI 办公自动化",
    "Agent 工作流",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "zh_CN",
    siteName: "Agent 实践室 · Codex Study Club",
    title: "Agent 实践室 · Codex Study Club",
    description: editorial.identity.description,
    images: [{ url: "/agent-workbook-cover.png", width: 1200, height: 630, alt: "Agent 实践室 · 写年终总结、整理票据、并行改网页" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Agent 实践室 · Codex Study Club",
    description: editorial.identity.description,
    images: ["/agent-workbook-cover.png"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>
        {children}
        <Suspense fallback={null}>
          <GoogleAnalytics />
        </Suspense>
      </body>
    </html>
  );
}
