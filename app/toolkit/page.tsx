import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, Link2 } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { toolkitGroups, toolkits } from "@/lib/editorial";
import styles from "@/components/collection.module.css";
export const metadata: Metadata = { title:"工具包与复现实验", description:"任务模板、只读检查器与固定版本实验包，每份下载连接使用说明、适用环境和验证范围。", alternates:{canonical:"/toolkit"} };
export default function ToolkitPage() {
 return <><SiteHeader /><main className={styles.page} id="main-content" tabIndex={-1}><div className="shell">
  <header className={styles.intro}><div><span className={styles.kicker}>TAKEAWAYS / 工具包</span><h1>带走一份<br />可以用的东西。</h1></div><p>把文章里的方法带回自己的任务。先读使用说明，确认环境与验证范围，再选择模板、检查器或实验包。</p></header>
  <nav className={styles.jumpNav} aria-label="工具包分类">
    {toolkitGroups.map(({ id, label }) => (
      <a href={`#${id}`} key={id}>{label}<span>{toolkits.filter(p => p.category === label).length}</span></a>
    ))}
  </nav>
  {toolkitGroups.map(({ id, label, description }) => (
    <section className={styles.section} id={id} aria-labelledby={`${id}-title`} tabIndex={-1} key={id}>
      <div className={styles.sectionHeading}>
        <div><h2 id={`${id}-title`}>{label}</h2><p>{description}</p></div>
      </div>
      <div className={styles.grid}>
        {toolkits.filter(p => p.category === label).map(pack => (
          <article className={styles.pack} key={pack.id} id={pack.id} tabIndex={-1} aria-labelledby={`pack-${pack.id}-title`}>
            <div className={styles.packTop}>
              <span>{pack.category}</span>
              <a href={`#${pack.id}`} aria-label={`本组链接，${pack.title}`}>
                <Link2 aria-hidden="true" size={15} />本组链接
              </a>
            </div>
            <h3 id={`pack-${pack.id}-title`}>{pack.title}</h3>
            <p>{pack.description}</p>
            <small>{pack.environment}</small>
            <Link href={pack.source} className={styles.guideLink} aria-label={`先读使用说明，${pack.title}`}>
              先读使用说明 <ArrowUpRight aria-hidden="true" size={17} />
            </Link>
            <div className={styles.files}>
              {pack.files.map(file => (
                <a key={file.href} href={file.href} download aria-label={`下载${pack.title}：${file.label}`}>
                  <ArrowDown aria-hidden="true" size={13} />{file.label}<small>{file.format}</small>
                </a>
              ))}
            </div>
          </article>
        ))}
      </div>
    </section>
  ))}
  <p className={styles.note}>实验中的合成输入、模拟接口与真实客户端验证分别说明。运行条件、完整步骤和失败解释均在对应文章中。</p>
 </div></main><SiteFooter /></>;
}
