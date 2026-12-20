import Link from "next/link";
import { ArrowRight, ArrowUpRight, BookOpen, Check, FileText, Layers3 } from "lucide-react";
import { ChatAssistant } from "@/components/chat-assistant";
import { CommunityLink } from "@/components/community-link";
import { EditorialCard } from "@/components/editorial-card";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { PracticeDesk } from "@/components/practice-desk";
import { editorial, homeReadings, practice, readingPaths, toolkitGroups } from "@/lib/editorial";
import styles from "./page.module.css";

const toolkitIcons = { templates: FileText, checks: Check, experiments: Layers3 };

export default function Home() {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const jsonLd = { "@context": "https://schema.org", "@type": "WebSite", name: "Agent 实践室 · Codex Study Club", url: siteUrl + "/", inLanguage: "zh-CN", description: editorial.identity.description };
  return (
    <>
      <SiteHeader />
      <main id="main-content" tabIndex={-1}>
        <PracticeDesk hero={editorial.hero} tasks={practice} />

        <section className={styles.readingsSection} id="cases" aria-labelledby="reading-heading"><div className="shell">
          <div className={styles.sectionHeading}><div><span className={styles.label}>01 / 编辑选读</span><h2 id="reading-heading">从一份成品学会一种做法</h2><p>看清最容易做错的一步，再拿走能复用的文件。</p></div><Link href="/cases" className={styles.textLink}>全部文章与实验 <ArrowUpRight size={17} /></Link></div>
          <div className={styles.readings}>{homeReadings.map((item) => <EditorialCard item={item} key={item.href} />)}</div>
        </div></section>

        <section className={"shell " + styles.pathsSection} id="reading-desk" aria-labelledby="path-heading">
          <div className={styles.sectionHeading}><div><span className={styles.label}>02 / 任务路线</span><h2 id="path-heading">下一件事，你想学什么？</h2></div><Link href="/paths" className={styles.textLink}>查看完整阅读路线 <ArrowUpRight size={17} /></Link></div>
          <div className={styles.paths}>{readingPaths.map((item) => <Link href={`/paths#${item.id}`} className={styles.path} key={item.id}><span className={styles.pathNumber}>{item.number}</span><div><h3>{item.title}</h3><p>{item.question}</p></div><ArrowUpRight size={23} /></Link>)}</div>
          <p className={styles.beginner}><BookOpen size={16} />第一次用 Codex？<Link href="/start">从入门路线开始 <ArrowRight size={14} /></Link></p>
        </section>

        <section className={"shell " + styles.takeaway} aria-labelledby="toolkit-heading">
          <div><span className={styles.label}>03 / 把方法带走</span><h2 id="toolkit-heading">拿走模板，换成你的材料</h2><p>述职模板、费用样表、代码审查 Skill 和复现实验都在这里。</p><Link href="/toolkit" className={styles.inkButton}>打开工具包 <ArrowUpRight size={18} /></Link></div>
          <div className={styles.fileStack}>
            {toolkitGroups.map(({ id, label, example }) => {
              const Icon = toolkitIcons[id];
              return (
                <a href={`/toolkit#${id}`} key={id}>
                  <Icon aria-hidden="true" size={24} />
                  <div><span>{label}</span><strong>{example}</strong></div>
                  <ArrowUpRight aria-hidden="true" size={19} />
                </a>
              );
            })}
          </div>
        </section>

        <section className={"shell " + styles.askSection} id="ask" aria-labelledby="ask-heading"><div><span className={styles.label}>04 / 查阅资料</span><h2 id="ask-heading">还在找具体做法？</h2><p>试着问一个工作问题。资料助手会从本站正文里找答案，附上相关教程。</p></div><ChatAssistant /></section>
        <section className={styles.community}><div className="shell"><span className={styles.label}>把一次实践，变成共同的经验</span><h2>你的真实问题，也值得被认真研究。</h2><p>分享任务背景、做法与结果，和认真使用 Agent 的人一起交流。</p><CommunityLink className={styles.inkButton} /></div></section>
      </main>
      <SiteFooter />
      <script dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} type="application/ld+json" />
    </>
  );
}
