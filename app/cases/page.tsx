import type { Metadata } from "next";
import { CaseLibrary } from "@/components/case-library";
import styles from "@/components/case-library.module.css";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { cases, knowledge } from "@/lib/content";
import { practice, readings, toolkitsFor } from "@/lib/editorial";

export const metadata: Metadata = {
  title: "Agent 文章与实验",
  description: "检索 Agent 工作方法、只读工具、CLI 与 SDK 实验，按任务和内容类型查找来源、步骤、验证范围与可复用成果。",
  alternates: { canonical: "/cases" },
};

export default function CasesPage() {
  const readingsByPath = new Map(readings.map((reading) => [reading.href, reading]));
  const caseMetadata = [...cases].sort((a, b) => (b.checkedAt || "").localeCompare(a.checkedAt || "")).map((item) => ({
    slug: item.slug,
    kind: readingsByPath.get(`/cases/${item.slug}`)?.kind || "方法指南",
    evidence: readingsByPath.get(`/cases/${item.slug}`)?.scope,
    templateLinks: item.templateLinks,
    relatedTerms: [
      readingsByPath.get(`/cases/${item.slug}`)?.title,
      ...practice.filter((task) => task.href === `/cases/${item.slug}`).flatMap((task) => [task.title, task.label]),
      // Secondary references often cover a different task, such as auditing
      // an existing list rather than fetching the next page of mail.
      ...knowledge.filter((entry) => entry.sources[0]?.href === `/cases/${item.slug}`).flatMap((entry) => entry.terms),
      ...toolkitsFor(`/cases/${item.slug}`).map((pack) => pack.title),
      ...(item.templateLinks ?? []).map((href) => href.split("/").pop()),
    ].join(" "),
    title: item.title,
    summary: item.summary,
    category: item.category,
    cover: item.cover,
    imageAlt: item.imageAlt,
    level: item.level,
    surface: item.surface,
    duration: item.duration,
    checkedAt: item.checkedAt,
    number: item.number,
  }));

  return (
    <>
      <SiteHeader />
      <main className={styles.page} id="main-content" tabIndex={-1}>
        <div className="shell">
          <header className={styles.intro} id="top">
            <div>
              <span className={styles.kicker}>THE LIBRARY / 文章与实验</span>
              <h1>你想用 Agent<br />做什么？</h1>
            </div>
            <p>从述职、费用表、网页开发到自动化排查，可以按任务、工具名或文件名搜索。每篇标明练习条件与验证范围。</p>
          </header>
          <CaseLibrary items={caseMetadata} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
